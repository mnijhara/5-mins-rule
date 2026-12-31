import type { TranscriptSegment } from '../types/mirror';

/**
 * Deterministic, on-device speech metrics.
 *
 * The AI audit already returns totalWords / wordsPerMinute / filler counts,
 * but a language model should not be trusted with arithmetic. These helpers
 * recompute the headline numbers from the verbatim transcript and the known
 * recording duration, so the UI can show checked figures next to the AI's.
 * Missing inputs yield null (never a fabricated 0), so callers can hide a
 * metric instead of presenting a false measurement.
 */

export type PaceBand = 'deliberate' | 'clear' | 'brisk' | 'fast';

export interface SpeechMetrics {
  wordCount: number;
  wordsPerMinute: number | null;
  paceBand: PaceBand | null;
  fillerPerMinute: number | null;
  fillerPer100Words: number | null;
  /** Slowest/fastest qualifying segment pace, or null when segments are too short to judge. */
  segmentPaceRange: { minWpm: number; maxWpm: number; fastestStartSeconds: number } | null;
}

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;

export function countWords(text: string): number {
  if (!text) return 0;
  return text.match(WORD_PATTERN)?.length ?? 0;
}

export function paceBandFor(wpm: number): PaceBand {
  // Clear presenting/conversation commonly sits around 120–160 wpm;
  // above ~180 wpm comprehension drops for many listeners.
  if (wpm < 110) return 'deliberate';
  if (wpm <= 160) return 'clear';
  if (wpm <= 180) return 'brisk';
  return 'fast';
}

export function paceBandLabel(band: PaceBand): string {
  switch (band) {
    case 'deliberate':
      return 'Deliberate pace';
    case 'clear':
      return 'Clear conversational pace';
    case 'brisk':
      return 'Brisk pace';
    case 'fast':
      return 'Fast pace — check clarity';
  }
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeSpeechMetrics(input: {
  transcript: string;
  durationSeconds: number;
  fillerCount: number;
  segments?: TranscriptSegment[];
}): SpeechMetrics {
  const wordCount = countWords(input.transcript);
  const duration = input.durationSeconds;
  const hasDuration = Number.isFinite(duration) && duration > 0;
  const minutes = hasDuration ? duration / 60 : null;

  const wordsPerMinute =
    minutes !== null && wordCount > 0 ? Math.round(wordCount / minutes) : null;

  const fillerCount = Math.max(0, input.fillerCount || 0);

  // Segment pace is only meaningful for segments long enough that a pause
  // at either edge does not dominate the rate.
  let segmentPaceRange: SpeechMetrics['segmentPaceRange'] = null;
  for (const segment of input.segments ?? []) {
    const segmentSeconds = segment.endSeconds - segment.startSeconds;
    const segmentWords = countWords(segment.text);
    if (segmentSeconds < 8 || segmentWords < 8) continue;
    const wpm = Math.round(segmentWords / (segmentSeconds / 60));
    if (!segmentPaceRange) {
      segmentPaceRange = { minWpm: wpm, maxWpm: wpm, fastestStartSeconds: segment.startSeconds };
    } else {
      segmentPaceRange.minWpm = Math.min(segmentPaceRange.minWpm, wpm);
      if (wpm > segmentPaceRange.maxWpm) {
        segmentPaceRange.maxWpm = wpm;
        segmentPaceRange.fastestStartSeconds = segment.startSeconds;
      }
    }
  }
  // A single qualifying segment gives no variation to report.
  const qualifyingSegments = (input.segments ?? []).filter(
    (s) => s.endSeconds - s.startSeconds >= 8 && countWords(s.text) >= 8
  ).length;
  if (qualifyingSegments < 2) segmentPaceRange = null;

  return {
    wordCount,
    wordsPerMinute,
    paceBand: wordsPerMinute !== null ? paceBandFor(wordsPerMinute) : null,
    fillerPerMinute: minutes !== null ? round1(fillerCount / minutes) : null,
    fillerPer100Words: wordCount > 0 ? round1((fillerCount / wordCount) * 100) : null,
    segmentPaceRange,
  };
}
