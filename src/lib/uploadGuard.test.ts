import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  compareTrackSizeError,
  MAX_AUDIOBOOK_UPLOAD_BYTES,
  MAX_COMPARE_TRACK_BYTES,
  resolveMediaMimeType,
  validateAudiobookUpload,
} from './uploadGuard';

const MB = 1024 * 1024;

describe('validateAudiobookUpload', () => {
  it('accepts a normal audio clip for either slot', () => {
    const file = { name: 'reading.mp3', size: 4 * MB, type: 'audio/mpeg' };
    assert.deepEqual(validateAudiobookUpload(file, 'user'), { ok: true, mimeType: 'audio/mpeg' });
    assert.deepEqual(validateAudiobookUpload(file, 'ref'), { ok: true, mimeType: 'audio/mpeg' });
  });

  it('accepts video for the user clip but not for the reference track', () => {
    const file = { name: 'take.mp4', size: 10 * MB, type: 'video/mp4' };
    assert.equal(validateAudiobookUpload(file, 'user').ok, true);
    const ref = validateAudiobookUpload(file, 'ref');
    assert.equal(ref.ok, false);
    if (!ref.ok) assert.match(ref.error, /reference track needs to be an audio file/);
  });

  it('rejects empty and oversized files before any decoding happens', () => {
    assert.equal(validateAudiobookUpload({ name: 'a.mp3', size: 0, type: 'audio/mpeg' }, 'user').ok, false);
    const big = validateAudiobookUpload(
      { name: 'whole-audiobook.mp3', size: MAX_AUDIOBOOK_UPLOAD_BYTES + 1, type: 'audio/mpeg' },
      'ref'
    );
    assert.equal(big.ok, false);
    if (!big.ok) assert.match(big.error, /under 45 MB/);
    // Exactly at the cap is still allowed.
    assert.equal(
      validateAudiobookUpload(
        { name: 'a.mp3', size: MAX_AUDIOBOOK_UPLOAD_BYTES, type: 'audio/mpeg' },
        'user'
      ).ok,
      true
    );
  });

  it('rejects non-media files even when the picker filter is bypassed', () => {
    assert.equal(
      validateAudiobookUpload({ name: 'notes.txt', size: 1000, type: 'text/plain' }, 'user').ok,
      false
    );
    assert.equal(
      validateAudiobookUpload({ name: 'photo.png', size: 1000, type: 'image/png' }, 'ref').ok,
      false
    );
    // A media type the server would 415 at compare time is refused up front.
    assert.equal(
      validateAudiobookUpload({ name: 'voice.opus', size: 1000, type: 'audio/opus' }, 'user').ok,
      false
    );
  });

  it('infers the type from the extension when the browser reports none', () => {
    assert.deepEqual(
      validateAudiobookUpload({ name: 'narrator.M4A', size: 2 * MB, type: '' }, 'ref'),
      { ok: true, mimeType: 'audio/mp4' }
    );
    assert.deepEqual(
      validateAudiobookUpload(
        { name: 'clip.flac', size: 2 * MB, type: 'application/octet-stream' },
        'user'
      ),
      { ok: true, mimeType: 'audio/flac' }
    );
  });
});

describe('resolveMediaMimeType', () => {
  it('normalises declared types and ignores parameters', () => {
    assert.equal(resolveMediaMimeType('a.webm', 'audio/webm;codecs=opus'), 'audio/webm');
    assert.equal(resolveMediaMimeType('a.mp3', 'AUDIO/MPEG'), 'audio/mpeg');
  });

  it('returns empty for unrecognisable files', () => {
    assert.equal(resolveMediaMimeType('archive.zip', ''), '');
    assert.equal(resolveMediaMimeType('noextension', 'application/octet-stream'), '');
  });
});

describe('compareTrackSizeError', () => {
  it('passes tracks at or under the server per-track cap', () => {
    assert.equal(compareTrackSizeError(MAX_COMPARE_TRACK_BYTES, 'Your reading'), null);
    assert.equal(compareTrackSizeError(1024, 'Your reading'), null);
  });

  it('explains oversized tracks without blocking local playback', () => {
    const err = compareTrackSizeError(MAX_COMPARE_TRACK_BYTES + 1, 'The reference track');
    assert.ok(err);
    assert.match(err, /The reference track is 14\.3 MB, over the per-track size limit/);
    assert.match(err, /still plays locally/);
  });
});
