import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import HeroDescent from '../features/hero/HeroDescent.jsx';
import CtaBanner from '../components/CtaBanner.jsx';
import FaqList from '../components/FaqList.jsx';
import ClampText from '../components/ClampText.jsx';
import { Seo } from '../lib/seo.jsx';
import { businessJsonLd, faqJsonLd, graphJsonLd } from '../lib/siteSchema.js';
import { useContent } from '../hooks/useContent.jsx';
import { lines, pageFields } from '../content/pageCopy.js';
import { useScrollReveal, useCounter } from '../hooks/useScrollReveal.jsx';

/* ── Section wrapper with reveal ── */
function mobileStats() {
  return [
    { num: 30, suffix: 'K', label: 'Happy Divers' },
    { num: 10, suffix: '+', label: 'Years Experience' },
    { num: 8, suffix: '', label: 'PADI Courses' },
  ];
}

function MobileStat({ num, suffix, label }) {
  const [ref, visible] = useScrollReveal();
  const count = useCounter(num, visible);
  return (
    <div ref={ref} className="stat-item">
      <div className="stat-num">{count}{suffix}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function Reveal({ children, className = '', delay = 0 }) {
  const [ref, visible] = useScrollReveal();
  return (
    <div
      ref={ref}
      className={`reveal${visible ? ' visible' : ''} ${className}`}
      style={delay ? { transitionDelay: `${delay}s` } : undefined}
    >
      {children}
    </div>
  );
}

function Stars({ value }) {
  const full = Math.max(0, Math.min(5, Math.round(Number(value) || 5)));
  return (
    <span className="tm-stars" role="img" aria-label={`${full} out of 5 stars`}>
      {'★'.repeat(full)}{'☆'.repeat(5 - full)}
    </span>
  );
}

function Testimonials({ kicker, title, reviews, settings }) {
  const trackRef = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const reviewUrl = settings.googleMapsReviewUrl || settings.mapsUrl || '';
  const rating = Number(settings.googleRating) || 0;
  const count = Number(settings.googleReviewCount) || 0;

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const update = () => setEdge({
      start: track.scrollLeft <= 2,
      end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 2,
    });
    update();
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      track.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [reviews.length]);

  const move = (dir) => {
    const track = trackRef.current;
    const card = track?.querySelector('.tm-card');
    if (!track || !card) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: dir * (card.offsetWidth + gap), behavior: 'smooth' });
  };

  if (!reviews.length) return null;

  const summary = rating > 0 && (
    <>
      <span className="tm-score">{rating.toFixed(1)}</span>
      <span className="tm-summary-meta">
        <Stars value={rating} />
        <span>{count > 0 ? `${count.toLocaleString()} Google reviews` : 'Google reviews'}</span>
      </span>
    </>
  );

  return (
    <section className="section section-dark tm-section">
      <div className="container">
        <Reveal>
          <div className="tm-head">
            <div className="section-head">
              <span className="kicker">{kicker}</span>
              <h2 className="section-title">{title}</h2>
            </div>
            {summary && (reviewUrl
              ? <a className="tm-summary" href={reviewUrl} target="_blank" rel="noreferrer">{summary}</a>
              : <div className="tm-summary">{summary}</div>)}
          </div>
        </Reveal>
        <Reveal>
          <div className="tm-stage">
            <div className="tm-track" ref={trackRef}>
              {reviews.map((r) => (
                <article className="tm-card" key={r._id || r.name + r.quote}>
                  <span className="tm-mark" aria-hidden="true">“</span>
                  <Stars value={r.rating} />
                  {reviewUrl ? (
                    <ClampText text={r.quote} lines={6} href={reviewUrl} label="Read full review" />
                  ) : (
                    <p className="tm-full">{r.quote}</p>
                  )}
                  <footer className="tm-author">
                    <span className="tm-avatar" aria-hidden="true">{(r.name || '?').trim().charAt(0).toUpperCase()}</span>
                    <span className="tm-who">
                      <strong>{r.name}</strong>
                      <span>{r.source || 'Guest'}</span>
                    </span>
                  </footer>
                </article>
              ))}
            </div>
            {reviews.length > 1 && (
              <div className="tm-nav">
                <button type="button" className="tm-btn" aria-label="Previous reviews" disabled={edge.start} onClick={() => move(-1)}>←</button>
                <button type="button" className="tm-btn" aria-label="Next reviews" disabled={edge.end} onClick={() => move(1)}>→</button>
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function GuestReel({ src, label }) {
  const frameRef = useRef(null);
  const videoRef = useRef(null);
  const [near, setNear] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry.isIntersecting),
      { rootMargin: '240px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !near) return undefined;
    video.play().catch(() => {});
    return () => video.pause();
  }, [near, src]);

  return (
    <div className="reel-frame" ref={frameRef}>
      <video
        ref={videoRef}
        src={near ? src : undefined}
        muted={muted}
        loop
        playsInline
        autoPlay
        preload="none"
        aria-label={label}
      />
      <button
        type="button"
        className="reel-sound"
        aria-pressed={!muted}
        onClick={() => setMuted((value) => !value)}
      >
        {muted ? 'Unmute' : 'Mute'}
      </button>
    </div>
  );
}

function UnderwaterDrift() {
  const layer = useRef(null);
  useEffect(() => {
    const onScroll = () => {
      if (!layer.current) return;
      const y = window.scrollY;
      layer.current.querySelectorAll('img').forEach((img, i) => {
        const speed = 0.08 + i * 0.05;
        img.style.translate = `0 ${y * speed * -0.25}px`;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="sea-layer" ref={layer} aria-hidden="true">
      <img className="d1" src="/decor/turtle.svg" alt="" />
      <img className="d2" src="/decor/fish.svg" alt="" />
      <img className="d3" src="/decor/coral.svg" alt="" />
      <img className="d4" src="/decor/bubbles.svg" alt="" />
    </div>
  );
}

export default function Home() {
  const { settings, courses, activities, faqs, reviews, gallery } = useContent();
  const home = pageFields(settings, 'home');
  const featuredCourses = courses.slice(0, 3);
  const scuba   = activities.filter((a) => a.type === 'scuba').slice(0, 4);
  const snorkel = activities.filter((a) => a.type === 'snorkelling').slice(0, 1);
  const preview = [...gallery]
    .sort((a, b) => {
      const order = (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0);
      if (order) return order;
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    })
    .slice(0, 6);

  return (
    <>
      <Seo
        title={settings.seoTitle || 'United Scuba | Scuba Diving in the Andaman Islands'}
        description={settings.seoDescription}
        path="/"
        jsonLd={graphJsonLd(
          businessJsonLd(settings),
          faqJsonLd(faqs.filter((item) => item.page === 'home')),
        )}
      />

      {/* ── Hero (300-frame scroll animation — untouched) ── */}
      <HeroDescent />

      <div className="stat-strip stat-strip-mobile">
        <div className="stat-strip-grid">
          {mobileStats().map((item) => <MobileStat key={item.label} {...item} />)}
        </div>
      </div>

      <div className="home-flow">
      <UnderwaterDrift />
      <section className="section section-dark">
        <div className="glow-orb glow-orb-1" />
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="kicker">{home.centreKicker}</span>
              <h2 className="section-title">{home.centreTitle}</h2>
              <p className="section-lead">{home.centreText}</p>
            </div>
          </Reveal>
          <div className="why-grid">
            {lines(home.highlights).map((item, i) => (
              <Reveal key={item} delay={i * 0.06}>
                <div className="why-card">
                  <span className="why-num">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{item}</h3>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="glow-orb glow-orb-2" />
        <div className="container">
          <div className="activity-split">
            <Reveal>
              <div className="activity-col activity-col-scuba">
                <span className="kicker">{home.scubaKicker}</span>
                <h2>{home.scubaTitle}</h2>
                <p>{home.scubaText}</p>
                <Link className="explore-link" to="/scuba-diving">See scuba diving</Link>
                <div className="activity-cards">
                  {scuba.map((a, i) => (
                    <Link to={`/scuba-diving/${a.slug}`} className="act-card" key={a.slug}>
                      <span className="act-index">{String(i + 1).padStart(2, '0')}</span>
                      <div>
                        <h4>{a.title}</h4>
                        <ClampText text={a.excerpt} lines={2} />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </Reveal>
            <Reveal>
              <div className="activity-col activity-col-snorkel">
                <span className="kicker">{home.snorkelKicker}</span>
                <h2>{home.snorkelTitle}</h2>
                <p>{home.snorkelText}</p>
                <Link className="explore-link" to="/snorkelling">See snorkelling</Link>
                <div className="activity-cards">
                  {snorkel.map((a) => (
                    <Link to={`/snorkelling/${a.slug}`} className="act-card" key={a.slug}>
                      <div>
                        <h4>{a.title}</h4>
                        <ClampText text={a.excerpt} lines={4} />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section section-dark">
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="kicker">{home.coursesKicker}</span>
              <h2 className="section-title">{home.coursesTitle}</h2>
              <p className="section-lead">{home.coursesLead}</p>
            </div>
          </Reveal>
          <div className="course-grid">
            {featuredCourses.map((c, i) => (
              <Reveal key={c.slug} delay={i * 0.08}>
                <Link className="course-card" to={`/courses/${c.slug}`}>
                  <div className="course-img-wrap">
                    <img src={c.heroImage || '/frames/frame_0060.jpg'} alt={c.title} loading="lazy" />
                    <div className="course-overlay" />
                    <span className="course-badge"><img src="/assets/padi.png" alt="PADI" /></span>
                  </div>
                  <div className="course-body">
                    <h3>{c.title}</h3>
                    <ClampText text={c.excerpt} lines={3} />
                    <span className="course-cta">Course details</span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
          <p className="section-more">
            <Link className="text-link" to="/courses">All courses</Link>
          </p>
        </div>
      </section>

      {home.reelVideo.trim() && (
        <section className="section section-reel">
          <div className="container reel-layout">
            <GuestReel src={home.reelVideo.trim()} label={home.reelTitle} />
            <Reveal>
              <div>
                <span className="kicker">{home.reelKicker}</span>
                <h2 className="section-title">{home.reelTitle}</h2>
                <p className="reel-caption">{home.reelText}</p>
                <p className="reel-desc">{home.reelDesc}</p>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      <section className="section section-alt">
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="kicker">{home.galleryKicker}</span>
              <h2 className="section-title">{home.galleryTitle}</h2>
              <p className="section-lead">{home.galleryLead}</p>
            </div>
          </Reveal>
          <div className="gallery-masonry">
            {preview.map((g) => (
              <div key={g.url} className="gallery-item">
                <img src={g.url} alt={g.alt || 'Underwater photo'} loading="lazy" />
              </div>
            ))}
          </div>
          <p className="section-more">
            <Link className="text-link" to="/gallery">Full gallery</Link>
          </p>
        </div>
      </section>

      <Testimonials
        kicker={home.reviewsKicker}
        title={home.reviewsTitle}
        reviews={reviews}
        settings={settings}
      />

      <section className="section section-alt">
        <div className="container">
          <Reveal>
            <div className="section-head">
              <span className="kicker">{home.faqKicker}</span>
              <h2 className="section-title">{home.faqTitle}</h2>
            </div>
          </Reveal>
          <div style={{ maxWidth: '46rem' }}>
            <Reveal>
              <FaqList items={faqs.filter((f) => f.page === 'home')} />
            </Reveal>
          </div>
          <Reveal>
            <CtaBanner
              title={home.ctaTitle}
              text={home.ctaText}
            />
          </Reveal>
        </div>
      </section>
      </div>
    </>
  );
}
