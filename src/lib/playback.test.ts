import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clampSeekTime, describePlayError, safePlay } from './playback';

const named = (name: string) => {
  const err = new Error(name);
  err.name = name;
  return err;
};

describe('safePlay', () => {
  it('resolves null when playback starts', async () => {
    assert.equal(await safePlay({ play: async () => {} }), null);
  });

  it('never rejects when play() rejects (no unhandled rejection)', async () => {
    const message = await safePlay({
      play: async () => {
        throw named('NotAllowedError');
      },
    });
    assert.match(message ?? '', /blocked playback/);
  });

  it('treats an interrupted play (AbortError) as silent control flow', async () => {
    assert.equal(
      await safePlay({
        play: async () => {
          throw named('AbortError');
        },
      }),
      null
    );
  });

  it('explains an unsupported recording format', async () => {
    const message = await safePlay({
      play: async () => {
        throw named('NotSupportedError');
      },
    });
    assert.match(message ?? '', /format may not be supported/);
  });
});

describe('describePlayError', () => {
  it('falls back to a retryable message for unknown failures', () => {
    assert.match(describePlayError(new Error('boom')) ?? '', /try again/);
    assert.match(describePlayError('nope') ?? '', /try again/);
    assert.match(describePlayError(undefined) ?? '', /try again/);
  });
});

describe('clampSeekTime', () => {
  it('clamps into the media duration', () => {
    assert.equal(clampSeekTime(30, 120), 30);
    assert.equal(clampSeekTime(999, 120), 120);
    assert.equal(clampSeekTime(-5, 120), 0);
  });

  it('returns 0 for non-finite targets instead of seeking to NaN', () => {
    assert.equal(clampSeekTime(Number.NaN, 120), 0);
    assert.equal(clampSeekTime(Number.POSITIVE_INFINITY, 120), 0);
  });

  it('only floors at 0 while duration is unknown or Infinity (WebM)', () => {
    assert.equal(clampSeekTime(45, 0), 45);
    assert.equal(clampSeekTime(45, Number.POSITIVE_INFINITY), 45);
    assert.equal(clampSeekTime(-1, Number.NaN), 0);
  });
});
