import { analyzeWordToken, tokenizeWord } from './g2p.ts';
import {
  buildStressArcPoints,
  computeLineDensity,
  scanLineMeter,
} from './meter.ts';
import {
  detectAlliterationForLine,
  detectAssonanceForLine,
  detectEndRhymes,
  detectInternalRhymes,
} from './rhyme.ts';
import type {
  AlliterationRun,
  AnalysisConfig,
  AnalysisSummary,
  AnalyzedLine,
  AnalyzedWord,
  BeltSuitability,
  LyricAnalysis,
  WordEditOverride,
} from './types.ts';

export const DEFAULT_ANALYSIS_CONFIG: AnalysisConfig = {
  bpm: 108,
  beatsPerBar: 4,
  barsPerLine: 1,
  feel: 'pop',
  phonology: 'standard',
  musicalKey: 'A minor',
  styleTags: 'indie synth pop, warm analog bass, crisp snare',
  vocalPersona: 'clear lead vocal, expressive dynamics',
  defaultDeliveryTag: '',
  lineDeliveryTags: {},
};

const SECTION_TAG_RE = /^\s*\[([^\]]+)\]\s*$/u;

/**
 * Unified offline analysis pipeline:
 * parses section tags, runs G2P + phonology transforms, detects end/multi/slant/internal rhymes,
 * phonetic alliteration & assonance, scans meter & downbeat clashes, calculates BPM density
 * warnings, and computes melisma/belt scores + LRC timestamps.
 */
