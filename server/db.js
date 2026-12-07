import mongoose from 'mongoose';
import { Course } from './models/Course.js';
import { Activity } from './models/Activity.js';
import { Settings } from './models/Settings.js';
import { GalleryItem } from './models/GalleryItem.js';
import { Faq } from './models/Faq.js';
import { Review } from './models/Review.js';
import { Post } from './models/Post.js';
import { DiveSite } from './models/DiveSite.js';
import { plansFromPaymentInfo } from './plansFromPriceList.js';
import {
  defaultCourses,
  defaultActivities,
  defaultSettings,
  defaultGallery,
  defaultFaqs,
  defaultReviews,
  defaultPosts,
  defaultDiveSites,
} from './data/defaults.js';

import { buildSeoDescription } from './services/seoText.js';

export let mongoReady = false;

/* Requests that arrive while the database is still connecting (for example the first visit after the
   host restarts an idle app) wait here instead of failing or being stored nowhere. */
const waiters = new Set();

function setReady(value) {
  mongoReady = value;
  if (value) {
    for (const wake of waiters) wake(true);
    waiters.clear();
  }
}

export function waitForDb(ms = 8000) {
  if (mongoReady) return Promise.resolve(true);
  if (!process.env.MONGODB_URI) return Promise.resolve(false);
  return new Promise((resolve) => {
    const wake = (ok) => { clearTimeout(timer); waiters.delete(wake); resolve(ok); };
    const timer = setTimeout(() => wake(false), ms);
    waiters.add(wake);
  });
}

let listening = false;
function watchConnection() {
  if (listening) return;
  listening = true;
  const conn = mongoose.connection;
  conn.on('connected', () => setReady(true));
  conn.on('reconnected', () => setReady(true));
  conn.on('disconnected', () => {
    if (!mongoReady) return;
    mongoReady = false;
    console.warn('[db] MongoDB disconnected — waiting for the driver to reconnect');
  });
  conn.on('error', (err) => console.error('[db] MongoDB error:', err?.message || err));
}

export async function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('[db] MONGODB_URI missing — public pages use built-in content until you add Atlas.');
    return false;
  }

  mongoose.set('strictQuery', true);
  watchConnection();
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,   // fail fast in dev
    tls: true,
    tlsAllowInvalidCertificates: false,
  });
  setReady(true);
  console.log('[db] Connected to MongoDB');
  await seedIfEmpty();
  return true;
}

/* Starts the connection and never gives up: if the first attempt fails (network blip, Atlas busy),
   it keeps retrying in the background so the site does not stay on built-in content until a restart. */
let retryTimer = null;
let attempts = 0;
function scheduleRetry() {
  if (retryTimer) return;
  attempts += 1;
  const delay = Math.min(30000, 3000 * attempts);
  retryTimer = setTimeout(async () => {
    retryTimer = null;
    try {
      await connectDb();
    } catch (err) {
      console.warn('[db] Retry failed:', err.message?.split('\n')[0] ?? err);
      scheduleRetry();
    }
  }, delay);
}

export async function startDb() {
  try {
    return await connectDb();
  } catch (err) {
    console.warn('[db] MongoDB unavailable — retrying in the background; built-in content is used meanwhile.');
    console.warn('[db] Reason:', err.message?.split('\n')[0] ?? err.code ?? err);
    scheduleRetry();
    return false;
  }
}

export async function seedIfEmpty() {
  if (!mongoReady) return;

  if ((await Settings.countDocuments()) === 0) {
    await Settings.create(defaultSettings);
  }
  if ((await Course.countDocuments()) === 0) {
    await Course.insertMany(defaultCourses);
  }
  if ((await Activity.countDocuments()) === 0) {
    await Activity.insertMany(defaultActivities);
  }
  if ((await Faq.countDocuments()) === 0) {
    await Faq.insertMany(defaultFaqs);
  }
  if ((await Review.countDocuments()) === 0) {
    await Review.insertMany(defaultReviews);
  }
  if ((await Post.countDocuments()) === 0) {
    await Post.insertMany(defaultPosts);
  }
  if ((await GalleryItem.countDocuments()) === 0) {
    await GalleryItem.insertMany(defaultGallery);
  }
  if ((await DiveSite.countDocuments()) === 0) {
    await DiveSite.insertMany(defaultDiveSites);
  }
  await migrateCoursePlans();
  await migrateDiveGroups();
  await syncDiveSiteSeo();
  await removeJunkSettings();
  console.log('[db] Seed check complete');
}

/* A stray test value ("ASASS.COM") had been saved as the Twitter link. Blank it (the field itself stays,
   editable in Admin → Settings → Social & analytics). Only that exact junk value is touched, so a real
   link added later is never changed. Safe to repeat. */
async function removeJunkSettings() {
  const settings = await Settings.findOne({ key: 'site' });
  const twitter = String(settings?.socials?.twitter || '').trim();
  if (!twitter || !/asass\.com/i.test(twitter)) return;
  settings.socials.twitter = '';
  settings.markModified('socials');
  await settings.save();
  console.log('[db] Blanked the junk Twitter value in settings');
}

/* Dive sites have no SEO fields in the admin form, so keep them in step with Name / Short line.
   Fixes records saved before this rule existed (e.g. Aquarium still naming Elephant Beach). */
