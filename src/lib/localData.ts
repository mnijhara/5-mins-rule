import type {
  AudiobookComparison,
  AudiobookSession,
  MirrorSession,
  MirrorStep,
  ObservationNote,
  TranscriptAnalysis,
  VisualAudit,
} from '../types/mirror';

/**
 * Everything VoiceMirror keeps lives on the user's device (IndexedDB +
 * localStorage), so a legacy record, a half-written value, or manual
 * tampering must never white-screen the studio. These sanitizers are the
 * read-side boundary: unknown persisted shapes go in, values the UI can
 * safely render come out. Unrecoverable entries (no id / no creation date
 * for sessions, no label for habits) are dropped; everything else is
 * coerced to a sane default rather than trusted.
 */

export interface StoryEntry {
  id: string;
  title: string;
  category: 'high-stakes' | 'vulnerable' | 'humorous';
  when: string;
  where: string;
  who: string;
  what: string;
  spark: string;
  point: string;
  link: string;
  createdAt: number;
}

export interface FocusHabit {
  id: string;
  label: string;
  channel: 'vocal' | 'visual' | 'verbal';
  repsCompleted: number;
  createdAt: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown, fallback = '', max = 2000): string {
  return typeof value === 'string' ? value.slice(0, max) : fallback;
}

function num(value: unknown, fallback = 0, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function bool(value: unknown): boolean {
  return value === true;
}

function strArray(value: unknown, maxItems = 20, maxLen = 500): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .slice(0, maxItems)
    .map((item) => item.slice(0, maxLen));
}

/** Unique id, synthesising a stable one for recovered legacy entries. */
function uniqueId(value: unknown, seen: Set<string>, prefix: string, index: number): string {
  let id = typeof value === 'string' && value.trim() ? value.slice(0, 200) : `${prefix}-${index}`;
  if (seen.has(id)) id = `${id}-${index}`;
  seen.add(id);
  return id;
}

const STORY_CATEGORIES: StoryEntry['category'][] = ['high-stakes', 'vulnerable', 'humorous'];

export function sanitizeStoryEntries(value: unknown): StoryEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const stories: StoryEntry[] = [];
  value.slice(0, 500).forEach((entry, index) => {
    if (!isRecord(entry)) return;
    const title = str(entry.title, '', 300).trim();
    if (!title) return;
    stories.push({
      id: uniqueId(entry.id, seen, 'recovered-story', index),
      title,
      category: STORY_CATEGORIES.includes(entry.category as StoryEntry['category'])
        ? (entry.category as StoryEntry['category'])
        : 'high-stakes',
      when: str(entry.when, '', 300),
      where: str(entry.where, '', 300),
      who: str(entry.who, '', 300),
      what: str(entry.what, '', 1000),
      spark: str(entry.spark, '', 1000),
      point: str(entry.point, '', 1000),
      link: str(entry.link, '', 1000),
      createdAt: num(entry.createdAt, 0),
    });
  });
  return stories;
}

const HABIT_CHANNELS: FocusHabit['channel'][] = ['vocal', 'visual', 'verbal'];

export function sanitizeFocusHabits(value: unknown): FocusHabit[] {
  if (!Array.isArray(value)) return [];
  const seenIds = new Set<string>();
  const seenLabels = new Set<string>();
  const habits: FocusHabit[] = [];
  value.forEach((entry, index) => {
    if (habits.length >= 4 || !isRecord(entry)) return;
    const label = str(entry.label, '', 300).trim();
    if (!label || seenLabels.has(label.toLowerCase())) return;
    seenLabels.add(label.toLowerCase());
    habits.push({
      id: uniqueId(entry.id, seenIds, 'recovered-habit', index),
      label,
      channel: HABIT_CHANNELS.includes(entry.channel as FocusHabit['channel'])
        ? (entry.channel as FocusHabit['channel'])
        : 'vocal',
      repsCompleted: Math.floor(num(entry.repsCompleted, 0, 0, 100000)),
      createdAt: num(entry.createdAt, 0),
    });
  });
  return habits;
}

