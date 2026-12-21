import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { MAX_SHIELDS, SHIELD_PRICE, dailyNumber } from '../game';
import { THEMES, type Theme } from '../themes';
import { ALL_STYLES, RALLY_STYLES, TOWER_STYLES, type TowerStyle, ownsStyle, styleOf } from '../towerStyles';
import { ALBUM_GOAL, rallyAlbum } from '../rally';
import { type Saved } from '../store';
import { styleSets, type StyleSet } from '../styleSets';
import { JAR, PRODUCTS, type Product, type ProductId, storeAvailable } from '../monetize';
import { useFocusTrap } from '../useFocusTrap';
import { createPortal } from 'react-dom';
import { Icon, Check } from '../Icon';
import { CoinCount } from '../CoinCount';
import { type ArtName } from '../art';
import { UNLIMITED_PRICE, unlimitedLives } from '../campaign';
import { mmss, useNow } from './City';
import './shop.css';
import './styleSets.css';

const PRODUCT_ART: Record<ProductId, ArtName> = {
  starter_pack: 'chest-jackpot',
  remove_ads: 'no-ads',
  coins_small: 'coins-stack',
  coins_medium: 'coins-pile',
  coins_large: 'coins-chest',
  tower_club: 'crown',
  coin_jar: 'coin-jar',
};

const product = (id: ProductId) => PRODUCTS.find((p) => p.id === id)!;

/** The one-time starter pack, up top where it can't be missed. */
function StarterOffer({ p, buy }: { p: Product; buy: (p: Product, className?: string) => ReactNode }) {
  return (
    <section className="offer-card" aria-labelledby="offer-title">
      <span className="offer-ribbon">One-time offer</span>
      <Icon name={PRODUCT_ART[p.id]} className="offer-art" />
      <div className="offer-body">
        <strong id="offer-title">{p.name}</strong>
        <ul>
          <li>
            <Icon name="coin" /> {p.coins!.toLocaleString()} coins
          </li>
          <li>
            <Icon name="shield" /> Fills your shields (max {MAX_SHIELDS})
          </li>
          <li>
            <Icon name="no-ads" /> No ads between games
          </li>
        </ul>
      </div>
      {buy(p, 'big offer-buy')}
    </section>
  );
}

/** A coin price: the coin icon, then the amount. */
const Price = ({ n }: { n: number }) => (
  <>
    <Icon name="coin" />
    {n.toLocaleString()}<span className="sr-only"> coins</span>
  </>
);

const categories = ['Towers', 'Tiles', 'Extras', 'Premium'] as const;

/** Spend coins on permanent looks and gameplay extras. */
export interface ShopProps {
  saved: Saved;
  onBuy: (t: Theme) => void;
  onEquip: (t: Theme) => void;
  onBuyStyle: (t: TowerStyle) => void;
  onEquipStyle: (t: TowerStyle) => void;
  onShield: () => void;
  /** An hour of Tower City levels that spend no lives. */
  onBuyUnlimited: () => void;
  /** Buy exactly the reviewed items and equip both looks. */
  onBuySet: (offer: StyleSet) => void;
  /** Buy a real-money product through the app store; resolves true once granted. */
  onPurchase: (p: Product) => Promise<boolean>;
  /** Ask the store for past purchases; resolves to a line to show the player. */
  onRestore: () => Promise<string>;
  tabs: ReactNode;
}

