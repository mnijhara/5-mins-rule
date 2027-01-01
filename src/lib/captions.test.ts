import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildWebVtt, chunkCaptionText, formatVttTimestamp } from './captions';
import type { TranscriptSegment } from '../types/mirror';

const seg = (startSeconds: number, endSeconds: number, text: string): TranscriptSegment => ({
  startSeconds,
  endSeconds,
  text,
  fillersFound: [],
});

describe('formatVttTimestamp', () => {
  it('formats HH:MM:SS.mmm and floors bad input at zero', () => {
    assert.equal(formatVttTimestamp(0), '00:00:00.000');
    assert.equal(formatVttTimestamp(65.25), '00:01:05.250');
    assert.equal(formatVttTimestamp(3661.5), '01:01:01.500');
    assert.equal(formatVttTimestamp(-3), '00:00:00.000');
    assert.equal(formatVttTimestamp(Number.NaN), '00:00:00.000');
  });
});

describe('buildWebVtt', () => {
  it('emits sorted, numbered cues from segments', () => {
    const vtt = buildWebVtt([seg(5, 8, 'second line'), seg(0, 4, 'first line')]);
    assert.equal(
      vtt,
      'WEBVTT\n\n1\n00:00:00.000 --> 00:00:04.000\nfirst line\n\n2\n00:00:05.000 --> 00:00:08.000\nsecond line\n'
    );
  });

  it('returns null instead of an empty file when nothing is usable', () => {
    assert.equal(buildWebVtt([]), null);
    assert.equal(buildWebVtt(null), null);
    assert.equal(buildWebVtt([seg(0, 2, '   ')]), null);
    assert.equal(buildWebVtt([seg(Number.NaN, 2, 'hello')]), null);
  });

  it('repairs backwards/missing ends and clamps to the take duration', () => {
    const vtt = buildWebVtt([seg(2, 1, 'backwards'), seg(6, Number.NaN, 'no end')], {
      durationSeconds: 7,
    });
    assert.ok(vtt);
    assert.match(vtt, /00:00:02\.000 --> 00:00:06\.000/); // next segment start
    assert.match(vtt, /00:00:06\.000 --> 00:00:07\.000/); // clamped to duration
  });

  it('escapes markup so transcript text cannot inject cue tags', () => {
    const vtt = buildWebVtt([seg(0, 3, 'a <b>bold</b> & "quoted" --> trick')]);
    assert.ok(vtt);
    assert.ok(!vtt.includes('<b>'));
    assert.match(vtt, /&lt;b&gt;bold&lt;\/b&gt;[\s\S]*&amp;/);
    assert.equal(vtt.match(/-->/g)?.length, 1); // only the cue timing arrow
  });

  it('splits a long segment into readable cues within its window', () => {
    const text = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
    const vtt = buildWebVtt([seg(0, 30, text)]);
    assert.ok(vtt);
    const cues = vtt.trim().split('\n\n').slice(1);
    assert.ok(cues.length >= 5, `expected >=5 cues, got ${cues.length}`);
    for (const cue of cues) {
      const lines = cue.split('\n');
      assert.match(lines[1], /^\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}$/);
      assert.ok(lines.length <= 4, 'cue id + timing + at most 2 text lines');
      for (const line of lines.slice(2)) assert.ok(line.length <= 84);
    }
    assert.match(cues[0], /00:00:00\.000 -->/);
    assert.match(cues[cues.length - 1], /--> 00:00:30\.000/);
  });
});

describe('chunkCaptionText', () => {
  it('chunks on word boundaries and hard-splits over-long words', () => {
    assert.deepEqual(chunkCaptionText('one two three', 7), ['one two', 'three']);
    assert.deepEqual(chunkCaptionText('abcdefghij', 4), ['abcd', 'efgh', 'ij']);
    assert.deepEqual(chunkCaptionText('   '), []);
  });
});
