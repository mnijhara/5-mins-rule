/**
 * Playback resilience for the review stages (Listen / Watch / Transcript).
 *
 * `HTMLMediaElement.play()` returns a promise that rejects routinely:
 * AbortError when a pause/load interrupts a pending play, NotAllowedError
 * when the browser blocks playback, NotSupportedError for an undecodable
 * take. Awaiting it bare in a click handler turns those into unhandled
 * rejections with no message for the user, and deriving the Play/Pause
 * label from local state alone desyncs when playback is paused outside
 * the button (headset/OS media controls, interruption, end of media).
 * Stages therefore sync `isPlaying` from the element's own play/pause
 * events and route every play attempt through `safePlay`.
 */

export interface PlayableMedia {
  play: () => Promise<void>;
}

/**
 * Plain-language message for a failed play attempt, or null when the
 * failure needs no message: an AbortError means playback was interrupted
 * by a pause or a new load, which is normal control flow, not an error
 * the user caused or can act on.
 */
export function describePlayError(err: unknown): string | null {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name: unknown }).name)
      : '';
  switch (name) {
    case 'AbortError':
      return null;
    case 'NotAllowedError':
      return 'Your browser blocked playback. Tap Play again to start it.';
    case 'NotSupportedError':
      return 'This recording could not be played in this browser — its format may not be supported here. Try downloading it or opening this page in another browser.';
    default:
      return 'Playback could not start. Tap Play to try again.';
  }
}

/**
 * Attempt playback without ever rejecting. Resolves to an error message
 * to show the user, or null on success (or a silent interruption).
 */
export async function safePlay(media: PlayableMedia): Promise<string | null> {
  try {
    await media.play();
    return null;
  } catch (err) {
    return describePlayError(err);
  }
}

/**
 * Clamp a seek target into the media. Segment/note timestamps can come
 * from AI output or older sessions and may be negative, NaN, or past the
 * end; seeking there throws or lands nowhere. When the duration is not
 * known yet (metadata not loaded, Infinity for some WebM recordings),
 * only the lower bound can be enforced.
 */
export function clampSeekTime(seconds: number, durationSeconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  const floored = Math.max(0, seconds);
  if (Number.isFinite(durationSeconds) && durationSeconds > 0) {
    return Math.min(floored, durationSeconds);
  }
  return floored;
}
