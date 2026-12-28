import type {
  AnalyzedWord,
  DensityAnalysis,
  DensityStatus,
  MeterAnalysis,
  MeterFoot,
  StressArcPoint,
  StressLevel,
  VocalFeel,
} from './types.ts';

interface FootSpec {
  id: Exclude<MeterFoot, 'spondaic' | 'mixed'>;
  label: string;
  template: number[];
}

const FOOT_SPECS: FootSpec[] = [
  { id: 'iambic', label: 'Iambic', template: [0, 1] },
  { id: 'trochaic', label: 'Trochaic', template: [1, 0] },
  { id: 'anapestic', label: 'Anapestic', template: [0, 0, 1] },
  { id: 'dactylic', label: 'Dactylic', template: [1, 0, 0] },
];

const FOOT_LENGTH_LABELS: Record<number, string> = {
  1: 'Monometer',
  2: 'Dimeter',
  3: 'Trimeter',
  4: 'Tetrameter',
  5: 'Pentameter',
  6: 'Hexameter',
  7: 'Heptameter',
  8: 'Octameter',
};

/**
 * Comfortable syllables-per-second envelopes grounded in vocal performance timing.
 * Ballad needs open sustain; pop locks 8th/syncopated hooks; rap straight uses crisp 16ths;
 * rap double-time allows chopper triplets/32nds.
 */
export const FEEL_DENSITY_ENVELOPES: Record<
  VocalFeel,
  { label: string; minSps: number; maxSps: number; hardMaxSps: number }
> = {
  ballad: { label: 'Ballad / Legato', minSps: 1.2, maxSps: 3.4, hardMaxSps: 4.3 },
  pop: { label: 'Pop / Melodic', minSps: 2.0, maxSps: 4.8, hardMaxSps: 5.9 },
  rap_straight: { label: 'Rap Straight', minSps: 3.2, maxSps: 6.4, hardMaxSps: 7.8 },
  rap_double: { label: 'Rap Double-Time', minSps: 5.0, maxSps: 8.8, hardMaxSps: 10.6 },
};

/**
 * Scores a binary/weighted prosodic stress sequence against a canonical metrical foot.
 * Allows final extra unstressed syllable (feminine ending) without heavy penalty.
 */
function scoreFootAlignment(weights: number[], template: number[]): number {
  const len = weights.length;
  const footLen = template.length;
  if (len === 0) return 0;

  let scoreSum = 0;
  for (let i = 0; i < len; i += 1) {
    const expected = template[i % footLen];
    const actual = weights[i];
    // Perfect match = 1.0, secondary stress mismatch = 0.6, complete flip = 0.0
    const diff = Math.abs(expected - actual);
    if (diff < 0.2) scoreSum += 1.0;
    else if (diff < 0.6) scoreSum += 0.65;
    else if (i === len - 1 && actual === 0 && expected === 1 && len % footLen === 1) {
      // Feminine/catalectic grace allowance
      scoreSum += 0.6;
    } else {
      scoreSum += 0.0;
    }
  }
  return scoreSum / len;
}

/**
 * Analyzes classical poetic/musical meter from line words and checks downbeat stress clashes.
 */