export function Shop({
  saved,
  onBuy,
  onEquip,
  onBuyStyle,
  onEquipStyle,
  onShield,
  onBuyUnlimited,
  onBuySet,
  onPurchase,
  onRestore,
  tabs,
}: ShopProps) {
  const [category, selectCategory] = useState<(typeof categories)[number]>('Towers');
  const premium = storeAvailable();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  async function purchase(p: Product) {
    if (!storeAvailable()) {
      setNote('Purchases open in the App Store and Google Play versions of Word Tower.');
      return;
    }
    setBusy(p.id);
    const ok = await onPurchase(p);
    setBusy(null);
    setNote(ok ? (p.id === 'coin_jar' ? 'Smashed open! Every coin is yours.' : `Thanks! ${p.name} is yours.`) : 'Purchase was not completed.');
  }
  const ownedProduct = (p: Product) =>
    (p.id === 'remove_ads' && saved.noAds) || (p.id === 'starter_pack' && saved.starterPack) || (!!p.subscription && saved.clubUntil > Date.now());
  const buyButton = (p: Product, className = '') => (
    <button
      className={`btn primary theme-btn ${className}`}
      disabled={ownedProduct(p) || busy !== null}
      onClick={() => purchase(p)}
      aria-label={ownedProduct(p) ? `${p.name}: owned` : `Buy ${p.name} for ${p.price}`}
    >
      {ownedProduct(p) ? <Check /> : busy === p.id ? '…' : p.price}
    </button>
  );
  return (
    <main className="screen badges-screen shop-screen">
      <header className="badges-head">
        <h1>Shop</h1>
        <span className="badges-count">
          <Icon name="coin" /> <CoinCount value={saved.coins} />
        </span>
      </header>
      <div className="shop-categories" role="group" aria-label="Shop sections">
        {categories.map((name) => name === 'Premium' && !premium ? null : (
          <button key={name} aria-pressed={name === category} onClick={() => selectCategory(name)}>
            {name}
          </button>
        ))}
      </div>
      {category === 'Towers' && <TowerCollection saved={saved} onBuyStyle={onBuyStyle} onEquipStyle={onEquipStyle} />}
      {category === 'Tiles' && (
        <>
          <h2 className="section-title">Tile themes</h2>
          <p className="muted shop-note">Recolor your board and keyboard.</p>
          <ul className="theme-grid">
            {THEMES.map((t) => {
              const owned = t.price === 0 || saved.owned.includes(t.id);
              const equipped = saved.theme === t.id;
              const short = t.price - saved.coins;
              return (
                <li key={t.id} className={`theme-card${equipped ? ' equipped' : ''}`} data-theme={t.id}>
                  <TileSample />
                  <strong>{t.name}</strong>
                  <small>{t.blurb}</small>
                  {equipped ? (
                    <span className="theme-state">
                      <Check /> In use
                    </span>
                  ) : owned ? (
                    <button className="btn secondary theme-btn" aria-label={`Use ${t.name} tiles`} onClick={() => onEquip(t)}>
                      Use
                    </button>
                  ) : (
                    <button className="btn primary theme-btn" onClick={() => onBuy(t)} disabled={short > 0}>
                      <span className="sr-only">{t.name} tiles </span>
                      {short > 0 ? (
                        <>
                          <Price n={t.price} />{saved.coins > 0 && ` · need ${short.toLocaleString()}`}
                        </>
                      ) : (
                        <>
                          Buy · <Price n={t.price} />
                        </>
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {category === 'Extras' && (
        <>
          <StyleSets saved={saved} onBuySet={onBuySet} onEquip={onEquip} onEquipStyle={onEquipStyle} />
          <section className="shield-card">
            <span className="shield-icon" aria-hidden="true">
              <Icon name="shield" />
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
            <button className="btn primary theme-btn" aria-label={saved.shields >= MAX_SHIELDS ? 'Full shield supply' : `Buy a streak shield for ${SHIELD_PRICE} coins`} onClick={onShield} disabled={saved.shields >= MAX_SHIELDS || saved.coins < SHIELD_PRICE}>
              {saved.shields >= MAX_SHIELDS ? 'Full' : <Price n={SHIELD_PRICE} />}
            </button>
          </section>
          <UnlimitedCard saved={saved} onBuy={onBuyUnlimited} />
        </>
      )}
      {premium && category === 'Premium' && (
        <>
          <h2 className="section-title">Premium</h2>
          {!saved.starterPack && <StarterOffer p={product('starter_pack')} buy={buyButton} />}
          <section className="shield-card jar-card">
            <span className="shield-icon" aria-hidden="true">
              <Icon name="coin-jar" />
            </span>
            <div>
              <strong>Coin jar</strong>
              <small>
                {saved.jar >= JAR.max
                  ? 'Full! Open it to keep filling.'
                  : saved.jar >= JAR.min
                    ? 'Open it to collect these coins.'
                    : `Every word you solve drops ${JAR.perWord} coins in. Opens at ${JAR.min.toLocaleString()}.`}
              </small>
              <span className="jar-bar" role="img" aria-label={`${saved.jar.toLocaleString()} of ${JAR.max.toLocaleString()} coins in the jar`}>
                <i style={{ transform: `scaleX(${saved.jar / JAR.max})` }} />
                <u style={{ left: `${(JAR.min / JAR.max) * 100}%` }} />
                <b>
                  <Icon name="coin" /> {saved.jar.toLocaleString()}
                </b>
              </span>
            </div>
            {saved.jar >= JAR.min ? buyButton(product('coin_jar')) : <span className="jar-wait">{(JAR.min - saved.jar).toLocaleString()} to go</span>}
          </section>
          <ul className="coin-packs">
            {(['coins_small', 'coins_medium', 'coins_large'] as const).map((id) => {
              const p = product(id);
              return (
                <li key={id} className="coin-pack">
                  <Icon name={PRODUCT_ART[id]} className="pack-art" />
                  <strong>
                    <Icon name="coin" /> {p.coins!.toLocaleString()}
                  </strong>
                  <small>{p.name}</small>
                  {buyButton(p)}
                </li>
              );
            })}
          </ul>
          <ul className="premium">
            {PRODUCTS.filter((p) => p.id === 'remove_ads' || p.subscription).map((p) => (
              <li key={p.id} className={`premium-item${p.subscription ? ' club' : ''}`}>
                <span className="premium-icon" aria-hidden="true">
                  <Icon name={PRODUCT_ART[p.id]} />
                </span>
                <span className="daily-text">
                  <strong>{p.name}</strong>
                  <small>
                    {p.subscription
                      ? `No ads between games. A daily bonus spin, plus 500 coins and a shield each month (max ${MAX_SHIELDS} shields).`
                      : p.blurb}
                  </small>
                </span>
                {buyButton(p)}
                {p.subscription && (
                  <p className="sub-terms">
                    Renews monthly at {p.price.replace('/mo', '')} until you cancel. Cancel any time in your App Store or Google Play settings, at least
                    24 hours before it renews.{' '}
                    <a href="./terms.html" target="_blank" rel="noreferrer">
                      Terms of use
                    </a>{' '}
                    ·{' '}
                    <a href="./privacy.html" target="_blank" rel="noreferrer">
                      Privacy policy
                    </a>
                  </p>
                )}
              </li>
            ))}
          </ul>
          {note && (
            <p className="muted shop-note" aria-live="polite">
              {note}
            </p>
          )}
          <button
            className="btn link restore-link"
            disabled={busy !== null}
            onClick={async () => {
              setBusy('restore');
              setNote(await onRestore());
              setBusy(null);
            }}
          >
            {busy === 'restore' ? 'Checking…' : 'Restore purchases'}
          </button>
        </>
      )}
      {tabs}
    </main>
  );
}

// Sample words only. Trying a style never exposes a daily answer or spends coins.
const sample = ['sun', 'star', 'comet', 'planet', 'eclipse', 'stardust', 'moonlight'];

function TowerSample({ style }: { style: TowerStyle }) {
  return (
    <div className="tower-sample" key={style.id} aria-hidden="true">
      {sample.map((word, i) => (
        <div key={word} style={{
          '--floor': i,
          '--brick': style.bricks[i % style.bricks.length],
          '--edge': style.lips[i % style.lips.length],
        } as CSSProperties}>
          {[...word].map((letter, j) => <i key={j}>{letter}</i>)}
        </div>
      ))}
      <Icon name="flag" />
    </div>
  );
}

function TowerCollection({ saved, onBuyStyle, onEquipStyle }: Pick<ShopProps, 'saved' | 'onBuyStyle' | 'onEquipStyle'>) {
  const equipped = styleOf(saved.towerStyle);
  const [style, setStyle] = useState(equipped);
  const showcase = useRef<HTMLDivElement>(null);
  function preview(choice: TowerStyle) {
    setStyle(choice);
    // Keep the chosen tower in view when picking from the lower rows on a small phone.
    if (showcase.current && showcase.current.getBoundingClientRect().top < 0) {
      showcase.current.scrollIntoView({ block: 'nearest' });
    }
  }
  const owned = (s: TowerStyle) => ownsStyle(saved.owned, s);
  const album = rallyAlbum(saved.rally, saved.owned, dailyNumber());
  const inAlbum = RALLY_STYLES.includes(style);
  const list = inAlbum ? RALLY_STYLES : TOWER_STYLES;
  const short = style.price - saved.coins;
  const wearing = style.id === equipped.id;
  return (
    <section className="tower-collection" aria-labelledby="collection-title">
      <header>
        <h2 id="collection-title">Tower styles</h2>
        <span>{ALL_STYLES.filter(owned).length}/{ALL_STYLES.length} owned</span>
      </header>
      <p>Try a look for your results and shared towers.</p>
      <div className="style-showcase" ref={showcase}>
        <TowerSample style={style} />
        <div className="style-action">
          <div aria-live="polite">
            <h3 id="preview-style">{style.name}</h3>
            <p>{style.blurb}</p>
          </div>
          {wearing ? (
            <strong role="status"><Check /> In use</strong>
          ) : owned(style) ? (
            <button className="btn secondary" onClick={() => onEquipStyle(style)}>Use style</button>
          ) : inAlbum ? (
            <small className="album-lock">
              <Icon name="lock" />
              {style.id === album.style.id
                ? ` ${album.stamps}/${ALBUM_GOAL} rally stamps`
                : ' Earn in a later rally'}
            </small>
          ) : (
            <>
              <button
                className="btn secondary"
                disabled={short > 0}
                aria-describedby="preview-style"
                onClick={() => onBuyStyle(style)}
              >
                {short <= 0 ? <>Buy <span className="sr-only">{style.name} for </span></> : <span className="sr-only">Price </span>}
                <Price n={style.price} />
              </button>
              {short > 0 && (
                <small>{saved.coins > 0 ? `Need ${short.toLocaleString()} more` : 'Earn coins by playing'}</small>
              )}
            </>
          )}
        </div>
      </div>
      <div className="style-sets" role="group" aria-label="Tower collections">
        <button aria-pressed={!inAlbum} onClick={() => preview(TOWER_STYLES.includes(equipped) ? equipped : TOWER_STYLES[0])}>
          Coin styles
        </button>
        <button aria-pressed={inAlbum} onClick={() => preview(album.style)}>
          <Icon name="medal" /> Rally styles
        </button>
      </div>
      <ul className={`style-swatches${inAlbum ? ' album-swatches' : ''}`}>
        {list.map((t) => (
          <li key={t.id}>
            <button
              aria-pressed={style.id === t.id}
              onClick={() => preview(t)}
            >
              <span className="style-stack" aria-hidden="true">
                {t.bricks.map((c, i) => (
                  <i key={i} style={{ '--c': c, '--lip': t.lips[i], '--i': i } as CSSProperties} />
                ))}
              </span>
              <b><span className="sr-only">Preview </span>{t.name}</b>
              <small>
                {t.id === equipped.id ? <><Check /> In use</> : owned(t) ? 'Owned'
                  : !inAlbum ? <Price n={t.price} />
                    : t.id === album.style.id ? `${album.stamps}/${ALBUM_GOAL} stamps` : <><Icon name="lock" /> Later</>}
              </small>
            </button>
          </li>
        ))}
      </ul>
      {inAlbum ? (
        <p className="style-tip">
          {album.collected ? 'All six rally styles are yours!' :
            'Earn one style per week with 7 daily rally stamps. Progress carries over.'}
        </p>
      ) : !saved.owned.includes('tower-sorbet') && (
        <p className="style-tip"><Icon name="bolt" /> A full daily rally earns enough coins for Sorbet.</p>
      )}
    </section>
  );
}

/** An hour of unlimited lives: the classic coin sink for a campaign map. Counts down live while it runs. */
function UnlimitedCard({ saved, onBuy }: { saved: Saved; onBuy: () => void }) {
  const now = useNow();
  const on = unlimitedLives(saved.city, now);
  return (
    <section className="shield-card unlimited-card">
      <span className="shield-icon" aria-hidden="true">
        <Icon name="heart" />
        <b className="inf-badge">∞</b>
      </span>
      <div>
        <strong>Unlimited lives</strong>
        <small>An hour of Tower City levels that never spend a life.</small>
        {on && (
          <span className="unlimited-left" role="timer" aria-live="off">
            ∞ {mmss((saved.city.unlimitedUntil ?? 0) - now)} left
          </span>
        )}
      </div>
      <button
        className="btn primary theme-btn"
        onClick={onBuy}
        disabled={saved.coins < UNLIMITED_PRICE}
        aria-label={`${on ? 'Add another hour' : 'Buy an hour'} for ${UNLIMITED_PRICE} coins`}
      >
        {on && <small className="plus-hour">+1 hr</small>}
        <span>
          <Price n={UNLIMITED_PRICE} />
        </span>
      </button>
    </section>
  );
}

function TileSample() {
  return (
    <span className="theme-tiles" aria-hidden="true">
      <i className="tile hit">W</i>
      <i className="tile near">O</i>
      <i className="tile miss">W</i>
    </span>
  );
}

/** The same two items appear in the shop and on its confirmation sheet. */
function SetPreview({ offer }: { offer: StyleSet }) {
  return (
    <div className="set-preview style-showcase">
      <div>
        <TowerSample style={offer.style} />
        <b>{offer.style.name} tower</b>
        <small>{offer.ownsStyle ? 'Owned' : <Price n={offer.style.price} />}</small>
      </div>
      <div data-theme={offer.theme.id}>
        <TileSample />
        <b>{offer.theme.name} tiles</b>
        <small>{offer.ownsTheme ? 'Owned' : <Price n={offer.theme.price} />}</small>
      </div>
    </div>
  );
}

function StyleSets({ saved, onBuySet, onEquip, onEquipStyle }: Pick<ShopProps, 'saved' | 'onBuySet' | 'onEquip' | 'onEquipStyle'>) {
  const sets = styleSets(saved.owned);
  const [selected, select] = useState(() => (sets.find(s => s.price > 0) ?? sets[0]).id);
  const picker = useRef<HTMLButtonElement>(null);
  const [review, setReview] = useState<StyleSet | null>(null);
  const offer = sets.find(s => s.id === selected)!;
  const short = offer.price - saved.coins;
  const equipped = saved.theme === offer.theme.id && saved.towerStyle === offer.style.id;
  return (
    <section className="set-shelf" aria-labelledby="set-title">
      <h2 id="set-title">Style sets</h2>
      <div role="group" aria-label="Preview a set" className="set-picker">
        {sets.map(set => (
          <button key={set.id} ref={offer.id === set.id ? picker : null} aria-pressed={offer.id === set.id} onClick={() => select(set.id)}>
            {set.theme.name}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <SetPreview offer={offer} />
        <div className="set-action">
          {offer.price > 0 ? (
            <>
              <div>
                <strong>Save <Price n={offer.discount} /></strong>
                <small>{short > 0 ? `Need ${short.toLocaleString()} more` : 'Yours to keep'}</small>
              </div>
              <button className="btn primary" disabled={short > 0} onClick={() => setReview(offer)}>
                {offer.ownsStyle || offer.ownsTheme ? 'Complete' : 'Get set'} · <Price n={offer.price} />
              </button>
            </>
          ) : equipped ? (
            <strong role="status"><Check /> Both in use</strong>
          ) : (
            <>
              <strong>Set owned</strong>
              <button className="btn secondary" onClick={() => {
                onEquip(offer.theme);
                onEquipStyle(offer.style);
                picker.current?.focus();
              }}>Use both</button>
            </>
          )}
        </div>
      </div>
      {review && createPortal(
        <ConfirmSet offer={review} coins={saved.coins}
          available={offer.id === review.id && offer.price === review.price && short <= 0 &&
            offer.ownsStyle === review.ownsStyle && offer.ownsTheme === review.ownsTheme}
          onClose={() => setReview(null)}
          onConfirm={() => {
            onBuySet(review);
            setReview(null);
            // A completed purchase removes the button that opened the sheet.
            picker.current?.focus();
          }} />,
        document.body,
      )}
    </section>
  );
}

function ConfirmSet({ offer, coins, available, onClose, onConfirm }: {
  offer: StyleSet; coins: number; available: boolean; onClose: () => void; onConfirm: () => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);
  useFocusTrap(card, true, onClose);
  useEffect(() => { cancel.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="set-confirm-title">
      <div ref={card} className="pause-card set-confirm">
        <h2 id="set-confirm-title">{offer.ownsStyle || offer.ownsTheme ? 'Complete this set?' : 'Buy this set?'}</h2>
        <SetPreview offer={offer} />
        {available ? (
          <>
            <p>Both looks will be in use. Switch either one anytime.</p>
            <p className="set-balance">Save <Price n={offer.discount} /> · <Price n={coins - offer.price} /> left after purchase</p>
            <button className="btn primary" onClick={() => {
              if (confirmed.current) return;
              confirmed.current = true;
              onConfirm();
            }}>Buy &amp; use · <Price n={offer.price} /></button>
          </>
        ) : <p role="status">Your balance or collection changed. Check the set again.</p>}
        <button className="btn secondary" ref={cancel} onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
