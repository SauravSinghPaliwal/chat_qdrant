// src/lib/api.js
export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/+$/, '') || 'https://sauravsinghpaliwal-fastapi.hf.space';

function assertBrowserHttpsMixedContent() {
  if (typeof window === 'undefined') return;
  const pageIsHttps = window.location.protocol === 'https:';
  const apiIsHttp = /^http:\/\//i.test(API_BASE);
  if (pageIsHttps && apiIsHttp) {
    console.warn(
      `[api] Mixed content: app is HTTPS but API is HTTP (${API_BASE}). Browser will block requests.`
    );
  }
}

async function safeFetch(url, opts) {
  assertBrowserHttpsMixedContent();
  let res;
  try {
    res = await fetch(url, { cache: 'no-store', ...opts });
  } catch (e) {
    throw new Error(`Network error contacting ${url}: ${e?.message || e}`);
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} on ${url}${text ? ` → ${text}` : ''}`);
  }
  return res;
}

export async function health() {
  const r = await safeFetch(`${API_BASE}/health`);
  return r.json();
}

export async function listCollections() {
  // If /collections fails, check /health to give a clearer message
  try {
    const r = await safeFetch(`${API_BASE}/collections`);
    return r.json();
  } catch (err) {
    try {
      await health();
      // backend is up → /collections itself failed; rethrow detailed error
      throw err;
    } catch (hErr) {
      // backend unreachable
      throw new Error(
        `Backend not reachable at ${API_BASE}. Set NEXT_PUBLIC_API_BASE and start FastAPI.\n` +
          `Original: ${err.message}`
      );
    }
  }
}

export async function deleteCollection(name) {
  const r = await safeFetch(`${API_BASE}/collections/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
  return r.json();
}

export async function chat(collection, query) {
  const r = await safeFetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collection_name: collection, query }),
  });
  return r.json();
}

/** Make an absolute URL for files served from FastAPI /files */
export function fileUrl(u) {
  if (!u) return '';
  // already absolute
  if (/^https?:\/\//i.test(u)) return u;
  // API serves /files/... → prefix with API_BASE
  if (u.startsWith('/')) return `${API_BASE}${u}`;
  return `${API_BASE}/${u}`;
}
