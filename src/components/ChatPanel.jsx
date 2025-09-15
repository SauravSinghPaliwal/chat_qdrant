'use client';

import { useEffect, useRef, useState } from 'react';
import { chat } from '../lib/api';
import styles from '../styles/Chat.module.css';
import clsx from 'clsx';

function loadHistory(collection) {
  if (!collection) return [];
  try { return JSON.parse(localStorage.getItem(`hist:${collection}`) || '[]'); } catch { return []; }
}
function saveHistory(collection, msgs) {
  if (!collection) return;
  try { localStorage.setItem(`hist:${collection}`, JSON.stringify(msgs)); } catch {}
}

export default function ChatPanel({ activeCollection, onOpenSource }) {
  const [messages, setMessages] = useState([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => { setMessages(loadHistory(activeCollection)); }, [activeCollection]);

  // ✅ Auto-scroll to bottom after each render when messages change
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  function push(role, content, extra = {}) {
    setMessages((m) => {
      const next = [...m, { role, content, timestamp: Date.now(), ...extra }];
      saveHistory(activeCollection, next);
      return next;
    });
  }

  async function ask() {
    if (!activeCollection) { alert('Select a collection from the left sidebar.'); return; }
    if (!q.trim()) return;
    const text = q.trim();
    setQ('');
    push('user', text);
    setBusy(true);
    try {
      const res = await chat(activeCollection, text);
      push('assistant', res.response, { sources: res.sources || [] });
    } catch (e) {
      push('assistant', `Error: ${e}`);
    } finally {
      setBusy(false);
    }
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div className={styles.title}>AI Chat</div>
      </div>

      <div ref={scrollRef} className={clsx(styles.body)}>
        {(!activeCollection || messages.length === 0) ? (
          <div className={styles.emptyState}>Talk to your documents</div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={clsx(styles.msg, m.role === 'user' ? styles.user : styles.assistant)}>
              <div className={styles.bubble}>
                <div className={styles.content}>{m.content}</div>
                {m.role === 'assistant' && m.sources?.length > 0 && (
                  <div className={styles.sources}>
                    {m.sources.map((s, k) => (
                      <button
                        key={k}
                        className={styles.sourceChip}
                        title={`${s.filename || 'file'} • p.${s.page || 1}`}
                        onClick={() => onOpenSource(s)}
                      >
                        {(s.filename || 'file').slice(0, 36)}{s.page ? ` · p${s.page}` : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className={styles.footer}>
        <div className={styles.inputWrap}>
          <textarea
            className={styles.input}
            placeholder={activeCollection ? 'Write message…' : 'Select a collection in the sidebar'}
            rows={1}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={handleKey}
            disabled={busy}
          />
          <button className={styles.send} onClick={ask} disabled={busy || !q.trim()}>
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}