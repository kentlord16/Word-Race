import { type CSSProperties } from 'react';
import { ART, type ArtName } from './art';

/**
 * One of the game's rendered icons, sized to the text around it (1.25em) unless
 * given a size. Decorative by default; pass `label` when the icon carries meaning
 * that isn't in the text next to it.
 */
export function Icon({ name, size, label, className = '', style }: { name: ArtName; size?: string; label?: string; className?: string; style?: CSSProperties }) {
  return (
    <img
      src={ART[name]}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      className={`icon ${className}`}
      style={size ? { width: size, height: size, ...style } : style}
      draggable={false}
      decoding="async"
    />
  );
}

/** A rounded play triangle for "watch an ad" buttons (the ▶ glyph turns into an emoji on some phones). */
export function PlayMark() {
  return (
    <svg className="play-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 4.9c0-1.2 1.3-1.9 2.3-1.3l10 6.4c.9.6.9 1.9 0 2.5l-10 6.4c-1 .6-2.3-.1-2.3-1.3z" />
    </svg>
  );
}

/** A clean vector tick in the text colour, the same on every device (the ✓ glyph isn't). */
export function Check({ className = '' }: { className?: string }) {
  return (
    <svg className={`check ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.8l4.4 4.4L19 7.6" />
    </svg>
  );
}
