const FALLBACK_LAT = 12.027;
const FALLBACK_LNG = 92.99;

export function siteOrigin() {
  const configured = import.meta.env.VITE_SITE_URL || '';
  const origin = configured || (typeof window !== 'undefined' ? window.location.origin : '');
  return String(origin).replace(/\/$/, '');
}

export function absoluteUrl(site, value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = String(site || '').replace(/\/$/, '');
  return `${base}${raw.startsWith('/') ? raw : `/${raw}`}`;
}

/* Google's business data needs hours like "Mo-Su 05:00-15:00", but the admin types plain words such as
   "Open daily 5:00 AM – 3:00 PM". Convert when we can; when we cannot be sure, leave hours out
   rather than publish something wrong. */
const DAY_CODES = { mon: 'Mo', tue: 'Tu', wed: 'We', thu: 'Th', fri: 'Fr', sat: 'Sa', sun: 'Su' };

function to24h(hour, minute, meridiem) {
  let h = Number(hour);
  const m = Number(minute || 0);
  if (meridiem) {
    const pm = meridiem.toLowerCase().startsWith('p');
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  }
  if (h > 24 || m > 59) return '';
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function openingHoursSpec(text) {
  const raw = String(text || '').trim();
  if (!raw) return undefined;
  if (/^(Mo|Tu|We|Th|Fr|Sa|Su)\b[\w,\- ]*\d{2}:\d{2}-\d{2}:\d{2}$/.test(raw)) return raw; // already in Google's format

  const times = [];
  for (const match of raw.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b\.?/gi)) {
    times.push(to24h(match[1], match[2], match[3]));
  }
  if (times.length < 2) {
    for (const match of raw.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)) times.push(to24h(match[1], match[2]));
  }
  if (times.length < 2 || !times[0] || !times[1]) return undefined;

  let days = '';
  const range = raw.match(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*(?:-|–|—|to|through)\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*/i);
  if (/\b(daily|every\s*day|7\s*days|all\s*week)\b/i.test(raw)) days = 'Mo-Su';
  else if (range) days = `${DAY_CODES[range[1].slice(0, 3).toLowerCase()]}-${DAY_CODES[range[2].slice(0, 3).toLowerCase()]}`;
  if (!days) return undefined;

  return `${days} ${times[0]}-${times[1]}`;
}

function sameAs(settings) {
  const socials = settings?.socials || {};
  return [socials.instagram, socials.facebook, socials.youtube, socials.twitter, socials.linkedin, settings?.googleMapsReviewUrl, settings?.mapsUrl]
    .map((value) => String(value || '').trim())
    .filter(Boolean);
}

export function businessJsonLd(settings = {}) {
  const site = siteOrigin();
  const lat = Number(settings.geoLat);
  const lng = Number(settings.geoLng);
  const image = absoluteUrl(site, settings.seoImage || '/assets/sd5.jpg');
  const node = {
    '@type': ['LocalBusiness', 'SportsActivityLocation'],
    '@id': `${site}/#business`,
    name: settings.companyName || 'United Scuba',
    description: settings.seoDescription || settings.about || '',
    url: site || undefined,
    image: image || undefined,
    telephone: settings.phone || undefined,
    email: settings.email || undefined,
    address: settings.location
      ? {
        '@type': 'PostalAddress',
        streetAddress: settings.location,
        addressLocality: 'Swaraj Dweep',
        addressRegion: 'Andaman and Nicobar Islands',
        postalCode: '744211',
        addressCountry: 'IN',
      }
      : undefined,
    geo: {
      '@type': 'GeoCoordinates',
      latitude: Number.isFinite(lat) && lat !== 0 ? lat : FALLBACK_LAT,
      longitude: Number.isFinite(lng) && lng !== 0 ? lng : FALLBACK_LNG,
    },
    openingHours: openingHoursSpec(settings.hours),
    hasMap: settings.mapsUrl || undefined,
    areaServed: settings.areaServed || 'Swaraj Dweep (Havelock Island), Andaman and Nicobar Islands, India',
    sameAs: sameAs(settings),
  };
  const rating = Number(settings.googleRating);
  const count = Number(settings.googleReviewCount);
  if (rating > 0 && count > 0) {
    node.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: rating,
      reviewCount: count,
      bestRating: 5,
    };
  }
  return node;
}

export function faqJsonLd(items) {
  const mainEntity = (items || [])
    .map((item) => ({ q: item.question || item.q, a: item.answer || item.a }))
    .filter((item) => item.q && item.a)
    .map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    }));
  if (!mainEntity.length) return null;
  return { '@type': 'FAQPage', mainEntity };
}

export function courseJsonLd(course, settings = {}) {
  if (!course) return null;
  const site = siteOrigin();
  return {
    '@type': 'Course',
    name: course.title,
    description: course.seoDescription || course.excerpt || course.overview || '',
    url: `${site}/courses/${course.slug}`,
    provider: {
      '@type': 'Organization',
      name: settings.companyName || 'United Scuba',
      url: site || undefined,
    },
  };
}

export function articleJsonLd(post, settings = {}) {
  if (!post) return null;
  const site = siteOrigin();
  const image = absoluteUrl(site, post.coverImage || settings.seoImage || '/assets/sd5.jpg');
  return {
    '@type': 'Article',
    headline: post.title,
    description: post.seoDescription || post.excerpt || '',
    image: image || undefined,
    datePublished: post.publishedAt || undefined,
    author: { '@type': 'Organization', name: settings.companyName || 'United Scuba' },
    publisher: { '@type': 'Organization', name: settings.companyName || 'United Scuba' },
    mainEntityOfPage: `${site}/blog/${post.slug}`,
  };
}

export function graphJsonLd(...nodes) {
  const graph = nodes.filter(Boolean);
  if (!graph.length) return null;
  return { '@context': 'https://schema.org', '@graph': graph };
}
