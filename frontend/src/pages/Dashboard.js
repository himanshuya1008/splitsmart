import React, { useState, useEffect } from 'react';
import { getDashboard, getGroups, createGroup, deleteGroup, getFriends } from '../utils/api';
import { useAuth } from '../context/AuthContext';

const EMOJIS = ['💰','✈️','🍕','🏠','🎉','🏖️','🎮','🚗','🎓','🛒','🧳','⚽'];
const CAT_ICON = { General:'🧾',Food:'🍕',Transport:'🚗',Accommodation:'🏠',Entertainment:'🎉',Shopping:'🛒',Other:'📦' };

function Avatar({ name='?', color='#19c37d', size=32 }) {
  return (
    <div style={{ width:size,height:size,borderRadius:'50%',background:color,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:Math.floor(size*0.4),color:'#0a0a0a',flexShrink:0,fontFamily:'var(--font)' }}>
      {name[0].toUpperCase()}
    </div>
  );
}

export default function Dashboard({ onOpenGroup }) {
  const { user } = useAuth();
  const [stats,      setStats]      = useState(null);
  const [groups,     setGroups]     = useState([]);
  const [friends,    setFriends]    = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [gName,      setGName]      = useState('');
  const [gDesc,      setGDesc]      = useState('');
  const [gEmoji,     setGEmoji]     = useState('💰');
  const [selFriends, setSelFriends] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [creating,   setCreating]   = useState(false);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const [s,g,f] = await Promise.all([getDashboard(), getGroups(), getFriends()]);
      setStats(s.data || null);
      setGroups(Array.isArray(g.data) ? g.data : []);
      setFriends(Array.isArray(f.data) ? f.data : []);
    } catch(e) { setGroups([]); setFriends([]); }
    finally { setLoading(false); }
  }

  async function handleCreate() {
    if (!gName.trim()) return;
    setCreating(true);
    try {
      await createGroup({ name:gName.trim(), description:gDesc.trim(), emoji:gEmoji, memberIds:selFriends });
      setGName(''); setGDesc(''); setGEmoji('💰'); setSelFriends([]); setShowCreate(false);
      await loadAll();
    } catch(e) { alert(e.response?.data?.error || 'Failed to create group'); }
    finally { setCreating(false); }
  }

  async function handleDelete(e, id) {
    e.stopPropagation();
    if (!window.confirm('Delete this group and all its data?')) return;
    try { await deleteGroup(id); setGroups(g => g.filter(x => x.id !== id)); } catch {}
  }

  return (
    <div>
      {/* Page header */}
      <div className="page-header fade-up">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-sub">Good to see you, {user.name.split(' ')[0]}.</p>
      </div>

      {/* Stats */}
      {stats && (
        <div style={{ display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:'12px',marginBottom:'28px' }}>
          {[
            { label:'Total Spent',  val:`₹${Number(stats.totalExpenses||0).toFixed(0)}`, color:'var(--accent)',  bg:'var(--accent-dim)' },
            { label:'Groups',       val:stats.totalGroups||0,                              color:'var(--accent2)', bg:'var(--accent2-dim)' },
            { label:'Friends',      val:stats.totalFriends||0,                             color:'var(--text)',    bg:'var(--surface2)' },
          ].map((s,i) => (
            <div key={s.label} className={`fade-up fade-up-${i+1}`} style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'18px 20px' }}>
              <div style={{ fontSize:'22px',fontWeight:700,letterSpacing:'-0.03em',color:s.color,marginBottom:'4px' }}>{s.val}</div>
              <div style={{ fontSize:'12px',color:'var(--text3)',fontWeight:500 }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Recent Activity */}
      {stats?.recentExpenses?.length > 0 && (
        <div style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',marginBottom:'28px' }} className="fade-up fade-up-2">
          <div style={{ padding:'16px 20px',borderBottom:'1px solid var(--border)' }}>
            <span style={{ fontSize:'13px',fontWeight:600,color:'var(--text2)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Recent Activity</span>
          </div>
          {stats.recentExpenses.map((e,i) => (
            <div key={i} style={{ display:'flex',justifyContent:'space-between',alignItems:'center',padding:'13px 20px',borderBottom:i<stats.recentExpenses.length-1?'1px solid var(--border)':'none' }}>
              <div style={{ display:'flex',alignItems:'center',gap:'12px' }}>
                <div style={{ width:'34px',height:'34px',borderRadius:'var(--radius-sm)',background:'var(--surface2)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'16px',border:'1px solid var(--border)',flexShrink:0 }}>{CAT_ICON[e.category]||'🧾'}</div>
                <div>
                  <div style={{ fontSize:'14px',fontWeight:500 }}>{e.description}</div>
                  <div style={{ fontSize:'12px',color:'var(--text3)',marginTop:'1px' }}>{e.emoji} {e.group_name} · {e.paid_by_name}</div>
                </div>
              </div>
              <div style={{ fontSize:'15px',fontWeight:600,letterSpacing:'-0.02em' }}>₹{Number(e.amount).toFixed(2)}</div>
            </div>
          ))}
        </div>
      )}

      {/* Groups header */}
      <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'14px' }} className="fade-up fade-up-3">
        <h2 style={{ fontSize:'16px',fontWeight:600 }}>Groups</h2>
        <button onClick={() => setShowCreate(v=>!v)} style={{
          background: showCreate ? 'var(--surface2)' : 'var(--accent)',
          color: showCreate ? 'var(--text2)' : '#0a0a0a',
          border: showCreate ? '1px solid var(--border)' : 'none',
          borderRadius:'var(--radius-sm)', padding:'7px 14px', fontWeight:600, fontSize:'13px',
        }}>{showCreate ? 'Cancel' : '+ New Group'}</button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'20px',marginBottom:'16px' }} className="fade-up">
          <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px',marginBottom:'14px' }}>
            <div>
              <label style={lbl}>Name *</label>
              <input value={gName} onChange={e=>setGName(e.target.value)} placeholder="Goa Trip 2025" />
            </div>
            <div>
              <label style={lbl}>Description</label>
              <input value={gDesc} onChange={e=>setGDesc(e.target.value)} placeholder="Optional" />
            </div>
          </div>

          <div style={{ marginBottom:'16px' }}>
            <label style={lbl}>Icon</label>
            <div style={{ display:'flex',gap:'6px',flexWrap:'wrap' }}>
              {EMOJIS.map(em => (
                <button key={em} onClick={() => setGEmoji(em)} style={{ width:'38px',height:'38px',fontSize:'20px',borderRadius:'var(--radius-sm)',background:gEmoji===em?'var(--surface3)':'var(--surface2)',border:`1px solid ${gEmoji===em?'var(--border2)':'var(--border)'}` }}>{em}</button>
              ))}
            </div>
          </div>

          {friends.length > 0 && (
            <div style={{ marginBottom:'18px' }}>
              <label style={lbl}>Add Friends</label>
              <div style={{ display:'flex',gap:'6px',flexWrap:'wrap' }}>
                {friends.map(f => {
                  const sel = selFriends.includes(f.id);
                  return (
                    <button key={f.id} onClick={() => setSelFriends(p => sel?p.filter(x=>x!==f.id):[...p,f.id])} style={{ display:'flex',alignItems:'center',gap:'6px',padding:'5px 12px 5px 6px',borderRadius:'var(--radius-pill)',background:sel?'var(--accent-dim)':'var(--surface2)',border:`1px solid ${sel?'rgba(25,195,125,0.3)':'var(--border)'}`,color:sel?'var(--accent)':'var(--text2)',fontSize:'13px',fontWeight:sel?500:400 }}>
                      <Avatar name={f.name} color={f.avatarColor} size={22} />
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button onClick={handleCreate} disabled={!gName.trim()||creating} style={{ background:'var(--accent)',color:'#0a0a0a',border:'none',borderRadius:'var(--radius-sm)',padding:'9px 20px',fontWeight:600,fontSize:'14px',opacity:!gName.trim()?0.5:1 }}>
            {creating ? 'Creating…' : 'Create Group'}
          </button>
        </div>
      )}

      {/* Groups grid */}
      {loading ? (
        <div style={{ display:'flex',alignItems:'center',gap:'10px',padding:'32px 0',color:'var(--text3)' }}>
          <span className="spinner" /> Loading groups…
        </div>
      ) : groups.length === 0 && !showCreate ? (
        <div style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'48px',textAlign:'center',color:'var(--text3)' }} className="fade-up">
          <div style={{ fontSize:'32px',marginBottom:'12px' }}>💳</div>
          <p style={{ fontSize:'15px',color:'var(--text2)',fontWeight:500,marginBottom:'4px' }}>No groups yet</p>
          <p style={{ fontSize:'13px' }}>Create a group to start splitting expenses with friends.</p>
        </div>
      ) : (
        <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(270px,1fr))',gap:'12px' }}>
          {groups.map((g,i) => (
            <div key={g.id} onClick={() => onOpenGroup(g)} className={`fade-up fade-up-${(i%4)+1}`}
              style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'18px 20px',cursor:'pointer',transition:'border-color 0.15s,transform 0.15s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor='var(--border2)'; e.currentTarget.style.transform='translateY(-1px)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor='var(--border)';  e.currentTarget.style.transform='translateY(0)'; }}
            >
              <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:'14px' }}>
                <div style={{ width:'40px',height:'40px',borderRadius:'var(--radius-sm)',background:'var(--surface2)',border:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'20px' }}>{g.emoji||'💰'}</div>
                <button onClick={e => handleDelete(e, g.id)} style={{ background:'none',color:'var(--text3)',border:'none',fontSize:'16px',padding:'4px',borderRadius:'var(--radius-sm)',lineHeight:1 }}
                  onMouseEnter={e => { e.stopPropagation(); e.currentTarget.style.color='var(--danger)'; }}
                  onMouseLeave={e => e.currentTarget.style.color='var(--text3)'}
                >×</button>
              </div>
              <div style={{ fontSize:'15px',fontWeight:600,marginBottom:'3px',letterSpacing:'-0.01em' }}>{g.name}</div>
              {g.description && <div style={{ fontSize:'12px',color:'var(--text3)',marginBottom:'14px' }}>{g.description}</div>}
              <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',paddingTop:'14px',borderTop:'1px solid var(--border)',marginTop:g.description?0:'14px' }}>
                <span style={{ fontSize:'12px',color:'var(--text3)' }}>{g.member_count||0} members</span>
                <span style={{ fontSize:'15px',fontWeight:700,color:'var(--accent)',letterSpacing:'-0.02em' }}>₹{Number(g.total_spent||0).toFixed(0)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const lbl = { display:'block',fontSize:'12px',fontWeight:500,color:'var(--text2)',marginBottom:'6px' };