function sanitizeNotes(value: unknown): ObservationNote[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const notes: ObservationNote[] = [];
  value.slice(0, 500).forEach((entry, index) => {
    if (!isRecord(entry) || typeof entry.text !== 'string') return;
    notes.push({
      id: uniqueId(entry.id, seen, 'recovered-note', index),
      step: entry.step === 4 ? 4 : 3,
      timestampSeconds: num(entry.timestampSeconds, 0, 0, 86400),
      category: str(entry.category, 'Observation', 100),
      text: entry.text.slice(0, 2000),
      createdAt: num(entry.createdAt, 0),
    });
  });
  return notes;
}

function sanitizeTranscript(value: unknown): TranscriptAnalysis | undefined {
  if (!isRecord(value)) return undefined;
  const verbatimTranscript = str(value.verbatimTranscript, '', 200000);
  const summary = str(value.summary, '', 5000);
  if (!verbatimTranscript && !summary) return undefined;
  const vocal = isRecord(value.vocalObservations) ? value.vocalObservations : null;
  return {
    verbatimTranscript,
    generatedAt: num(value.generatedAt, 0),
    summary,
    totalWords: Math.floor(num(value.totalWords, 0, 0, 1000000)),
    wordsPerMinute: Math.floor(num(value.wordsPerMinute, 0, 0, 2000)),
    pacingAssessment: str(value.pacingAssessment, '', 2000),
    ...(vocal
      ? {
          vocalObservations: {
            rateAndPauses: str(vocal.rateAndPauses, '', 2000),
            pitchAndMelody: str(vocal.pitchAndMelody, '', 2000),
            volumeAndTonality: str(vocal.volumeAndTonality, '', 2000),
            ...(typeof vocal.storytellingNote === 'string'
              ? { storytellingNote: vocal.storytellingNote.slice(0, 2000) }
              : {}),
          },
        }
      : {}),
    fillerBreakdown: Array.isArray(value.fillerBreakdown)
      ? value.fillerBreakdown
          .filter(isRecord)
          .filter((f) => typeof f.word === 'string' && f.word.trim())
          .slice(0, 50)
          .map((f) => ({
            word: (f.word as string).slice(0, 50),
            count: Math.floor(num(f.count, 0, 0, 100000)),
          }))
      : [],
    segments: Array.isArray(value.segments)
      ? value.segments
          .filter(isRecord)
          .slice(0, 200)
          .map((s) => ({
            startSeconds: num(s.startSeconds, 0, 0, 86400),
            endSeconds: num(s.endSeconds, 0, 0, 86400),
            text: str(s.text, '', 5000),
            fillersFound: strArray(s.fillersFound, 20, 50),
            ...(typeof s.deliveryNote === 'string'
              ? { deliveryNote: s.deliveryNote.slice(0, 1000) }
              : {}),
          }))
      : [],
    strengths: strArray(value.strengths),
    frictionPoints: strArray(value.frictionPoints),
    nextTakeDrills: strArray(value.nextTakeDrills),
  };
}

function sanitizeVisualAudit(value: unknown): VisualAudit | undefined {
  if (!isRecord(value)) return undefined;
  return {
    generatedAt: num(value.generatedAt, 0),
    handGestures: str(value.handGestures, '', 2000),
    facialCongruence: str(value.facialCongruence, '', 2000),
    postureAndStance: str(value.postureAndStance, '', 2000),
    eyeLineStability: str(value.eyeLineStability, '', 2000),
    topVisualCue: str(value.topVisualCue, '', 2000),
  };
}

const STEPS: MirrorStep[] = [1, 2, 3, 4, 5];

