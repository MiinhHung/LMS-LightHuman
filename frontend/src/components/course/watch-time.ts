/** The longest step between two `timeupdate` events still taken as playback, at normal speed. */
const MAX_STEP_SECONDS = 2;

/**
 * Seconds of the video played between two positions. Counting the video's own clock rather
 * than the wall clock credits faster playback too; a larger step is a jump, not watching.
 */
export function playedSeconds(from: number, to: number, rate: number): number {
  const step = to - from;
  return step > 0 && step <= MAX_STEP_SECONDS * Math.max(1, rate) ? step : 0;
}
