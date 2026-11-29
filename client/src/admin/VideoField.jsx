import { useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { useAdminAuth } from './auth.jsx';
import { Input } from '../components/ui/input.jsx';
import { Button } from '../components/ui/button.jsx';
import { AlertCircle } from '../components/ui/icons.jsx';

const MAX_MB = 100; // Cloudinary free-plan limit per video
const ALLOWED = ['video/mp4', 'video/webm'];

const UpIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="17 8 12 3 7 8"/>
    <line x1="12" y1="3" x2="12" y2="15"/>
  </svg>
);

function postWithProgress(url, data, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading'));
    xhr.onload = () => {
      let json = {};
      try { json = JSON.parse(xhr.responseText); } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(json);
      else reject(new Error(json.error?.message || 'Upload failed'));
    };
    xhr.send(data);
  });
}

export default function VideoField({ value, onChange, label }) {
  const { token } = useAdminAuth();
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);
  const uploading = progress !== null;

  async function uploadFile(file) {
    if (!file) return;
    setError('');
    if (!ALLOWED.includes(file.type)) {
      setError('Please choose an MP4 or WebM video.');
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`That video is ${(file.size / 1048576).toFixed(0)} MB. Keep it under ${MAX_MB} MB (compress it or trim it shorter).`);
      return;
    }
    setProgress(0);
    try {
      const sign = await api('/api/admin/uploads/sign', { method: 'POST', token, body: {} });
      const data = new FormData();
      data.append('file', file);
      data.append('api_key', sign.apiKey);
      data.append('timestamp', sign.timestamp);
      data.append('signature', sign.signature);
      data.append('folder', sign.folder);
      const json = await postWithProgress(
        `https://api.cloudinary.com/v1_1/${sign.cloudName}/video/upload`,
        data,
        setProgress
      );
      onChange(json.secure_url);
    } catch (err) {
      setError(err.message || 'Upload error');
    } finally {
      setProgress(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      {value ? (
        <div style={{ position: 'relative', display: 'inline-block', maxWidth: 260 }}>
          <video
            src={value}
            controls
            muted
            preload="metadata"
            style={{ width: '100%', maxHeight: 280, borderRadius: 8, border: '1px solid hsl(214.3 31.8% 91.4%)', display: 'block', background: '#000' }}
          />
          <button
            type="button"
            onClick={() => onChange('')}
            title="Remove video"
            style={{
              position: 'absolute', top: 6, right: 6,
              background: 'rgba(0,0,0,0.65)', color: '#fff', border: 'none',
              borderRadius: 6, padding: '3px 8px', cursor: 'pointer',
              fontSize: '0.75rem', fontWeight: 700, lineHeight: 1.5,
            }}
          >✕ Remove</button>
        </div>
      ) : (
        <div
          onClick={() => !uploading && fileRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); uploadFile(e.dataTransfer.files?.[0]); }}
          style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            gap: '0.5rem', padding: '1.75rem 1rem',
            border: `2px dashed ${dragOver ? 'hsl(221.2 83.2% 53.3%)' : 'hsl(214.3 31.8% 82%)'}`,
            borderRadius: 8, cursor: uploading ? 'default' : 'pointer',
            background: dragOver ? 'hsl(213 100% 97%)' : 'hsl(210 40% 98%)',
            transition: 'all 0.15s', textAlign: 'center',
          }}
        >
          <UpIcon />
          <p style={{ fontSize: '0.825rem', color: 'hsl(215.4 16.3% 46.9%)', margin: 0 }}>
            {uploading ? `Uploading… ${progress}%` : 'Drag & drop or click to upload a video'}
          </p>
          <p style={{ fontSize: '0.75rem', color: 'hsl(215.4 16.3% 65%)', margin: 0 }}>MP4 or WebM, up to {MAX_MB} MB. Vertical (9:16) works best for the reel.</p>
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
        <Input
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://… paste a video link or click Upload"
          style={{ flex: 1, fontSize: '0.8rem' }}
        />
        <Button
          type="button" variant="outline" size="sm"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          style={{ flexShrink: 0, gap: 6 }}
        >
          {uploading ? `${progress}%` : <><UpIcon /> Upload</>}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="video/mp4,video/webm"
          aria-label={label}
          onChange={(e) => uploadFile(e.target.files?.[0])}
          style={{ display: 'none' }}
        />
      </div>

      {error && (
        <div className="sh-alert sh-alert-error" style={{ padding: '0.5rem 0.75rem' }}>
          <AlertCircle size={14} /><span style={{ fontSize: '0.8rem' }}>{error}</span>
        </div>
      )}
    </div>
  );
}
