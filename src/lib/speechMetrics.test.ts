import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAbsolutes,
  analyzeAcronyms,
  analyzeAudienceFocus,
  analyzeCliches,
  analyzeDisfluency,
  analyzeExistentialThere,
  analyzeHedges,
  analyzeIntensifiers,
  analyzeLongWords,
  analyzeNominalizations,
  analyzeNumericDetails,
  analyzePassiveVoice,
  analyzePauses,
  analyzeQuestions,
  analyzeRepeats,
  analyzeSentenceOpeners,
  analyzeSentenceRhythm,
  analyzeSignposts,
  analyzeTalkTime,
  analyzeVocabularyVariety,
  analyzeWordyPhrases,
  analyzeSentences,
  computeSpeechMetrics,
  countWords,
  paceBandFor,
} from './speechMetrics';

const seg = (startSeconds: number, endSeconds: number) => ({
  startSeconds,
  endSeconds,
  text: 'words here',
  fillersFound: [] as string[],
});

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

describe('analyzePauses', () => {
  it('counts gaps over 2s and locates the longest', () => {
    // Gaps: 1s (not long), 3.5s, 2s exactly (not > 2), 5s.
    const result = analyzePauses([
      seg(0, 10),
      seg(11, 20),
      seg(23.5, 30),
      seg(32, 40),
      seg(45, 50),
    ]);
    assert.deepEqual(result, {
      longPauseCount: 2,
      totalLongPauseSeconds: 8.5,
      longestPauseSeconds: 5,
      longestPauseStartSeconds: 40,
    });
  });

  it('reports zero long pauses (not null) when segments are contiguous', () => {
    const result = analyzePauses([seg(0, 10), seg(10.5, 20)]);
    assert.deepEqual(result, {
      longPauseCount: 0,
      totalLongPauseSeconds: 0,
      longestPauseSeconds: 0.5,
      longestPauseStartSeconds: 10,
    });
  });

  it('sorts out-of-order segments and merges overlaps without inventing pauses', () => {
    // Nested segment inside the first must not create a gap before 20s.
    const result = analyzePauses([seg(23, 30), seg(5, 8), seg(0, 20)]);
    assert.equal(result?.longPauseCount, 1);
    assert.equal(result?.longestPauseSeconds, 3);
    assert.equal(result?.longestPauseStartSeconds, 20);
  });

  it('returns null with fewer than two usable segments', () => {
    assert.equal(analyzePauses(undefined), null);
    assert.equal(analyzePauses([]), null);
    assert.equal(analyzePauses([seg(0, 10)]), null);
    assert.equal(
      analyzePauses([seg(0, 10), seg(Number.NaN, 20), seg(30, 25), seg(-5, -1)]),
      null
    );
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: 'hello there friend',
      durationSeconds: 60,
      fillerCount: 0,
      segments: [seg(0, 10), seg(14, 20)],
    });
    assert.equal(metrics.pauseAnalysis?.longPauseCount, 1);
    assert.equal(metrics.pauseAnalysis?.longestPauseStartSeconds, 10);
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

describe('analyzeSentences', () => {
  const longSentence = `${Array.from({ length: 35 }, (_, i) => `word${i}`).join(' ')}.`;

  it('reports average, longest and over-30-word sentence count', () => {
    const result = analyzeSentences(
      `Short clear point here. Another tidy sentence follows now! ${longSentence} Final short one lands.`
    );
    assert.deepEqual(result, {
      sentenceCount: 4,
      averageWordsPerSentence: 12,
      longestSentenceWords: 35,
      longSentenceCount: 1,
    });
  });

  it('treats exactly 30 words as not long', () => {
    const thirty = `${Array.from({ length: 30 }, (_, i) => `w${i}`).join(' ')}.`;
    const result = analyzeSentences(
      `One two three four. Five six seven eight. ${thirty}`
    );
    assert.equal(result?.longestSentenceWords, 30);
    assert.equal(result?.longSentenceCount, 0);
  });

  it('returns null when punctuation is too sparse to judge', () => {
    assert.equal(analyzeSentences(''), null);
    assert.equal(analyzeSentences(undefined), null);
    // No terminal punctuation at all.
    assert.equal(
      analyzeSentences('just a stream of words with no sentence endings anywhere here'),
      null
    );
    // Fewer than three terminated sentences.
    assert.equal(analyzeSentences('One full sentence here. Another one follows.'), null);
    // Terminated sentences cover under 60% of the words.
    assert.equal(
      analyzeSentences(
        `One two three. Four five six. Seven eight nine. ${'trailing '.repeat(30)}`
      ),
      null
    );
  });

  it('ignores abbreviation fragments under three words', () => {
    const result = analyzeSentences(
      'We shipped e.g. the new dashboard. Users noticed it quickly. Sales rose after that.'
    );
    assert.equal(result?.sentenceCount, 3);
    assert.equal(result?.longSentenceCount, 0);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: 'First point is clear. Second point follows it. Third point lands well.',
      durationSeconds: 30,
      fillerCount: 0,
    });
    assert.equal(metrics.sentenceAnalysis?.sentenceCount, 3);
    assert.equal(metrics.sentenceAnalysis?.averageWordsPerSentence, 4);
  });
});

