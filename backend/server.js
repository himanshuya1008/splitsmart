const express = require('express');
const cors    = require('cors');
const { v4: uuidv4 } = require('uuid');
const Database = require('better-sqlite3');
const path   = require('path');
const crypto = require('crypto');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Razorpay (optional – only if keys set) ────────────────────────────────────
let Razorpay = null;
let razorpay = null;
try {
  Razorpay = require('razorpay');
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    razorpay = new Razorpay({
      key_id:     process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
    console.log('✅ Razorpay initialized');
  }
} catch (e) { /* razorpay package not installed – skip */ }

app.use(cors({ origin: '*', methods: ['GET','POST','PUT','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization'] }));
app.options('*', cors());
app.use(express.json({ limit: '10mb' }));

// ── Database ──────────────────────────────────────────────────────────────────
const db = new Database(path.join(__dirname, 'splitsmart.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    friend_id     TEXT UNIQUE NOT NULL,
    name          TEXT NOT NULL,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_color  TEXT DEFAULT '#22d3ee',
    upi_id        TEXT DEFAULT '',
    bank_name     TEXT DEFAULT '',
    qr_image      TEXT DEFAULT NULL,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS friendships (
    id             TEXT PRIMARY KEY,
    user_id        TEXT NOT NULL,
    friend_user_id TEXT NOT NULL,
    created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)        REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (friend_user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, friend_user_id)
  );
  CREATE TABLE IF NOT EXISTS groups_table (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    description TEXT DEFAULT '',
    created_by  TEXT NOT NULL,
    emoji       TEXT DEFAULT '💰',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS group_members (
    id        TEXT PRIMARY KEY,
    group_id  TEXT NOT NULL,
    user_id   TEXT NOT NULL,
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups_table(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id)  REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(group_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS expenses (
    id          TEXT PRIMARY KEY,
    group_id    TEXT NOT NULL,
    description TEXT NOT NULL,
    amount      REAL NOT NULL,
    paid_by     TEXT NOT NULL,
    category    TEXT DEFAULT 'General',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups_table(id) ON DELETE CASCADE,
    FOREIGN KEY (paid_by)  REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS expense_splits (
    id         TEXT PRIMARY KEY,
    expense_id TEXT NOT NULL,
    user_id    TEXT NOT NULL,
    share      REAL NOT NULL,
    FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS payments (
    id              TEXT PRIMARY KEY,
    group_id        TEXT NOT NULL,
    from_user_id    TEXT NOT NULL,
    to_user_id      TEXT NOT NULL,
    amount          REAL NOT NULL,
    razorpay_order  TEXT,
    razorpay_payment TEXT,
    status          TEXT DEFAULT 'pending',
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id)      REFERENCES groups_table(id) ON DELETE CASCADE,
    FOREIGN KEY (from_user_id)  REFERENCES users(id),
    FOREIGN KEY (to_user_id)    REFERENCES users(id)
  );
`);

// Ensure `qr_image` column exists (migration for older DBs)
try {
  const cols = db.prepare("PRAGMA table_info(users)").all().map(c => c.name);
  if (!cols.includes('qr_image')) {
    console.log('Migrating database: adding qr_image column to users table');
    db.prepare("ALTER TABLE users ADD COLUMN qr_image TEXT DEFAULT NULL").run();
  }
} catch (e) {
  console.error('DB migration check failed:', e.message);
}
// ── Helpers ───────────────────────────────────────────────────────────────────
const COLORS = ['#22d3ee','#a78bfa','#34d399','#f472b6','#fb923c','#facc15','#60a5fa','#f87171'];

function hashPw(pw) {
  return crypto.createHash('sha256').update(pw + 'splitsmart_salt_2025').digest('hex');
}

function genFriendId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return chars[Math.floor(Math.random()*chars.length)] +
         chars[Math.floor(Math.random()*chars.length)] +
         (Math.floor(Math.random()*9000)+1000);
}

function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  const session = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
  if (!session) return res.status(401).json({ error: 'Session expired. Please login again.' });
  req.user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id);
  if (!req.user) return res.status(401).json({ error: 'User not found' });
  next();
}

function safe(u) {
  return { id:u.id, friendId:u.friend_id, name:u.name, email:u.email, avatarColor:u.avatar_color, upiId:u.upi_id||'', bankName:u.bank_name||'', qrImage:u.qr_image||'' };
}

// ── Auth ──────────────────────────────────────────────────────────────────────
app.post('/api/auth/register', (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name?.trim())  return res.status(400).json({ error: 'Name is required' });
    if (!email?.trim()) return res.status(400).json({ error: 'Email is required' });
    if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const cleanEmail = email.trim().toLowerCase();
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail))
      return res.status(409).json({ error: 'Email already registered. Please login.' });

    let friendId, tries = 0;
    do { friendId = genFriendId(); tries++; }
    while (db.prepare('SELECT id FROM users WHERE friend_id = ?').get(friendId) && tries < 50);

    const id    = uuidv4();
    const color = COLORS[Math.floor(Math.random()*COLORS.length)];
    db.prepare('INSERT INTO users (id,friend_id,name,email,password_hash,avatar_color) VALUES (?,?,?,?,?,?)')
      .run(id, friendId, name.trim(), cleanEmail, hashPw(password), color);

    const token = uuidv4();
    db.prepare('INSERT INTO sessions (token,user_id) VALUES (?,?)').run(token, id);
    res.status(201).json({ token, user: safe(db.prepare('SELECT * FROM users WHERE id=?').get(id)) });
  } catch(e) { console.error(e); res.status(500).json({ error: 'Registration failed' }); }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const user = db.prepare('SELECT * FROM users WHERE email=?').get(email.trim().toLowerCase());
    if (!user || user.password_hash !== hashPw(password))
      return res.status(401).json({ error: 'Invalid email or password' });
    const token = uuidv4();
    db.prepare('INSERT INTO sessions (token,user_id) VALUES (?,?)').run(token, user.id);
    res.json({ token, user: safe(user) });
  } catch(e) { res.status(500).json({ error: 'Login failed' }); }
});

app.post('/api/auth/logout', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE token=?').run(req.headers.authorization.split(' ')[1]);
  res.json({ success: true });
});

app.get('/api/auth/me', authMiddleware, (req, res) => res.json(safe(req.user)));

// Update profile (UPI / bank)
app.put('/api/auth/profile', authMiddleware, (req, res) => {
  try {
    const { upiId, bankName, qrImage } = req.body;
    
    // Validate qrImage size (max 500KB)
    if (qrImage && qrImage.length > 500 * 1024) {
      return res.status(400).json({ error: 'QR image too large (max 500KB)' });
    }
    
    console.log(`[Profile Update] User ${req.user.id}:`, {
      upiId: upiId ? 'set' : 'not set',
      bankName: bankName ? 'set' : 'not set',
      qrImageSize: qrImage ? `${(qrImage.length / 1024).toFixed(1)}KB` : 'not set'
    });
    
    db.prepare('UPDATE users SET upi_id=?, bank_name=?, qr_image=? WHERE id=?').run(upiId||'', bankName||'', qrImage||'', req.user.id);
    res.json(safe(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)));
  } catch(e) { 
    console.error('[Profile Update Error]:', e.message);
    res.status(500).json({ error: `Profile update failed: ${e.message}` }); 
  }
});

// ── Friends ───────────────────────────────────────────────────────────────────
app.get('/api/friends', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT u.id, u.friend_id as friendId, u.name, u.avatar_color as avatarColor, u.upi_id as upiId, u.qr_image as qrImage
      FROM friendships f JOIN users u ON u.id = f.friend_user_id
      WHERE f.user_id = ? ORDER BY u.name ASC
    `).all(req.user.id);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: 'Could not load friends' }); }
});

