/** Time control settings and parsing for the chess app.
 *  Contains the shared time-control logic consumed by the API,
 *  both pickers, matchmaking pools, and every display row.
 *  Single source of truth for time-control values and unlimited sentinel.
 */

/** Time control presets: base seconds, increment, and display label. */
export const TIME_CONTROLS = {
  unlimited: { base: Infinity, increment: 0, label: 'unlimited' },
  '1+0': { base: 60, increment: 0, label: '1+0' },
  '3+0': { base: 180, increment: 0, label: '3+0' },
  '5+3': { base: 300, increment: 3, label: '5+3' },
  '10+0': { base: 600, increment: 0, label: '10+0' },
  custom: { base: 300, increment: 0, label: 'custom' },
} as const;

/** Read the current time-control selection from the DOM.
 *  Returns an object with base, increment, label, and unlimited flag.
 *  @param elements - DOM elements with timeControl select
 *  @param customMinutes - Custom minutes value (for when selector is 'custom')
 */
export function readTimeControlSettings(elements: { timeControl: HTMLSelectElement }, customMinutes = 5): { base: number; increment: number; label: string; unlimited?: boolean } {
  const selected = elements.timeControl.value;
  if (selected === 'unlimited') {
    return { base: Infinity, increment: 0, label: 'unlimited', unlimited: true };
  }
  if (selected === 'custom') {
    const base = customMinutes * 60;
    return { base, increment: 0, label: 'custom' };
  }
  const parsed = parseTimeControl(selected);
  if (parsed) return { ...parsed, label: selected };
  // Default to unlimited when no specific time control is selected
  return { base: Infinity, increment: 0, label: 'unlimited', unlimited: true };
}

/** Parse a time control string like "5+3" into { base, increment }.
 *  Returns null for 'custom' or 'unlimited' or unrecognized strings.
 */
export function parseTimeControl(timeControl: string): { base: number; increment: number } | null {
  if (timeControl === 'custom' || timeControl === 'unlimited') return null;
  const [basePart, incrementPart] = timeControl.split('+');
  if (basePart !== undefined && incrementPart !== undefined) {
    const baseMinutes = parseInt(basePart, 10);
    const increment = parseInt(incrementPart, 10);
    if (!isNaN(baseMinutes) && !isNaN(increment)) {
      return { base: baseMinutes * 60, increment };
    }
  }
  return null;
}

/** Format seconds into mm:ss display string. */
export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/** Get the unlimited sentinel value for clock time. */
export function getUnlimitedSentinel(): number {
  return Infinity;
}