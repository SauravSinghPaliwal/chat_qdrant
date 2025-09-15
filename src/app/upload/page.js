'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import styles from '../../styles/Upload.module.css';
import { useRouter } from 'next/navigation';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'https://sauravsinghpaliwal-fastapi.hf.space';

function fmtKB(bytes) {
  if (bytes == null) return '';
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb.toLocaleString()} KB`;
}

export default function UploadPage() {
  const router = useRouter();
  const [files, setFiles] = useState([]); // [{file,id,size,name,status,progress,error}]
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const dzRef = useRef(null);

  // avoid browser navigating away on drop
  useEffect(() => {
    const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  function addFiles(list) {
    const next = [];
    for (const f of list) {
      next.push({
        file: f,
        id: `${f.name}-${f.size}-${f.lastModified}-${Math.random().toString(36).slice(2)}`,
        size: f.size,
        name: f.name,
        status: 'pending', // 'pending' | 'uploading' | 'success' | 'failed' | 'removed'
        progress: 0,
        error: null,
      });
    }
    setFiles((cur) => {
      // de-dup by name+size to keep list clean
      const map = new Map(cur.map((x) => [`${x.name}-${x.size}`, x]));
      for (const n of next) map.set(`${n.name}-${n.size}`, n);
      return Array.from(map.values());
    });
  }

  function onInputChange(e) {
    addFiles(Array.from(e.target.files || []));
    e.target.value = ''; // allow re-adding same file
  }

  function onDrop(e) {
    e.preventDefault();
    addFiles(Array.from(e.dataTransfer.files || []));
  }

  function removeOne(id) {
    setFiles((cur) => cur.filter((x) => x.id !== id));
  }

  const totalBytes = useMemo(() => files.reduce((s, f) => s + (f.size || 0), 0), [files]);

  async function uploadAll() {
    if (!files.length || busy) return;
    setBusy(true);
    setMsg('');

    // Build one FormData so FastAPI ingests all files into ONE collection
    const fd = new FormData();
    for (const f of files) fd.append('files', f.file);

    // mark rows as uploading
    setFiles((cur) => cur.map((x) => ({ ...x, status: 'uploading', progress: 0, error: null })));

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/upload`, true);

    // Per-request progress ⇒ approximate per-file progress
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable || totalBytes === 0) return;
      const loaded = Math.min(e.loaded, totalBytes);

      setFiles((cur) => {
        let bytesRemaining = loaded;
        let cumulative = 0;
        return cur.map((f) => {
          if (f.status !== 'uploading') return f;
          // distribute loaded bytes to each file in order
          const bytesForThis = Math.max(0, Math.min(f.size, bytesRemaining));
          const pct = Math.min(100, Math.round(((loaded - cumulative) / f.size) * 100));
          bytesRemaining = Math.max(0, bytesRemaining - f.size);
          cumulative += f.size;
          return { ...f, progress: isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0 };
        });
      });
    };

    xhr.onreadystatechange = () => {
      if (xhr.readyState !== 4) return;

      if (xhr.status >= 200 && xhr.status < 300) {
        let res = {};
        try { res = JSON.parse(xhr.responseText || '{}'); } catch {}

        // Map server results per filename for ✅/❌
        const resultMap = new Map();
        (res.results || []).forEach((r) => {
          resultMap.set(r.filename, { ok: !r.error, err: r.error || null });
        });

        setFiles((cur) =>
          cur.map((f) => {
            const server = resultMap.get(f.name);
            if (server) {
              return {
                ...f,
                status: server.ok ? 'success' : 'failed',
                progress: server.ok ? 100 : f.progress,
                error: server.err,
              };
            }
            // if server didn't mention it, assume success on whole-request success
            return { ...f, status: 'success', progress: 100 };
          })
        );

        const summary = `Uploaded ${res.succeeded || 0} • Failed ${res.failed || 0}` +
                        (res.collection_name ? ` • Collection: ${res.collection_name}` : '');
        setMsg(summary);

        // Go back to chat after a short pause
        setTimeout(() => router.push('/'), 1200);
      } else {
        const err = xhr.responseText || 'Upload failed';
        setMsg(err);
        setFiles((cur) => cur.map((f) => ({ ...f, status: 'failed' })));
        setBusy(false);
      }
    };

    xhr.onerror = () => {
      setMsg('Network error while uploading');
      setFiles((cur) => cur.map((f) => ({ ...f, status: 'failed' })));
      setBusy(false);
    };

    xhr.send(fd);
  }

  function retryFailed() {
    // Leave only failed/pending files and try again
    setFiles((cur) => cur.filter((f) => f.status === 'failed' || f.status === 'pending'));
    // trigger after state settles
    setTimeout(uploadAll, 0);
  }

  const canContinue = files.length > 0 && !busy;

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>Upload Document</div>

        {/* Dropzone */}
        <div
          ref={dzRef}
          className={styles.dropzone}
          onDragOver={(e) => { e.preventDefault(); dzRef.current.classList.add(styles.dropzoneHover); }}
          onDragLeave={() => dzRef.current?.classList.remove(styles.dropzoneHover)}
          onDrop={(e) => { dzRef.current?.classList.remove(styles.dropzoneHover); onDrop(e); }}
        >
          <label className={styles.dzLabel}>
            <input
              type="file"
              multiple
              onChange={onInputChange}
              accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.csv,.xlsx,.xls,image/*"
              style={{ display: 'none' }}
            />
            <div className={styles.dzIcon}>📄</div>
            <div className={styles.dzTitle}><u>Click to upload</u> or Drag & Drop</div>
            <div className={styles.dzSub}>Supported: PDF, DOCX, PPTX, CSV, XLS/XLSX, TXT, Images · Max ~25 MB each</div>
          </label>
        </div>

        {/* File list */}
        <div className={styles.list}>
          {files.map((f) => (
            <div key={f.id} className={styles.row}>
              <div className={styles.rowLeft}>
                <div className={styles.fileIcon}>🗎</div>
                <div className={styles.meta}>
                  <div className={styles.name} title={f.name}>{f.name}</div>
                  <div className={styles.size}>
                    {f.status === 'failed'
                      ? <span className={styles.errText}>Upload Failed</span>
                      : fmtKB(f.size)}
                  </div>

                  {/* show progress if uploading */}
                  {f.status === 'uploading' && (
                    <div className={styles.progressWrap}>
                      <div className={styles.progressBar}>
                        <div className={styles.progressFill} style={{ width: `${f.progress || 0}%` }} />
                      </div>
                    </div>
                  )}

                  {/* success badge */}
                  {f.status === 'success' && (
                    <div className={styles.okText}>Uploaded</div>
                  )}

                  {/* failed details */}
                  {f.status === 'failed' && f.error && (
                    <div className={styles.failDetail} title={f.error}>{f.error}</div>
                  )}
                </div>
              </div>

              <div className={styles.rowActions}>
                {f.status === 'failed' && (
                  <button className={styles.iconBtn} title="Retry all failed" onClick={retryFailed}>↻</button>
                )}
                <button className={styles.iconBtn} title="Remove" onClick={() => removeOne(f.id)}>🗑️</button>
              </div>
            </div>
          ))}

          {files.length === 0 && (
            <div className={styles.empty}>No files added yet.</div>
          )}
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <button
            className={styles.btnGhost}
            disabled={busy}
            onClick={() => router.push('/')}
          >
            Cancel
          </button>
          <button
            className={styles.btnPrimary}
            disabled={!canContinue}
            onClick={uploadAll}
          >
            {busy ? 'Uploading…' : 'Continue'}
          </button>
        </div>

        {msg && <div className={styles.message}>{msg}</div>}
      </div>
    </div>
  );
}