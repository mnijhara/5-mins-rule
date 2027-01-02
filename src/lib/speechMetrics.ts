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

/**
 * A gap between transcript segments longer than this counts as a "long
 * pause". Speech-coaching tools commonly flag silences over ~2s: after a
 * key point that is deliberate emphasis, mid-thought it usually means the
 * speaker lost their place — so the metric is reported neutrally, with the
 * longest pause located, for the speaker to judge which it was.
 */
export const LONG_PAUSE_SECONDS = 2;

export interface PauseAnalysis {
  /** Gaps between segments longer than LONG_PAUSE_SECONDS. */
  longPauseCount: number;
  /** Sum of those long gaps, in seconds (1 decimal). */
  totalLongPauseSeconds: number;
  /** Largest gap between any two segments, long or not (1 decimal). */
  longestPauseSeconds: number;
  /** Where that largest gap begins (end of the preceding segment). */
  longestPauseStartSeconds: number;
}

/**
 * A sentence longer than this many words counts as "long". Speech coaches
 * that report conciseness (e.g. Orai) flag rambling, hard-to-follow answers;
 * sentence length is the deterministic on-device proxy: past ~30 words a
 * listener has to hold too much before the thought lands.
 */
export const LONG_SENTENCE_WORDS = 30;

export interface SentenceAnalysis {
  sentenceCount: number;
  /** Mean words per sentence (1 decimal). */
  averageWordsPerSentence: number;
  longestSentenceWords: number;
  /** Sentences longer than LONG_SENTENCE_WORDS. */
  longSentenceCount: number;
}

export interface RepeatAnalysis {
  /** Adjacent repeats of a function word ("the the", "I I") within a sentence. */
  repeatCount: number;
  repeatsPer100Words: number;
  /** Most-repeated word, or null when there are no repeats. */
  topRepeatedWord: string | null;
}

export interface DisfluencyAnalysis {
  /** AI-counted fillers, clamped to a non-negative integer. */
  fillerCount: number;
  /** Adjacent function-word repeats (see analyzeRepeats). */
  repeatCount: number;
  /** Fillers + repeats. Restarts/repairs are not counted (see below). */
  totalCount: number;
  /** Fillers + repeats per 100 words (1 decimal). */
  per100Words: number;
}

export interface HedgeAnalysis {
  /** Hedge phrases ("I think", "kind of", "maybe", minimising "just"). */
  hedgeCount: number;
  hedgesPer100Words: number;
  /** Most-used hedge phrase, or null when there are none. */
  topHedge: string | null;
}

export interface SentenceOpenerAnalysis {
  sentenceCount: number;
  /** Most common first word of a sentence. */
  topOpener: string;
  topOpenerCount: number;
  /** Share of sentences starting with topOpener, percent (1 decimal). */
  topOpenerSharePercent: number;
  /**
   * True when one opener starts at least 3 sentences and 30% of them —
   * the classic crutch pattern ("So, ..." opening nearly every thought).
   * Below that the UI hides the metric rather than nagging about variety.
   */
  isMonotonous: boolean;
}

export interface TalkTimeAnalysis {
  /** Seconds covered by merged transcript segments, clamped to the recording. */
  speakingSeconds: number;
  /** Share of the recording covered by segments, percent (1 decimal). */
  coveragePercent: number;
  /**
   * Words per minute while actually speaking (net pace), or null when the
   * sample is too small. Gross WPM includes silence, so a clear gross pace
   * can mask rushed delivery separated by long pauses; net pace exposes it.
   */
  netWordsPerMinute: number | null;
}

/**
 * Window for vocabulary variety. Plain type-token ratio (unique / total)
 * falls mechanically as a transcript grows, so it cannot compare a 1-minute
 * answer with a 5-minute one; moving-average TTR over fixed windows is the
 * standard length-fair correction. 50 words is short enough that a typical
 * recording yields several windows, long enough to be stable.
 */
export const VOCABULARY_WINDOW_WORDS = 50;

export interface VocabularyVarietyAnalysis {
  windowWords: number;
  /** Mean distinct words per window (1 decimal), at most windowWords. */
  averageUniqueWords: number;
  /** averageUniqueWords as a percent of the window (1 decimal). */
  varietyPercent: number;
}

export interface AudienceFocusAnalysis {
  /** You-forms: you/your/yours/yourself/yourselves and contractions. */
  audienceCount: number;
  /** We-forms: we/us/our/ours/ourselves and contractions. */
  inclusiveCount: number;
  /** I-forms: i/me/my/mine/myself and contractions. */
  speakerCount: number;
  /** You-forms as a percent of all three groups (1 decimal). */
  audienceSharePercent: number;
}

export interface SignpostAnalysis {
  /** All recognised signposts (see analyzeSignposts for the marker list). */
  totalCount: number;
  signpostsPer100Words: number;
  /** How many of the six kinds below appear at least once (0–6). */
  kindsPresent: number;
  sequenceCount: number;
  contrastCount: number;
  additionCount: number;
  exampleCount: number;
  resultCount: number;
  conclusionCount: number;
}

export interface QuestionAnalysis {
  sentenceCount: number;
  /** Terminated sentences ending in a question mark (see analyzeQuestions). */
  questionCount: number;
  /** Questions as a percent of terminated sentences (1 decimal). */
  questionSharePercent: number;
  questionsPer100Words: number;
  /** True when the first terminated sentence is a question. */
  opensWithQuestion: boolean;
}

export interface NumericDetailAnalysis {
  /** Digit-form numbers ("18%", "1,250", "3.5"); a date/range counts once. */
  digitCount: number;
  /** Spelled-out number phrases ("twenty five", "three"); a phrase counts once. */
  spelledCount: number;
  numericCount: number;
  numbersPer100Words: number;
}

export interface AbsoluteAnalysis {
  /** Curated absolute terms ("always", "everyone", "no one"); see analyzeAbsolutes. */
  absoluteCount: number;
  absolutesPer100Words: number;
  /** Distinct absolute terms found, most frequent first (ties alphabetical). */
  terms: string[];
}

export interface PassiveVoiceAnalysis {
  /** Likely passive constructions (be/get + past participle); see analyzePassiveVoice. */
  passiveCount: number;
  passivesPer100Words: number;
  /** Distinct example constructions, most frequent first (ties alphabetical, max 6). */
  examples: string[];
}

export interface AcronymAnalysis {
  /** All-caps shortened forms ("KPI", "ROI"); see analyzeAcronyms. */
  acronymCount: number;
  acronymsPer100Words: number;
  /** Distinct shortened forms found. */
  distinctCount: number;
  /**
   * Distinct forms whose first use has no parenthetical expansion in
   * the transcript, most frequent first (ties alphabetical, max 6).
   */
  undefinedTerms: string[];
}

export interface SentenceRhythmAnalysis {
  /** Terminated sentences of 3+ words measured; see analyzeSentenceRhythm. */
  sentenceCount: number;
  /** Sentences of at most SHORT_SENTENCE_WORDS words. */
  shortSentenceCount: number;
  shortSentenceSharePercent: number;
  /** Population standard deviation of sentence lengths, in words. */
  lengthStdDevWords: number;
  shortestSentenceWords: number;
}

export interface LongWordAnalysis {
  /** Alphabetic words measured (digit-form numbers excluded). */
  alphabeticWordCount: number;
  /** Words of at least LONG_WORD_LETTERS letters; see analyzeLongWords. */
  longWordCount: number;
  longWordSharePercent: number;
  /** Mean letters per alphabetic word (1 decimal). */
  averageLettersPerWord: number;
  /** Distinct long words, most frequent first (ties alphabetical, max 6). */
  terms: string[];
}

export interface NominalizationAnalysis {
  /** Alphabetic words measured (digit-form numbers excluded). */
  alphabeticWordCount: number;
  /** Likely nominalizations by suffix check; see analyzeNominalizations. */
  nominalizationCount: number;
  nominalizationsPer100Words: number;
  /** Distinct terms, most frequent first (ties alphabetical, max 6). */
  terms: string[];
}

export interface WordyPhraseAnalysis {
  /** Alphabetic words measured (digit-form numbers excluded). */
  alphabeticWordCount: number;
  /** Known wordy phrases found; see analyzeWordyPhrases. */
  wordyPhraseCount: number;
  wordyPhrasesPer100Words: number;
  /** Distinct "phrase → shorter swap", most frequent first (max 6). */
  phrases: string[];
}

export interface ClicheAnalysis {
  /** Alphabetic words measured (digit-form numbers excluded). */
  alphabeticWordCount: number;
  /** Known clichés found; see analyzeCliches. */
  clicheCount: number;
  clichesPer100Words: number;
  /** Distinct clichés found, most frequent first (ties alphabetical, max 6). */
  phrases: string[];
}

export interface IntensifierAnalysis {
  /** Alphabetic words measured (digit-form numbers excluded). */
  alphabeticWordCount: number;
  /** Known intensifiers found; see analyzeIntensifiers. */
  intensifierCount: number;
  intensifiersPer100Words: number;
  /** Distinct intensifiers found, most frequent first (ties alphabetical, max 6). */
  terms: string[];
}

export interface ExistentialThereAnalysis {
  /** Alphabetic words measured (digit-form numbers excluded). */
  alphabeticWordCount: number;
  /** Existential "there" constructions found; see analyzeExistentialThere. */
  existentialCount: number;
  existentialsPer100Words: number;
  /** Distinct forms found, most frequent first (ties alphabetical, max 6). */
  phrases: string[];
}

