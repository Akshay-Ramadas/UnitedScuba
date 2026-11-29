import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const ContentContext = createContext(null);

const empty = {
  settings: {},
  courses: [],
  activities: [],
  faqs: [],
  reviews: [],
  posts: [],
  gallery: [],
  diveSites: [],
};

const CACHE_KEY = 'us_content_v1';

function byOrder(list) {
  return [...(list || [])].sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));
}

function normalise(next) {
  return {
    ...next,
    courses: byOrder(next.courses),
    activities: byOrder(next.activities),
    reviews: byOrder(next.reviews),
    posts: byOrder(next.posts),
    gallery: byOrder(next.gallery),
    diveSites: byOrder(next.diveSites),
    faqs: [...(next.faqs || [])].sort((a, b) => (
      String(a.page || '').localeCompare(String(b.page || ''))
      || (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)
    )),
  };
}

/* Last successful response, so a returning visitor sees the site at once while fresh content loads. */
function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? normalise(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeCache(next) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: skip caching */
  }
}

export function ContentProvider({ children }) {
  const [cached] = useState(readCache);
  const [data, setData] = useState(cached || empty);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    api('/api/content')
      .then((next) => {
        writeCache(next);
        setData(normalise(next));
      })
      .catch(() => { if (!cached) setData(empty); })
      .finally(() => setLoading(false));
  }, [cached]);

  return <ContentContext.Provider value={{ ...data, loading }}>{children}</ContentContext.Provider>;
}

export function useContent() {
  return useContext(ContentContext) || { ...empty, loading: true };
}
