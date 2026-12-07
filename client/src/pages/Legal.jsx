import PageHero from '../components/PageHero.jsx';
import { Seo } from '../lib/seo.jsx';
import { useContent } from '../hooks/useContent.jsx';
import { pageFields } from '../content/pageCopy.js';
import { PAGE_META } from '../content/pageMeta.js';

const META = {
  privacy: ['Privacy Policy', '/privacy'],
  terms: ['Terms & Conditions', '/terms'],
  cancellation: ['Cancellation / Refund Policy', '/cancellation'],
};

export default function Legal({ type }) {
  const { settings } = useContent();
  const [, path] = META[type];
  const desc = PAGE_META[path].description;
  const copy = pageFields(settings, type);
  const paragraphs = String(copy.body || 'This page will be updated with the dive centre’s final legal copy.').split('\n').map((line) => line.trim()).filter(Boolean);
  return (
    <>
      <Seo title={`${copy.title} | United Scuba`} description={desc} path={path} />
      <PageHero kicker="Legal" title={copy.title} image={copy.heroImage} />
      <section className="section">
        <div className="container prose">
          {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </div>
      </section>
    </>
  );
}
