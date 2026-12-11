import { type ReactNode } from 'react';
import { MAX_SHIELDS, SHIELD_PRICE } from '../game';
import { THEMES, type Theme } from '../themes';
import { type Saved } from '../store';

/** Spend coins on tile themes. */
export interface ShopProps {
  saved: Saved;
  onBuy: (t: Theme) => void;
  onEquip: (t: Theme) => void;
  onShield: () => void;
  tabs: ReactNode;
}

export function Shop({ saved, onBuy, onEquip, onShield, tabs }: ShopProps) {
  return (
    <main className="screen badges-screen shop-screen">
      <header className="badges-head">
        <h1>Shop</h1>
        <span className="badges-count">🪙 {saved.coins.toLocaleString()}</span>
      </header>
      <section className="shield-card">
        <span className="shield-icon" aria-hidden="true">
          🛡️
        </span>
        <div>
          <strong>Streak shield</strong>
          <small>Saves your daily streak if the tower falls or you miss a day. Used automatically.</small>
          <span className="shield-held" aria-label={`${saved.shields} of ${MAX_SHIELDS} held`}>
            {Array.from({ length: MAX_SHIELDS }, (_, i) => (
              <i key={i} className={i < saved.shields ? 'held' : ''} />
            ))}
            {saved.shields}/{MAX_SHIELDS} held
          </span>
        </div>
        <button className="btn primary theme-btn" onClick={onShield} disabled={saved.shields >= MAX_SHIELDS || saved.coins < SHIELD_PRICE}>
          {saved.shields >= MAX_SHIELDS ? 'Full' : `🪙${SHIELD_PRICE}`}
        </button>
      </section>
      <h2 className="section-title">Tile themes</h2>
      <p className="muted shop-note">Recolour your board and keyboard. Earn coins from words, combos, chests, missions and the daily spin.</p>
      <ul className="theme-grid">
        {THEMES.map((t) => {
          const owned = saved.owned.includes(t.id);
          const equipped = saved.theme === t.id;
          const short = t.price - saved.coins;
          return (
            <li key={t.id} className={`theme-card${equipped ? ' equipped' : ''}`} data-theme={t.id}>
              <span className="theme-tiles" aria-hidden="true">
                <i className="tile hit">W</i>
                <i className="tile near">O</i>
                <i className="tile miss">W</i>
              </span>
              <strong>{t.name}</strong>
              <small>{t.blurb}</small>
              {equipped ? (
                <span className="theme-state">✓ In use</span>
              ) : owned ? (
                <button className="btn secondary theme-btn" onClick={() => onEquip(t)}>
                  Use
                </button>
              ) : (
                <button className="btn primary theme-btn" onClick={() => onBuy(t)} disabled={short > 0}>
                  {short > 0 ? `🪙${t.price} · need ${short}` : `Buy · 🪙${t.price}`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {tabs}
    </main>
  );
}