export interface SpeechMetrics {
  wordCount: number;
  wordsPerMinute: number | null;
  paceBand: PaceBand | null;
  fillerPerMinute: number | null;
  fillerPer100Words: number | null;
  /** Slowest/fastest qualifying segment pace, or null when segments are too short to judge. */
  segmentPaceRange: { minWpm: number; maxWpm: number; fastestStartSeconds: number } | null;
  /** Pause gaps between segments, or null with fewer than two usable segments. */
  pauseAnalysis: PauseAnalysis | null;
  /** Sentence-length conciseness, or null when punctuation is too sparse to judge. */
  sentenceAnalysis: SentenceAnalysis | null;
  /** Adjacent function-word repeats, or null under 20 words (too small to judge). */
  repeatAnalysis: RepeatAnalysis | null;
  /** Fillers + repeats per 100 words, or null under 20 words. */
  disfluencyAnalysis: DisfluencyAnalysis | null;
  /** Hedge phrases, or null under 20 words (too small to judge). */
  hedgeAnalysis: HedgeAnalysis | null;
  /** Repeated sentence openers, or null when punctuation is too sparse. */
  sentenceOpenerAnalysis: SentenceOpenerAnalysis | null;
  /** Segment coverage / net speaking pace, or null without usable timestamps. */
  talkTimeAnalysis: TalkTimeAnalysis | null;
  /** Moving-average vocabulary variety, or null under one full window. */
  vocabularyVarietyAnalysis: VocabularyVarietyAnalysis | null;
  /** You/we/I pronoun balance, or null when too short/sparse to judge. */
  audienceFocusAnalysis: AudienceFocusAnalysis | null;
  /** Structural signposts by kind, or null under 50 words. Zero is shown. */
  signpostAnalysis: SignpostAnalysis | null;
  /** Questions among terminated sentences, or null when punctuation is too sparse. */
  questionAnalysis: QuestionAnalysis | null;
  /** Concrete numeric specifics, or null under 50 words. Zero is shown. */
  numericDetailAnalysis: NumericDetailAnalysis | null;
  /** Absolute claims, or null under 50 words. Zero is shown. */
  absoluteAnalysis: AbsoluteAnalysis | null;
  /** Likely passive constructions, or null under 50 words. Zero is shown. */
  passiveVoiceAnalysis: PassiveVoiceAnalysis | null;
  /** All-caps acronyms/initialisms, or null under 50 words. Zero is shown. */
  acronymAnalysis: AcronymAnalysis | null;
  /** Sentence-length variety, or null when punctuation is too sparse. */
  sentenceRhythmAnalysis: SentenceRhythmAnalysis | null;
  /** Long (9+ letter) words, or null under 50 alphabetic words. Zero is shown. */
  longWordAnalysis: LongWordAnalysis | null;
  /** Likely nominalizations, or null under 50 alphabetic words. Zero is shown. */
  nominalizationAnalysis: NominalizationAnalysis | null;
  /** Known wordy phrases, or null under 50 alphabetic words. Zero is shown. */
  wordyPhraseAnalysis: WordyPhraseAnalysis | null;
  /** Known clichés, or null under 50 alphabetic words. Zero is shown. */
  clicheAnalysis: ClicheAnalysis | null;
  /** Known intensifiers, or null under 50 alphabetic words. Zero is shown. */
  intensifierAnalysis: IntensifierAnalysis | null;
  /** Existential "there" constructions, or null under 50 alphabetic words. Zero is shown. */
  existentialThereAnalysis: ExistentialThereAnalysis | null;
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

/**
 * Measure silence between transcript segments. Segment timestamps come
 * from the model, so they are untrusted: non-finite or backwards segments
 * are dropped, the rest are sorted, and overlapping segments are merged
 * via a running end cursor so a nested segment cannot invent a pause.
 * Fewer than two usable segments yields null, not a fabricated "0 pauses".
 */
export function analyzePauses(
  segments: readonly TranscriptSegment[] | null | undefined
): PauseAnalysis | null {
  const usable = (segments ?? [])
    .filter(
      (s) =>
        s &&
        Number.isFinite(s.startSeconds) &&
        Number.isFinite(s.endSeconds) &&
        s.endSeconds > s.startSeconds &&
        s.startSeconds >= 0
    )
    .slice()
    .sort((a, b) => a.startSeconds - b.startSeconds);
  if (usable.length < 2) return null;

  let cursorEnd = usable[0].endSeconds;
  let longPauseCount = 0;
  let totalLongPauseSeconds = 0;
  let longestPauseSeconds = 0;
  let longestPauseStartSeconds = cursorEnd;

  for (const segment of usable.slice(1)) {
    const gap = segment.startSeconds - cursorEnd;
    if (gap > 0) {
      if (gap > longestPauseSeconds) {
        longestPauseSeconds = gap;
        longestPauseStartSeconds = cursorEnd;
      }
      if (gap > LONG_PAUSE_SECONDS) {
        longPauseCount += 1;
        totalLongPauseSeconds += gap;
      }
    }
    cursorEnd = Math.max(cursorEnd, segment.endSeconds);
  }

  return {
    longPauseCount,
    totalLongPauseSeconds: round1(totalLongPauseSeconds),
    longestPauseSeconds: round1(longestPauseSeconds),
    longestPauseStartSeconds: round1(longestPauseStartSeconds),
  };
}

/**
 * Measure sentence length from transcript punctuation. Model transcripts
 * are not always punctuated, so this refuses to guess: fewer than three
 * terminated sentences, or terminated sentences covering under 60% of the
 * words, yields null (metric hidden) rather than a fabricated average.
 * Fragments under three words (abbreviations like "e.g.", decimals) are
 * dropped so punctuation artefacts do not drag the average down.
 */
function terminatedSentences(text: string): string[] {
  // Common abbreviations carry a full stop that is not a sentence end.
  const cleaned = text.replace(
    /\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|approx|fig)\./gi,
    (match) => match.replace(/\./g, '')
  );
  // Fragments under three words are punctuation artefacts, not sentences.
  return (cleaned.match(/[^.!?]+[.!?]+/g) ?? []).filter(
    (sentence) => countWords(sentence) >= 3
  );
}

export function analyzeSentences(
  transcript: string | null | undefined
): SentenceAnalysis | null {
  const text = transcript ?? '';
  const totalWords = countWords(text);
  if (totalWords === 0) return null;

  const lengths = terminatedSentences(text).map((sentence) =>
    countWords(sentence)
  );
  if (lengths.length < 3) return null;

  const coveredWords = lengths.reduce((sum, words) => sum + words, 0);
  if (coveredWords < totalWords * 0.6) return null;

  return {
    sentenceCount: lengths.length,
    averageWordsPerSentence: round1(coveredWords / lengths.length),
    longestSentenceWords: Math.max(...lengths),
    longSentenceCount: lengths.filter((words) => words > LONG_SENTENCE_WORDS)
      .length,
  };
}

/**
 * Count adjacent repeats of function words — the classic restart/stutter
 * ("the the plan", "I I think"). Speech research counts repeats as a
 * disfluency class separate from fillers (~1.5 per 100 words in fluent
 * conversation), so this complements filler density rather than
 * double-counting it. Deliberately conservative to avoid false alarms:
 * only articles/pronouns/auxiliaries/prepositions/conjunctions count
 * (content-word doubles like "very very" or "ha ha" are emphasis), the
 * pair must sit inside one sentence (no terminal punctuation between),
 * and grammatically legitimate doubles ("had had", "that that") are
 * excluded by simply not listing those words. Under 20 words the sample
 * is too small, so it returns null (metric hidden), not a fake 0.
 */
const REPEATABLE_FUNCTION_WORDS = new Set([
  'the', 'a', 'an', 'i', 'you', 'he', 'she', 'we', 'they', 'it',
  'to', 'of', 'in', 'on', 'for', 'and', 'or', 'but', 'is', 'are',
  'was', 'were', 'be', 'do', 'does', 'did', 'have', 'has', 'can',
  'could', 'will', 'would', 'my', 'your', 'this', 'with', 'at',
]);

