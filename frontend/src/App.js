import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage    from './pages/AuthPage';
import Dashboard   from './pages/Dashboard';
import GroupDetail from './pages/GroupDetail';
import FriendsPage from './pages/FriendsPage';
import QrUploadPage from './pages/QrUploadPage';
import { updateProfile } from './utils/api';

/* ── Profile / Payment Settings Modal ─────────────────────────────────── */
function ProfileModal({ onClose }) {
  const { user, setUser } = useAuth();
  const [qrPreview, setQrPreview] = useState(user.qrImage || '');
  const [qrFile, setQrFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const handleQrChange = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setQrPreview(ev.target.result);
        setQrFile(file);
      };
      reader.readAsDataURL(file);
    }
  };

  async function save() {
    setSaving(true);
    try {
      const res = await updateProfile({ qrImage: qrPreview });
      setUser(res.data);
      setMsg('QR saved successfully!');
      setTimeout(() => { setMsg(''); onClose(); }, 1200);
    } catch {
      setMsg('Failed to save QR');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div onClick={onClose} style={{ position:'fixed',inset:0,background:'rgba(0,0,0,0.75)',zIndex:1000,display:'flex',alignItems:'center',justifyContent:'center',padding:'20px',backdropFilter:'blur(4px)' }}>
      <div onClick={e => e.stopPropagation()} style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius-lg)',padding:'28px',width:'100%',maxWidth:'400px',boxShadow:'var(--shadow-lg)',animation:'fadeUp 0.2s ease' }}>
        <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'6px' }}>
          <h3 style={{ fontSize:'16px',fontWeight:700 }}>Upload QR Code</h3>
          <button onClick={onClose} style={{ background:'none',color:'var(--text3)',fontSize:'18px',padding:'4px',borderRadius:'6px' }}>✕</button>
        </div>
        <p style={{ color:'var(--text2)',fontSize:'13px',marginBottom:'24px',lineHeight:1.5 }}>Upload your UPI QR so friends can scan &amp; pay you instantly.</p>

        <div style={{ textAlign:'center', marginBottom:'20px' }}>
          {qrPreview ? (
            <div style={{ 
              width:'160px', height:'160px', 
              borderRadius:'12px', border:'2px solid var(--border)', 
              background:`url(${qrPreview}) center/contain no-repeat #f8f9fa`,
              margin:'0 auto'
            }} />
          ) : (
            <div style={{ 
              width:'160px', height:'160px', 
              border:'3px dashed var(--border)', borderRadius:'12px',
              display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center',
              background:'var(--surface2)', margin:'0 auto', color:'var(--text3)'
            }}>
              <div style={{ fontSize:'32px', marginBottom:'8px' }}>📱</div>
              <div style={{ fontSize:'12px' }}>QR Preview</div>
            </div>
          )}
        </div>

        <input type="file" accept="image/*" onChange={handleQrChange} id="qr-upload" style={{ display:'none' }} />
        <label htmlFor="qr-upload" style={{
          display:'block', background:'var(--accent)', color:'#0a0a0a',
          borderRadius:'var(--radius-sm)', padding:'12px', textAlign:'center',
          fontWeight:600, fontSize:'14px', cursor:'pointer', border:'none', width:'100%',
          marginBottom:'20px'
        }}>
          {qrPreview ? 'Change QR Code' : 'Choose QR Image'}
        </label>

        {msg && <div style={{ fontSize:'13px',color:'var(--accent)',fontWeight:500,marginBottom:'12px', textAlign:'center' }}>✓ {msg}</div>}

        <div style={{ display:'flex',gap:'10px' }}>
          <button onClick={save} disabled={!qrFile && !qrPreview || saving} style={{ 
            flex:1,background:'var(--accent)',color:'#0a0a0a',border:'none',
            borderRadius:'var(--radius-sm)',padding:'10px',fontWeight:600,fontSize:'14px',
            opacity: (!qrFile && !qrPreview || saving) ? 0.6 : 1
          }}>
            {saving ? 'Saving…' : 'Save QR'}
          </button>
          <button onClick={onClose} style={{ background:'var(--surface2)',color:'var(--text2)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',padding:'10px 18px',fontSize:'14px' }}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

const lbl = { display:'block',fontSize:'12px',fontWeight:500,color:'var(--text2)',marginBottom:'6px' };