app.get('/api/friends/search/:code', authMiddleware, (req, res) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const target = db.prepare('SELECT id,friend_id,name,avatar_color,qr_image as qrImage FROM users WHERE friend_id=?').get(code);
    if (!target) return res.status(404).json({ error: `No user found with ID "${code}"` });
    if (target.id === req.user.id) return res.status(400).json({ error: "That's your own ID!" });
    const already = db.prepare('SELECT id FROM friendships WHERE user_id=? AND friend_user_id=?').get(req.user.id, target.id);
    res.json({ id:target.id, friendId:target.friend_id, name:target.name, avatarColor:target.avatar_color, alreadyFriend:!!already });
  } catch(e) { res.status(500).json({ error: 'Search failed' }); }
});

app.post('/api/friends/add', authMiddleware, (req, res) => {
  try {
    const code = (req.body.friendCode||'').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Friend code required' });
    const target = db.prepare('SELECT * FROM users WHERE friend_id=?').get(code);
    if (!target) return res.status(404).json({ error: `No user found with ID "${code}"` });
    if (target.id === req.user.id) return res.status(400).json({ error: "You can't add yourself!" });
    if (db.prepare('SELECT id FROM friendships WHERE user_id=? AND friend_user_id=?').get(req.user.id, target.id))
      return res.status(409).json({ error: `${target.name} is already your friend!` });
    db.prepare('INSERT OR IGNORE INTO friendships (id,user_id,friend_user_id) VALUES (?,?,?)').run(uuidv4(), req.user.id, target.id);
    db.prepare('INSERT OR IGNORE INTO friendships (id,user_id,friend_user_id) VALUES (?,?,?)').run(uuidv4(), target.id, req.user.id);
    res.status(201).json({ id:target.id, friendId:target.friend_id, name:target.name, avatarColor:target.avatar_color, alreadyFriend:false });
  } catch(e) { res.status(500).json({ error: 'Failed to add friend' }); }
});