export function analyzeRepeats(
  transcript: string | null | undefined
): RepeatAnalysis | null {
  const text = transcript ?? '';
  const wordCount = countWords(text);
  if (wordCount < 20) return null;

  const tokens = [...text.matchAll(new RegExp(WORD_PATTERN.source, 'gu'))];
  const counts = new Map<string, number>();
  let repeatCount = 0;
  for (let i = 1; i < tokens.length; i++) {
    const word = tokens[i][0].toLowerCase().replace(/[’]/g, "'");
    if (word !== tokens[i - 1][0].toLowerCase().replace(/[’]/g, "'")) continue;
    if (!REPEATABLE_FUNCTION_WORDS.has(word)) continue;
    // A sentence break between the pair ("...the end. The next...") is
    // not a restart.
    const between = text.slice(
      (tokens[i - 1].index ?? 0) + tokens[i - 1][0].length,
      tokens[i].index ?? 0
    );
    if (/[.!?]/.test(between)) continue;
    repeatCount += 1;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  let topRepeatedWord: string | null = null;
  let topCount = 0;
  for (const [word, count] of counts) {
    if (count > topCount) {
      topCount = count;
      topRepeatedWord = word;
    }
  }
  return {
    repeatCount,
    repeatsPer100Words: round1((repeatCount / wordCount) * 100),
    topRepeatedWord,
  };
}

/**
 * Combine the two disfluency classes this app can count honestly —
 * AI-counted fillers and on-device adjacent repeats — into one rate
 * per 100 words, with the split kept visible. Bortfeld et al. (2001,
 * Language and Speech 44(2)) found fluent conversation averages about
 * 2.56 fillers + 1.47 repeats per 100 words (~4.0 combined); their
 * ~6/100 total also includes restarts/repairs, which cannot be
 * detected deterministically from a transcript, so this metric must
 * be labelled "fillers + repeats", never total disfluency. Under
 * 20 words returns null (metric hidden), matching analyzeRepeats.
 * The AI filler count is untrusted: non-finite becomes 0, negatives
 * clamp to 0, fractions floor.
 */
export function analyzeDisfluency(
  transcript: string | null | undefined,
  fillerCount: number
): DisfluencyAnalysis | null {
  const repeats = analyzeRepeats(transcript);
  if (!repeats) return null;
  const wordCount = countWords(transcript ?? '');
  const fillers = Number.isFinite(fillerCount)
    ? Math.max(0, Math.floor(fillerCount))
    : 0;
  const totalCount = fillers + repeats.repeatCount;
  return {
    fillerCount: fillers,
    repeatCount: repeats.repeatCount,
    totalCount,
    per100Words: round1((totalCount / wordCount) * 100),
  };
}

/**
 * Count hedge phrases — words that soften a statement while it is being
 * made ("I think maybe we could sort of wait"). Speech coaches count
 * hedges separately from fillers: a filler holds your place, a hedge
 * takes back part of the claim, and stacked hedges make strong points
 * land as unsure. One honest hedge is fine; the metric exists so the
 * speaker can see stacking and habit, not to ban uncertainty.
 *
 * Conservative to avoid false alarms: "probably"/"hopefully" are left
 * out (they often carry real probability), "just" counts only in its
 * minimising use ("I just wanted…", "just a quick…") and not its
 * temporal one ("we just shipped it"), and "what kind of…" is a literal
 * question, not a hedge. Phrases match longest-first and never overlap,
 * so "if that makes sense" is one hedge, not several. Under 20 words
 * returns null (metric hidden), not a fabricated 0.
 */
const HEDGE_PHRASES: readonly (readonly string[])[] = [
  ['if', 'that', 'makes', 'sense'],
  ['does', 'that', 'make', 'sense'],
  ['i', 'might', 'be', 'wrong'],
  ['i', 'feel', 'like'],
  ["i'm", 'not', 'sure'],
  ['i', "don't", 'know'],
  ['a', 'little', 'bit'],
  ['i', 'think'],
  ['i', 'guess'],
  ['i', 'suppose'],
  ['kind', 'of'],
  ['sort', 'of'],
  ['or', 'something'],
  ['or', 'whatever'],
  ['maybe'],
  ['perhaps'],
  ['possibly'],
  ['kinda'],
  ['sorta'],
  ['somewhat'],
];

const MINIMISING_JUST_NEXT = new Set([
  'wanted', 'want', 'think', 'thought', 'wondering', 'ask', 'asking',
  'check', 'checking', 'say', 'saying', 'a',
]);

export function analyzeHedges(
  transcript: string | null | undefined
): HedgeAnalysis | null {
  const text = transcript ?? '';
  const wordCount = countWords(text);
  if (wordCount < 20) return null;

  const tokens = [...text.matchAll(new RegExp(WORD_PATTERN.source, 'gu'))].map(
    (match) => match[0].toLowerCase().replace(/[’]/g, "'")
  );
  const counts = new Map<string, number>();
  let hedgeCount = 0;
  const record = (phrase: string) => {
    hedgeCount += 1;
    counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
  };

  for (let i = 0; i < tokens.length; ) {
    const phrase = HEDGE_PHRASES.find(
      (candidate) =>
        candidate.every((word, offset) => tokens[i + offset] === word) &&
        // "What kind of…" asks a literal question.
        !(
          candidate[0] === 'kind' &&
          (tokens[i - 1] === 'what' || tokens[i - 1] === 'which')
        )
    );
    if (phrase) {
      record(phrase.join(' '));
      i += phrase.length;
      continue;
    }
    if (
      tokens[i] === 'just' &&
      (tokens[i - 1] === 'i' || MINIMISING_JUST_NEXT.has(tokens[i + 1] ?? ''))
    ) {
      record('just');
    }
    i += 1;
  }

  let topHedge: string | null = null;
  let topCount = 0;
  for (const [phrase, count] of counts) {
    if (count > topCount) {
      topCount = count;
      topHedge = phrase;
    }
  }
  return {
    hedgeCount,
    hedgesPer100Words: round1((hedgeCount / wordCount) * 100),
    topHedge,
  };
}

/**
 * Measure repeated sentence openers — the crutch pattern where nearly
 * every thought starts the same way ("So, I thought... So, I'd like...
 * So, my answer..."). Toastmasters' Ah-Counter reports overused words
 * used as a crutch, and coaches advise looking for where a crutch sits;
 * a habitual opener is invisible to the speaker but obvious to listeners,
 * and varying it (or opening on the subject itself) makes each thought
 * land as its own. Deliberate repetition (anaphora) is a real device, so
 * this is reported neutrally and only surfaced when one opener starts at
 * least 3 sentences and 30% of them.
 *
 * Same honesty guards as sentence length: fewer than five terminated
 * sentences, or terminated sentences covering under 60% of the words,
 * yields null (metric hidden) rather than guessing sentence boundaries
 * the transcript does not mark.
 */
export function analyzeSentenceOpeners(
  transcript: string | null | undefined
): SentenceOpenerAnalysis | null {
  const text = transcript ?? '';
  const totalWords = countWords(text);
  if (totalWords === 0) return null;

  const sentences = terminatedSentences(text);
  if (sentences.length < 5) return null;
  const coveredWords = sentences.reduce(
    (sum, sentence) => sum + countWords(sentence),
    0
  );
  if (coveredWords < totalWords * 0.6) return null;

  const counts = new Map<string, number>();
  for (const sentence of sentences) {
    const opener = sentence
      .match(WORD_PATTERN)?.[0]
      ?.toLowerCase()
      .replace(/[’]/g, "'");
    if (opener) counts.set(opener, (counts.get(opener) ?? 0) + 1);
  }

  let topOpener = '';
  let topOpenerCount = 0;
  for (const [opener, count] of counts) {
    if (count > topOpenerCount) {
      topOpener = opener;
      topOpenerCount = count;
    }
  }
  const topOpenerSharePercent = round1(
    (topOpenerCount / sentences.length) * 100
  );
  return {
    sentenceCount: sentences.length,
    topOpener,
    topOpenerCount,
    topOpenerSharePercent,
    isMonotonous: topOpenerCount >= 3 && topOpenerSharePercent >= 30,
  };
}

/**
 * Measure how much of the recording the transcript segments actually cover
 * and the net pace while speaking. Speech-rate research distinguishes
 * gross rate (words over total time, pauses included) from net rate (words
 * over speaking time only); reporting only gross pace can hide rushed
 * bursts separated by silence. Segment timestamps are model-supplied and
 * untrusted: non-finite segments are dropped, the rest are clamped to the
 * recording, sorted, and merged so overlaps cannot double-count speaking
 * time or push coverage past 100%. Under five seconds of covered speech,
 * or no usable segment/duration, yields null (metric hidden). Net pace
 * additionally needs at least 20 words over at least 10 speaking seconds,
 * otherwise a handful of words would swing it wildly.
 */
export function analyzeTalkTime(
  segments: readonly TranscriptSegment[] | null | undefined,
  durationSeconds: number,
  wordCount: number
): TalkTimeAnalysis | null {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return null;
  const usable = (segments ?? [])
    .filter(
      (segment) =>
        segment &&
        Number.isFinite(segment.startSeconds) &&
        Number.isFinite(segment.endSeconds)
    )
    .map((segment) => ({
      start: Math.min(Math.max(segment.startSeconds, 0), durationSeconds),
      end: Math.min(Math.max(segment.endSeconds, 0), durationSeconds),
    }))
    .filter((segment) => segment.end > segment.start)
    .sort((a, b) => a.start - b.start);
  if (usable.length === 0) return null;

  let speakingSeconds = 0;
  let mergeStart = usable[0].start;
  let mergeEnd = usable[0].end;
  for (const segment of usable.slice(1)) {
    if (segment.start <= mergeEnd) {
      mergeEnd = Math.max(mergeEnd, segment.end);
    } else {
      speakingSeconds += mergeEnd - mergeStart;
      mergeStart = segment.start;
      mergeEnd = segment.end;
    }
  }
  speakingSeconds += mergeEnd - mergeStart;
  if (speakingSeconds < 5) return null;

  return {
    speakingSeconds: round1(speakingSeconds),
    coveragePercent: round1((speakingSeconds / durationSeconds) * 100),
    netWordsPerMinute:
      wordCount >= 20 && speakingSeconds >= 10
        ? Math.round(wordCount / (speakingSeconds / 60))
        : null,
  };
}

/**
 * Vocabulary variety as moving-average type-token ratio: slide a fixed
 * 50-word window one word at a time and average the distinct-word count.
 * Case and curly apostrophes are normalised so "Don't" and "don't" are one
 * word; inflections are not stemmed ("run"/"running" stay distinct), so
 * this measures surface variety, not vocabulary depth. Reported neutrally
 * with no benchmark — variety depends on topic, and repeating key terms is
 * often good speaking. Under one full window yields null.
 */
export function analyzeVocabularyVariety(
  transcript: string
): VocabularyVarietyAnalysis | null {
  const tokens = (transcript.match(WORD_PATTERN) ?? []).map((word) =>
    word.toLowerCase().replace(/’/g, "'")
  );
  if (tokens.length < VOCABULARY_WINDOW_WORDS) return null;

  const frequencies = new Map<string, number>();
  let distinct = 0;
  const add = (word: string) => {
    const count = frequencies.get(word) ?? 0;
    if (count === 0) distinct += 1;
    frequencies.set(word, count + 1);
  };
  const remove = (word: string) => {
    const count = (frequencies.get(word) ?? 1) - 1;
    if (count === 0) {
      frequencies.delete(word);
      distinct -= 1;
    } else {
      frequencies.set(word, count);
    }
  };

  for (let i = 0; i < VOCABULARY_WINDOW_WORDS; i += 1) add(tokens[i]);
  let distinctTotal = distinct;
  for (let i = VOCABULARY_WINDOW_WORDS; i < tokens.length; i += 1) {
    remove(tokens[i - VOCABULARY_WINDOW_WORDS]);
    add(tokens[i]);
    distinctTotal += distinct;
  }
  const windowCount = tokens.length - VOCABULARY_WINDOW_WORDS + 1;
  const averageUniqueWords = round1(distinctTotal / windowCount);
  return {
    windowWords: VOCABULARY_WINDOW_WORDS,
    averageUniqueWords,
    varietyPercent: round1((averageUniqueWords / VOCABULARY_WINDOW_WORDS) * 100),
  };
}

/**
 * Pronoun balance: you-forms (audience), we-forms (inclusive) and I-forms
 * (speaker). Audience-centred speaking advice treats second-person address
 * and inclusive "we" as engagement devices, while a talk built only on
 * I-forms can read as speaker-centred — but a personal story is legitimately
 * I-heavy, generic "you" is not always the listener, and "we" can exclude
 * the audience (speaker + team), so the three counts are reported separately
 * and neutrally, with no benchmark or judgement. Case and curly apostrophes
 * are normalised; contractions count once, with their pronoun. Under 50
 * words, or fewer than five such pronouns, yields null (metric hidden)
 * rather than a share swung by one or two words.
 */
const AUDIENCE_PRONOUNS = new Set([
  'you', 'your', 'yours', 'yourself', 'yourselves',
  "you're", "you've", "you'll", "you'd",
]);
const INCLUSIVE_PRONOUNS = new Set([
  'we', 'us', 'our', 'ours', 'ourselves',
  "we're", "we've", "we'll", "we'd",
]);
const SPEAKER_PRONOUNS = new Set([
  'i', 'me', 'my', 'mine', 'myself',
  "i'm", "i've", "i'll", "i'd",
]);

export function analyzeAudienceFocus(
  transcript: string | null | undefined
): AudienceFocusAnalysis | null {
  const tokens = ((transcript ?? '').match(WORD_PATTERN) ?? []).map((word) =>
    word.toLowerCase().replace(/’/g, "'")
  );
  if (tokens.length < 50) return null;

  let audienceCount = 0;
  let inclusiveCount = 0;
  let speakerCount = 0;
  for (const token of tokens) {
    if (AUDIENCE_PRONOUNS.has(token)) audienceCount += 1;
    else if (INCLUSIVE_PRONOUNS.has(token)) inclusiveCount += 1;
    else if (SPEAKER_PRONOUNS.has(token)) speakerCount += 1;
  }
  const total = audienceCount + inclusiveCount + speakerCount;
  if (total < 5) return null;
  return {
    audienceCount,
    inclusiveCount,
    speakerCount,
    audienceSharePercent: round1((audienceCount / total) * 100),
  };
}

/**
 * Signposts: words/phrases that tell listeners where they are in a talk —
 * sequence (first/second/finally, moving on), contrast (however, on the
 * other hand), addition (moreover, in addition), example (for example),
 * result (therefore, as a result) and conclusion (in conclusion, to sum
 * up). Presentation guidance treats one signpost at each turn as enough
 * and warns that signposting every sentence sounds mechanical, so this
 * reports the count and how many of the six kinds appear, neutrally and
 * with no target — a story may need few, a structured pitch more.
 * Conservative markers only: unambiguous phrases and -ly/transition words
 * count anywhere; bare ordinals (first/second/third/next) count only
 * sentence-initially, where they mark a point rather than describe a
 * thing ("the first train" never counts). Phrases count once and consume
 * their tokens. Under 50 words yields null; zero at 50+ words is a real
 * result and is shown, not hidden.
 */
type SignpostKind =
  | 'sequence' | 'contrast' | 'addition' | 'example' | 'result' | 'conclusion';

const SIGNPOST_PHRASES: readonly (readonly [SignpostKind, readonly string[]])[] = [
  ['sequence', ['first', 'of', 'all']],
  ['sequence', ['to', 'begin', 'with']],
  ['sequence', ['moving', 'on']],
  ['contrast', ['on', 'the', 'other', 'hand']],
  ['contrast', ['in', 'contrast']],
  ['addition', ['in', 'addition']],
  ['example', ['for', 'example']],
  ['example', ['for', 'instance']],
  ['result', ['as', 'a', 'result']],
  ['result', ['as', 'a', 'consequence']],
  ['conclusion', ['in', 'conclusion']],
  ['conclusion', ['to', 'conclude']],
  ['conclusion', ['in', 'summary']],
  ['conclusion', ['to', 'sum', 'up']],
  ['conclusion', ['in', 'short']],
];

const SIGNPOST_WORDS = new Map<string, SignpostKind>([
  ['firstly', 'sequence'], ['secondly', 'sequence'],
  ['thirdly', 'sequence'], ['finally', 'sequence'],
  ['however', 'contrast'], ['nevertheless', 'contrast'],
  ['nonetheless', 'contrast'],
  ['moreover', 'addition'], ['furthermore', 'addition'],
  ['additionally', 'addition'],
  ['therefore', 'result'], ['consequently', 'result'], ['thus', 'result'],
]);

const SENTENCE_INITIAL_SEQUENCE = new Set([
  'first', 'second', 'third', 'next',
]);

export function analyzeSignposts(
  transcript: string | null | undefined
): SignpostAnalysis | null {
  const text = transcript ?? '';
  const tokens = (text.match(WORD_PATTERN) ?? []).map((word) =>
    word.toLowerCase().replace(/’/g, "'")
  );
  if (tokens.length < 50) return null;

  const counts: Record<SignpostKind, number> = {
    sequence: 0, contrast: 0, addition: 0,
    example: 0, result: 0, conclusion: 0,
  };
  const consumed = new Array<boolean>(tokens.length).fill(false);

  // Longest phrases first so a phrase is never also counted word by word.
  const phrases = [...SIGNPOST_PHRASES].sort((a, b) => b[1].length - a[1].length);
  for (let i = 0; i < tokens.length; i += 1) {
    if (consumed[i]) continue;
    for (const [kind, phrase] of phrases) {
      if (phrase.every((word, j) => tokens[i + j] === word && !consumed[i + j])) {
        counts[kind] += 1;
        for (let j = 0; j < phrase.length; j += 1) consumed[i + j] = true;
        break;
      }
    }
  }
  for (let i = 0; i < tokens.length; i += 1) {
    if (consumed[i]) continue;
    const kind = SIGNPOST_WORDS.get(tokens[i]);
    if (kind) counts[kind] += 1;
  }

  // Bare ordinals only as sentence openers ("First, costs."), never as
  // adjectives mid-sentence. "First of all" was already counted above.
  const sentences = terminatedSentences(text);
  const openers = (sentences.length > 0 ? sentences : [text]).map(
    (sentence) =>
      ((sentence.match(WORD_PATTERN) ?? []).map((word) =>
        word.toLowerCase().replace(/’/g, "'")
      ))
  );
  for (const words of openers) {
    if (
      words.length > 0 &&
      SENTENCE_INITIAL_SEQUENCE.has(words[0]) &&
      !(words[0] === 'first' && words[1] === 'of')
    ) {
      counts.sequence += 1;
    }
  }

  const totalCount = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return {
    totalCount,
    signpostsPer100Words: round1((totalCount / tokens.length) * 100),
    kindsPresent: Object.values(counts).filter((n) => n > 0).length,
    sequenceCount: counts.sequence,
    contrastCount: counts.contrast,
    additionCount: counts.addition,
    exampleCount: counts.example,
    resultCount: counts.result,
    conclusionCount: counts.conclusion,
  };
}

/**
 * Count questions in the transcript. Presentation guidance (e.g. Stanford
 * GSB / Toastmasters, Matt Abrahams) treats a well-timed question --
 * rhetorical, polling or "what if" -- as an engagement device: listeners
 * start answering silently instead of only receiving statements. This
 * counts only what punctuation proves: terminated sentences ending in a
 * question mark. It cannot tell a rhetorical question from a real or
 * quoted one, indirect questions ("I asked whether...") do not count,
 * and questions under three words ("Why?") are dropped with other
 * punctuation fragments, so the count is a floor, not a verdict. No
 * target: a story or report may rightly ask none. Same honesty guards
 * as sentence openers -- under 50 words, fewer than five terminated
 * sentences, or terminated sentences covering under 60% of the words
 * yields null (metric hidden); a real zero is shown, not hidden.
 */
export function analyzeQuestions(
  transcript: string | null | undefined
): QuestionAnalysis | null {
  const text = transcript ?? '';
  const totalWords = countWords(text);
  if (totalWords < 50) return null;

  const sentences = terminatedSentences(text);
  if (sentences.length < 5) return null;
  const coveredWords = sentences.reduce(
    (sum, sentence) => sum + countWords(sentence),
    0
  );
  if (coveredWords < totalWords * 0.6) return null;

  const isQuestion = (sentence: string) =>
    /\?[!?]*["'\u201d\u2019)\]]*\s*$/.test(sentence.trim());
  const questionCount = sentences.filter(isQuestion).length;
  return {
    sentenceCount: sentences.length,
    questionCount,
    questionSharePercent: round1((questionCount / sentences.length) * 100),
    questionsPer100Words: round1((questionCount / totalWords) * 100),
    opensWithQuestion: isQuestion(sentences[0]),
  };
}

/**
 * Count concrete numeric specifics -- digits and spelled-out numbers.
 * Public-speaking guidance (e.g. SUNY Empire / UARK open textbooks on
 * supporting material) treats specific data as credibility- and
 * memory-building, while warning that too many numbers overwhelm, so
 * this is reported neutrally with no target: a story may need few, a
 * results update more. Conservative floor: "one" is excluded (usually a
 * pronoun/article, not a quantity) as are ordinals ("first" is a
 * signpost, counted there); adjacent spelled numbers merge into one
 * phrase ("twenty five", "five hundred thousand"); a digit date or
 * range counts once. It cannot judge whether a number is accurate,
 * relevant or well-framed, and mixed forms ("5 hundred") may count
 * twice. Under 50 words yields null; a real zero is shown.
 */
const SPELLED_NUMBERS = new Set([
  'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty',
  'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand',
  'million', 'billion', 'trillion', 'dozen',
]);

export function analyzeNumericDetails(
  transcript: string | null | undefined
): NumericDetailAnalysis | null {
  const text = transcript ?? '';
  const totalWords = countWords(text);
  if (totalWords < 50) return null;

  const digitCount =
    text.match(/\d[\d,]*(?:\.\d+)?(?:-\d[\d,]*(?:\.\d+)?)*/g)?.length ?? 0;

  const tokens = (text.match(WORD_PATTERN) ?? []).map((word) =>
    word.toLowerCase().replace(/’/g, "'")
  );
  let spelledCount = 0;
  let inPhrase = false;
  for (const token of tokens) {
    const isNumber = token
      .split('-')
      .every((part) => SPELLED_NUMBERS.has(part));
    if (isNumber && !inPhrase) spelledCount += 1;
    inPhrase = isNumber;
  }

  const numericCount = digitCount + spelledCount;
  return {
    digitCount,
    spelledCount,
    numericCount,
    numbersPer100Words: round1((numericCount / totalWords) * 100),
  };
}

/**
 * Count absolute claims -- "always", "never", "everyone", "no one".
 * Writing/speaking guidance (e.g. Texas A&M Writing Center via
 * secondary summaries; LibreTexts concise-language readings) warns
 * absolutes claim more than evidence usually supports and invite
 * listeners to hunt for the one exception instead of hearing the
 * point, so this is a check-your-claim prompt, not a ban: some
 * absolutes are accurate, quoted or deliberate emphasis, and this
 * cannot tell which. Conservative list only -- ordinary scope words
 * ("all", "every", "none", "ever") are excluded because they are
 * often plain grammar, not overstatement. Under 50 words yields
 * null; a real zero is shown.
 */
const ABSOLUTE_TERMS = new Set([
  'always', 'never', 'forever', 'everyone', 'everybody', 'nobody',
  'everything', 'nothing', 'everywhere', 'nowhere', 'completely',
  'totally', 'entirely', 'absolutely',
]);

export function analyzeAbsolutes(
  transcript: string | null | undefined
): AbsoluteAnalysis | null {
  const text = transcript ?? '';
  const totalWords = countWords(text);
  if (totalWords < 50) return null;

  const tokens = (text.match(WORD_PATTERN) ?? []).map((word) =>
    word.toLowerCase().replace(/’/g, "'")
  );
  const counts = new Map<string, number>();
  for (let i = 0; i < tokens.length; i += 1) {
    let term: string | null = null;
    if (tokens[i] === 'no' && tokens[i + 1] === 'one') {
      term = 'no one';
      i += 1;
    } else if (ABSOLUTE_TERMS.has(tokens[i])) {
      term = tokens[i];
    }
    if (term) counts.set(term, (counts.get(term) ?? 0) + 1);
  }

  const absoluteCount = [...counts.values()].reduce((a, b) => a + b, 0);
  const terms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([term]) => term);
  return {
    absoluteCount,
    absolutesPer100Words: round1((absoluteCount / totalWords) * 100),
    terms,
  };
}

/**
 * Count likely passive-voice constructions -- a form of "be" (or
 * get-passive "got") plus a past participle ("was made", "is being
 * reviewed", "got approved"). Writing guidance (e.g. University of
 * Waterloo Writing and Communication Centre) prefers active voice
 * where it makes clear who performs the action, while keeping passive
 * for when the performer is unknown, unimportant, or rightly
 * backgrounded -- so this is a check-who-acts prompt, not a ban or a
 * target. It is a heuristic floor, not a parse: common state
 * adjectives ("was tired", "is interested", "are married") are
 * excluded, participles without a be/get auxiliary are missed, and a
 * few ambiguous forms may still slip through, hence "likely" in the
 * UI and example phrases so the speaker can judge each one. Under 50
 * words yields null; a real zero is shown.
 */
const PASSIVE_AUXILIARIES = new Set([
  'am', 'is', 'are', 'was', 'were', 'be', 'being', 'been',
  "isn't", "aren't", "wasn't", "weren't",
  'get', 'gets', 'got', 'getting', 'gotten',
]);

const PASSIVE_INTERVENING = new Set([
  'not', 'never', 'also', 'just', 'still', 'already', 'now', 'then',
  'often', 'usually', 'being', 'been',
]);

const IRREGULAR_PARTICIPLES = new Set([
  'done', 'made', 'given', 'taken', 'shown', 'written', 'chosen',
  'built', 'sent', 'told', 'found', 'known', 'seen', 'brought',
  'thought', 'taught', 'caught', 'held', 'kept', 'left', 'lost',
  'paid', 'said', 'sold', 'spent', 'won', 'led', 'met', 'read',
  'set', 'put', 'cut', 'hit', 'shut', 'broken', 'spoken',
  'forgotten', 'hidden', 'stolen', 'driven', 'grown', 'thrown',
  'drawn', 'worn', 'born', 'beaten', 'bitten', 'blown', 'eaten',
  'fallen', 'flown', 'heard', 'understood', 'meant', 'dealt',
  'felt', 'slept', 'stood', 'run', 'come', 'become', 'begun',
  'sung', 'drunk', 'swum', 'risen', 'shaken',
]);

/** -ed words that usually name a state, not an action done to the subject. */
const STATE_ADJECTIVES = new Set([
  'tired', 'excited', 'interested', 'worried', 'pleased',
  'surprised', 'satisfied', 'concerned', 'married', 'divorced',
  'retired', 'based', 'located', 'situated', 'supposed', 'related',
  'involved', 'committed', 'dedicated', 'determined', 'aged',
  'indeed', 'hundred', 'sacred', 'naked', 'wicked', 'beloved',
  'dressed', 'prepared', 'convinced', 'delighted', 'disappointed',
  'embarrassed', 'exhausted', 'frightened', 'relaxed', 'shocked',
  'amazed', 'bored', 'confused', 'annoyed', 'frustrated', 'scared',
  'stressed', 'thrilled', 'impressed', 'obsessed', 'opposed',
  'finished',
]);

function isLikelyParticiple(token: string): boolean {
  if (IRREGULAR_PARTICIPLES.has(token)) return true;
  return (
    token.length >= 4 && token.endsWith('ed') && !STATE_ADJECTIVES.has(token)
  );
}

export function analyzePassiveVoice(
  transcript: string | null | undefined
): PassiveVoiceAnalysis | null {
  const text = transcript ?? '';
  const totalWords = countWords(text);
  if (totalWords < 50) return null;

  const tokens = (text.match(WORD_PATTERN) ?? []).map((word) =>
    word.toLowerCase().replace(/’/g, "'")
  );
  const counts = new Map<string, number>();
  for (let i = 0; i < tokens.length; i += 1) {
    if (!PASSIVE_AUXILIARIES.has(tokens[i])) continue;
    // Skip a few adverbs / stacked auxiliaries: "was not made",
    // "is being reviewed", "was quickly approved".
    let j = i + 1;
    while (
      j < tokens.length &&
      j <= i + 3 &&
      (PASSIVE_INTERVENING.has(tokens[j]) ||
        (tokens[j].length > 3 && tokens[j].endsWith('ly')))
    ) {
      j += 1;
    }
    if (j < tokens.length && isLikelyParticiple(tokens[j])) {
      const phrase = `${tokens[i]} ${tokens[j]}`;
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
      i = j; // never recount the same participle via a stacked auxiliary
    }
  }

  const passiveCount = [...counts.values()].reduce((a, b) => a + b, 0);
  const examples = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([phrase]) => phrase);
  return {
    passiveCount,
    passivesPer100Words: round1((passiveCount / totalWords) * 100),
    examples,
  };
}

