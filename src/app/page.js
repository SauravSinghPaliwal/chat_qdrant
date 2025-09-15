'use client';

import { useEffect, useMemo, useState } from 'react';
import Sidebar from '../components/Sidebar';
import ChatPanel from '../components/ChatPanel';
import PDFPanel from '../components/PDFPanel';
import styles from '../styles/Home.module.css';

export default function Home() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeCollection, setActiveCollection] = useState(null);

  const [pdfView, setPdfView] = useState(null); // { url, page, terms, filename }
  const [pdfOpen, setPdfOpen] = useState(false);

  // Auto-close preview when no source
  useEffect(() => {
    if (!pdfView) setPdfOpen(false);
  }, [pdfView]);

  // Choose 2-col or 3-col canvas for correct alignment
  const canvasClass = useMemo(
    () => (pdfOpen && pdfView ? styles.canvas3 : styles.canvas2),
    [pdfOpen, pdfView]
  );

  return (
    <div className={canvasClass}>
      {/* Sidebar (collapsible) */}
      <aside className={sidebarOpen ? styles.sidebar : styles.sidebarCollapsed}>
        <Sidebar
          activeCollection={activeCollection}
          onSelectCollection={setActiveCollection}
        />
      </aside>

      {/* Sidebar toggle */}
      <button
        className={styles.sidebarToggle}
        aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        onClick={() => setSidebarOpen((s) => !s)}
      >
        {sidebarOpen ? '◀' : '▶'}
      </button>

      {/* Chat (center) */}
      <main className={styles.center}>
        <ChatPanel
          activeCollection={activeCollection}
          onOpenSource={(src) => {
            const terms =
              (src?.snippet || '')
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 8) || [];
            setPdfView({
              url: src.fileUrl,
              page: src.page || 1,
              terms,
              filename: src.filename || '',
            });
            setPdfOpen(true);
          }}
        />
      </main>

      {/* PDF (right) — render ONLY when open to avoid extra column space */}
      {pdfOpen && pdfView && (
        <section className={styles.viewer}>
          <PDFPanel
            fileUrl={pdfView.url}
            filename={pdfView.filename}
            initialPage={pdfView.page}
            terms={pdfView.terms || []}
            onClose={() => setPdfOpen(false)}
          />
          <button
            className={styles.viewerToggle}
            aria-label="Hide preview"
            onClick={() => setPdfOpen(false)}
          >
            ▶
          </button>
        </section>
      )}

      {/* If closed, show the arrow floating at the far right so users can reopen */}
      {!pdfOpen && (
        <button
          className={styles.viewerToggleClosed}
          aria-label="Show preview"
          onClick={() => pdfView && setPdfOpen(true)}
          title={pdfView ? 'Show preview' : 'Open a source from the chat first'}
        >
          ◀
        </button>
      )}
    </div>
  );
}