/** Daily races only. A recorded zero counts as an attempt. Missing and future
 * dates do not enter the average, even if an imported save has a later score. */
export function raceMonth(history: Record<number, number>, days: number[], today: number) {
  const scores = new Map<number, number>();
  let total = 0;
  let best = 0;
  for (const day of days) {
    const score = history[day];
    if (day < 1 || day > today || !Number.isSafeInteger(score) || score < 0) continue;
    scores.set(day, score);
    total += score;
    best = Math.max(best, score);
  }
  return { scores, best, total, average: scores.size ? (total / scores.size).toFixed(1) : null };
}
