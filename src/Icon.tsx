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

/** A clean vector tick in the text colour, the same on every device (the ✓ glyph isn't). */
export function Check({ className = '' }: { className?: string }) {
  return (
    <svg className={`check ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.8l4.4 4.4L19 7.6" />
    </svg>
  );
}