app.delete('/api/friends/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM friendships WHERE (user_id=? AND friend_user_id=?) OR (user_id=? AND friend_user_id=?)').run(req.user.id, req.params.id, req.params.id, req.user.id);
  res.json({ success: true });
});

// ── Groups ────────────────────────────────────────────────────────────────────
app.get('/api/groups', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT g.*, u.name as creator_name,
        (SELECT COUNT(*) FROM group_members gm2 WHERE gm2.group_id=g.id) as member_count,
        (SELECT COALESCE(SUM(amount),0) FROM expenses e WHERE e.group_id=g.id) as total_spent
      FROM groups_table g
      JOIN group_members gm ON gm.group_id=g.id AND gm.user_id=?
      JOIN users u ON u.id=g.created_by
      ORDER BY g.created_at DESC
    `).all(req.user.id);
    res.json(rows);
  } catch(e) { console.error(e); res.status(500).json({ error: 'Could not load groups' }); }
});

app.post('/api/groups', authMiddleware, (req, res) => {
  try {
    const { name, description, emoji, memberIds } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Group name required' });
    const id = uuidv4();
    db.prepare('INSERT INTO groups_table (id,name,description,emoji,created_by) VALUES (?,?,?,?,?)').run(id, name.trim(), description||'', emoji||'💰', req.user.id);
    db.prepare('INSERT OR IGNORE INTO group_members (id,group_id,user_id) VALUES (?,?,?)').run(uuidv4(), id, req.user.id);
    if (Array.isArray(memberIds)) {
      memberIds.forEach(uid => { if (uid && uid !== req.user.id) db.prepare('INSERT OR IGNORE INTO group_members (id,group_id,user_id) VALUES (?,?,?)').run(uuidv4(), id, uid); });
    }
    const g = db.prepare('SELECT * FROM groups_table WHERE id=?').get(id);
    const mc = db.prepare('SELECT COUNT(*) as c FROM group_members WHERE group_id=?').get(id).c;
    res.status(201).json({ ...g, member_count: mc, total_spent: 0 });
  } catch(e) { console.error(e); res.status(500).json({ error: 'Failed to create group' }); }
});

// Delete group — cascades everything
app.delete('/api/groups/:id', authMiddleware, (req, res) => {
  try {
    const g = db.prepare('SELECT * FROM groups_table WHERE id=? AND created_by=?').get(req.params.id, req.user.id);
    if (!g) return res.status(403).json({ error: 'Only the group creator can delete it' });
    // Manual cascade (SQLite ON DELETE CASCADE handles this but let's be explicit)
    const expIds = db.prepare('SELECT id FROM expenses WHERE group_id=?').all(req.params.id).map(e=>e.id);
    if (expIds.length) {
      db.prepare(`DELETE FROM expense_splits WHERE expense_id IN (${expIds.map(()=>'?').join(',')})`).run(...expIds);
    }
    db.prepare('DELETE FROM payments WHERE group_id=?').run(req.params.id);
    db.prepare('DELETE FROM expenses WHERE group_id=?').run(req.params.id);
    db.prepare('DELETE FROM group_members WHERE group_id=?').run(req.params.id);
    db.prepare('DELETE FROM groups_table WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch(e) { console.error(e); res.status(500).json({ error: 'Failed to delete group' }); }
});

// ── Group Members ─────────────────────────────────────────────────────────────
app.get('/api/groups/:id/members', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT u.id, u.name, u.friend_id as friendId, u.avatar_color as avatarColor, u.upi_id as upiId, u.qr_image as qrImage
      FROM group_members gm JOIN users u ON u.id=gm.user_id
      WHERE gm.group_id=? ORDER BY u.name ASC
    `).all(req.params.id);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: 'Could not load members' }); }
});