export function scanLineMeter(
  words: AnalyzedWord[],
  beatsPerBar = 4,
  barsPerLine = 1,
): MeterAnalysis {
  const pattern: StressLevel[] = [];
  const syllableIsWeakFunc: boolean[] = [];

  for (const w of words) {
    for (let s = 0; s < w.prosodicStress.length; s += 1) {
      pattern.push(w.prosodicStress[s]);
      syllableIsWeakFunc.push(w.isFunctionWord && w.syllableCount === 1 && !w.emphasizeStress);
    }
  }

  if (pattern.length === 0) {
    return {
      foot: 'mixed',
      footLabel: 'Empty',
      footCount: 0,
      lengthLabel: '',
      fullLabel: 'No Syllables',
      confidence: 0,
      pattern: [],
      scansionMarks: '',
      footBoundaries: [],
      downbeatClashes: [],
    };
  }

  const weights: number[] = pattern.map((st) => (st === 1 ? 1.0 : st === 2 ? 0.65 : 0.0));
  const scansionMarks = pattern
    .map((st) => (st === 1 ? '/' : st === 2 ? '\\' : '˘'))
    .join(' ');

  // Detect downbeat clashes: weak unstressed function words sitting directly on strong beats
  const totalBeats = Math.max(1, beatsPerBar * barsPerLine);
  const downbeatClashes: number[] = [];
  if (pattern.length >= totalBeats && totalBeats >= 2) {
    for (let beat = 0; beat < totalBeats; beat += 1) {
      const isStrongBeat = beat === 0 || (beatsPerBar === 4 && beat % 4 === 2);
      if (!isStrongBeat) continue;
      const sylIdx = Math.round((beat / totalBeats) * pattern.length);
      if (sylIdx >= 0 && sylIdx < syllableIsWeakFunc.length && syllableIsWeakFunc[sylIdx]) {
        // Only flag if line actually starts/lands on a weak word where a beat lands squarely
        if (beat === 0 && pattern.length % 2 === 0 && pattern[0] === 0 && pattern[1] === 1) {
          // Classic iambic pickup (anacrusis) is musically intentional, not a clash.
          continue;
        }
        downbeatClashes.push(sylIdx);
      }
    }
  }

  if (pattern.length < 3) {
    const stressedRatio = weights.reduce((a, b) => a + b, 0) / weights.length;
    return {
      foot: stressedRatio >= 0.8 ? 'spondaic' : 'mixed',
      footLabel: stressedRatio >= 0.8 ? 'Spondaic' : 'Short / Free',
      footCount: 1,
      lengthLabel: 'Monometer',
      fullLabel: stressedRatio >= 0.8 ? 'Spondaic Hit' : 'Short / Free',
      confidence: 0.4,
      pattern,
      scansionMarks,
      footBoundaries: [0],
      downbeatClashes,
    };
  }

  const stressedRatio = weights.filter((w) => w >= 0.9).length / weights.length;
  if (stressedRatio >= 0.82) {
    const footCount = Math.max(1, Math.round(pattern.length / 2));
    return {
      foot: 'spondaic',
      footLabel: 'Spondaic',
      footCount,
      lengthLabel: FOOT_LENGTH_LABELS[footCount] ?? `${footCount}-foot`,
      fullLabel: `Spondaic / Heavy (${Math.round(stressedRatio * 100)}%)`,
      confidence: Math.round(stressedRatio * 100) / 100,
      pattern,
      scansionMarks,
      footBoundaries: Array.from({ length: footCount }, (_, idx) => idx * 2),
      downbeatClashes,
    };
  }

  let bestSpec = FOOT_SPECS[0];
  let bestScore = -1;
  for (const spec of FOOT_SPECS) {
    const s = scoreFootAlignment(weights, spec.template);
    if (s > bestScore) {
      bestScore = s;
      bestSpec = spec;
    }
  }

  const confidence = Math.round(bestScore * 100) / 100;
  const footLen = bestSpec.template.length;
  const footCount = Math.max(1, Math.round(pattern.length / footLen));
  const lengthLabel = FOOT_LENGTH_LABELS[footCount] ?? `${footCount}-foot`;

  if (confidence < 0.62) {
    return {
      foot: 'mixed',
      footLabel: 'Mixed / Free',
      footCount,
      lengthLabel,
      fullLabel: `Mixed / Free (${Math.round(confidence * 100)}% ${bestSpec.label.toLowerCase()})`,
      confidence,
      pattern,
      scansionMarks,
      footBoundaries: [],
      downbeatClashes,
    };
  }

  const footBoundaries: number[] = [];
  for (let i = 0; i < pattern.length; i += footLen) {
    footBoundaries.push(i);
  }

  return {
    foot: bestSpec.id,
    footLabel: bestSpec.label,
    footCount,
    lengthLabel,
    fullLabel: `${bestSpec.label} ${lengthLabel}`,
    confidence,
    pattern,
    scansionMarks,
    footBoundaries,
    downbeatClashes,
  };
}

/**
 * Computes BPM-synced syllable density per line and produces actionable pocket warnings.
 */
