import React, { useState, useEffect } from 'react';
import { getGroups, createGroup, deleteGroup } from '../utils/api';

const s = {
  heading: { fontFamily: 'var(--font-heading)', fontSize: '32px', fontWeight: 800, marginBottom: '8px', color: 'var(--text)' },
  sub: { color: 'var(--muted)', fontSize: '14px', marginBottom: '32px' },
  card: {
    background: 'var(--surface)',
    border: '1.5px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '28px',
    marginBottom: '20px',
  },
  formTitle: { fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '18px', marginBottom: '16px' },
  row: { display: 'flex', gap: '10px', marginBottom: '12px' },
  btn: {
    background: 'var(--accent)',
    color: '#0d0f14',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 20px',
    fontWeight: 600,
    fontSize: '14px',
    whiteSpace: 'nowrap',
  },
  btnDanger: {
    background: 'transparent',
    color: 'var(--danger)',
    border: '1px solid var(--danger)',
    borderRadius: '8px',
    padding: '6px 12px',
    fontSize: '12px',
  },
  btnSecondary: {
    background: 'var(--surface2)',
    color: 'var(--muted)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    padding: '4px 10px',
    fontSize: '12px',
  },
  groupCard: {
    background: 'var(--surface)',
    border: '1.5px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '20px 24px',
    marginBottom: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    cursor: 'pointer',
    transition: 'border-color 0.2s, transform 0.15s',
  },
  tag: {
    background: 'var(--surface2)',
    color: 'var(--accent)',
    border: '1px solid var(--border)',
    borderRadius: '20px',
    padding: '2px 10px',
    fontSize: '11px',
    fontWeight: 600,
  },
  memberChip: {
    display: 'inline-block',
    background: 'var(--surface2)',
    color: 'var(--muted)',
    border: '1px solid var(--border)',
    borderRadius: '4px',
    padding: '2px 8px',
    fontSize: '11px',
    marginRight: '4px',
  },
  removeChip: {
    background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', marginLeft: '2px', fontSize: '12px'
  }
};

export default function GroupList({ onSelectGroup }) {
  const [groups, setGroups] = useState([]);
  const [groupName, setGroupName] = useState('');
  const [memberInput, setMemberInput] = useState('');
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    loadGroups();
  }, []);

  async function loadGroups() {
    try {
      const res = await getGroups();
      setGroups(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function addMember() {
    const name = memberInput.trim();
    if (name && !members.includes(name)) {
      setMembers([...members, name]);
      setMemberInput('');
    }
  }

  async function handleCreate() {
    if (!groupName.trim() || members.length < 2) return;
    setCreating(true);
    try {
      await createGroup({ name: groupName.trim(), memberNames: members });
      setGroupName('');
      setMembers([]);
      loadGroups();
    } catch (e) {
      alert('Error creating group');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(e, id) {
    e.stopPropagation();
    if (!window.confirm('Delete this group?')) return;
    await deleteGroup(id);
    setGroups(groups.filter(g => g.id !== id));
  }

  return (
    <div>
      <h1 style={s.heading}>Your Groups</h1>
      <p style={s.sub}>Create a group, add members, and start splitting expenses smartly.</p>

      {/* Create Group Form */}
      <div style={s.card}>
        <div style={s.formTitle}>➕ Create New Group</div>
        <div style={s.row}>
          <input
            value={groupName}
            onChange={e => setGroupName(e.target.value)}
            placeholder="Group name (e.g. Goa Trip 2025)"
          />
        </div>
        <div style={s.row}>
          <input
            value={memberInput}
            onChange={e => setMemberInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addMember()}
            placeholder="Add member name and press Enter"
          />
          <button style={s.btn} onClick={addMember}>Add</button>
        </div>
        {members.length > 0 && (
          <div style={{ marginBottom: '16px' }}>
            {members.map(m => (
              <span key={m} style={s.memberChip}>
                {m}
                <button style={s.removeChip} onClick={() => setMembers(members.filter(x => x !== m))}>✕</button>
              </span>
            ))}
          </div>
        )}
        <button
          style={{ ...s.btn, opacity: (!groupName.trim() || members.length < 2) ? 0.5 : 1 }}
          onClick={handleCreate}
          disabled={!groupName.trim() || members.length < 2 || creating}
        >
          {creating ? 'Creating...' : '🚀 Create Group'}
        </button>
        {members.length < 2 && members.length > 0 && (
          <p style={{ color: 'var(--warning)', fontSize: '12px', marginTop: '8px' }}>Add at least 2 members</p>
        )}
      </div>

      {/* Group List */}
      {loading ? (
        <p style={{ color: 'var(--muted)' }}>Loading groups...</p>
      ) : groups.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--muted)' }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>🪙</div>
          <p>No groups yet. Create one above!</p>
        </div>
      ) : (
        groups.map(group => (
          <div
            key={group.id}
            style={s.groupCard}
            onClick={() => onSelectGroup(group)}
            onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
            onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
          >
            <div>
              <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '17px', marginBottom: '4px' }}>
                {group.name}
              </div>
              <div style={{ color: 'var(--muted)', fontSize: '12px' }}>
                {new Date(group.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span style={s.tag}>Open →</span>
              <button style={s.btnDanger} onClick={e => handleDelete(e, group.id)}>Delete</button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
