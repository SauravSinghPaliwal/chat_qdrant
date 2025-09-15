'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from '../styles/Sidebar.module.css';
import { listCollections, deleteCollection } from '../lib/api';
import clsx from 'clsx';

export default function Sidebar({ activeCollection, onSelectCollection }) {
  const [collections, setCollections] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function refresh() {
    setError('');
    try {
      const data = await listCollections();
      setCollections(data.collections || []);
    } catch (e) {
      setError(e.message || 'Failed to list collections');
      setCollections([]);
    }
  }
  useEffect(() => { refresh(); }, []);

  async function onDelete(name) {
    if (!confirm(`Delete collection "${name}"?`)) return;
    setBusy(true);
    try {
      await deleteCollection(name);
      await refresh();
      if (name === activeCollection) onSelectCollection(null);
    } catch (e) {
      alert(e.message || 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.top}>
        <div className={styles.title}>History</div>
        <Link href="/upload" className={styles.upload}>Upload</Link>
      </div>

      {/* Removed search row */}

      {error ? (
        <div className={styles.errorBox}>
          <div className={styles.errorTitle}>Can’t reach backend</div>
          <div className={styles.errorMsg}>{error}</div>
          <button className={styles.retry} onClick={refresh}>Retry</button>
        </div>
      ) : (
        <div className={clsx(styles.list, 'scrollY')}>
          {collections.length === 0 && (
            <div className={styles.empty}>No collections yet</div>
          )}
          {collections.map((name) => (
            <div className={styles.row} key={name}>
              <button
                className={clsx(styles.item, name === activeCollection && styles.active)}
                onClick={() => onSelectCollection(name)}
                title={name}
                disabled={busy}
              >
                <span className={styles.dot} />
                <span className={styles.label}>{name}</span>
              </button>
              <button
                className={styles.trash}
                onClick={() => onDelete(name)}
                title="Delete"
                disabled={busy}
              >
                🗑️
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        className={styles.clear}
        onClick={() => {
          localStorage.clear();
          alert('Local chat history cleared. Collections remain on server.');
        }}
      >
        Clear History
      </button>
    </div>
  );
}