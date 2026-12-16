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
