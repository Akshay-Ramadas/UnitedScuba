/* Serves the website's index.html with the correct <head> for the page being requested.

   Why: the site is a single-page app, so the raw HTML used to be identical for every URL. Google can
   run JavaScript, but WhatsApp / Facebook / many crawlers cannot, so they saw the wrong title and
   description everywhere, no Search Console tag and a canonical that pointed at the home page.
   Here the server writes title, description, canonical, share-preview tags and the Search Console tag
   into the HTML itself. The page still loads and behaves exactly as before, and the browser keeps
   the same tags up to date afterwards. Unknown addresses also get a real 404 status. */

import fs from 'fs';
import path from 'path';
import { Course } from './models/Course.js';
import { Activity } from './models/Activity.js';
import { Post } from './models/Post.js';
import { DiveSite } from './models/DiveSite.js';
import { Settings } from './models/Settings.js';
import { defaultSettings } from './data/defaults.js';
import { mongoReady, waitForDb, fallbackContent } from './db.js';
import { PAGE_META, DEFAULT_HOME_TITLE, NOT_FOUND_META } from '../client/src/content/pageMeta.js';

// Used only if nothing is saved in Admin → Settings → SEO → Google Search Console code.
const DEFAULT_GOOGLE_VERIFICATION = 'jQ8bGmsphh7Ybd1gXnkPi9yRgHXg4IwLu85m-ZbLxJ4';
const SNAPSHOT_TTL_MS = 60 * 1000;
// Landscape 1200 × 630 dive photo (client/public/og-share.jpg) shown when a link is shared.
const DEFAULT_SHARE_IMAGE = '/og-share.jpg';

/* ── Small cached copy of what is needed to describe each page ── */
let snap = null;
let snapAt = 0;
let lastWaitFailedAt = 0;

async function snapshot() {
  const now = Date.now();
  if (snap && snap.fromDb && now - snapAt < SNAPSHOT_TTL_MS) return snap;

  // Right after a restart, give the database a moment to connect. If it still is not there, do not make
  // every visitor wait again for the next 15 seconds: show the built-in copy straight away.
  if (!mongoReady && now - lastWaitFailedAt > 15000) {
    if (!(await waitForDb(3000))) lastWaitFailedAt = Date.now();
  }
  if (mongoReady) {
    try {
      const [settings, courses, activities, posts, diveSites] = await Promise.all([
        Settings.findOne({ key: 'site' }).lean(),
        Course.find({ published: true }).select('slug title seoTitle seoDescription excerpt heroImage').lean(),
        Activity.find({ published: true }).select('slug type title seoTitle seoDescription excerpt heroImage').lean(),
        Post.find({ published: true }).select('slug title seoTitle seoDescription excerpt coverImage').lean(),
        DiveSite.find({ published: true }).select('slug title seoTitle seoDescription excerpt heroImage').lean(),
      ]);
      snap = { fromDb: true, settings: { ...defaultSettings, ...(settings || {}) }, courses, activities, posts, diveSites };
      snapAt = now;
      return snap;
    } catch (err) {
      console.error('[prerender] Could not read content:', err?.message || err);
    }
  }
  if (snap) return snap; // slightly stale is better than wrong
  const fb = fallbackContent();
  return {
    fromDb: false,
    settings: fb.settings,
    courses: fb.courses,
    activities: fb.activities,
    posts: fb.posts.filter((p) => p.published !== false),
    diveSites: fb.diveSites,
  };
}

/* ── Which page is this, what is it called, and does it exist? ── */
const DETAIL = /^\/(courses|dive-sites|scuba-diving|snorkelling|blog)\/([^/]+)$/;

function findDetail(kind, slug, data) {
  if (kind === 'courses') return { item: data.courses.find((i) => i.slug === slug), base: '/courses', image: 'heroImage' };
  if (kind === 'dive-sites') return { item: data.diveSites.find((i) => i.slug === slug), base: '/dive-sites', image: 'heroImage' };
  if (kind === 'blog') return { item: data.posts.find((i) => i.slug === slug), base: '/blog', image: 'coverImage' };
  // /scuba-diving/:slug and /snorkelling/:slug both show an activity; its own type decides the canonical base
  const item = data.activities.find((i) => i.slug === slug);
  return { item, base: item?.type === 'snorkelling' ? '/snorkelling' : '/scuba-diving', image: 'heroImage' };
}

