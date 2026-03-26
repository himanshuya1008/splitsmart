import React, { useState } from 'react';
import { login, register } from '../utils/api';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { loginUser } = useAuth();
  const [mode,    setMode]    = useState('login');
  const [form,    setForm]    = useState({ name:'', email:'', password:'' });
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); setError(''); }

  async function handleSubmit() {
    if (mode === 'register' && !form.name.trim()) { setError('Name is required'); return; }
    if (!form.email.trim()) { setError('Email is required'); return; }
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true); setError('');
    try {
      const res = mode === 'login'
        ? await login({ email: form.email, password: form.password })
        : await register({ name: form.name, email: form.email, password: form.password });
      loginUser(res.data.token, res.data.user);
    } catch(e) {
      setError(e.response?.data?.error || 'Something went wrong. Please try again.');
    } finally { setLoading(false); }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex',
      background: 'var(--bg)',
    }}>
      {/* Left panel — branding */}
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        justifyContent: 'center', padding: '60px',
        background: 'var(--surface)',
        borderRight: '1px solid var(--border)',
        display: 'none',
      }} className="auth-left">
      </div>

      {/* Right panel — form */}
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '40px 24px',
        minHeight: '100vh',
        background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(25,195,125,0.06), transparent 60%)',
      }}>
        <div style={{ width: '100%', maxWidth: '380px' }}>

          {/* Logo mark */}
          <div style={{ marginBottom: '40px', textAlign: 'center' }} className="fade-up">
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: 'var(--accent)', display: 'inline-flex',
              alignItems: 'center', justifyContent: 'center',
              fontSize: '24px', marginBottom: '20px',
              boxShadow: '0 0 24px var(--accent-glow)',
            }}>⚡</div>
            <h1 style={{ fontSize: '24px', fontWeight: 700, letterSpacing: '-0.03em', marginBottom: '6px' }}>
              {mode === 'login' ? 'Welcome back' : 'Create account'}
            </h1>
            <p style={{ color: 'var(--text2)', fontSize: '14px' }}>
              {mode === 'login' ? 'Sign in to your SplitSmart account' : 'Start splitting expenses with friends'}
            </p>
          </div>

          {/* Form card */}
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '28px', boxShadow: 'var(--shadow-lg)' }} className="fade-up fade-up-1">

            {mode === 'register' && (
              <div style={{ marginBottom: '16px' }}>
                <label style={labelStyle}>Full Name</label>
                <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Ravi Sharma" onKeyDown={e => e.key === 'Enter' && handleSubmit()} autoFocus />
              </div>
            )}

            <div style={{ marginBottom: '16px' }}>
              <label style={labelStyle}>Email address</label>
              <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="you@example.com" onKeyDown={e => e.key === 'Enter' && handleSubmit()} autoFocus={mode === 'login'} />
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={labelStyle}>Password</label>
              <input type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder={mode === 'register' ? 'At least 6 characters' : '••••••••'} onKeyDown={e => e.key === 'Enter' && handleSubmit()} />
            </div>

            {error && (
              <div style={{ background: 'var(--danger-dim)', border: '1px solid rgba(229,83,61,0.25)', borderRadius: 'var(--radius-sm)', padding: '10px 14px', marginBottom: '16px', color: 'var(--danger)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>⚠</span> {error}
              </div>
            )}

            <button onClick={handleSubmit} disabled={loading} style={primaryBtn}>
              {loading
                ? <><span className="spinner" style={{ borderTopColor: '#0a0a0a', width: '14px', height: '14px' }} /> &nbsp;{mode === 'login' ? 'Signing in...' : 'Creating account...'}</>
                : mode === 'login' ? 'Sign in' : 'Create account'
              }
            </button>

            <div style={{ textAlign: 'center', marginTop: '20px', paddingTop: '20px', borderTop: '1px solid var(--border)' }}>
              <span style={{ color: 'var(--text3)', fontSize: '13px' }}>
                {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              </span>
              <button onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError(''); }} style={{ background: 'none', color: 'var(--accent)', fontSize: '13px', fontWeight: 600, padding: 0 }}>
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <p style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text3)', marginTop: '16px' }} className="fade-up fade-up-2">
              You'll receive a unique <span style={{ color: 'var(--accent)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>Friend ID</span> like <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text2)' }}>#AB1234</span> to share with friends.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const labelStyle = {
  display: 'block', fontSize: '13px', fontWeight: 500,
  color: 'var(--text2)', marginBottom: '6px',
};

const primaryBtn = {
  width: '100%', padding: '11px 20px',
  background: 'var(--accent)', color: '#0a0a0a',
  fontWeight: 600, fontSize: '14px',
  borderRadius: 'var(--radius-sm)', border: 'none',
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
  letterSpacing: '-0.01em',
};