/* ── Sidebar Nav ──────────────────────────────────────────────────────── */
function Sidebar({ page, setPage, setActiveGroup, user, logoutUser, setShowProfile, activeGroup }) {
  const navItems = [
    { id:'dashboard', icon:'▦', label:'Dashboard' },
    { id:'qr-upload', icon:'📱', label:'Upload QR' },
    { id:'friends',   icon:'⊕', label:'Friends' },
  ];

  return (
    <aside style={{
      width: '220px', flexShrink: 0,
      background: 'var(--surface)',
      borderRight: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column',
      height: '100vh', position: 'sticky', top: 0, overflow: 'hidden',
    }}>
      {/* Logo */}
      <div style={{ padding: '20px 16px 16px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:'10px' }}>
          <div style={{ width:'32px',height:'32px',borderRadius:'8px',background:'var(--accent)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'16px',flexShrink:0 }}>⚡</div>
          <span style={{ fontWeight:700,fontSize:'16px',letterSpacing:'-0.02em' }}>SplitSmart</span>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex:1, padding:'12px 8px', overflowY:'auto' }}>
        {navItems.map(item => (
          <button key={item.id} onClick={() => { setPage(item.id); setActiveGroup(null); }} style={{
            width:'100%', display:'flex', alignItems:'center', gap:'10px',
            padding:'9px 10px', borderRadius:'var(--radius-sm)',
            background: page===item.id && !activeGroup ? 'var(--surface2)' : 'transparent',
            color: page===item.id && !activeGroup ? 'var(--text)' : 'var(--text2)',
            border: 'none', textAlign:'left', fontSize:'14px', fontWeight:500,
            marginBottom:'2px',
            transition:'background 0.15s, color 0.15s',
          }}
            onMouseEnter={e => { if (!(page===item.id && !activeGroup)) e.currentTarget.style.background='var(--surface2)'; }}
            onMouseLeave={e => { if (!(page===item.id && !activeGroup)) e.currentTarget.style.background='transparent'; }}
          >
            <span style={{ fontSize:'15px', width:'18px', textAlign:'center', flexShrink:0 }}>{item.icon}</span>
            {item.label}
          </button>
        ))}

        {/* Breadcrumb for group */}
        {activeGroup && (
          <div style={{ marginTop:'16px', paddingTop:'16px', borderTop:'1px solid var(--border)' }}>
            <div style={{ fontSize:'11px',color:'var(--text3)',fontWeight:500,padding:'0 10px',marginBottom:'6px',textTransform:'uppercase',letterSpacing:'0.06em' }}>Current Group</div>
            <div style={{ padding:'9px 10px', background:'var(--accent-dim)', borderRadius:'var(--radius-sm)', border:'1px solid rgba(25,195,125,0.15)' }}>
              <div style={{ fontSize:'18px', marginBottom:'4px' }}>{activeGroup.emoji}</div>
              <div style={{ fontSize:'13px',fontWeight:600,color:'var(--text)' }}>{activeGroup.name}</div>
            </div>
          </div>
        )}
      </nav>

      {/* User footer */}
      <div style={{ padding:'12px 8px', borderTop:'1px solid var(--border)' }}>
        <button onClick={() => setShowProfile(true)} style={{ width:'100%',display:'flex',alignItems:'center',gap:'10px',padding:'8px 10px',borderRadius:'var(--radius-sm)',background:'transparent',color:'var(--text2)',border:'none',textAlign:'left',marginBottom:'4px',fontSize:'13px' }}
          onMouseEnter={e => e.currentTarget.style.background='var(--surface2)'}
          onMouseLeave={e => e.currentTarget.style.background='transparent'}
        >
          <span>⚙</span> Payment Settings
        </button>
        <button onClick={logoutUser} style={{ width:'100%',display:'flex',alignItems:'center',gap:'10px',padding:'8px 10px',borderRadius:'var(--radius-sm)',background:'transparent',color:'var(--text2)',border:'none',textAlign:'left',fontSize:'13px' }}
          onMouseEnter={e => { e.currentTarget.style.background='var(--surface2)'; e.currentTarget.style.color='var(--danger)'; }}
          onMouseLeave={e => { e.currentTarget.style.background='transparent'; e.currentTarget.style.color='var(--text2)'; }}
        >
          <span>↪</span> Sign out
        </button>

        {/* User chip */}
        <div style={{ display:'flex',alignItems:'center',gap:'8px',padding:'10px 10px 4px',marginTop:'4px',borderTop:'1px solid var(--border)' }}>
          <div style={{ width:'28px',height:'28px',borderRadius:'50%',background:user.avatarColor||'var(--accent)',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:'12px',color:'#0a0a0a',flexShrink:0 }}>{user.name[0].toUpperCase()}</div>
          <div style={{ minWidth:0 }}>
            <div style={{ fontSize:'13px',fontWeight:600,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis' }}>{user.name}</div>
            <div style={{ fontSize:'11px',color:'var(--accent)',fontFamily:'var(--font-mono)',fontWeight:500 }}>#{user.friendId}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

/* ── App Shell ──────────────────────────────────────────────────────────── */
function AppInner() {
  const { user, loading, logoutUser } = useAuth();
  const [page,        setPage]        = useState('dashboard');
  const [activeGroup, setActiveGroup] = useState(null);
  const [showProfile, setShowProfile] = useState(false);

  if (loading) return (
    <div style={{ display:'flex',alignItems:'center',justifyContent:'center',height:'100vh',gap:'12px',color:'var(--text3)' }}>
      <span className="spinner" /> <span style={{ fontSize:'14px' }}>Loading…</span>
    </div>
  );

  if (!user) return <AuthPage />;

  function goGroup(group) { setActiveGroup(group); setPage('group'); }
  function goBack()       { setPage('dashboard'); setActiveGroup(null); }

  return (
    <div style={{ display:'flex', height:'100vh', overflow:'hidden' }}>
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}

      <Sidebar
        page={page} setPage={setPage}
        setActiveGroup={setActiveGroup}
        user={user} logoutUser={logoutUser}
        setShowProfile={setShowProfile}
        activeGroup={activeGroup}
      />

      {/* Main content */}
      <main style={{ flex:1, overflowY:'auto', background:'var(--bg)' }}>
        <div style={{ maxWidth:'900px', margin:'0 auto', padding:'36px 32px' }}>
          {page==='dashboard' && <Dashboard onOpenGroup={goGroup} />}
          {page==='qr-upload' && <QrUploadPage onBack={() => setPage('dashboard')} />}
          {page==='friends'   && <FriendsPage />}
          {page==='group' && activeGroup && <GroupDetail group={activeGroup} onBack={goBack} />}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return <AuthProvider><AppInner /></AuthProvider>;
}
