import { useEffect, useRef, useState } from 'react';

/**
 * Fixed-height card text.
 *
 * The text is clamped to `lines` lines so every card keeps the same size. When the text is
 * actually cut off, a "See more" cue is shown. It always reserves its row, so cards with short
 * text stay the same height as cards with long text.
 *
 * Inside a card that is already a <Link>, "See more" is a plain <span>: clicking it follows the
 * card's link to the details page (nested <a> tags are invalid HTML). Pass `href` to render it
 * as a real external link instead.
 */
export default function ClampText({
  text,
  lines = 3,
  className = '',
  label = 'See more',
  href,
}) {
  const ref = useRef(null);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const measure = () => setClipped(node.scrollHeight - node.clientHeight > 1);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(node);
    document.fonts?.ready?.then(measure).catch(() => {});
    return () => observer?.disconnect();
  }, [text, lines]);

  const cue = href ? (
    <a className="see-more" href={href} target="_blank" rel="noreferrer">{label} →</a>
  ) : (
    <span className="see-more">{label} →</span>
  );

  return (
    <>
      <p
        ref={ref}
        className={`clamp-text ${className}`.trim()}
        style={{ '--lines': lines }}
      >
        {text}
      </p>
      <span className={`see-more-slot${clipped ? ' on' : ''}`} aria-hidden={!clipped}>
        {clipped && cue}
      </span>
    </>
  );
}
