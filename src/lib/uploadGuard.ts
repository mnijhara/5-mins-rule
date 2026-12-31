/**
 * Upload guardrails for the Audiobook Lab.
 *
 * The studio's Record stage already caps uploads (45 MB, audio/video only),
 * but the Audiobook Lab accepted any file of any size: a several-hundred-MB
 * clip was fully decoded for duration/acoustics, written to IndexedDB, and
 * only failed much later when AI comparison hit the server's per-track cap.
 * These checks run before any of that work, and mirror the server's media
 * allowlist (server.ts ALLOWED_MEDIA_MIME_TYPES) so a file that passes here
 * is not rejected with a 415 at compare time.
 */

// Same ceiling as the Record stage upload and the analyze-speech endpoint.
export const MAX_AUDIOBOOK_UPLOAD_BYTES = 45 * 1024 * 1024; // 45 MB

// The compare endpoint caps each track at 20,000,000 base64 characters,
// i.e. 15,000,000 decoded bytes. Checking before base64-encoding both
// tracks avoids holding two huge strings in memory just to earn a 413.
export const MAX_COMPARE_TRACK_BYTES = 15_000_000;

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/flac',
  'audio/3gpp',
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/webm',
  'video/mp4',
  'video/quicktime',
  'video/x-m4v',
  'video/mpeg',
  'video/ogg',
  'video/x-matroska',
  'video/3gpp',
]);

const EXTENSION_MIME_TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  webm: 'audio/webm',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  mpg: 'video/mpeg',
  mpeg: 'video/mpeg',
  '3gp': 'audio/3gpp',
};

/**
 * Resolve a usable media MIME type for an uploaded file. Some browsers
 * report an empty type (or application/octet-stream) for perfectly good
 * .m4a/.flac files; falling back to the extension keeps the type sent to
 * the AI honest instead of defaulting everything to audio/webm.
 * Returns '' when nothing recognisable can be determined.
 */
export function resolveMediaMimeType(name: string, type: string): string {
  const declared = (type || '').split(';')[0].trim().toLowerCase();
  if (declared && declared !== 'application/octet-stream') {
    return declared;
  }
  const ext = name.toLowerCase().split('.').pop() || '';
  return EXTENSION_MIME_TYPES[ext] || '';
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface UploadFileLike {
  name: string;
  size: number;
  type: string;
}

export type UploadValidation =
  | { ok: true; mimeType: string }
  | { ok: false; error: string };

/**
 * Validate an Audiobook Lab upload before it is decoded or persisted.
 * `kind: 'user'` mirrors the user-clip picker (audio or video);
 * `kind: 'ref'` mirrors the reference picker (audio only).
 */
export function validateAudiobookUpload(
  file: UploadFileLike,
  kind: 'user' | 'ref'
): UploadValidation {
  if (!file || !Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'That file is empty. Choose a recording with audio in it.' };
  }
  if (file.size > MAX_AUDIOBOOK_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `That file is ${formatMegabytes(file.size)}. Please upload a clip under 45 MB — a shorter excerpt or a lower-bitrate export works best for shadowing practice.`,
    };
  }

  const mimeType = resolveMediaMimeType(file.name, file.type);
  const isAudio = ALLOWED_AUDIO_MIME_TYPES.has(mimeType);
  const isVideo = ALLOWED_VIDEO_MIME_TYPES.has(mimeType);

  if (kind === 'ref' && !isAudio) {
    return {
      ok: false,
      error:
        'The reference track needs to be an audio file (.mp3, .wav, .m4a, .ogg, .flac or .aac).',
    };
  }
  if (kind === 'user' && !isAudio && !isVideo) {
    return {
      ok: false,
      error:
        'Unsupported file format. Please upload an audio or video clip (.mp3, .wav, .m4a, .ogg, .mp4, .mov or .webm).',
    };
  }

  return { ok: true, mimeType };
}

/**
 * Pre-flight check for AI comparison: returns a plain-language error when a
 * track is over the server's per-track cap, or null when it can be sent.
 */
export function compareTrackSizeError(size: number, label: string): string | null {
  if (Number.isFinite(size) && size > MAX_COMPARE_TRACK_BYTES) {
    return `${label} is ${formatMegabytes(size)}, over the per-track size limit for AI comparison. It still plays locally — upload a shorter or lower-bitrate version to run the comparison.`;
  }
  return null;
}