/**
 * Count all-caps acronyms/initialisms ("KPI", "ROI", "NGOs") and list
 * those whose first use carries no parenthetical expansion in the
 * transcript -- neither "key performance indicator (KPI)" nor "KPI
 * (key performance indicator)". Plain-language guidance (e.g. the
 * Australian Government Style Manual) is to use shortened forms only
 * when the audience will recognise them and otherwise define them at
 * first use, so this is a check-it-was-spelled-out-or-familiar prompt,
 * not a ban. It reads casing, so it is a floor: a form defined in
 * words without parentheses, or transcribed in lower case, is missed,
 * and everyday AM/PM/OK are excluded. If over a quarter of words are
 * all-caps the casing itself is unreliable (shouting/ASR artefact)
 * and the metric hides. Under 50 words yields null; a real zero is
 * shown.
 */
const ACRONYM_PATTERN = /\b([A-Z]{2,}(?:&[A-Z]+)?)(?:'s|’s|s)?\b/g;
const EVERYDAY_SHORT_FORMS = new Set(['AM', 'PM', 'OK']);

export function analyzeAcronyms(
  transcript: string | null | undefined
): AcronymAnalysis | null {
  const text = transcript ?? '';
  const totalWords = countWords(text);
  if (totalWords < 50) return null;

  const counts = new Map<string, number>();
  const definedAtFirstUse = new Map<string, boolean>();
  let allCapsWords = 0;
  for (const match of text.matchAll(ACRONYM_PATTERN)) {
    allCapsWords += 1;
    const term = match[1];
    if (EVERYDAY_SHORT_FORMS.has(term)) continue;
    counts.set(term, (counts.get(term) ?? 0) + 1);
    if (!definedAtFirstUse.has(term)) {
      const before = text.slice(0, match.index).trimEnd();
      const after = text.slice(match.index + match[0].length).trimStart();
      definedAtFirstUse.set(
        term,
        before.endsWith('(') || after.startsWith('(')
      );
    }
  }
  if (allCapsWords > totalWords / 4) return null;

  const acronymCount = [...counts.values()].reduce((a, b) => a + b, 0);
  const undefinedTerms = [...counts.entries()]
    .filter(([term]) => !definedAtFirstUse.get(term))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([term]) => term);
  return {
    acronymCount,
    acronymsPer100Words: round1((acronymCount / totalWords) * 100),
    distinctCount: counts.size,
    undefinedTerms,
  };
}