export function analyzeLyrics(
  lyricsText: string,
  partialConfig: Partial<AnalysisConfig> = {},
  wordOverrides: Record<string, WordEditOverride> = {},
): LyricAnalysis {
  const config: AnalysisConfig = {
    ...DEFAULT_ANALYSIS_CONFIG,
    ...partialConfig,
    bpm: Math.max(40, Math.min(220, Number(partialConfig.bpm ?? DEFAULT_ANALYSIS_CONFIG.bpm) || 108)),
    beatsPerBar: Math.max(
      2,
      Math.min(7, Number(partialConfig.beatsPerBar ?? DEFAULT_ANALYSIS_CONFIG.beatsPerBar) || 4),
    ),
    barsPerLine: Math.max(
      0.5,
      Math.min(4, Number(partialConfig.barsPerLine ?? DEFAULT_ANALYSIS_CONFIG.barsPerLine) || 1),
    ),
  };

  const rawLines = lyricsText.replace(/\r\n/gu, '\n').split('\n');
  const lines: AnalyzedLine[] = [];
  const lyricLinesWords: AnalyzedWord[][] = [];
  const lyricLineToAllIdx: number[] = [];

  const secondsPerLine =
    (60 / config.bpm) * config.beatsPerBar * config.barsPerLine;
  let clockSeconds = 0;

  let lyricCounter = 0;

  for (let lineIndex = 0; lineIndex < rawLines.length; lineIndex += 1) {
    const rawLine = rawLines[lineIndex];
    const trimmed = rawLine.trim();

    if (trimmed.length === 0) {
      lines.push({
        lineIndex,
        lyricLineIndex: -1,
        rawText: '',
        isBlank: true,
        isSectionTag: false,
        words: [],
        syllableCount: 0,
        ipa: '',
        arpabet: '',
        melismaScore: 0,
        beltSuitability: 'Tight / Closed',
        plosiveCount: 0,
        sibilantCount: 0,
        rhyme: {
          schemeLetter: '-',
          groupIndex: -1,
          matchType: 'none',
          matchedWithLines: [],
          rhymeTail: null,
          rhymeNucleus: null,
          syllablesMatched: 0,
        },
        meter: scanLineMeter([], config.beatsPerBar, config.barsPerLine),
        density: computeLineDensity(0, config.bpm, config.beatsPerBar, config.barsPerLine, config.feel),
        stressArc: [],
        assonanceChains: [],
        alliterationRuns: [],
        startTimeSeconds: Math.round(clockSeconds * 100) / 100,
        durationSeconds: 0,
      });
      continue;
    }

    const sectionMatch = trimmed.match(SECTION_TAG_RE);
    if (sectionMatch) {
      const hint = config.lineDeliveryTags?.[lineIndex];
      lines.push({
        lineIndex,
        lyricLineIndex: -1,
        rawText: trimmed,
        isBlank: false,
        isSectionTag: true,
        sectionTag: sectionMatch[1].trim(),
        deliveryHint: hint || undefined,
        words: [],
        syllableCount: 0,
        ipa: '',
        arpabet: '',
        melismaScore: 0,
        beltSuitability: 'Tight / Closed',
        plosiveCount: 0,
        sibilantCount: 0,
        rhyme: {
          schemeLetter: '-',
          groupIndex: -1,
          matchType: 'none',
          matchedWithLines: [],
          rhymeTail: null,
          rhymeNucleus: null,
          syllablesMatched: 0,
        },
        meter: scanLineMeter([], config.beatsPerBar, config.barsPerLine),
        density: computeLineDensity(0, config.bpm, config.beatsPerBar, config.barsPerLine, config.feel),
        stressArc: [],
        assonanceChains: [],
        alliterationRuns: [],
        startTimeSeconds: Math.round(clockSeconds * 100) / 100,
        durationSeconds: 0,
      });
      continue;
    }

    const rawTokens = trimmed.split(/\s+/u).filter(Boolean);
    const words = rawTokens.map((tok, wIdx) => {
      const { normalized } = tokenizeWord(tok);
      const key = `w-${lineIndex}-${wIdx}-${normalized || 'tok'}`;
      const override = wordOverrides[key];
      return analyzeWordToken(tok, lineIndex, wIdx, config.phonology, override);
    });

    const syllableCount = words.reduce((acc, w) => acc + w.syllableCount, 0);
    const plosiveCount = words.reduce((acc, w) => acc + w.plosiveCount, 0);
    const sibilantCount = words.reduce((acc, w) => acc + w.sibilantCount, 0);
    const weightedMelisma =
      syllableCount > 0
        ? Math.round(
            words.reduce((acc, w) => acc + w.melismaScore * Math.max(1, w.syllableCount), 0) /
              words.reduce((acc, w) => acc + Math.max(1, w.syllableCount), 0),
          )
        : 0;
    const beltSuitability: BeltSuitability =
      weightedMelisma >= 75 ? 'Open Belt' : weightedMelisma >= 52 ? 'Balanced' : 'Tight / Closed';

    const ipa = words.map((w) => w.ipa).filter(Boolean).join(' ');
    const arpabet = words
      .map((w) => w.arpabetString)
      .filter(Boolean)
      .join(' | ');

    const meter = scanLineMeter(words, config.beatsPerBar, config.barsPerLine);
    const density = computeLineDensity(
      syllableCount,
      config.bpm,
      config.beatsPerBar,
      config.barsPerLine,
      config.feel,
    );
    const stressArc = buildStressArcPoints(words, config.beatsPerBar, config.barsPerLine);

    const startTimeSeconds = Math.round(clockSeconds * 100) / 100;
    const durationSeconds = Math.round(secondsPerLine * 100) / 100;
    clockSeconds += secondsPerLine;

    lyricLinesWords.push(words);
    lyricLineToAllIdx.push(lineIndex);

    lines.push({
      lineIndex,
      lyricLineIndex: lyricCounter,
      rawText: trimmed,
      isBlank: false,
      isSectionTag: false,
      words,
      syllableCount,
      ipa,
      arpabet,
      melismaScore: weightedMelisma,
      beltSuitability,
      plosiveCount,
      sibilantCount,
      rhyme: {
        schemeLetter: '-',
        groupIndex: -1,
        matchType: 'none',
        matchedWithLines: [],
        rhymeTail: null,
        rhymeNucleus: null,
        syllablesMatched: 0,
      },
      meter,
      density,
      stressArc,
      assonanceChains: [],
      alliterationRuns: [],
      startTimeSeconds,
      durationSeconds,
    });

    lyricCounter += 1;
  }

  // Cross-line rhyme, internal rhyme, assonance, and alliteration analysis
  const { lineRhymes, schemeString } = detectEndRhymes(lyricLinesWords);
  const internalRhymes = detectInternalRhymes(lyricLinesWords);
  const alliterationRuns: AlliterationRun[] = [];
  let allitGroupCounter = 1;

  for (let i = 0; i < lyricLineToAllIdx.length; i += 1) {
    const lineObj = lines[lyricLineToAllIdx[i]];
    lineObj.rhyme = lineRhymes[i];
    lineObj.assonanceChains = detectAssonanceForLine(lineObj.words, lineObj.lineIndex);
    const lineAllit = detectAlliterationForLine(lineObj.words, lineObj.lineIndex, allitGroupCounter);
    lineObj.alliterationRuns = lineAllit;
    allitGroupCounter += lineAllit.length;
    alliterationRuns.push(...lineAllit);
  }

  // Aggregate summary statistics
  const lyricLines = lines.filter((l) => !l.isBlank && !l.isSectionTag);
  const allWords = lyricLines.flatMap((l) => l.words);
  const totalWords = allWords.length;
  const totalSyllables = allWords.reduce((acc, w) => acc + w.syllableCount, 0);
  const lexiconHits = allWords.filter((w) => w.source === 'lexicon').length;
  const morphologyHits = allWords.filter((w) => w.source === 'morphology').length;
  const ruleHits = allWords.filter((w) => w.source === 'rule').length;
  const overrideHits = allWords.filter((w) => w.source === 'override').length;

  const avgMelismaScore =
    lyricLines.length > 0
      ? Math.round(lyricLines.reduce((acc, l) => acc + l.melismaScore, 0) / lyricLines.length)
      : 0;

  // Dominant meter vote across lyric lines
  const meterVotes = new Map<string, number>();
  for (const l of lyricLines) {
    if (l.meter.foot !== 'mixed' && l.meter.footLabel !== 'Empty') {
      const k = l.meter.footLabel;
      meterVotes.set(k, (meterVotes.get(k) ?? 0) + 1);
    }
  }
  let dominantMeter = lyricLines.length > 0 ? 'Mixed / Free' : 'None';
  let topVote = 0;
  for (const [label, count] of meterVotes.entries()) {
    if (count > topVote) {
      topVote = count;
      dominantMeter = label;
    }
  }

  const overcrowdedLines = lyricLines.filter((l) => l.density.status === 'overcrowded').length;
  const tightLines = lyricLines.filter((l) => l.density.status === 'tight').length;
  const densityWarnings = overcrowdedLines + tightLines;

  // Syllable consistency (coefficient of variation across lyric lines)
  let syllableConsistencyCv = 0;
  if (lyricLines.length >= 2) {
    const counts = lyricLines.map((l) => l.syllableCount);
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
    if (mean > 0) {
      const variance = counts.reduce((acc, c) => acc + (c - mean) ** 2, 0) / counts.length;
      syllableConsistencyCv = Math.round((Math.sqrt(variance) / mean) * 100) / 100;
    }
  }

  const homographs = allWords
    .filter((w) => w.isHomograph && w.homographOptions)
    .map((w) => ({
      wordId: w.id,
      lineIndex: w.lineIndex,
      word: w.normalized,
      options: w.homographOptions!,
      selectedIndex: w.selectedHomographIndex,
    }));

  const summary: AnalysisSummary = {
    totalLines: lines.length,
    lyricLines: lyricLines.length,
    totalWords,
    totalSyllables,
    lexiconHits,
    morphologyHits,
    ruleHits,
    overrideHits,
    lexiconCoveragePct:
      totalWords > 0
        ? Math.round(((lexiconHits + morphologyHits + overrideHits) / totalWords) * 100)
        : 0,
    avgMelismaScore,
    rhymeScheme: schemeString || '-',
    dominantMeter,
    densityWarnings,
    overcrowdedLines,
    tightLines,
    homographCount: homographs.length,
    plosiveTotal: lyricLines.reduce((acc, l) => acc + l.plosiveCount, 0),
    sibilantTotal: lyricLines.reduce((acc, l) => acc + l.sibilantCount, 0),
    syllableConsistencyCv,
    estimatedDurationSeconds: Math.round(clockSeconds * 10) / 10,
  };

  return {
    config,
    lines,
    summary,
    internalRhymes,
    alliterationRuns,
    homographs,
  };
}

export {
  arpabetToIpa,
  ipaToArpabet,
  getPhonemeChart,
  syllabifyArpabet,
  scoreMelisma,
  PHONEME_TABLE,
  VOWEL_SET,
  stripStress,
} from './arpabetIpa.ts';
export { LEXICON_SIZE, HOMOGRAPHS, FUNCTION_WORDS, PRONUNCIATION_LEXICON } from './lexicon.ts';
export { ruleBasedG2P, applyPhonologyProfile, analyzeWordToken, extractRhymeTail } from './g2p.ts';
export { detectEndRhymes, detectInternalRhymes, detectAssonanceForLine, detectAlliterationForLine } from './rhyme.ts';
export { scanLineMeter, computeLineDensity, FEEL_DENSITY_ENVELOPES } from './meter.ts';
export {
  compilePrompt,
  compileLrc,
  buildPhoneticIrJson,
  downloadTextFile,
  DELIVERY_TAG_OPTIONS,
  SECTION_TAG_OPTIONS,
} from './promptCompiler.ts';
export { DEMO_PRESETS } from './demos.ts';
export type * from './types.ts';