async function syncDiveSiteSeo() {
  /* Aquarium: the old Elephant Beach wording must go. If the Short line still has it, replace it
     with the requested sentence so the SEO text derived below is correct too. */
  const aquarium = await DiveSite.findOne({ slug: 'aquarium' });
  if (aquarium && /elephant beach/i.test(`${aquarium.excerpt || ''} ${aquarium.seoDescription || ''}`)) {
    if (/elephant beach/i.test(aquarium.excerpt || '') || !String(aquarium.excerpt || '').trim()) {
      aquarium.excerpt = 'A busy, colourful reef off Havelock, packed with reef fish.';
      await aquarium.save();
    }
  }

  const sites = await DiveSite.find();
  for (const site of sites) {
    const excerpt = String(site.excerpt || '').trim();
    const seoDescription = excerpt ? buildSeoDescription(excerpt) : site.seoDescription;
    const seoTitle = site.title ? `${site.title.trim()} | United Scuba` : site.seoTitle;
    if (site.seoDescription === seoDescription && site.seoTitle === seoTitle) continue;
    site.seoDescription = seoDescription;
    site.seoTitle = seoTitle;
    await site.save();
  }

  /* Courses and activities: SEO description follows the Short description (SEO titles are kept). */
  for (const Model of [Course, Activity]) {
    const items = await Model.find();
    for (const item of items) {
      const excerpt = String(item.excerpt || '').trim();
      if (!excerpt) continue;
      const seoDescription = buildSeoDescription(excerpt);
      if (item.seoDescription === seoDescription) continue;
      item.seoDescription = seoDescription;
      await item.save();
    }
  }
}

const DIVE_GROUPS = [
  {
    slug: 'shore-dive',
    type: 'scuba',
    audience: 'beginner',
    noSwimming: true,
    title: 'Shore Dive',
    excerpt: 'Walk in from the beach and explore a calm, shallow reef with your instructor beside you.',
    sortOrder: 1,
  },
  {
    slug: 'boat-dive',
    type: 'scuba',
    audience: 'beginner',
    noSwimming: false,
    title: 'Boat Dive',
    excerpt: 'Head out by boat to Andaman coral sites for more reef and variety.',
    sortOrder: 2,
  },
  {
    slug: 'discover-scuba-diving-activity',
    type: 'scuba',
    audience: 'beginner',
    noSwimming: true,
    title: 'Discover Scuba Diving',
    excerpt: 'Your first breath underwater with a guided introduction, no experience needed.',
    sortOrder: 3,
  },
  {
    slug: 'fun-diving',
    type: 'scuba',
    audience: 'certified',
    noSwimming: false,
    title: 'Fun Dives',
    excerpt: "Guided reef dives for certified divers exploring Andaman's underwater world.",
    sortOrder: 4,
  },
  {
    slug: 'scuba-refresher',
    type: 'scuba',
    audience: 'certified',
    noSwimming: false,
    title: 'Scuba Refresher',
    excerpt: "Brush up your skills with an instructor if it's been a while since your last dive.",
    sortOrder: 5,
  },
  {
    slug: 'snorkeling',
    type: 'snorkelling',
    audience: 'snorkelling',
    noSwimming: false,
    title: 'Shore Snorkelling',
    excerpt: 'Walk in from the beach and float over the reef at your own pace, with a guide nearby.',
    sortOrder: 6,
  },
  {
    slug: 'boat-snorkelling',
    type: 'snorkelling',
    audience: 'snorkelling',
    noSwimming: false,
    title: 'Boat Snorkelling',
    excerpt: 'Take a boat to a reef site further out for more corals and fish.',
    sortOrder: 7,
  },
];

async function migrateDiveGroups() {
  for (const item of DIVE_GROUPS) {
    const existing = await Activity.findOne({ slug: item.slug });
    if (!existing) {
      await Activity.create({
        ...item,
        price: 'On request',
        published: true,
        heroImage: '',
      });
      continue;
    }
    if (existing.audience) continue;
    existing.audience = item.audience;
    existing.noSwimming = item.noSwimming;
    existing.title = item.title;
    existing.excerpt = item.excerpt;
    existing.sortOrder = item.sortOrder;
    await existing.save();
  }

  const sites = await DiveSite.find({ certifiedOnly: { $exists: false } });
  for (const site of sites) {
    const level = String(site.level || '');
    site.certifiedOnly = /certified/i.test(level) && !/beginner/i.test(level);
    await site.save();
  }
}

async function migrateCoursePlans() {
  const courses = await Course.find();
  for (const course of courses) {
    if (Array.isArray(course.plans) && course.plans.length) continue;
    const parsed = plansFromPaymentInfo(course.paymentInfo);
    if (!parsed.plans.length) continue;
    course.plans = parsed.plans;
    if (!course.planNote) course.planNote = parsed.planNote;
    course.paymentInfo = '';
    await course.save();
  }
}

export function fallbackContent() {
  return {
    settings: defaultSettings,
    courses: defaultCourses.map((course) => {
      if (course.plans?.length) return course;
      const parsed = plansFromPaymentInfo(course.paymentInfo);
      if (!parsed.plans.length) return course;
      return { ...course, plans: parsed.plans, planNote: parsed.planNote };
    }),
    activities: defaultActivities,
    faqs: defaultFaqs,
    reviews: defaultReviews,
    posts: defaultPosts,
    gallery: defaultGallery,
    diveSites: defaultDiveSites,
  };
}