export function sanitizeMirrorSession(value: unknown): MirrorSession | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || !value.id.trim()) return null;
  if (typeof value.createdAt !== 'number' || !Number.isFinite(value.createdAt) || value.createdAt <= 0) {
    return null;
  }
  const listen = isRecord(value.listenChecklist) ? value.listenChecklist : {};
  const watch = isRecord(value.watchChecklist) ? value.watchChecklist : {};
  const transcript = sanitizeTranscript(value.transcript);
  const visualAudit = sanitizeVisualAudit(value.visualAudit);
  return {
    id: value.id.slice(0, 200),
    title: str(value.title, '', 300).trim() || 'Untitled take',
    prompt: str(value.prompt, '', 2000),
    createdAt: value.createdAt,
    unlockAt: num(value.unlockAt, value.createdAt),
    bypassWait: bool(value.bypassWait),
    durationSeconds: num(value.durationSeconds, 0, 0, 86400),
    hasVideo: bool(value.hasVideo),
    ...(typeof value.videoMimeType === 'string'
      ? { videoMimeType: value.videoMimeType.slice(0, 100) }
      : {}),
    audioMimeType: str(value.audioMimeType, 'audio/webm', 100) || 'audio/webm',
    currentStep: STEPS.includes(value.currentStep as MirrorStep)
      ? (value.currentStep as MirrorStep)
      : 1,
    completedSteps: Array.isArray(value.completedSteps)
      ? STEPS.filter((step) => (value.completedSteps as unknown[]).includes(step))
      : [],
    listenChecklist: {
      vocalVariety: bool(listen.vocalVariety),
      pacingAndPauses: bool(listen.pacingAndPauses),
      fillerAwareness: bool(listen.fillerAwareness),
      sentenceEndings: bool(listen.sentenceEndings),
      volumeAndProjection: bool(listen.volumeAndProjection),
      tonalityAndEmotion: bool(listen.tonalityAndEmotion),
    },
    watchChecklist: {
      handGestures: bool(watch.handGestures),
      facialCongruence: bool(watch.facialCongruence),
      postureAndStance: bool(watch.postureAndStance),
      eyeLineStability: bool(watch.eyeLineStability),
    },
    notes: sanitizeNotes(value.notes),
    ...(visualAudit ? { visualAudit } : {}),
    ...(transcript ? { transcript } : {}),
  };
}

function sanitizeComparison(value: unknown): AudiobookComparison | undefined {
  if (!isRecord(value)) return undefined;
  return {
    generatedAt: num(value.generatedAt, 0),
    overallTakeaway: str(value.overallTakeaway, '', 5000),
    userWpm: Math.floor(num(value.userWpm, 0, 0, 2000)),
    audiobookWpm: Math.floor(num(value.audiobookWpm, 0, 0, 2000)),
    dimensions: Array.isArray(value.dimensions)
      ? value.dimensions
          .filter(isRecord)
          .slice(0, 20)
          .map((d) => ({
            pillar: str(d.pillar, '', 200),
            yourDelivery: str(d.yourDelivery, '', 2000),
            audiobookDelivery: str(d.audiobookDelivery, '', 2000),
            keyShift: str(d.keyShift, '', 2000),
          }))
      : [],
    standoutMoments: strArray(value.standoutMoments),
    imitationDrills: strArray(value.imitationDrills),
  };
}

export function sanitizeAudiobookSession(value: unknown): AudiobookSession | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || !value.id.trim()) return null;
  if (typeof value.createdAt !== 'number' || !Number.isFinite(value.createdAt) || value.createdAt <= 0) {
    return null;
  }
  const comparison = sanitizeComparison(value.comparison);
  return {
    id: value.id.slice(0, 200),
    title: str(value.title, '', 300).trim() || 'Untitled read',
    passageText: str(value.passageText, '', 50000),
    voiceName: str(value.voiceName, '', 200),
    styleLabel: str(value.styleLabel, '', 200),
    referenceSource: value.referenceSource === 'uploaded-clip' ? 'uploaded-clip' : 'ai-narrator',
    createdAt: value.createdAt,
    userDurationSeconds: num(value.userDurationSeconds, 0, 0, 86400),
    refDurationSeconds: num(value.refDurationSeconds, 0, 0, 86400),
    ...(comparison ? { comparison } : {}),
  };
}