/**
 * Measure sentence-length variety (rhythm), complementing the average /
 * long-sentence count in analyzeSentences: speechwriting guidance is to
 * mix short sentences with medium and longer ones, since several
 * same-length sentences in a row sound monotonous and short sentences
 * give listeners a breath and a landing point for key lines. This only
 * reports the mix (short-sentence share and length spread) with no
 * target or judgement -- uniform length can be deliberate. Same honesty
 * guards as analyzeSentences, tightened for a spread estimate: at
 * least eight terminated sentences covering 60% of the words, else
 * null. Fragments under three words are dropped by terminatedSentences,
 * so one/two-word punch lines are missed and the short count is a
 * floor.
 */
export const SHORT_SENTENCE_WORDS = 8;

export function analyzeSentenceRhythm(
  transcript: string | null | undefined
): SentenceRhythmAnalysis | null {
  const text = transcript ?? '';
  const totalWords = countWords(text);
  if (totalWords === 0) return null;

  const lengths = terminatedSentences(text).map((sentence) =>
    countWords(sentence)
  );
  if (lengths.length < 8) return null;

  const coveredWords = lengths.reduce((sum, words) => sum + words, 0);
  if (coveredWords < totalWords * 0.6) return null;

  const mean = coveredWords / lengths.length;
  const variance =
    lengths.reduce((sum, words) => sum + (words - mean) ** 2, 0) /
    lengths.length;
  const shortSentenceCount = lengths.filter(
    (words) => words <= SHORT_SENTENCE_WORDS
  ).length;
  return {
    sentenceCount: lengths.length,
    shortSentenceCount,
    shortSentenceSharePercent: round1(
      (shortSentenceCount / lengths.length) * 100
    ),
    lengthStdDevWords: round1(Math.sqrt(variance)),
    shortestSentenceWords: Math.min(...lengths),
  };
}