app.post('/api/groups/:id/members', authMiddleware, (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId required' });
    db.prepare('INSERT OR IGNORE INTO group_members (id,group_id,user_id) VALUES (?,?,?)').run(uuidv4(), req.params.id, userId);
    const u = db.prepare('SELECT id,name,friend_id as friendId,avatar_color as avatarColor,upi_id as upiId, qr_image as qrImage FROM users WHERE id=?').get(userId);
    res.status(201).json(u);
  } catch(e) { res.status(500).json({ error: 'Failed to add member' }); }
});

// Remove member from group (only creator can remove others; anyone can remove themselves)
app.delete('/api/groups/:groupId/members/:userId', authMiddleware, (req, res) => {
  try {
    const g = db.prepare('SELECT * FROM groups_table WHERE id=?').get(req.params.groupId);
    if (!g) return res.status(404).json({ error: 'Group not found' });
    const isSelf    = req.params.userId === req.user.id;
    const isCreator = g.created_by === req.user.id;
    if (!isSelf && !isCreator) return res.status(403).json({ error: 'Only the group creator can remove members' });
    if (req.params.userId === g.created_by) return res.status(400).json({ error: 'Creator cannot be removed. Delete the group instead.' });
    db.prepare('DELETE FROM group_members WHERE group_id=? AND user_id=?').run(req.params.groupId, req.params.userId);
    res.json({ success: true });
  } catch(e) { res.status(500).json({ error: 'Failed to remove member' }); }
});

// ── Expenses ──────────────────────────────────────────────────────────────────
app.get('/api/groups/:id/expenses', authMiddleware, (req, res) => {
  try {
    const expenses = db.prepare(`
      SELECT e.*, u.name as paid_by_name, u.avatar_color as paid_by_color
      FROM expenses e JOIN users u ON u.id=e.paid_by
      WHERE e.group_id=? ORDER BY e.created_at DESC
    `).all(req.params.id);
    const result = expenses.map(exp => {
      const splits = db.prepare(`
        SELECT es.share, u.id, u.name, u.avatar_color as avatarColor
        FROM expense_splits es JOIN users u ON u.id=es.user_id
        WHERE es.expense_id=?
      `).all(exp.id);
      return { ...exp, splits };
    });
    res.json(result);
  } catch(e) { console.error(e); res.status(500).json({ error: 'Could not load expenses' }); }
});

app.post('/api/groups/:id/expenses', authMiddleware, (req, res) => {
  try {
    const { description, amount, paidBy, splitAmong, category } = req.body;
    if (!description || !amount || !paidBy || !splitAmong?.length)
      return res.status(400).json({ error: 'All fields are required' });
    const expId = uuidv4();
    db.prepare('INSERT INTO expenses (id,group_id,description,amount,paid_by,category) VALUES (?,?,?,?,?,?)').run(expId, req.params.id, description.trim(), parseFloat(amount), paidBy, category||'General');
    const ins = db.prepare('INSERT INTO expense_splits (id,expense_id,user_id,share) VALUES (?,?,?,?)');
    splitAmong.forEach(({ userId, share }) => ins.run(uuidv4(), expId, userId, parseFloat(share)));
    // Return full expense with splits immediately
    const exp    = db.prepare('SELECT e.*,u.name as paid_by_name,u.avatar_color as paid_by_color FROM expenses e JOIN users u ON u.id=e.paid_by WHERE e.id=?').get(expId);
    const splits = db.prepare('SELECT es.share,u.id,u.name,u.avatar_color as avatarColor FROM expense_splits es JOIN users u ON u.id=es.user_id WHERE es.expense_id=?').all(expId);
    res.status(201).json({ ...exp, splits });
  } catch(e) { console.error(e); res.status(500).json({ error: 'Failed to add expense' }); }
});

