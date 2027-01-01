import type { TranscriptSegment } from '../types/mirror';

/**
 * WebVTT caption export from the AI transcript segments.
 *
 * The synced transcript is already on screen, but a take shared outside the
 * studio (a clip sent to a coach, a portfolio video) loses it. A standard
 * .vtt sidecar keeps the words with the recording and is what players and
 * editors expect for captions (WCAG 1.2.2). Built entirely on-device from
 * segments the user already has — no extra AI call, nothing uploaded.
 *
 * Segment timestamps come from the model, so they are treated as untrusted:
 * non-finite / negative / backwards times are repaired or dropped, cues are
 * sorted, long segments are split into readable cues (<= 2 lines, <= 7s)
 * with time shared in proportion to text length, and markup characters are
 * escaped so transcript text can never inject cue settings or tags.
 */

export const MAX_CUE_CHARS = 84; // two 42-character lines
export const MAX_LINE_CHARS = 42;
export const MAX_CUE_SECONDS = 7;
const MIN_CUE_SECONDS = 0.8;
const FALLBACK_CUE_SECONDS = 2;

export function formatVttTimestamp(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? totalSeconds : 0;
  const ms = Math.round(safe * 1000);
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  const millis = ms % 1000;
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(millis, 3)}`;
}

function escapeCueText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/-->/g, '->');
}

/** Split text into word-boundary chunks of at most `maxChars`. */
export function chunkCaptionText(text: string, maxChars = MAX_CUE_CHARS): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = '';
  const push = () => {
    if (current) chunks.push(current);
    current = '';
  };
  for (const word of words) {
    if (word.length > maxChars) {
      push();
      for (let i = 0; i < word.length; i += maxChars) {
        chunks.push(word.slice(i, i + maxChars));
      }
      continue;
    }
    if (current && current.length + 1 + word.length > maxChars) push();
    current = current ? `${current} ${word}` : word;
  }
  push();
  return chunks;
}

/** Wrap one cue's text to at most two lines where it fits. */
export function wrapCaptionLines(text: string): string {
  if (text.length <= MAX_LINE_CHARS) return text;
  // Split at the word boundary nearest the midpoint so neither line
  // runs far past the line budget.
  let best = -1;
  let bestDelta = Infinity;
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== ' ') continue;
    const delta = Math.abs(i - text.length / 2);
    if (delta < bestDelta) { bestDelta = delta; best = i; }
  }
  return best > 0 ? `${text.slice(0, best)}\n${text.slice(best + 1)}` : text;
}

interface Cue {
  start: number;
  end: number;
  text: string;
}

function segmentCues(segment: TranscriptSegment, nextStart: number | null, durationSeconds?: number): Cue[] {
  const text = (segment.text ?? '').replace(/\s+/g, ' ').trim();
  if (!text || !Number.isFinite(segment.startSeconds)) return [];

  const start = Math.max(0, segment.startSeconds);
  let end = Number.isFinite(segment.endSeconds) ? segment.endSeconds : NaN;
  if (!(end > start)) {
    // Repair a missing/backwards end from the next segment, else a short
    // readable window — a cue must end after it starts to be valid WebVTT.
    end = nextStart !== null && nextStart > start ? nextStart : start + FALLBACK_CUE_SECONDS;
  }
  if (durationSeconds && Number.isFinite(durationSeconds) && durationSeconds > start) {
    end = Math.min(end, durationSeconds);
    if (!(end > start)) end = start + MIN_CUE_SECONDS;
  }

  const span = end - start;
  // Enough chunks for both the character budget and the on-screen time.
  const byChars = chunkCaptionText(text);
  const needed = Math.max(byChars.length, Math.ceil(span / MAX_CUE_SECONDS));
  const chunks =
    needed > byChars.length
      ? chunkCaptionText(text, Math.max(1, Math.ceil(text.length / needed)))
      : byChars;
  if (chunks.length === 0) return [];

  const totalChars = chunks.reduce((sum, c) => sum + c.length, 0) || 1;
  const cues: Cue[] = [];
  let cursor = start;
  chunks.forEach((chunk, i) => {
    const isLast = i === chunks.length - 1;
    const share = span * (chunk.length / totalChars);
    const cueEnd = isLast ? end : Math.min(end, cursor + Math.max(share, 0.001));
    cues.push({ start: cursor, end: Math.max(cueEnd, cursor + 0.001), text: chunk });
    cursor = cues[cues.length - 1].end;
  });
  return cues;
}

/**
 * Build a WebVTT document, or null when no segment yields a usable cue
 * (so the UI can hide the download instead of offering an empty file).
 */
export function buildWebVtt(
  segments: readonly TranscriptSegment[] | null | undefined,
  options: { durationSeconds?: number } = {}
): string | null {
  if (!segments || segments.length === 0) return null;

  const usable = segments
    .filter((s) => s && typeof s.text === 'string' && s.text.trim() && Number.isFinite(s.startSeconds))
    .slice()
    .sort((a, b) => a.startSeconds - b.startSeconds);
  if (usable.length === 0) return null;

  const cues: Cue[] = [];
  usable.forEach((segment, i) => {
    const next = usable[i + 1];
    cues.push(
      ...segmentCues(
        segment,
        next && Number.isFinite(next.startSeconds) ? Math.max(0, next.startSeconds) : null,
        options.durationSeconds
      )
    );
  });
  if (cues.length === 0) return null;

  const body = cues
    .map(
      (cue, i) =>
        `${i + 1}\n${formatVttTimestamp(cue.start)} --> ${formatVttTimestamp(cue.end)}\n${wrapCaptionLines(escapeCueText(cue.text))}`
    )
    .join('\n\n');
  return `WEBVTT\n\n${body}\n`;
}