function resolvePage(pathname, data) {
  let p = pathname.replace(/\/+$/, '') || '/';
  try { p = decodeURI(p); } catch { /* keep as is */ }
  const lower = p.toLowerCase();
  const { settings } = data;

  if (lower === '/') {
    return { status: 200, path: '/', title: settings.seoTitle || DEFAULT_HOME_TITLE, description: settings.seoDescription || '' };
  }
  if (lower === '/admin' || lower.startsWith('/admin/')) {
    return { status: 200, path: null, title: 'Admin | United Scuba', description: '', noindex: true };
  }
  if (PAGE_META[lower]) {
    return { status: 200, path: lower, title: PAGE_META[lower].title, description: PAGE_META[lower].description };
  }
  const m = p.match(DETAIL);
  if (m) {
    const { item, base, image } = findDetail(m[1].toLowerCase(), m[2], data);
    if (item) {
      return {
        status: 200,
        path: `${base}/${item.slug}`,
        title: item.seoTitle || `${item.title} | United Scuba`,
        description: item.seoDescription || item.excerpt || '',
        image: item[image] || '',
      };
    }
    // Content came from the built-in copy because the database was unreachable: do not call a real
    // page "missing" just because we could not look it up.
    if (!data.fromDb) {
      return { status: 200, path: null, title: DEFAULT_HOME_TITLE, description: settings.seoDescription || '' };
    }
  }
  return { status: 404, path: null, noindex: true, ...NOT_FOUND_META };
}

/* ── Writing the <head> ── */
const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

function absolute(origin, value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${origin}${raw.startsWith('/') ? raw : `/${raw}`}`;
}

function headTags(page, settings, origin) {
  const siteName = settings.companyName || 'United Scuba';
  const chosen = page.image || settings.seoImage || '';
  const image = absolute(origin, chosen || DEFAULT_SHARE_IMAGE);
  // Our own 1200 × 630 photo: tell WhatsApp / Facebook its size so they use it on the very first share.
  const isDefaultImage = !chosen;
  const url = page.path ? `${origin}${page.path === '/' ? '' : page.path}` : '';
  const verification = settings.googleSiteVerification || process.env.GOOGLE_SITE_VERIFICATION || DEFAULT_GOOGLE_VERIFICATION;
  const meta = (attr, name, content) => (content ? `<meta ${attr}="${name}" content="${esc(content)}" />` : '');
  const tags = [
    meta('name', 'description', page.description),
    meta('name', 'robots', page.noindex ? 'noindex, nofollow' : 'index, follow'),
    meta('name', 'google-site-verification', verification),
    url ? `<link rel="canonical" href="${esc(url)}" />` : '',
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    meta('property', 'og:url', url),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', siteName),
    meta('property', 'og:image', image),
    isDefaultImage ? meta('property', 'og:image:width', '1200') : '',
    isDefaultImage ? meta('property', 'og:image:height', '630') : '',
    isDefaultImage ? meta('property', 'og:image:alt', `Two scuba divers swimming over the reef, ${siteName}`) : '',
    meta('name', 'twitter:card', image ? 'summary_large_image' : 'summary'),
    meta('name', 'twitter:title', page.title),
    meta('name', 'twitter:description', page.description),
    meta('name', 'twitter:image', image),
  ];
  return tags.filter(Boolean).join('\n    ');
}

/* ── Template + response ── */
let templateCache = { file: '', mtime: 0, html: '' };

function loadTemplate(file) {
  const stat = fs.statSync(file); // throws if the client has not been built
  if (templateCache.file !== file || templateCache.mtime !== stat.mtimeMs) {
    templateCache = { file, mtime: stat.mtimeMs, html: fs.readFileSync(file, 'utf8') };
  }
  return templateCache.html;
}

export function createPageHandler(clientDist) {
  const file = path.join(clientDist, 'index.html');

  return async function pageHandler(req, res, next) {
    // A missing file (image, script, map…) must be a real 404, never the home page's HTML.
    if (/\.[a-z0-9]{1,8}$/i.test(req.path)) return res.status(404).type('text/plain').send('Not found');

    let template;
    try {
      template = loadTemplate(file);
    } catch {
      return next();
    }

    try {
      const data = await snapshot();
      const page = resolvePage(req.path, data);
      const origin = (process.env.SITE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

      const html = template
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(page.title)}</title>`)
        .replace(/<meta\s+name="description"[^>]*>\s*/i, '')
        .replace(/<link\s+rel="canonical"[^>]*>\s*/i, '')
        .replace('</head>', `${headTags(page, data.settings, origin)}\n  </head>`);

      res.status(page.status).set('Cache-Control', 'no-cache').type('html').send(html);
    } catch (err) {
      console.error('[prerender] Falling back to the plain page:', err?.message || err);
      res.set('Cache-Control', 'no-cache').type('html').send(template);
    }
  };
}