describe('analyzeRepeats', () => {
  const filler =
    'We walked through the roadmap and the team asked good questions about timing and scope today.';

  it('counts adjacent function-word repeats and names the top one', () => {
    const result = analyzeRepeats(
      `I I think the the plan works and we we should ship it soon. ${filler}`
    );
    assert.equal(result?.repeatCount, 3);
    assert.equal(result?.topRepeatedWord, 'i');
    assert.ok((result?.repeatsPer100Words ?? 0) > 0);
  });

  it('ignores emphasis doubles, legitimate doubles and sentence breaks', () => {
    const result = analyzeRepeats(
      `It was very very clear that that approach had had no owner at all for the. The end was clear. ${filler}`
    );
    assert.equal(result?.repeatCount, 0);
    assert.equal(result?.topRepeatedWord, null);
  });

  it('counts each extra token in a triple repeat', () => {
    const result = analyzeRepeats(`The the the plan is ready now. ${filler}`);
    assert.equal(result?.repeatCount, 2);
    assert.equal(result?.topRepeatedWord, 'the');
  });

  it('returns null under 20 words instead of a fabricated zero', () => {
    assert.equal(analyzeRepeats('the the plan'), null);
    assert.equal(analyzeRepeats(''), null);
    assert.equal(analyzeRepeats(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: `I I think this point lands clearly for everyone listening today. ${filler}`,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.repeatAnalysis?.repeatCount, 1);
  });
});

describe('analyzeDisfluency', () => {
  const filler =
    'We walked through the roadmap and the team asked good questions about timing and scope today.';

  it('combines fillers and repeats into one rate with the split kept', () => {
    // 27 words total, 1 repeat ("I I"), 4 fillers => 5/27 = 18.5 per 100.
    const result = analyzeDisfluency(
      `I I think this point lands clearly for everyone listening today. ${filler}`,
      4
    );
    assert.deepEqual(result, {
      fillerCount: 4,
      repeatCount: 1,
      totalCount: 5,
      per100Words: 18.5,
    });
  });

  it('clamps an untrusted AI filler count', () => {
    const transcript = `We ship on Friday and the team is ready for the launch review today. ${filler}`;
    assert.equal(analyzeDisfluency(transcript, -3)?.fillerCount, 0);
    assert.equal(analyzeDisfluency(transcript, 2.9)?.fillerCount, 2);
    assert.equal(analyzeDisfluency(transcript, Number.NaN)?.fillerCount, 0);
    assert.equal(analyzeDisfluency(transcript, 0)?.per100Words, 0);
  });

  it('returns null under 20 words instead of a fabricated rate', () => {
    assert.equal(analyzeDisfluency('um the the plan', 2), null);
    assert.equal(analyzeDisfluency('', 0), null);
    assert.equal(analyzeDisfluency(undefined, 0), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: `I I think this point lands clearly for everyone listening today. ${filler}`,
      durationSeconds: 60,
      fillerCount: 4,
    });
    assert.equal(metrics.disfluencyAnalysis?.totalCount, 5);
    assert.equal(metrics.disfluencyAnalysis?.per100Words, 18.5);
  });
});

