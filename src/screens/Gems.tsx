import { gemProgress, GEM_GOAL, GEM_REWARD } from '../gems';
import { Icon } from '../Icon';
import type { RallyState } from '../rally';

export function Gems({ rally, today, summary, awarded }: {
  rally: RallyState | null; today: number; summary?: boolean; awarded?: boolean;
}) {
  const { count } = gemProgress(rally, today);
  const complete = count === GEM_GOAL;
  if (summary && complete && !awarded) return null;
  return (
    <div className={'daily-gems' + (complete ? ' banked' : '')}>
      <div className="gem-tray" aria-hidden="true">
        {Array.from({ length: GEM_GOAL }, (_, i) =>
          <Icon key={i} name="gem" className={i < count ? 'found' : ''} />)}
      </div>
      <div>
        <strong>Daily gems · {count}/{GEM_GOAL}</strong>
        {complete
          ? <small>+{GEM_REWARD} coins banked! New gems tomorrow.</small>
          : <small>{GEM_GOAL - count} more {count === 2 ? 'word' : 'words'} for {GEM_REWARD} coins. Finish with 3 guesses or fewer per word, no power-ups.</small>}
      </div>
    </div>
  );
}