/**
 * Count long words as a plain-language check. Plain-language guidance
 * (e.g. the Australian Government Style Manual) favours everyday words
 * most listeners understand on first hearing, since complex words slow
 * comprehension -- and listeners cannot re-read. Letter count is the
 * deterministic proxy: 9+ letters catches words like "communication"
 * or "approximately" while sparing ordinary longer words. It cannot
 * judge familiarity -- a long technical term or name may be exactly
 * right for the audience, and a short word can still be jargon -- so
 * terms are listed for the speaker to judge, with no target. Hyphens
 * and apostrophes do not count as letters ("well-known" is 9 letters,
 * possessive "'s" is stripped when grouping); digit-form numbers are
 * excluded from both count and denominator. Null under 50 alphabetic
 * words; a real zero is shown.
 */
export const LONG_WORD_LETTERS = 9;

export function analyzeLongWords(
  transcript: string | null | undefined
): LongWordAnalysis | null {
  const tokens = (transcript ?? '').match(WORD_PATTERN) ?? [];
  const words: { term: string; letters: number }[] = [];
  for (const token of tokens) {
    if (/\p{N}/u.test(token)) continue;
    const letters = token.match(/\p{L}/gu)?.length ?? 0;
    if (letters === 0) continue;
    const term = token
      .toLowerCase()
      .replace(/’/g, "'")
      .replace(/'s$/, '');
    words.push({ term, letters });
  }
  if (words.length < 50) return null;

  const counts = new Map<string, number>();
  let longWordCount = 0;
  let totalLetters = 0;
  for (const word of words) {
    totalLetters += word.letters;
    if (word.letters >= LONG_WORD_LETTERS) {
      longWordCount += 1;
      counts.set(word.term, (counts.get(word.term) ?? 0) + 1);
    }
  }
  const terms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([term]) => term);
  return {
    alphabeticWordCount: words.length,
    longWordCount,
    longWordSharePercent: round1((longWordCount / words.length) * 100),
    averageLettersPerWord: round1(totalLetters / words.length),
    terms,
  };
}

/**
 * Count likely nominalizations ("zombie nouns"): actions or qualities
 * packaged as nouns -- "made a decision" / "the improvement of" where
 * "decided" / "improved" would name who did what. Writing guidance
 * (e.g. University of Tennessee Writing Center, "Denominalize") spots
 * them by suffixes such as -tion, -ance and -ment, and warns they are
 * sometimes right: an established concept, or a noun picking up the
 * previous sentence, should stay. A suffix check cannot tell those
 * apart, so this is labelled "likely", common false friends that
 * merely share an ending (nation, moment, science, business,
 * department...) are excluded, and terms are listed for the speaker
 * to judge -- no target. Plurals and possessives are normalised to
 * the singular term; digit-form numbers are excluded from both count
 * and denominator. Null under 50 alphabetic words; a real zero is
 * shown. Distinct from long words (length) and passive voice
 * (auxiliary + participle): a short nominalization like "decision"
 * is neither long nor passive.
 */
const NOMINALIZATION_SUFFIXES = [
  'tion',
  'sion',
  'ment',
  'ness',
  'ance',
  'ence',
  'ancy',
  'ency',
  'ity',
] as const;

const NOMINALIZATION_FALSE_FRIENDS = new Set([
  'audience',
  'business',
  'comment',
  'community',
  'condition',
  'department',
  'distance',
  'document',
  'element',
  'evidence',
  'experience',
  'function',
  'instance',
  'mention',
  'moment',
  'nation',
  'option',
  'position',
  'question',
  'science',
  'section',
  'sentence',
  'station',
  'university',
  'witness',
]);

function nominalizationTerm(raw: string): string | null {
  let term = raw.toLowerCase().replace(/’/g, "'").replace(/'s$/, '');
  if (term.includes('-') || term.includes("'")) return null;
  if (term.endsWith('ies') && term.length > 4) {
    term = term.slice(0, -3) + 'y';
  } else if (term.endsWith('s') && !term.endsWith('ss')) {
    term = term.slice(0, -1);
  }
  if (NOMINALIZATION_FALSE_FRIENDS.has(term)) return null;
  const suffix = NOMINALIZATION_SUFFIXES.find((ending) =>
    term.endsWith(ending)
  );
  // Require a real stem before the suffix ("city"/"action" are too
  // short to call), so the ending is doing derivational work.
  if (!suffix || term.length - suffix.length < 3) return null;
  return term;
}

export function analyzeNominalizations(
  transcript: string | null | undefined
): NominalizationAnalysis | null {
  const tokens = (transcript ?? '').match(WORD_PATTERN) ?? [];
  let alphabeticWordCount = 0;
  let nominalizationCount = 0;
  const counts = new Map<string, number>();
  for (const token of tokens) {
    if (/\p{N}/u.test(token)) continue;
    if (!/\p{L}/u.test(token)) continue;
    alphabeticWordCount += 1;
    const term = nominalizationTerm(token);
    if (term) {
      nominalizationCount += 1;
      counts.set(term, (counts.get(term) ?? 0) + 1);
    }
  }
  if (alphabeticWordCount < 50) return null;

  const terms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([term]) => term);
  return {
    alphabeticWordCount,
    nominalizationCount,
    nominalizationsPer100Words: round1(
      (nominalizationCount / alphabeticWordCount) * 100
    ),
    terms,
  };
}