// Delete expense — also removes splits
app.delete('/api/expenses/:id', authMiddleware, (req, res) => {
  try {
    db.prepare('DELETE FROM expense_splits WHERE expense_id=?').run(req.params.id);
    db.prepare('DELETE FROM expenses WHERE id=?').run(req.params.id);
    res.json({ success: true });
  } catch(e) { res.status(500).json({ error: 'Failed to delete expense' }); }
});

// ── Settlements ───────────────────────────────────────────────────────────────
app.get('/api/groups/:id/settlements', authMiddleware, (req, res) => {
  try {
    const members = db.prepare(`
      SELECT u.id, u.name, u.avatar_color as avatarColor, u.upi_id as upiId, u.qr_image as qrImage
      FROM group_members gm JOIN users u ON u.id=gm.user_id WHERE gm.group_id=?
    `).all(req.params.id);

    const bal = {};
    members.forEach(m => (bal[m.id] = 0));

    db.prepare('SELECT * FROM expenses WHERE group_id=?').all(req.params.id).forEach(exp => {
      bal[exp.paid_by] = (bal[exp.paid_by]||0) + exp.amount;
      db.prepare('SELECT * FROM expense_splits WHERE expense_id=?').all(exp.id)
        .forEach(s => { bal[s.user_id] = (bal[s.user_id]||0) - s.share; });
    });

    // Deduct already-paid payments
    db.prepare("SELECT * FROM payments WHERE group_id=? AND status='completed'").all(req.params.id)
      .forEach(p => { bal[p.from_user_id] = (bal[p.from_user_id]||0) + p.amount; bal[p.to_user_id] = (bal[p.to_user_id]||0) - p.amount; });

    // Greedy min-cash-flow
    const cred = [], debt = [];
    Object.entries(bal).forEach(([id, amt]) => {
      if (amt >  0.01) cred.push({ id, amount: amt });
      if (amt < -0.01) debt.push({ id, amount: Math.abs(amt) });
    });
    cred.sort((a,b) => b.amount - a.amount);
    debt.sort((a,b) => b.amount - a.amount);
    const txns = [];
    let i=0, j=0;
    while (i<cred.length && j<debt.length) {
      const settle = Math.min(cred[i].amount, debt[j].amount);
      txns.push({ from: debt[j].id, to: cred[i].id, amount: Math.round(settle*100)/100 });
      cred[i].amount -= settle; debt[j].amount -= settle;
      if (cred[i].amount < 0.01) i++;
      if (debt[j].amount < 0.01) j++;
    }

    const mp = {};
    members.forEach(m => (mp[m.id] = m));
    res.json({
      settlements: txns.map(t => ({
        from: mp[t.from]?.name, fromId: t.from, fromColor: mp[t.from]?.avatarColor, fromUpi: mp[t.from]?.upiId,
        to:   mp[t.to]?.name,   toId:   t.to,   toColor:   mp[t.to]?.avatarColor,   toUpi:   mp[t.to]?.upiId,
        fromQrImage: mp[t.from]?.qrImage || null, toQrImage: mp[t.to]?.qrImage || null,
        amount: t.amount,
      })),
      balances: members.map(m => ({
        id: m.id, name: m.name, avatarColor: m.avatarColor, upiId: m.upiId,
        balance: Math.round(bal[m.id]*100)/100,
      })),
    });
  } catch(e) { console.error(e); res.status(500).json({ error: 'Failed to calculate settlements' }); }
});

