import React, { useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { updateProfile } from '../utils/api';

export default function QrUploadPage({ onBack }) {
  const { user, setUser } = useAuth();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(user.qrImage || '');
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');

  const handleFileChange = useCallback((e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setFile(selectedFile);
        setPreview(e.target.result);
      };
      reader.readAsDataURL(selectedFile);
    }
  }, []);

  const handleUpload = useCallback(async () => {
    if (!file) {
      setMessage('Please select a QR image');
      return;
    }
    
    // Validate preview size (base64 encoded)
    if (preview.length > 500 * 1024) {
      setMessage('❌ Image too large. Maximum size is 500KB.');
      return;
    }
    
    setUploading(true);
    try {
      console.log('[Upload QR]', {
        fileName: file.name,
        fileSize: file.size,
        base64Size: preview.length
      });
      
      const res = await updateProfile({ qrImage: preview });
      setUser(res.data);
      setMessage('✅ QR uploaded successfully!');
      setTimeout(() => {
        setMessage('');
        onBack();
      }, 1500);
    } catch (err) {
      const errorMsg = err.response?.data?.error || err.message || 'Try again';
      console.error('[Upload Error]:', errorMsg);
      setMessage('❌ Upload failed: ' + errorMsg);
    } finally {
      setUploading(false);
    }
  }, [file, preview, user, setUser, onBack]);

  return (
    <div style={{ maxWidth: '500px', margin: '0 auto', padding: '40px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
        <button onClick={onBack} style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text2)', borderRadius: 'var(--radius-sm)', padding: '8px 16px', fontSize: '13px' }}>← Back</button>
        <h1 style={{ fontSize: '20px', fontWeight: 700 }}>Upload Payment QR</h1>
      </div>

      {preview ? (
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div style={{ 
            width: '200px', height: '200px', 
            borderRadius: 'var(--radius-lg)', 
            border: '2px dashed var(--border)', 
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px',
            background: `url(${preview}) center/contain no-repeat`
          }} />
          <p style={{ color: 'var(--text2)', fontSize: '13px' }}>Current QR</p>
        </div>
      ) : (
        <div style={{ 
          border: '2px dashed var(--border)', 
          borderRadius: 'var(--radius-lg)', 
          padding: '60px 20px', 
          textAlign: 'center', 
          background: 'var(--surface2)',
          marginBottom: '28px'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>📱</div>
          <p style={{ color: 'var(--text2)', fontWeight: 500, marginBottom: '8px' }}>Upload your UPI QR code</p>
          <p style={{ color: 'var(--text3)', fontSize: '13px' }}>Friends will scan this to pay you instantly</p>
        </div>
      )}

      <input 
        type="file" 
        accept="image/*" 
        onChange={handleFileChange}
        style={{ display: 'none' }}
        id="qr-upload"
        ref={(input) => { if (input) input.value = ''; }}
      />
      <label htmlFor="qr-upload" style={{ 
        display: 'block', 
        background: 'var(--accent)', color: '#0a0a0a', 
        borderRadius: 'var(--radius-sm)', padding: '12px 24px', 
        textAlign: 'center', fontWeight: 600, fontSize: '14px', 
        cursor: 'pointer', border: 'none',
        marginBottom: '20px'
      }}>
        {preview ? 'Change QR' : 'Choose QR Image'}
      </label>

      <div style={{ textAlign: 'center' }}>
        <button 
          onClick={handleUpload} 
          disabled={!file || uploading}
          style={{ 
            background: 'var(--accent)', color: '#0a0a0a', 
            border: 'none', borderRadius: 'var(--radius-sm)', 
            padding: '12px 32px', fontWeight: 600, fontSize: '14px',
            opacity: (!file || uploading) ? 0.6 : 1,
            cursor: (!file || uploading) ? 'not-allowed' : 'pointer'
          }}
        >
          {uploading ? 'Uploading...' : 'Save QR'}
        </button>
      </div>

      {message && (
        <div style={{ 
          marginTop: '20px', padding: '12px 16px', 
          background: message.startsWith('✅') ? 'rgba(25,195,125,0.1)' : 'rgba(239,68,68,0.1)',
          border: `1px solid ${message.startsWith('✅') ? 'rgba(25,195,125,0.3)' : 'rgba(239,68,68,0.3)'}`,
          borderRadius: 'var(--radius)', 
          color: message.startsWith('✅') ? 'var(--accent)' : 'var(--danger)',
          fontSize: '13px', fontWeight: 500
        }}>
          {message}
        </div>
      )}

      <div style={{ marginTop: '32px', padding: '16px', background: 'var(--surface2)', borderRadius: 'var(--radius)', textAlign: 'center' }}>
        <p style={{ fontSize: '12px', color: 'var(--text3)', margin: 0 }}>
          💡 Tip: Use your UPI QR code from PhonePe/GPay/Paytm. PNG/JPG up to 2MB.
        </p>
      </div>
    </div>
  );
}

