import React, { useState, useEffect } from 'react';
import { getFriends, addFriend, removeFriend } from '../utils/api';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

function Avatar({ name='?', color='#19c37d', size=36 }) {
  return (
    <div style={{ width:size,height:size,borderRadius:'50%',background:color,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:Math.floor(size*0.4),color:'#0a0a0a',flexShrink:0 }}>
      {name[0].toUpperCase()}
    </div>
  );
}

export default function FriendsPage() {
  const { user } = useAuth();
  const [friends,    setFriends]    = useState([]);
  const [code,       setCode]       = useState('');
  const [preview,    setPreview]    = useState(null);
  const [searching,  setSearching]  = useState(false);
  const [adding,     setAdding]     = useState(false);
  const [msg,        setMsg]        = useState({ type:'', text:'' });

  useEffect(() => {
    getFriends().then(r => setFriends(Array.isArray(r.data)?r.data:[])).catch(()=>{});
  }, []);

  useEffect(() => {
    setPreview(null); setMsg({type:'',text:''});
    if (code.length < 4) return;
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await api.get(`/friends/search/${code.trim().toUpperCase()}`);
        setPreview(r.data);
      } catch(e) {
        if (code.length >= 6) setMsg({ type:'error', text: e.response?.data?.error || 'No user found' });
      } finally { setSearching(false); }
    }, 500);
    return () => clearTimeout(t);
  }, [code]);

  async function handleAdd() {
    if (!preview || preview.alreadyFriend) return;
    setAdding(true);
    try {
      const r = await addFriend(code.trim().toUpperCase());
      setFriends(f => [...f, r.data]);
      setCode(''); setPreview(null);
      setMsg({ type:'success', text:`${r.data.name} added as friend` });
    } catch(e) { setMsg({ type:'error', text: e.response?.data?.error || 'Failed to add friend' }); }
    finally { setAdding(false); }
  }

  async function handleRemove(id, name) {
    if (!window.confirm(`Remove ${name} from friends?`)) return;
    await removeFriend(id);
    setFriends(f => f.filter(x => x.id !== id));
  }

  const sectionCard = { background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',overflow:'hidden' };

  return (
    <div>
      <div className="page-header fade-up">
        <h1 className="page-title">Friends</h1>
        <p className="page-sub">Connect with friends using their Friend ID.</p>
      </div>

      {/* Your ID */}
      <div style={{ ...sectionCard, marginBottom:'20px', background:'var(--surface)' }} className="fade-up fade-up-1">
        <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--border)' }}>
          <span style={{ fontSize:'12px',fontWeight:600,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Your Friend ID</span>
        </div>
        <div style={{ padding:'16px 20px',display:'flex',alignItems:'center',gap:'14px' }}>
          <Avatar name={user.name} color={user.avatarColor} size={44} />
          <div style={{ flex:1 }}>
            <div style={{ fontWeight:600,fontSize:'15px',marginBottom:'3px' }}>{user.name}</div>
            <div style={{ fontFamily:'var(--font-mono)',fontWeight:600,fontSize:'20px',color:'var(--accent)',letterSpacing:'0.04em' }}>#{user.friendId}</div>
          </div>
          <button onClick={() => { navigator.clipboard.writeText(user.friendId); setMsg({type:'success',text:'Copied to clipboard'}); }} style={{ background:'var(--surface2)',color:'var(--text2)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',padding:'7px 14px',fontSize:'13px',fontWeight:500 }}>
            Copy ID
          </button>
        </div>
      </div>

      {/* Add friend */}
      <div style={{ ...sectionCard, marginBottom:'24px' }} className="fade-up fade-up-2">
        <div style={{ padding:'16px 20px',borderBottom:'1px solid var(--border)' }}>
          <span style={{ fontSize:'12px',fontWeight:600,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Add Friend</span>
        </div>
        <div style={{ padding:'16px 20px' }}>
          <div style={{ display:'flex',gap:'10px',marginBottom:'14px' }}>
            <div style={{ position:'relative',flex:1 }}>
              <input
                value={code}
                onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))}
                onKeyDown={e => e.key==='Enter' && handleAdd()}
                placeholder="Enter Friend ID  e.g. AB1234"
                maxLength={8}
                style={{ fontFamily:'var(--font-mono)',fontWeight:600,letterSpacing:'0.08em',fontSize:'16px', paddingRight:searching?'42px':'14px' }}
              />
              {searching && <span className="spinner" style={{ position:'absolute',right:'12px',top:'50%',transform:'translateY(-50%)' }} />}
            </div>
            <button onClick={handleAdd} disabled={!preview||preview.alreadyFriend||adding} style={{
              background: preview&&!preview.alreadyFriend ? 'var(--accent)' : 'var(--surface2)',
              color: preview&&!preview.alreadyFriend ? '#0a0a0a' : 'var(--text3)',
              border: `1px solid ${preview&&!preview.alreadyFriend?'var(--accent)':'var(--border)'}`,
              borderRadius:'var(--radius-sm)',padding:'10px 20px',fontWeight:600,fontSize:'14px',whiteSpace:'nowrap',
            }}>
              {adding ? <span className="spinner" style={{ borderTopColor:'#0a0a0a' }} /> : 'Add Friend'}
            </button>
          </div>

          {/* Preview */}
          {preview && (
            <div style={{ display:'flex',alignItems:'center',gap:'12px',padding:'12px 16px',background: preview.alreadyFriend?'var(--surface2)':'var(--accent-dim)',border:`1px solid ${preview.alreadyFriend?'var(--border)':'rgba(25,195,125,0.2)'}`,borderRadius:'var(--radius-sm)',animation:'fadeIn 0.2s ease' }}>
              <Avatar name={preview.name} color={preview.avatarColor} size={36} />
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600,fontSize:'14px' }}>{preview.name}</div>
                <div style={{ fontSize:'12px',color:'var(--text3)',fontFamily:'var(--font-mono)' }}>#{preview.friendId}</div>
              </div>
              <span style={{ fontSize:'12px',fontWeight:600,color:preview.alreadyFriend?'var(--text3)':'var(--accent)',padding:'3px 10px',background:preview.alreadyFriend?'var(--surface3)':'var(--accent-dim)',borderRadius:'var(--radius-pill)',border:`1px solid ${preview.alreadyFriend?'var(--border)':'rgba(25,195,125,0.25)'}` }}>
                {preview.alreadyFriend ? 'Already friends' : 'Found ✓'}
              </span>
            </div>
          )}

          {msg.text && (
            <div style={{ marginTop:'12px',padding:'9px 14px',borderRadius:'var(--radius-sm)',fontSize:'13px',background:msg.type==='success'?'var(--accent-dim)':'var(--danger-dim)',border:`1px solid ${msg.type==='success'?'rgba(25,195,125,0.2)':'rgba(229,83,61,0.2)'}`,color:msg.type==='success'?'var(--accent)':'var(--danger)' }}>
              {msg.text}
            </div>
          )}
        </div>
      </div>

      {/* Friends list */}
      <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'12px' }} className="fade-up fade-up-3">
        <h2 style={{ fontSize:'13px',fontWeight:600,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Friends · {friends.length}</h2>
      </div>

      {friends.length === 0 ? (
        <div style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'48px',textAlign:'center',color:'var(--text3)' }} className="fade-up">
          <div style={{ fontSize:'32px',marginBottom:'12px' }}>👥</div>
          <p style={{ color:'var(--text2)',fontWeight:500,marginBottom:'4px' }}>No friends yet</p>
          <p style={{ fontSize:'13px' }}>Share your ID <span style={{ fontFamily:'var(--font-mono)',color:'var(--accent)' }}>#{user.friendId}</span> or enter a friend's ID above.</p>
        </div>
      ) : (
        <div style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',overflow:'hidden' }} className="fade-up">
          {friends.map((f,i) => (
            <div key={f.id} style={{ display:'flex',alignItems:'center',gap:'14px',padding:'13px 20px',borderBottom:i<friends.length-1?'1px solid var(--border)':'none',transition:'background 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.background='var(--surface2)'}
              onMouseLeave={e => e.currentTarget.style.background='transparent'}
            >
              <Avatar name={f.name} color={f.avatarColor} size={36} />
              <div style={{ flex:1,minWidth:0 }}>
                <div style={{ fontWeight:500,fontSize:'14px' }}>{f.name}</div>
                <div style={{ fontSize:'12px',color:'var(--text3)',fontFamily:'var(--font-mono)' }}>#{f.friendId}</div>
              </div>
              <button onClick={() => handleRemove(f.id,f.name)} style={{ background:'none',color:'var(--text3)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',padding:'5px 12px',fontSize:'12px',flexShrink:0 }}
                onMouseEnter={e => { e.currentTarget.style.color='var(--danger)'; e.currentTarget.style.borderColor='var(--danger)'; }}
                onMouseLeave={e => { e.currentTarget.style.color='var(--text3)'; e.currentTarget.style.borderColor='var(--border)'; }}
              >Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
