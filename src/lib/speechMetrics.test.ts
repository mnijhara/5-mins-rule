import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeSpeechMetrics, countWords, paceBandFor } from './speechMetrics';

describe('countWords', () => {
  it('counts words, contractions and hyphenated words once', () => {
    assert.equal(countWords("Um, I don't rush well-known points — you know."), 8);
    assert.equal(countWords(''), 0);
    assert.equal(countWords('… — !!!'), 0);
  });
});

describe('computeSpeechMetrics', () => {
  it('recomputes WPM and filler density from transcript + duration', () => {
    const transcript = Array.from({ length: 150 }, () => 'word').join(' ');
    const metrics = computeSpeechMetrics({
      transcript,
      durationSeconds: 60,
      fillerCount: 6,
    });
    assert.equal(metrics.wordCount, 150);
    assert.equal(metrics.wordsPerMinute, 150);
    assert.equal(metrics.paceBand, 'clear');
    assert.equal(metrics.fillerPerMinute, 6);
    assert.equal(metrics.fillerPer100Words, 4);
  });

  it('returns null, not 0, when duration is missing', () => {
    const metrics = computeSpeechMetrics({
      transcript: 'hello there',
      durationSeconds: 0,
      fillerCount: 1,
    });
    assert.equal(metrics.wordsPerMinute, null);
    assert.equal(metrics.paceBand, null);
    assert.equal(metrics.fillerPerMinute, null);
    assert.equal(metrics.fillerPer100Words, 50);
  });

  it('reports segment pace range only from qualifying segments', () => {
    const slow = Array.from({ length: 20 }, () => 'slow').join(' ');
    const fast = Array.from({ length: 40 }, () => 'fast').join(' ');
    const metrics = computeSpeechMetrics({
      transcript: `${slow} ${fast}`,
      durationSeconds: 40,
      fillerCount: 0,
      segments: [
        { startSeconds: 0, endSeconds: 20, text: slow, fillersFound: [] },
        { startSeconds: 20, endSeconds: 40, text: fast, fillersFound: [] },
        { startSeconds: 40, endSeconds: 43, text: 'too short here', fillersFound: [] },
      ],
    });
    assert.deepEqual(metrics.segmentPaceRange, {
      minWpm: 60,
      maxWpm: 120,
      fastestStartSeconds: 20,
    });
  });
});

describe('paceBandFor', () => {
  it('bands pace at documented thresholds', () => {
    assert.equal(paceBandFor(100), 'deliberate');
    assert.equal(paceBandFor(140), 'clear');
    assert.equal(paceBandFor(170), 'brisk');
    assert.equal(paceBandFor(200), 'fast');
  });
});