/**
 * Count known wordy phrases: several words doing one word's job --
 * "due to the fact that" for "because", "in order to" for "to",
 * "at this point in time" for "now". Concision guidance (e.g. Purdue
 * OWL, "Writing Concisely") treats condensing such phrases into a
 * single word as a standard edit, while warning that only essential
 * words should remain, not simply the fewest. This is a fixed list,
 * so it cannot judge a phrase kept for rhythm, emphasis or a quoted
 * source; phrases are listed with their shorter swap for the speaker
 * to judge -- no target. Matching is case-insensitive, longest
 * phrase first and non-overlapping, and never crosses a sentence
 * boundary; digit-form numbers are excluded from the denominator.
 * Null under 50 alphabetic words; a real zero is shown. Distinct
 * from nominalizations (one noun hiding a verb) and sentence
 * conciseness (sentence length): this measures padding inside a
 * sentence of any length.
 */
const WORDY_PHRASES: ReadonlyArray<readonly [string, string]> = [
  ['in spite of the fact that', 'although'],
  ['it is important to note that', 'often cut'],
  ['it should be noted that', 'often cut'],
  ['in light of the fact that', 'because'],
  ['despite the fact that', 'although'],
  ['due to the fact that', 'because'],
  ['the reason why is that', 'because'],
  ['at this point in time', 'now'],
  ['has the ability to', 'can'],
  ['have the ability to', 'can'],
  ['a large number of', 'many'],
  ['at the present time', 'now'],
  ['for the purpose of', 'to/for'],
  ['for the reason that', 'because'],
  ['in the near future', 'soon'],
  ['in the vicinity of', 'near'],
  ['on a regular basis', 'regularly'],
  ['the majority of', 'most'],
  ['a majority of', 'most'],
  ['in the event that', 'if'],
  ['on a daily basis', 'daily'],
  ['on a weekly basis', 'weekly'],
  ['on a monthly basis', 'monthly'],
  ['until such time as', 'until'],
  ['with reference to', 'about'],
  ['with regard to', 'about'],
  ['in regard to', 'about'],
  ['each and every', 'each'],
  ['subsequent to', 'after'],
  ['in order to', 'to'],
  ['is able to', 'can'],
  ['are able to', 'can'],
  ['prior to', 'before'],
];

export function analyzeWordyPhrases(
  transcript: string | null | undefined
): WordyPhraseAnalysis | null {
  const text = transcript ?? '';
  const tokens: { word: string; breaksBefore: boolean }[] = [];
  let previousEnd = 0;
  for (const match of text.matchAll(WORD_PATTERN)) {
    const token = match[0];
    const start = match.index ?? 0;
    if (/\p{N}/u.test(token) || !/\p{L}/u.test(token)) {
      previousEnd = start + token.length;
      continue;
    }
    tokens.push({
      word: token.toLowerCase(),
      breaksBefore: /[.!?;:]/.test(text.slice(previousEnd, start)),
    });
    previousEnd = start + token.length;
  }
  if (tokens.length < 50) return null;

  const phrasesByLength = WORDY_PHRASES.map(([phrase, swap]) => ({
    words: phrase.split(' '),
    label: `${phrase} → ${swap}`,
  })).sort((a, b) => b.words.length - a.words.length);

  let wordyPhraseCount = 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < tokens.length; ) {
    const found = phrasesByLength.find(
      ({ words }) =>
        i + words.length <= tokens.length &&
        words.every(
          (word, offset) =>
            tokens[i + offset].word === word &&
            (offset === 0 || !tokens[i + offset].breaksBefore)
        )
    );
    if (!found) {
      i += 1;
      continue;
    }
    wordyPhraseCount += 1;
    counts.set(found.label, (counts.get(found.label) ?? 0) + 1);
    i += found.words.length;
  }

  const phrases = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([phrase]) => phrase);
  return {
    alphabeticWordCount: tokens.length,
    wordyPhraseCount,
    wordyPhrasesPer100Words: round1((wordyPhraseCount / tokens.length) * 100),
    phrases,
  };
}

/**
 * Count known clichés: stock phrases so overused they can stand in for
 * the specific thing meant -- "at the end of the day", "think outside
 * the box", "low-hanging fruit". Precise-wording guidance (e.g. the
 * Lumen "Style Guide for College Writers", "Using Clichés Sparingly")
 * advises replacing a cliché with plain, specific language; concision
 * guides list clichés separately from stock/wordy phrases, which is
 * why this is distinct from analyzeWordyPhrases (several words doing
 * one word's job) and from hedges/absolutes (softening/overclaiming).
 * This is a fixed list, so it cannot judge a familiar phrase used
 * deliberately to help listeners follow, a quotation, or a phrase
 * that is ordinary technical vocabulary in the speaker's field;
 * phrases are listed for the speaker to check each names something
 * concrete -- no target, and unlisted clichés are missed. Matching
 * is case-insensitive, longest phrase first and non-overlapping,
 * treats hyphenated and spaced forms alike ("low-hanging" /
 * "low hanging"), and never crosses a sentence boundary; digit-form
 * numbers are excluded from the denominator. Null under 50
 * alphabetic words; a real zero is shown.
 */
const CLICHES: readonly string[] = [
  'it goes without saying',
  'take it to the next level',
  'take things to the next level',
  'back to the drawing board',
  'elephant in the room',
  'tip of the iceberg',
  'read between the lines',
  'hit the ground running',
  'reinvent the wheel',
  'at the end of the day',
  'think outside the box',
  'thinking outside the box',
  'break down the silos',
  'breaking down silos',
  'drink the kool aid',
  'all hands on deck',
  'on the same page',
  'whole nine yards',
  "in today's world",
  'low hanging fruit',
  'move the needle',
  'moving the needle',
  'moving the goalposts',
  'push the envelope',
  'pushing the envelope',
  'uphill battle',
  'perfect storm',
  'silver bullet',
  'herding cats',
  'needless to say',
  'in a nutshell',
  'game changer',
  'win win situation',
  'paradigm shift',
  'core competency',
  'core competencies',
  'state of the art',
  'cutting edge',
  'best in class',
  'raise the bar',
  'boil the ocean',
  'put a pin in it',
  'take this offline',
  'circle back',
  'touch base',
  'drill down',
  'get granular',
  'value added',
  'deep dive',
  'win win',
];

export function analyzeCliches(
  transcript: string | null | undefined
): ClicheAnalysis | null {
  const text = transcript ?? '';
  const tokens: { word: string; breaksBefore: boolean }[] = [];
  let alphabeticWordCount = 0;
  let previousEnd = 0;
  for (const match of text.matchAll(WORD_PATTERN)) {
    const token = match[0];
    const start = match.index ?? 0;
    if (/\p{N}/u.test(token) || !/\p{L}/u.test(token)) {
      previousEnd = start + token.length;
      continue;
    }
    alphabeticWordCount += 1;
    const breaksBefore = /[.!?;:]/.test(text.slice(previousEnd, start));
    // A hyphenated token ("low-hanging") matches its spaced form too;
    // it still counts as one alphabetic word above.
    token
      .toLowerCase()
      .replace(/’/g, "'")
      .split('-')
      .forEach((word, offset) => {
        tokens.push({ word, breaksBefore: offset === 0 && breaksBefore });
      });
    previousEnd = start + token.length;
  }
  if (alphabeticWordCount < 50) return null;

  const phrasesByLength = CLICHES.map((phrase) => ({
    words: phrase.split(' '),
    label: phrase,
  })).sort((a, b) => b.words.length - a.words.length);

  let clicheCount = 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < tokens.length; ) {
    const found = phrasesByLength.find(
      ({ words }) =>
        i + words.length <= tokens.length &&
        words.every(
          (word, offset) =>
            tokens[i + offset].word === word &&
            (offset === 0 || !tokens[i + offset].breaksBefore)
        )
    );
    if (!found) {
      i += 1;
      continue;
    }
    clicheCount += 1;
    counts.set(found.label, (counts.get(found.label) ?? 0) + 1);
    i += found.words.length;
  }

  const phrases = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([phrase]) => phrase);
  return {
    alphabeticWordCount,
    clicheCount,
    clichesPer100Words: round1((clicheCount / alphabeticWordCount) * 100),
    phrases,
  };
}

/**
 * Count known intensifiers -- "very", "really", "extremely", "truly":
 * intensive adverbs that turn the volume up on the word after them.
 * Style guidance (e.g. the MLA Style Center, "Adverbs to Avoid",
 * citing Cook's Line by Line; the Millsaps College Writing Center on
 * qualifiers and intensifiers) warns they are so overused listeners
 * skirt past them and often weaken instead of intensify -- "very
 * calm" lands less than a stronger word ("serene") or the plain
 * word alone. Distinct from hedges (softening a claim), absolutes
 * (claiming without exception; "absolutely"/"totally"/"completely"/
 * "entirely" stay there and are not double-counted here) and
 * downtoners ("quite", "rather", "fairly"), which turn volume down
 * and are excluded, as are ambiguous "so"/"pretty"/"actually"
 * (conjunction, adjective and contrast uses). Idiomatic "very"
 * before a noun ("the very end") is not an intensifier and is
 * skipped. A fixed list cannot judge deliberate emphasis, quotation
 * or a degree that genuinely needs marking, so terms are listed for
 * the speaker to check each earns its place -- no target, and
 * unlisted intensifiers are missed. Case-insensitive; digit-form
 * numbers are excluded from the denominator. Null under 50
 * alphabetic words; a real zero is shown.
 */
