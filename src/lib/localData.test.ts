import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeAudiobookSession,
  sanitizeFocusHabits,
  sanitizeMirrorSession,
  sanitizeStoryEntries,
} from './localData.ts';

describe('sanitizeStoryEntries', () => {
  it('drops nulls and title-less entries instead of crashing render', () => {
    const stories = sanitizeStoryEntries([
      null,
      { id: 'a' },
      { title: 'Real', category: 'bogus', point: 42 },
      { id: 'a', title: 'Dupe id', category: 'humorous', point: 'p' },
      'nope',
    ]);
    assert.equal(stories.length, 2);
    assert.equal(stories[0].category, 'high-stakes');
    assert.equal(stories[0].point, '');
    assert.notEqual(stories[0].id, stories[1].id);
  });
  it('non-array storage reads as empty', () => {
    assert.deepEqual(sanitizeStoryEntries({}), []);
    assert.deepEqual(sanitizeStoryEntries(null), []);
  });
});

describe('sanitizeFocusHabits', () => {
  it('drops nulls, dedupes labels, caps at 4, clamps reps', () => {
    const habits = sanitizeFocusHabits([
      null,
      { label: 'Pause', channel: 'bogus', repsCompleted: -3 },
      { label: 'pause', channel: 'verbal' },
      { label: 'B' }, { label: 'C' }, { label: 'D' }, { label: 'E' },
    ]);
    assert.equal(habits.length, 4);
    assert.equal(habits[0].channel, 'vocal');
    assert.equal(habits[0].repsCompleted, 0);
  });
});

describe('sanitizeMirrorSession', () => {
  it('rejects entries without id or a real creation date', () => {
    assert.equal(sanitizeMirrorSession(null), null);
    assert.equal(sanitizeMirrorSession({ createdAt: 1 }), null);
    assert.equal(sanitizeMirrorSession({ id: 'x', createdAt: 'soon' }), null);
  });
  it('repairs a legacy session missing arrays/checklists', () => {
    const s = sanitizeMirrorSession({ id: 'x', createdAt: 1700000000000, currentStep: 99 });
    assert.ok(s);
    assert.equal(s.title, 'Untitled take');
    assert.equal(s.currentStep, 1);
    assert.deepEqual(s.completedSteps, []);
    assert.deepEqual(s.notes, []);
    assert.equal(s.listenChecklist.vocalVariety, false);
    assert.equal(s.unlockAt, 1700000000000);
  });
  it('coerces a malformed transcript instead of trusting it', () => {
    const s = sanitizeMirrorSession({
      id: 'x', createdAt: 1700000000000,
      completedSteps: [2, 2, 9, '3'],
      notes: [null, { text: 'kept', step: 9 }, { text: 5 }],
      transcript: {
        verbatimTranscript: 'hello', totalWords: 'many', wordsPerMinute: 99999,
        fillerBreakdown: [null, { word: 'um', count: 3 }, { count: 1 }],
        segments: [null, { startSeconds: -1, text: 'hi', fillersFound: ['um', 2] }],
        strengths: ['a', 2],
      },
    });
    assert.ok(s?.transcript);
    assert.deepEqual(s.completedSteps, [2]);
    assert.equal(s.notes.length, 1);
    assert.equal(s.notes[0].step, 3);
    assert.equal(s.transcript.totalWords, 0);
    assert.equal(s.transcript.wordsPerMinute, 2000);
    assert.deepEqual(s.transcript.fillerBreakdown, [{ word: 'um', count: 3 }]);
    assert.equal(s.transcript.segments.length, 1);
    assert.deepEqual(s.transcript.strengths, ['a']);
  });
  it('drops an empty transcript shell', () => {
    const s = sanitizeMirrorSession({ id: 'x', createdAt: 1, transcript: { summary: 3 } });
    assert.equal(s?.transcript, undefined);
  });
});

describe('sanitizeAudiobookSession', () => {
  it('repairs legacy reads and malformed comparisons', () => {
    const s = sanitizeAudiobookSession({
      id: 'r', createdAt: 1700000000000, referenceSource: 'bogus',
      comparison: { dimensions: [null, { pillar: 'Pace' }], userWpm: -1 },
    });
    assert.ok(s);
    assert.equal(s.referenceSource, 'ai-narrator');
    assert.equal(s.comparison?.dimensions.length, 1);
    assert.equal(s.comparison?.userWpm, 0);
  });
});
