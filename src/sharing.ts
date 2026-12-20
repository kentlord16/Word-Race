import { encodeChallenge, goalOf, scoreOf, shareText, unit, type Result } from './game';
import { raceSummary, type RaceField } from './raceChart';
import { raceSplits, type RaceOpponent } from './racePace';

export interface ShareDetails {
  name: string;
  streak?: number;
  hot?: number;
  opponent?: RaceOpponent;
  field?: RaceField;
}

/** Describe the run and build its playable link without including any answer words. */
export function shareResult(result: Result, base: string, details: ShareDetails) {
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