const INTENSIFIERS = new Set([
  'very', 'really', 'extremely', 'incredibly', 'truly', 'literally',
  'definitely', 'certainly', 'highly', 'deeply', 'hugely',
  'enormously', 'exceptionally', 'remarkably', 'amazingly',
]);

const VERY_IDIOM_NEXT = new Set([
  'beginning', 'bottom', 'day', 'end', 'first', 'last', 'moment',
  'same', 'thing', 'top',
]);

export function analyzeIntensifiers(
  transcript: string | null | undefined
): IntensifierAnalysis | null {
  const text = transcript ?? '';
  const tokens: string[] = [];
  let alphabeticWordCount = 0;
  for (const match of text.matchAll(WORD_PATTERN)) {
    const token = match[0];
    if (/\p{N}/u.test(token) || !/\p{L}/u.test(token)) continue;
    alphabeticWordCount += 1;
    // A hyphenated token still counts as one alphabetic word above.
    tokens.push(...token.toLowerCase().replace(/’/g, "'").split('-'));
  }
  if (alphabeticWordCount < 50) return null;

  const counts = new Map<string, number>();
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!INTENSIFIERS.has(token)) continue;
    if (token === 'very' && VERY_IDIOM_NEXT.has(tokens[i + 1] ?? '')) {
      continue;
    }
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  const intensifierCount = [...counts.values()].reduce((a, b) => a + b, 0);
  const terms = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([term]) => term);
  return {
    alphabeticWordCount,
    intensifierCount,
    intensifiersPer100Words: round1(
      (intensifierCount / alphabeticWordCount) * 100
    ),
    terms,
  };
}

/**
 * Count existential "there" constructions -- "there is a risk",
 * "there are two costs", "there will be questions": a dummy subject
 * that announces something exists and delays the real subject.
 * Conciseness guidance (e.g. Butler Community College's "Being
 * Clear and Concise" via LibreTexts; Harvey Mudd's style tips on
 * "there are" constructions) notes "there is/are" often adds only
 * length -- the sentence usually sharpens when the real subject
 * leads with an action verb -- while also allowing that the form
 * can usefully establish existence or emphasis. Distinct from
 * sentence openers (any repeated opening), passive voice (be +
 * participle, subject acted on) and wordy phrases (fixed swaps):
 * this measures one dummy-subject construction wherever it falls,
 * including questions ("is there time?") and contractions
 * ("there's"). Place-pointing "there" is excluded where it is
 * recognisable ("over/right there is the door", bare "stood
 * there"), but a pattern cannot parse every locative use ("the
 * book there is mine") or judge a deliberate existence claim, so
 * forms are listed for the speaker to check the real subject
 * could not lead instead -- no target. Case-insensitive;
 * digit-form numbers are excluded from the denominator. Null
 * under 50 alphabetic words; a real zero is shown.
 */
const EXISTENTIAL_DIRECT = new Map([
  ['is', 'is'], ['are', 'are'], ['was', 'was'], ['were', 'were'],
  ["isn't", 'is'], ["aren't", 'are'], ["wasn't", 'was'],
  ["weren't", 'were'], ['seems', 'seems'], ['appears', 'appears'],
  ['remains', 'remains'], ['exists', 'exists'],
]);
const EXISTENTIAL_MODALS = new Map([
  ['can', 'can'], ['could', 'could'], ['may', 'may'],
  ['might', 'might'], ['must', 'must'], ['should', 'should'],
  ['would', 'would'], ['will', 'will'], ["can't", 'can'],
  ["couldn't", 'could'], ["shouldn't", 'should'],
  ["wouldn't", 'would'], ["won't", 'will'],
]);
const EXISTENTIAL_PERFECT = new Map([
  ['has', 'has'], ['have', 'have'], ['had', 'had'],
  ["hasn't", 'has'], ["haven't", 'have'], ["hadn't", 'had'],
]);
const EXISTENTIAL_ADVERBS = new Set([
  'also', 'still', 'now', 'then', 'really', 'actually', 'clearly',
  'apparently', 'probably', 'certainly', 'always', 'often',
  'sometimes', 'never', 'just', 'simply',
]);
const LOCATIVE_THERE_PREV = new Set(['over', 'right']);

export function analyzeExistentialThere(
  transcript: string | null | undefined
): ExistentialThereAnalysis | null {
  const text = transcript ?? '';
  const tokens: string[] = [];
  let alphabeticWordCount = 0;
  for (const match of text.matchAll(WORD_PATTERN)) {
    const token = match[0];
    if (/\p{N}/u.test(token) || !/\p{L}/u.test(token)) continue;
    alphabeticWordCount += 1;
    // A hyphenated token still counts as one alphabetic word above.
    tokens.push(...token.toLowerCase().replace(/’/g, "'").split('-'));
  }
  if (alphabeticWordCount < 50) return null;

  const counts = new Map<string, number>();
  const record = (phrase: string) =>
    counts.set(phrase, (counts.get(phrase) ?? 0) + 1);

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const next = tokens[i + 1] ?? '';
    const afterNext = tokens[i + 2] ?? '';

    // Inverted question form: "is there ...", "will there be ...".
    if (EXISTENTIAL_DIRECT.has(token) && next === 'there') {
      record(`there ${EXISTENTIAL_DIRECT.get(token)}`);
      i += 1;
      continue;
    }
    if (EXISTENTIAL_MODALS.has(token) && next === 'there' && afterNext === 'be') {
      record(`there ${EXISTENTIAL_MODALS.get(token)} be`);
      i += 2;
      continue;
    }
    if (
      EXISTENTIAL_PERFECT.has(token) &&
      next === 'there' &&
      afterNext === 'been'
    ) {
      record(`there ${EXISTENTIAL_PERFECT.get(token)} been`);
      i += 2;
      continue;
    }

    // Contractions of "there" itself.
    if (token === "there's") {
      if (next === 'been') {
        record('there has been');
        i += 1;
      } else {
        record('there is');
      }
      continue;
    }
    if (token === "there're") {
      record('there are');
      continue;
    }
    if (token === "there'll" && next === 'be') {
      record('there will be');
      i += 1;
      continue;
    }
    if (token === "there'd" && (next === 'be' || next === 'been')) {
      record(next === 'be' ? 'there would be' : 'there had been');
      i += 1;
      continue;
    }

    if (token !== 'there') continue;
    if (LOCATIVE_THERE_PREV.has(tokens[i - 1] ?? '')) continue;
    // Allow one adverb: "there also is", "there still remains".
    const verbAt = EXISTENTIAL_ADVERBS.has(next) ? i + 2 : i + 1;
    const verb = tokens[verbAt] ?? '';
    const tail = tokens[verbAt + 1] ?? '';
    if (EXISTENTIAL_DIRECT.has(verb)) {
      record(`there ${EXISTENTIAL_DIRECT.get(verb)}`);
      i = verbAt;
    } else if (EXISTENTIAL_MODALS.has(verb) && tail === 'be') {
      record(`there ${EXISTENTIAL_MODALS.get(verb)} be`);
      i = verbAt + 1;
    } else if (EXISTENTIAL_PERFECT.has(verb) && tail === 'been') {
      record(`there ${EXISTENTIAL_PERFECT.get(verb)} been`);
      i = verbAt + 1;
    }
  }

  const existentialCount = [...counts.values()].reduce((a, b) => a + b, 0);
  const phrases = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([phrase]) => phrase);
  return {
    alphabeticWordCount,
    existentialCount,
    existentialsPer100Words: round1(
      (existentialCount / alphabeticWordCount) * 100
    ),
    phrases,
  };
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
    pauseAnalysis: analyzePauses(input.segments),
    sentenceAnalysis: analyzeSentences(input.transcript),
    repeatAnalysis: analyzeRepeats(input.transcript),
    disfluencyAnalysis: analyzeDisfluency(input.transcript, fillerCount),
    hedgeAnalysis: analyzeHedges(input.transcript),
    sentenceOpenerAnalysis: analyzeSentenceOpeners(input.transcript),
    talkTimeAnalysis: analyzeTalkTime(input.segments, duration, wordCount),
    vocabularyVarietyAnalysis: analyzeVocabularyVariety(input.transcript),
    audienceFocusAnalysis: analyzeAudienceFocus(input.transcript),
    signpostAnalysis: analyzeSignposts(input.transcript),
    questionAnalysis: analyzeQuestions(input.transcript),
    numericDetailAnalysis: analyzeNumericDetails(input.transcript),
    absoluteAnalysis: analyzeAbsolutes(input.transcript),
    passiveVoiceAnalysis: analyzePassiveVoice(input.transcript),
    acronymAnalysis: analyzeAcronyms(input.transcript),
    sentenceRhythmAnalysis: analyzeSentenceRhythm(input.transcript),
    longWordAnalysis: analyzeLongWords(input.transcript),
    nominalizationAnalysis: analyzeNominalizations(input.transcript),
    wordyPhraseAnalysis: analyzeWordyPhrases(input.transcript),
    clicheAnalysis: analyzeCliches(input.transcript),
    intensifierAnalysis: analyzeIntensifiers(input.transcript),
    existentialThereAnalysis: analyzeExistentialThere(input.transcript),
  };
}