describe('analyzeHedges', () => {
  const filler =
    'We walked through the roadmap and the team asked good questions about timing and scope today.';

  it('counts stacked hedges and names the most used', () => {
    const result = analyzeHedges(
      `I think maybe we should kind of wait, I think that helps. ${filler}`
    );
    assert.equal(result?.hedgeCount, 4);
    assert.equal(result?.topHedge, 'i think');
    assert.ok((result?.hedgesPer100Words ?? 0) > 0);
  });

  it('counts a long phrase once, not as overlapping hedges', () => {
    const result = analyzeHedges(
      `We ship on Friday if that makes sense to everyone here. ${filler}`
    );
    assert.equal(result?.hedgeCount, 1);
    assert.equal(result?.topHedge, 'if that makes sense');
  });

  it('counts minimising just but not temporal just or literal kind of', () => {
    const result = analyzeHedges(
      `I just wanted to ask what kind of report we just shipped yesterday. ${filler}`
    );
    assert.equal(result?.hedgeCount, 1);
    assert.equal(result?.topHedge, 'just');
  });

  it('reports an honest zero with no top hedge', () => {
    const result = analyzeHedges(`We ship on Friday. ${filler}`);
    assert.equal(result?.hedgeCount, 0);
    assert.equal(result?.topHedge, null);
  });

  it('returns null under 20 words instead of a fabricated zero', () => {
    assert.equal(analyzeHedges('I think maybe so'), null);
    assert.equal(analyzeHedges(''), null);
    assert.equal(analyzeHedges(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: `I think this point lands clearly for everyone listening today. ${filler}`,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.hedgeAnalysis?.hedgeCount, 1);
  });
});

describe('analyzeSentenceOpeners', () => {
  it('flags a crutch opener starting most sentences', () => {
    const result = analyzeSentenceOpeners(
      'So we start with the roadmap today. So the team reviewed the plan carefully. ' +
        'So the budget covers the first phase. So hiring begins next month for us. ' +
        'The deadline stays firm for everyone. Questions are welcome at the end.'
    );
    assert.equal(result?.sentenceCount, 6);
    assert.equal(result?.topOpener, 'so');
    assert.equal(result?.topOpenerCount, 4);
    assert.equal(result?.topOpenerSharePercent, 66.7);
    assert.equal(result?.isMonotonous, true);
  });

  it('does not flag varied openers or a small share', () => {
    const result = analyzeSentenceOpeners(
      'We start with the roadmap today. The team reviewed the plan carefully. ' +
        'Budget covers the first phase fully. Hiring begins next month for us. ' +
        'The deadline stays firm for everyone. Questions are welcome at the end.'
    );
    assert.equal(result?.topOpener, 'the');
    assert.equal(result?.topOpenerCount, 2);
    assert.equal(result?.isMonotonous, false);
  });

  it('needs both 3 uses and a 30 percent share to flag', () => {
    // "So" x3 but only 3 of 12 sentences (25%) — habit, not monotony.
    const varied = [
      'Teams shipped the first release yesterday.',
      'Customers asked for clearer pricing pages.',
      'Support tickets fell during the pilot.',
      'Revenue grew across every region steadily.',
      'Partners joined the launch event remotely.',
      'Designers refined the onboarding flow again.',
      'Engineers fixed the slowest dashboard queries.',
      'Marketing published the customer story today.',
      'Leaders approved the annual hiring plan.',
    ].join(' ');
    const result = analyzeSentenceOpeners(
      `So we begin with context here. So the numbers follow next. So the plan comes last. ${varied}`
    );
    assert.equal(result?.topOpenerCount, 3);
    assert.equal(result?.isMonotonous, false);
  });

  it('returns null with too few sentences or sparse punctuation', () => {
    assert.equal(
      analyzeSentenceOpeners('So we go. So we stay. So we wait.'),
      null
    );
    const unpunctuated = Array.from({ length: 80 }, () => 'word').join(' ');
    assert.equal(
      analyzeSentenceOpeners(
        `So we start today here now. So we continue onward together. ${unpunctuated}`
      ),
      null
    );
    assert.equal(analyzeSentenceOpeners(''), null);
    assert.equal(analyzeSentenceOpeners(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript:
        'So we start with the roadmap today. So the team reviewed the plan carefully. ' +
        'So the budget covers the first phase. So hiring begins next month for us. ' +
        'The deadline stays firm for everyone. Questions are welcome at the end.',
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.sentenceOpenerAnalysis?.isMonotonous, true);
  });
});

describe('analyzeTalkTime', () => {
  it('merges overlaps, clamps to the recording, and computes net pace', () => {
    // 0-20 and 10-30 overlap (merged 30s), 50-90 clamps to 50-60 (10s):
    // speaking 40s of 60s = 66.7%; 120 words over 40s = 180 net WPM.
    const result = analyzeTalkTime([seg(0, 20), seg(10, 30), seg(50, 90)], 60, 120);
    assert.equal(result?.speakingSeconds, 40);
    assert.equal(result?.coveragePercent, 66.7);
    assert.equal(result?.netWordsPerMinute, 180);
  });

  it('never exceeds 100 percent coverage', () => {
    const result = analyzeTalkTime([seg(-10, 70), seg(0, 60)], 60, 150);
    assert.equal(result?.coveragePercent, 100);
    assert.equal(result?.netWordsPerMinute, 150);
  });

  it('withholds net pace for tiny samples but still reports coverage', () => {
    const result = analyzeTalkTime([seg(0, 8)], 60, 10);
    assert.equal(result?.coveragePercent, 13.3);
    assert.equal(result?.netWordsPerMinute, null);
  });

  it('returns null without usable segments, duration, or enough speech', () => {
    assert.equal(analyzeTalkTime([], 60, 100), null);
    assert.equal(analyzeTalkTime(undefined, 60, 100), null);
    assert.equal(analyzeTalkTime([seg(0, 30)], 0, 100), null);
    assert.equal(analyzeTalkTime([seg(0, 30)], Number.NaN, 100), null);
    assert.equal(analyzeTalkTime([seg(10, 12)], 60, 100), null);
    assert.equal(
      analyzeTalkTime([{ ...seg(0, 30), startSeconds: Number.NaN }], 60, 100),
      null
    );
  });

  it('is included in computeSpeechMetrics', () => {
    const transcript = Array.from({ length: 60 }, () => 'word').join(' ');
    const metrics = computeSpeechMetrics({
      transcript,
      durationSeconds: 60,
      fillerCount: 0,
      segments: [seg(0, 30)],
    });
    assert.equal(metrics.wordsPerMinute, 60);
    assert.equal(metrics.talkTimeAnalysis?.coveragePercent, 50);
    assert.equal(metrics.talkTimeAnalysis?.netWordsPerMinute, 120);
  });
});

describe('analyzeVocabularyVariety', () => {
  it('reports full variety when every word in the window is distinct', () => {
    const transcript = Array.from({ length: 50 }, (_, i) => `word${i}`).join(' ');
    const result = analyzeVocabularyVariety(transcript);
    assert.equal(result?.windowWords, 50);
    assert.equal(result?.averageUniqueWords, 50);
    assert.equal(result?.varietyPercent, 100);
  });

  it('is length-fair: repeating the same 50 distinct words does not lower it', () => {
    const block = Array.from({ length: 50 }, (_, i) => `word${i}`).join(' ');
    const result = analyzeVocabularyVariety(`${block} ${block} ${block}`);
    // Plain unique/total would fall to 50/150 = 33%; every 50-word window
    // still holds 50 distinct words.
    assert.equal(result?.averageUniqueWords, 50);
    assert.equal(result?.varietyPercent, 100);
  });

  it('averages distinct counts across sliding windows', () => {
    // 25 distinct words twice, then 50 new distinct words: windows slide
    // from 25 distinct up to 50, so the mean sits strictly between.
    const repeated = Array.from({ length: 25 }, (_, i) => `a${i}`).join(' ');
    const fresh = Array.from({ length: 50 }, (_, i) => `b${i}`).join(' ');
    const result = analyzeVocabularyVariety(`${repeated} ${repeated} ${fresh}`);
    assert.ok(result !== null);
    assert.ok(result.averageUniqueWords > 25 && result.averageUniqueWords < 50);
    assert.equal(
      result.varietyPercent,
      Math.round((result.averageUniqueWords / 50) * 1000) / 10
    );
  });

  it('normalises case and curly apostrophes', () => {
    const words = ["Don't", 'don’t', "DON'T", ...Array.from({ length: 47 }, (_, i) => `w${i}`)];
    const result = analyzeVocabularyVariety(words.join(' '));
    assert.equal(result?.averageUniqueWords, 48);
  });

  it('returns null under one full window', () => {
    assert.equal(analyzeVocabularyVariety('only a few words here'), null);
    assert.equal(
      analyzeVocabularyVariety(Array.from({ length: 49 }, (_, i) => `w${i}`).join(' ')),
      null
    );
    assert.equal(analyzeVocabularyVariety(''), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const transcript = Array.from({ length: 60 }, () => 'same').join(' ');
    const metrics = computeSpeechMetrics({
      transcript,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.vocabularyVarietyAnalysis?.averageUniqueWords, 1);
    assert.equal(metrics.vocabularyVarietyAnalysis?.varietyPercent, 2);
  });
});

describe('analyzeAudienceFocus', () => {
  const sentence =
    'I will show you how we can help your team and my plan gives us clarity today';

  it('counts you/we/I forms separately with the you-form share', () => {
    // 17 words x3 = 51; per sentence I+my, you+your, we+us.
    const result = analyzeAudienceFocus(`${sentence}. ${sentence}. ${sentence}.`);
    assert.equal(result?.audienceCount, 6);
    assert.equal(result?.inclusiveCount, 6);
    assert.equal(result?.speakerCount, 6);
    assert.equal(result?.audienceSharePercent, 33.3);
  });

  it('normalises case and curly apostrophes; contractions count once', () => {
    const words = [
      "I'm", 'you’re', "WE'VE", "I'll", "you'll", "we'll",
      ...Array.from({ length: 44 }, (_, i) => `w${i}`),
    ];
    const result = analyzeAudienceFocus(words.join(' '));
    assert.equal(result?.audienceCount, 2);
    assert.equal(result?.inclusiveCount, 2);
    assert.equal(result?.speakerCount, 2);
  });

  it('does not count lookalike words containing a pronoun', () => {
    const words = [
      'yourself', 'ourselves', 'myself', 'youth', 'welcome', 'items', 'useful',
      'you', 'we',
      ...Array.from({ length: 41 }, (_, i) => `w${i}`),
    ];
    const result = analyzeAudienceFocus(words.join(' '));
    assert.equal(result?.audienceCount, 2);
    assert.equal(result?.inclusiveCount, 2);
    assert.equal(result?.speakerCount, 1);
    assert.equal(result?.audienceSharePercent, 40);
  });

  it('returns null under 50 words even with many pronouns', () => {
    assert.equal(analyzeAudienceFocus(`${sentence}. ${sentence}.`), null);
    assert.equal(analyzeAudienceFocus(''), null);
    assert.equal(analyzeAudienceFocus(undefined), null);
  });

  it('returns null when fewer than five such pronouns appear', () => {
    const sparse = ['you', 'we', 'i', 'your',
      ...Array.from({ length: 56 }, (_, i) => `w${i}`)].join(' ');
    assert.equal(analyzeAudienceFocus(sparse), null);
    const enough = ['you', 'we', 'i', 'your', 'our',
      ...Array.from({ length: 55 }, (_, i) => `w${i}`)].join(' ');
    assert.equal(analyzeAudienceFocus(enough)?.audienceSharePercent, 40);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: `${sentence}. ${sentence}. ${sentence}.`,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.audienceFocusAnalysis?.audienceCount, 6);
    assert.equal(metrics.audienceFocusAnalysis?.speakerCount, 6);
  });
});

describe('analyzeSignposts', () => {
  const filler = Array.from({ length: 40 }, (_, i) => `w${i}`).join(' ');

  it('counts each kind separately with kinds present', () => {
    const text =
      `First, costs matter here today. However, quality matters more. ` +
      `For example, one pilot cut rework sharply. Moreover, teams stayed calm. ` +
      `Therefore, the plan holds together well. In conclusion, start small. ${filler}.`;
    const result = analyzeSignposts(text);
    assert.equal(result?.sequenceCount, 1);
    assert.equal(result?.contrastCount, 1);
    assert.equal(result?.exampleCount, 1);
    assert.equal(result?.additionCount, 1);
    assert.equal(result?.resultCount, 1);
    assert.equal(result?.conclusionCount, 1);
    assert.equal(result?.totalCount, 6);
    assert.equal(result?.kindsPresent, 6);
  });

  it('counts a phrase once, not again word by word', () => {
    const text =
      `First of all, costs matter. On the other hand, quality matters too. ` +
      `To sum up, both count here. ${filler} extra words here now.`;
    const result = analyzeSignposts(text);
    assert.equal(result?.sequenceCount, 1);
    assert.equal(result?.contrastCount, 1);
    assert.equal(result?.conclusionCount, 1);
    assert.equal(result?.totalCount, 3);
  });

  it('counts bare ordinals only sentence-initially', () => {
    const text =
      `The first train and the next bus were both late that morning. ` +
      `Second, timing still matters for every single listener here today. ${filler}.`;
    const result = analyzeSignposts(text);
    assert.equal(result?.sequenceCount, 1);
    assert.equal(result?.totalCount, 1);
  });

  it('does not count lookalikes or a bare "example"', () => {
    const words = [
      'howeverly', 'finallyy', 'example', 'examples', 'conclusions',
      ...Array.from({ length: 45 }, (_, i) => `w${i}`),
    ];
    const result = analyzeSignposts(words.join(' '));
    assert.equal(result?.totalCount, 0);
    assert.equal(result?.kindsPresent, 0);
  });

  it('returns null under 50 words but shows a real zero at 50+', () => {
    assert.equal(analyzeSignposts('First, however, for example, in conclusion.'), null);
    assert.equal(analyzeSignposts(''), null);
    assert.equal(analyzeSignposts(undefined), null);
    const zero = analyzeSignposts(
      Array.from({ length: 50 }, (_, i) => `w${i}`).join(' ')
    );
    assert.equal(zero?.totalCount, 0);
    assert.equal(zero?.signpostsPer100Words, 0);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: `First, costs matter. However, quality matters. ${filler} plus a few more words.`,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.signpostAnalysis?.sequenceCount, 1);
    assert.equal(metrics.signpostAnalysis?.contrastCount, 1);
    assert.equal(metrics.signpostAnalysis?.kindsPresent, 2);
  });
});

describe('analyzeQuestions', () => {
  const statement = 'Costs rose sharply last quarter for everyone.';
  const opening =
    'Why does this matter to us today? ' +
    'Quality slipped across two regions this spring. ' +
    'Teams worked weekends to recover lost ground. ' +
    'Customers noticed delays before we explained them. ' +
    'Margins narrowed while support queues kept growing. ' +
    'Leaders reviewed the numbers every single week. ' +
    'Suppliers warned about shortages again this month. ' +
    'What should we change first tomorrow morning?';

  it('counts questions, share, rate and an opening question', () => {
    const result = analyzeQuestions(opening);
    assert.equal(result?.sentenceCount, 8);
    assert.equal(result?.questionCount, 2);
    assert.equal(result?.questionSharePercent, 25);
    assert.equal(result?.questionsPer100Words, 3.6);
    assert.equal(result?.opensWithQuestion, true);
  });

  it('counts ?! endings but not indirect questions', () => {
    const text = opening
      .replace('morning?', 'morning?!')
      .replace(
        'Why does this matter to us today?',
        'I asked whether this matters to us today.'
      );
    const result = analyzeQuestions(text);
    assert.equal(result?.questionCount, 1);
    assert.equal(result?.opensWithQuestion, false);
  });

  it('shows a real zero when punctuation is sufficient', () => {
    const result = analyzeQuestions(Array(8).fill(statement).join(' '));
    assert.equal(result?.questionCount, 0);
    assert.equal(result?.questionSharePercent, 0);
    assert.equal(result?.opensWithQuestion, false);
  });

  it('does not count sub-three-word questions (conservative floor)', () => {
    const result = analyzeQuestions(
      `Why? ${Array(8).fill(statement).join(' ')}`
    );
    assert.equal(result?.sentenceCount, 8);
    assert.equal(result?.questionCount, 0);
  });

  it('returns null when too short, too few sentences, or punctuation is sparse', () => {
    assert.equal(analyzeQuestions('Why does this matter to us today?'), null);
    assert.equal(analyzeQuestions(''), null);
    assert.equal(analyzeQuestions(undefined), null);
    const fourLong = Array(4)
      .fill(
        'Costs rose sharply last quarter for everyone across every region we serve today now.'
      )
      .join(' ');
    assert.equal(analyzeQuestions(fourLong), null);
    const sparse =
      `${Array(5).fill(statement).join(' ')} ` +
      Array.from({ length: 40 }, (_, i) => `w${i}`).join(' ');
    assert.equal(analyzeQuestions(sparse), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: opening,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.questionAnalysis?.questionCount, 2);
    assert.equal(metrics.questionAnalysis?.opensWithQuestion, true);
  });
});

describe('analyzeNumericDetails', () => {
  const pad = Array(6)
    .fill('Costs rose sharply last quarter for everyone.')
    .join(' ');
  const rich =
    'Revenue grew 18% to 1,250 units in March while costs fell by ' +
    'twenty five percent across three regions during the quarter. ' +
    pad;

  it('counts digit and spelled-out numbers, merging number phrases', () => {
    const result = analyzeNumericDetails(rich);
    assert.equal(result?.digitCount, 2);
    assert.equal(result?.spelledCount, 2);
    assert.equal(result?.numericCount, 4);
    assert.ok((result?.numbersPer100Words ?? 0) > 0);
  });

  it('counts decimals and hyphenated numbers once, excludes one/first', () => {
    const text =
      'One first step took 3.5 hours and twenty-five people joined us. ' +
      pad + ' ' + pad;
    const result = analyzeNumericDetails(text);
    assert.equal(result?.digitCount, 1);
    assert.equal(result?.spelledCount, 1);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzeNumericDetails(pad + ' ' + pad)?.numericCount, 0);
    assert.equal(analyzeNumericDetails('Only 5 words are here now.'), null);
    assert.equal(analyzeNumericDetails(''), null);
    assert.equal(analyzeNumericDetails(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.numericDetailAnalysis?.numericCount, 4);
  });
});

describe('analyzeAbsolutes', () => {
  const pad = Array(6)
    .fill('Costs rose sharply last quarter for the regional team.')
    .join(' ');
  const rich =
    'We always miss this deadline and nobody ever checks the plan, ' +
    'so everyone blames the tool completely. ' + pad;

  it('counts absolute terms and lists them by frequency', () => {
    const result = analyzeAbsolutes(rich);
    assert.equal(result?.absoluteCount, 4);
    assert.deepEqual(result?.terms, ['always', 'completely', 'everyone', 'nobody']);
    assert.ok((result?.absolutesPer100Words ?? 0) > 0);
  });

  it('counts "no one" once and excludes ordinary all/every/none', () => {
    const text =
      'No one checked all the files every week, and none were lost. ' +
      pad + ' ' + pad;
    const result = analyzeAbsolutes(text);
    assert.equal(result?.absoluteCount, 1);
    assert.deepEqual(result?.terms, ['no one']);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzeAbsolutes(pad + ' ' + pad)?.absoluteCount, 0);
    assert.equal(analyzeAbsolutes('We always win.'), null);
    assert.equal(analyzeAbsolutes(''), null);
    assert.equal(analyzeAbsolutes(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.absoluteAnalysis?.absoluteCount, 4);
  });
});

describe('analyzePassiveVoice', () => {
  const pad = Array(6)
    .fill('Costs rose sharply last quarter for the regional team.')
    .join(' ');
  const rich =
    'The decision was made quickly and the report was written by the team. ' +
    'Mistakes were not repeated, and the budget got approved. ' + pad;

  it('counts be/get + past-participle constructions with examples', () => {
    const result = analyzePassiveVoice(rich);
    assert.equal(result?.passiveCount, 4);
    assert.deepEqual(result?.examples, [
      'got approved',
      'was made',
      'was written',
      'were repeated',
    ]);
    assert.ok((result?.passivesPer100Words ?? 0) > 0);
  });

  it('counts perfect/progressive/future passives once, not per auxiliary', () => {
    const text =
      'The results have been shown clearly and the update will be ' +
      'delivered tomorrow while the draft is being reviewed today. ' +
      pad + ' ' + pad;
    assert.equal(analyzePassiveVoice(text)?.passiveCount, 3);
  });

  it('excludes state adjectives and plain active sentences', () => {
    const text =
      'I was tired and she was excited about the plan, while he is ' +
      'interested in the work and they are married now. ' +
      'The team made the decision and wrote the report. ' + pad + ' ' + pad;
    assert.equal(analyzePassiveVoice(text)?.passiveCount, 0);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzePassiveVoice(pad + ' ' + pad)?.passiveCount, 0);
    assert.equal(analyzePassiveVoice('It was made.'), null);
    assert.equal(analyzePassiveVoice(''), null);
    assert.equal(analyzePassiveVoice(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.passiveVoiceAnalysis?.passiveCount, 4);
  });
});

describe('analyzeAcronyms', () => {
  const pad = Array(6)
    .fill('Costs rose sharply last quarter for the regional team.')
    .join(' ');
  const rich =
    'Our key performance indicator (KPI) improved, and the KPI review ' +
    'covered ROI and EBITDA. ROI rose while EBITDA held steady. ' + pad;

  it('counts acronyms and flags those first used without an expansion', () => {
    const result = analyzeAcronyms(rich);
    assert.equal(result?.acronymCount, 6);
    assert.equal(result?.distinctCount, 3);
    assert.deepEqual(result?.undefinedTerms, ['EBITDA', 'ROI']);
    assert.ok((result?.acronymsPer100Words ?? 0) > 0);
  });

  it('accepts an expansion after the acronym and normalises plurals', () => {
    const text =
      'We track NPS (net promoter score) every month, and the KPIs ' +
      "and NGO's reports arrived at 9 AM, which was OK for everyone. " +
      pad + ' ' + pad;
    const result = analyzeAcronyms(text);
    assert.equal(result?.acronymCount, 3);
    assert.deepEqual(result?.undefinedTerms, ['KPI', 'NGO']);
  });

  it('shows a real zero, and null when too short or casing is unreliable', () => {
    assert.equal(analyzeAcronyms(pad + ' ' + pad)?.acronymCount, 0);
    assert.deepEqual(analyzeAcronyms(pad + ' ' + pad)?.undefinedTerms, []);
    assert.equal(analyzeAcronyms('Our KPI improved.'), null);
    assert.equal(analyzeAcronyms(''), null);
    assert.equal(analyzeAcronyms(undefined), null);
    const shouting = Array(7)
      .fill('THIS IS ALL CAPS TEXT HERE NOW TODAY FRIENDS.')
      .join(' ');
    assert.equal(analyzeAcronyms(shouting), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.acronymAnalysis?.acronymCount, 6);
    assert.deepEqual(metrics.acronymAnalysis?.undefinedTerms, [
      'EBITDA',
      'ROI',
    ]);
  });
});

describe('analyzeSentenceRhythm', () => {
  const sentenceOf = (words: number) =>
    Array(words).fill('word').join(' ') + '.';
  const varied = [4, 5, 20, 4, 6, 18, 5, 22].map(sentenceOf).join(' ');

  it('measures short-sentence share and length spread', () => {
    const result = analyzeSentenceRhythm(varied);
    assert.equal(result?.sentenceCount, 8);
    assert.equal(result?.shortSentenceCount, 5);
    assert.equal(result?.shortSentenceSharePercent, 62.5);
    assert.equal(result?.lengthStdDevWords, 7.4);
    assert.equal(result?.shortestSentenceWords, 4);
  });

  it('shows a real zero spread for uniform sentence lengths', () => {
    const uniform = Array(8).fill(sentenceOf(10)).join(' ');
    const result = analyzeSentenceRhythm(uniform);
    assert.equal(result?.lengthStdDevWords, 0);
    assert.equal(result?.shortSentenceCount, 0);
    assert.equal(result?.shortSentenceSharePercent, 0);
  });

  it('is null with too few sentences or sparse punctuation', () => {
    assert.equal(analyzeSentenceRhythm(sentenceOf(10)), null);
    assert.equal(
      analyzeSentenceRhythm(Array(7).fill(sentenceOf(10)).join(' ')),
      null
    );
    const sparse =
      varied + ' ' + Array(120).fill('word').join(' ');
    assert.equal(analyzeSentenceRhythm(sparse), null);
    assert.equal(analyzeSentenceRhythm(''), null);
    assert.equal(analyzeSentenceRhythm(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: varied,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.sentenceRhythmAnalysis?.shortSentenceCount, 5);
    assert.equal(metrics.sentenceRhythmAnalysis?.lengthStdDevWords, 7.4);
  });
});

describe('analyzeLongWords', () => {
  const pad = Array(50).fill('team').join(' ');
  const rich = pad + ' communication communication transformation';

  it('counts words of 9+ letters with share, average length and terms', () => {
    const result = analyzeLongWords(rich);
    assert.equal(result?.alphabeticWordCount, 53);
    assert.equal(result?.longWordCount, 3);
    assert.equal(result?.longWordSharePercent, 5.7);
    assert.equal(result?.averageLettersPerWord, 4.5);
    assert.deepEqual(result?.terms, ['communication', 'transformation']);
  });

  it('counts hyphenated letters, ignores digits, normalises possessives', () => {
    const result = analyzeLongWords(
      pad + " well-known organisation's 12345 2027"
    );
    assert.equal(result?.alphabeticWordCount, 52);
    assert.equal(result?.longWordCount, 2);
    assert.deepEqual(result?.terms, ['organisation', 'well-known']);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzeLongWords(pad)?.longWordCount, 0);
    assert.deepEqual(analyzeLongWords(pad)?.terms, []);
    assert.equal(analyzeLongWords('Communication matters here.'), null);
    assert.equal(analyzeLongWords(Array(60).fill('2027').join(' ')), null);
    assert.equal(analyzeLongWords(''), null);
    assert.equal(analyzeLongWords(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.longWordAnalysis?.longWordCount, 3);
    assert.deepEqual(metrics.longWordAnalysis?.terms, [
      'communication',
      'transformation',
    ]);
  });
});

describe('analyzeNominalizations', () => {
  const pad = Array(50).fill('team').join(' ');
  const rich =
    pad + ' decision decision improvement awareness performance reliability';

  it('counts likely nominalizations with rate and terms', () => {
    const result = analyzeNominalizations(rich);
    assert.equal(result?.alphabeticWordCount, 56);
    assert.equal(result?.nominalizationCount, 6);
    assert.equal(result?.nominalizationsPer100Words, 10.7);
    assert.deepEqual(result?.terms, [
      'decision',
      'awareness',
      'improvement',
      'performance',
      'reliability',
    ]);
  });

  it('normalises plurals and possessives, excludes common false friends', () => {
    const result = analyzeNominalizations(
      pad +
        " decisions improvements organisation's nation station question moment science audience business department 2027"
    );
    assert.equal(result?.alphabeticWordCount, 61);
    assert.equal(result?.nominalizationCount, 3);
    assert.deepEqual(result?.terms, [
      'decision',
      'improvement',
      'organisation',
    ]);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzeNominalizations(pad)?.nominalizationCount, 0);
    assert.deepEqual(analyzeNominalizations(pad)?.terms, []);
    assert.equal(analyzeNominalizations('The decision matters.'), null);
    assert.equal(
      analyzeNominalizations(Array(60).fill('2027').join(' ')),
      null
    );
    assert.equal(analyzeNominalizations(''), null);
    assert.equal(analyzeNominalizations(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.nominalizationAnalysis?.nominalizationCount, 6);
    assert.deepEqual(metrics.nominalizationAnalysis?.terms[0], 'decision');
  });
});

describe('analyzeWordyPhrases', () => {
  const pad = Array(50).fill('team').join(' ');
  const rich =
    pad +
    ' due to the fact that we waited in order to learn at this point in time';

  it('counts wordy phrases with rate and shorter swaps', () => {
    const result = analyzeWordyPhrases(rich);
    assert.equal(result?.alphabeticWordCount, 66);
    assert.equal(result?.wordyPhraseCount, 3);
    assert.equal(result?.wordyPhrasesPer100Words, 4.5);
    assert.deepEqual(result?.phrases, [
      'at this point in time → now',
      'due to the fact that → because',
      'in order to → to',
    ]);
  });

  it('is case-insensitive, ignores digits, and does not cross sentences', () => {
    const result = analyzeWordyPhrases(
      pad + ' DUE TO THE FACT THAT, rain fell 2027. In order. To learn'
    );
    assert.equal(result?.alphabeticWordCount, 61);
    assert.equal(result?.wordyPhraseCount, 1);
    assert.deepEqual(result?.phrases, ['due to the fact that → because']);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzeWordyPhrases(pad)?.wordyPhraseCount, 0);
    assert.deepEqual(analyzeWordyPhrases(pad)?.phrases, []);
    assert.equal(analyzeWordyPhrases('In order to learn.'), null);
    assert.equal(analyzeWordyPhrases(Array(60).fill('2027').join(' ')), null);
    assert.equal(analyzeWordyPhrases(''), null);
    assert.equal(analyzeWordyPhrases(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.wordyPhraseAnalysis?.wordyPhraseCount, 3);
    assert.equal(
      metrics.wordyPhraseAnalysis?.phrases[0],
      'at this point in time → now'
    );
  });
});

describe('analyzeCliches', () => {
  const pad = Array(50).fill('team').join(' ');
  const rich =
    pad +
    ' at the end of the day think outside the box and grab the low-hanging fruit';

  it('counts known cliches with rate and phrases', () => {
    const result = analyzeCliches(rich);
    assert.equal(result?.alphabeticWordCount, 65);
    assert.equal(result?.clicheCount, 3);
    assert.equal(result?.clichesPer100Words, 4.6);
    assert.deepEqual(result?.phrases, [
      'at the end of the day',
      'low hanging fruit',
      'think outside the box',
    ]);
  });

  it('is case-insensitive, ignores digits, and does not cross sentences', () => {
    const result = analyzeCliches(
      pad + " GAME CHANGER in 2027. At the end. Of the day we rested"
    );
    assert.equal(result?.alphabeticWordCount, 61);
    assert.equal(result?.clicheCount, 1);
    assert.deepEqual(result?.phrases, ['game changer']);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzeCliches(pad)?.clicheCount, 0);
    assert.deepEqual(analyzeCliches(pad)?.phrases, []);
    assert.equal(analyzeCliches('Think outside the box.'), null);
    assert.equal(analyzeCliches(Array(60).fill('2027').join(' ')), null);
    assert.equal(analyzeCliches(''), null);
    assert.equal(analyzeCliches(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.clicheAnalysis?.clicheCount, 3);
    assert.equal(metrics.clicheAnalysis?.phrases[0], 'at the end of the day');
  });
});

describe('analyzeIntensifiers', () => {
  const pad = Array(50).fill('team').join(' ');
  const rich =
    pad + ' very good really good very strong extremely clear';

  it('counts intensifiers with rate and terms', () => {
    const result = analyzeIntensifiers(rich);
    assert.equal(result?.alphabeticWordCount, 58);
    assert.equal(result?.intensifierCount, 4);
    assert.equal(result?.intensifiersPer100Words, 6.9);
    assert.deepEqual(result?.terms, ['very', 'extremely', 'really']);
  });

  it('is case-insensitive, ignores digits, and skips idiomatic very', () => {
    const result = analyzeIntensifiers(
      pad + ' VERY good in 2027 and at the very end we rested'
    );
    assert.equal(result?.alphabeticWordCount, 60);
    assert.equal(result?.intensifierCount, 1);
    assert.deepEqual(result?.terms, ['very']);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzeIntensifiers(pad)?.intensifierCount, 0);
    assert.deepEqual(analyzeIntensifiers(pad)?.terms, []);
    // Downtoners and absolutes are other metrics, not intensifiers here.
    assert.equal(
      analyzeIntensifiers(pad + ' quite good and absolutely clear')
        ?.intensifierCount,
      0
    );
    assert.equal(analyzeIntensifiers('Very good.'), null);
    assert.equal(analyzeIntensifiers(Array(60).fill('2027').join(' ')), null);
    assert.equal(analyzeIntensifiers(''), null);
    assert.equal(analyzeIntensifiers(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.intensifierAnalysis?.intensifierCount, 4);
    assert.equal(metrics.intensifierAnalysis?.terms[0], 'very');
  });
});

describe('analyzeExistentialThere', () => {
  const pad = Array(50).fill('team').join(' ');
  const rich =
    pad + ' there is a risk and there are two costs and there is a delay';

  it('counts existential there constructions with rate and phrases', () => {
    const result = analyzeExistentialThere(rich);
    assert.equal(result?.alphabeticWordCount, 64);
    assert.equal(result?.existentialCount, 3);
    assert.equal(result?.existentialsPer100Words, 4.7);
    assert.deepEqual(result?.phrases, ['there is', 'there are']);
  });

  it('handles contractions and questions, skips locative there, ignores digits', () => {
    const result = analyzeExistentialThere(
      pad +
        " THERE'S a plan, is there time, over there is the door, there will be questions in 2027"
    );
    assert.equal(result?.alphabeticWordCount, 66);
    assert.equal(result?.existentialCount, 3);
    assert.deepEqual(result?.phrases, ['there is', 'there will be']);
  });

  it('shows a real zero and returns null when too short', () => {
    assert.equal(analyzeExistentialThere(pad)?.existentialCount, 0);
    assert.deepEqual(analyzeExistentialThere(pad)?.phrases, []);
    // Place-pointing "there" without a be-verb is not existential.
    assert.equal(
      analyzeExistentialThere(pad + ' we stood there and pointed there')
        ?.existentialCount,
      0
    );
    assert.equal(analyzeExistentialThere('There is a risk.'), null);
    assert.equal(
      analyzeExistentialThere(Array(60).fill('2027').join(' ')),
      null
    );
    assert.equal(analyzeExistentialThere(''), null);
    assert.equal(analyzeExistentialThere(undefined), null);
  });

  it('is included in computeSpeechMetrics', () => {
    const metrics = computeSpeechMetrics({
      transcript: rich,
      durationSeconds: 60,
      fillerCount: 0,
    });
    assert.equal(metrics.existentialThereAnalysis?.existentialCount, 3);
    assert.equal(metrics.existentialThereAnalysis?.phrases[0], 'there is');
  });
});