export function computeLineDensity(
  syllables: number,
  bpm: number,
  beatsPerBar: number,
  barsPerLine: number,
  feel: VocalFeel,
): DensityAnalysis {
  const safeBpm = Math.max(40, Math.min(220, bpm || 100));
  const safeBeats = Math.max(2, Math.min(7, beatsPerBar || 4));
  const safeBars = Math.max(0.5, Math.min(4, barsPerLine || 1));
  const totalBeats = safeBeats * safeBars;
  const secondsAvailable = Math.round((60 / safeBpm) * totalBeats * 100) / 100;
  const env = FEEL_DENSITY_ENVELOPES[feel];

  if (syllables === 0) {
    return {
      syllables: 0,
      secondsAvailable,
      syllablesPerSecond: 0,
      syllablesPerBeat: 0,
      targetMinSps: env.minSps,
      targetMaxSps: env.maxSps,
      status: 'empty',
      warning: null,
    };
  }

  const sps = Math.round((syllables / secondsAvailable) * 100) / 100;
  const spb = Math.round((syllables / totalBeats) * 100) / 100;

  let status: DensityStatus = 'in_pocket';
  let warning: string | null = null;

  if (sps > env.hardMaxSps) {
    status = 'overcrowded';
    const maxComfort = Math.floor(env.maxSps * secondsAvailable);
    const excess = Math.max(1, syllables - maxComfort);
    warning = `Overcrowded: ${syllables} syl in ${safeBars} bar${safeBars === 1 ? '' : 's'} at ${safeBpm} BPM (${sps} syl/s > ${env.hardMaxSps} ceiling). Trim ~${excess} syl or widen to ${safeBars * 2} bars.`;
  } else if (sps > env.maxSps) {
    status = 'tight';
    const maxComfort = Math.floor(env.maxSps * secondsAvailable);
    warning = `Tight pocket: ${syllables} syl (${sps} syl/s). Target ≤${maxComfort} syl for ${env.label} or boost diction clarity.`;
  } else if (sps < env.minSps * 0.72) {
    status = 'sparse';
    warning = `Sparse phrasing: ${syllables} syl (${sps} syl/s). Great for long sustained notes, melisma, or breath pauses.`;
  }

  return {
    syllables,
    secondsAvailable,
    syllablesPerSecond: sps,
    syllablesPerBeat: spb,
    targetMinSps: env.minSps,
    targetMaxSps: env.maxSps,
    status,
    warning,
  };
}

/**
 * Generates normalized stress-arc coordinates for SVG visualization overlaid on a beat grid.
 */
export function buildStressArcPoints(
  words: AnalyzedWord[],
  beatsPerBar: number,
  barsPerLine: number,
): StressArcPoint[] {
  const flat: Array<{
    stress: StressLevel;
    word: string;
    label: string;
    vowel: string;
    ipa: string;
    openness: number;
  }> = [];

  for (const w of words) {
    w.syllables.forEach((syl, sIdx) => {
      const stress = w.prosodicStress[sIdx] ?? syl.stress;
      flat.push({
        stress,
        word: w.normalized || w.raw,
        label: w.syllables.length === 1 ? w.raw : `${sIdx > 0 ? '-' : ''}${syl.ipa.replace(/^[ˈˌ]/u, '')}${sIdx < w.syllables.length - 1 ? '-' : ''}`,
        vowel: syl.nucleus,
        ipa: syl.ipa,
        openness: syl.openness,
      });
    });
  }

  const total = flat.length;
  const totalBeats = Math.max(1, beatsPerBar * barsPerLine);
  if (total === 0) return [];

  return flat.map((item, idx) => {
    const x = total === 1 ? 50 : 4 + (idx / (total - 1)) * 92;
    // Slight openness boost differentiates big open belt stresses from tight closed stresses
    const baseY = item.stress === 1 ? 0.78 : item.stress === 2 ? 0.48 : 0.16;
    const y = Math.min(0.98, Math.max(0.08, baseY + item.openness * 0.16));
    const beatPosition = Math.round((1 + (idx / total) * totalBeats) * 100) / 100;

    return {
      index: idx,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      stress: item.stress,
      word: item.word,
      syllableLabel: item.label,
      vowel: item.vowel,
      ipa: item.ipa,
      openness: item.openness,
      beatPosition,
    };
  });
}