// ── Razorpay Payment Routes ───────────────────────────────────────────────────
app.post('/api/payments/create-order', authMiddleware, async (req, res) => {
  try {
    if (!razorpay) return res.status(503).json({ error: 'Payment gateway not configured' });
    const { amount, groupId, toUserId } = req.body;
    if (!amount || !groupId || !toUserId) return res.status(400).json({ error: 'amount, groupId, toUserId required' });

    const order = await razorpay.orders.create({
      amount: Math.round(parseFloat(amount) * 100), // paise
      currency: 'INR',
      receipt: `ss_${uuidv4().slice(0,8)}`,
    });

    const payId = uuidv4();
    db.prepare('INSERT INTO payments (id,group_id,from_user_id,to_user_id,amount,razorpay_order,status) VALUES (?,?,?,?,?,?,?)')
      .run(payId, groupId, req.user.id, toUserId, parseFloat(amount), order.id, 'pending');

    res.json({ orderId: order.id, paymentId: payId, amount: order.amount, currency: 'INR', key: process.env.RAZORPAY_KEY_ID });
  } catch(e) { console.error(e); res.status(500).json({ error: 'Could not create payment order' }); }
});

app.post('/api/payments/verify', authMiddleware, (req, res) => {
  try {
    if (!razorpay) return res.status(503).json({ error: 'Payment gateway not configured' });
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentId } = req.body;
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');

    if (expected !== razorpay_signature) return res.status(400).json({ error: 'Payment verification failed' });

    db.prepare("UPDATE payments SET razorpay_payment=?, status='completed' WHERE id=?").run(razorpay_payment_id, paymentId);
    res.json({ success: true, message: 'Payment recorded successfully!' });
  } catch(e) { res.status(500).json({ error: 'Verification failed' }); }
});

// Mark payment as paid manually (without Razorpay)
app.post('/api/payments/mark-paid', authMiddleware, (req, res) => {
  try {
    const { groupId, toUserId, amount } = req.body;
    if (!groupId || !toUserId || !amount) return res.status(400).json({ error: 'groupId, toUserId, amount required' });
    const payId = uuidv4();
    db.prepare("INSERT INTO payments (id,group_id,from_user_id,to_user_id,amount,status) VALUES (?,?,?,?,?,'completed')").run(payId, groupId, req.user.id, toUserId, parseFloat(amount));
    res.json({ success: true, paymentId: payId });
  } catch(e) { res.status(500).json({ error: 'Failed to record payment' }); }
});

app.get('/api/groups/:id/payments', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT p.*, fu.name as from_name, fu.avatar_color as from_color, fu.qr_image as from_qr, tu.name as to_name, tu.avatar_color as to_color, tu.qr_image as to_qr
      FROM payments p JOIN users fu ON fu.id=p.from_user_id JOIN users tu ON tu.id=p.to_user_id
      WHERE p.group_id=? ORDER BY p.created_at DESC
    `).all(req.params.id);
    res.json(rows);
  } catch(e) { res.status(500).json({ error: 'Could not load payments' }); }
});

// ── Dashboard ─────────────────────────────────────────────────────────────────
app.get('/api/dashboard', authMiddleware, (req, res) => {
  try {
    const totalGroups   = db.prepare('SELECT COUNT(*) as c FROM group_members WHERE user_id=?').get(req.user.id).c;
    const totalFriends  = db.prepare('SELECT COUNT(*) as c FROM friendships WHERE user_id=?').get(req.user.id).c;
    const totalExpenses = db.prepare(`SELECT COALESCE(SUM(e.amount),0) as t FROM expenses e JOIN group_members gm ON gm.group_id=e.group_id AND gm.user_id=?`).get(req.user.id).t;
    const recentExpenses = db.prepare(`
      SELECT e.description,e.amount,e.category,e.created_at,u.name as paid_by_name,g.name as group_name,g.emoji
      FROM expenses e JOIN groups_table g ON g.id=e.group_id JOIN users u ON u.id=e.paid_by
      JOIN group_members gm ON gm.group_id=e.group_id AND gm.user_id=?
      ORDER BY e.created_at DESC LIMIT 6
    `).all(req.user.id);
    res.json({ totalGroups, totalFriends, totalExpenses, recentExpenses });
  } catch(e) { res.status(500).json({ error: 'Failed to load dashboard' }); }
});

app.listen(PORT, () => console.log(`\n✅ SplitSmart API → http://localhost:${PORT}\n`));
