import { DAILY_FLOORS, DAILY_RACE_MINUTES, dailySeed, encodeChallenge, goalOf, scoreOf, shareText, unit, type Result } from './game';
import { raceSummary, type RaceField } from './raceChart';
import { raceSplits, type RaceOpponent } from './racePace';
import type { TowerStyle } from './towerStyles';

/** Completed runs, never a partial tower or a legacy race with only a word count. */
export interface DailyPair {
  tower: Result;
  race: Result;
  towerStyle?: TowerStyle;
  streak?: number;
  opponent?: RaceOpponent;
  field?: RaceField;
}

export interface ShareDetails {
  name: string;
  streak?: number;
  hot?: number;
  opponent?: RaceOpponent;
  field?: RaceField;
  dailyPair?: DailyPair;
}

/** A share sheet can remain open across midnight, so compare puzzle days, not the device clock. */
export function matchingDailies(result: Result, pair?: DailyPair): pair is DailyPair {
  const day = result.daily;
  if (!pair || !day || result.seed !== dailySeed(result.kind, day) || result.past || result.level || result.endless) return false;
  const { tower, race } = pair;
  return tower.daily === day && tower.kind === 'tower' && tower.seed === dailySeed('tower', day)
    && !tower.level && !tower.past && !tower.endless && tower.minutes === null
    && race.daily === day && race.kind === 'race' && race.seed === dailySeed('race', day) && race.minutes === DAILY_RACE_MINUTES;
}

/** Describe the run and build its playable link without including any answer words. */
export function shareResult(result: Result, base: string, details: ShareDetails) {
  const pair = details.dailyPair;
  if (matchingDailies(result, pair)) {
    const title = `Word Tower · Daily #${result.daily}`;
    const streak = pair.streak ?? details.streak ?? 0;
    const floors = `${scoreOf(pair.tower).solved}/${DAILY_FLOORS} floors`;
    const tower = `Tower · ${floors}${streak > 1 ? ` · ${streak}-day streak` : ''}`;
    const race = `Race · ${raceSummary(pair.race, pair.opponent ?? details.opponent, pair.field ?? details.field)}`;
    // A single-mode link here would challenge a friend to only half of this post.
    return {
      title, summary: `${tower}. ${race}`, text: `${title}\n🏗️ ${tower}\n🏁 ${race}`,
      invite: '', url: base, challengeable: false, fileName: `word-tower-daily-${result.daily}-recap.png`,
    };
  }
  const { kind, minutes, seed, daily, past, level, endless } = result;
  const race = kind === 'race';
  const day = daily ?? past;
  const score = scoreOf(result);
  const mode = race ? 'Race' : endless ? 'Sky Climb' : 'Tower';
  const round = day ? `Daily ${mode} #${day}` : level ? `Level ${level}` : race ? `${minutes}-minute race` : mode;
  const title = round === 'Tower' ? 'Word Tower' : `Word Tower · ${round}`;
  const summary = race
    ? raceSummary(result, details.opponent, details.field)
    : endless ? unit('tower', score.solved) : `${score.solved} of ${goalOf(result)} floors`;
  const text = race ? `🏁 ${title}\n${summary}` : shareText(result, details.streak, details.hot);

  // A City course or a second life changes the words the recipient would see.
  // Keep the scorecard, and only offer a duel when both can play the same course.
  const challenge = level || result.boards.some(b => b.forgiven) ? null : encodeChallenge({
    seed, kind, minutes, name: details.name.trim().slice(0, 16), ...score,
    daily, endless, splits: race ? raceSplits(result) : undefined,
  });
  const url = challenge ? `${base}#${challenge}` : base;
  const target = race
    ? `I solved ${unit('race', score.solved)} ${result.endedEarly ? 'before stopping early' : `in ${minutes} minutes`}`
    : !endless && score.solved === goalOf(result)
      ? `I reached the top in ${score.guesses} guesses`
      : `I climbed ${unit('tower', score.solved)}`;
  const invite = `${title}\n${score.solved ? `${target}. Can you beat me?` : 'Your turn! Try the same words.'}`;
  const fileName = `word-${race ? 'race' : 'tower'}${day ? `-daily-${day}` : level ? `-level-${level}` : ''}.png`;
  return { title, summary, text, invite, url, challengeable: !!challenge, fileName };
}
