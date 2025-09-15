import { useEffect } from 'react';
import { Worker, Viewer } from '@react-pdf-viewer/core';
import { searchPlugin } from '@react-pdf-viewer/search';

import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/search/lib/styles/index.css';

import styles from '../styles/PDF.module.css';

export default function PDFPanel({ fileUrl: url, filename, initialPage = 1, terms = [], onClose }) {
  const search = searchPlugin();
  const { highlight } = search;
  const pdfOk = /\.pdf$/i.test(filename || url || '');

  useEffect(() => {
    if (!url || !pdfOk || terms.length === 0) return;
    const t = setTimeout(async () => {
      for (const term of terms) {
        try { await highlight(term, { matchCase: false }); } catch {}
      }
    }, 300);
    return () => clearTimeout(t);
  }, [url, terms, pdfOk, highlight]);

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <span className={styles.crumb}>{filename || 'Document'}</span>
        <button className={styles.iconBtn} onClick={onClose}>✕</button>
      </div>

      {!url ? (
        <div className={styles.centerEmpty}>Open a source chip from the chat.</div>
      ) : !pdfOk ? (
        <div className={styles.centerEmpty}>No preview available</div>
      ) : (
        <div className={styles.viewer}>
          <Worker workerUrl="https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js">
            <Viewer
              fileUrl={url}
              plugins={[search]}
              initialPage={(initialPage || 1) - 1}
            />
          </Worker>
        </div>
      )}
    </div>
  );
}