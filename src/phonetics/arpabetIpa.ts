import type {
  BeltSuitability,
  StressLevel,
  SyllableInfo,
} from './types.ts';

export interface PhonemeMeta {
  arpabet: string;
  ipa: string;
  ipaUnstressed?: string;
  kind: 'vowel' | 'consonant';
  category:
    | 'monophthong'
    | 'diphthong'
    | 'rhotic'
    | 'plosive_voiceless'
    | 'plosive_voiced'
    | 'affricate'
    | 'fricative'
    | 'sibilant'
    | 'nasal'
    | 'liquid'
    | 'glide';
  openness: number; // 0..1 (F1 vowel height proxy; 0 for consonants)
  sonority: number; // 0..1
  respell: string;
  respellUnstressed?: string;
  example: string;
}

/**
 * Standard 39-phoneme CMU/ARPAbet inventory with IPA correspondences,
 * articulatory vowel openness (F1 proxy), sonority scale, and transformer-friendly respelling.
 */
export const PHONEME_TABLE: Record<string, PhonemeMeta> = {
  // Vowels — Monophthongs & Rhotic
  AA: { arpabet: 'AA', ipa: 'ɑ', kind: 'vowel', category: 'monophthong', openness: 1.0, sonority: 1.0, respell: 'ah', example: 'father' },
  AE: { arpabet: 'AE', ipa: 'æ', kind: 'vowel', category: 'monophthong', openness: 0.9, sonority: 0.96, respell: 'a', example: 'trap' },
  AH: { arpabet: 'AH', ipa: 'ʌ', ipaUnstressed: 'ə', kind: 'vowel', category: 'monophthong', openness: 0.72, sonority: 0.9, respell: 'uh', respellUnstressed: 'uh', example: 'strut / comma' },
  AO: { arpabet: 'AO', ipa: 'ɔ', kind: 'vowel', category: 'monophthong', openness: 0.88, sonority: 0.96, respell: 'aw', example: 'thought' },
  EH: { arpabet: 'EH', ipa: 'ɛ', kind: 'vowel', category: 'monophthong', openness: 0.76, sonority: 0.92, respell: 'eh', example: 'dress' },
  ER: { arpabet: 'ER', ipa: 'ɝ', ipaUnstressed: 'ɚ', kind: 'vowel', category: 'rhotic', openness: 0.52, sonority: 0.82, respell: 'ur', respellUnstressed: 'er', example: 'nurse / letter' },
  IH: { arpabet: 'IH', ipa: 'ɪ', kind: 'vowel', category: 'monophthong', openness: 0.36, sonority: 0.8, respell: 'ih', example: 'kit' },
  IY: { arpabet: 'IY', ipa: 'i', kind: 'vowel', category: 'monophthong', openness: 0.28, sonority: 0.82, respell: 'ee', example: 'fleece' },
  UH: { arpabet: 'UH', ipa: 'ʊ', kind: 'vowel', category: 'monophthong', openness: 0.34, sonority: 0.78, respell: 'uu', example: 'foot' },
  UW: { arpabet: 'UW', ipa: 'u', kind: 'vowel', category: 'monophthong', openness: 0.24, sonority: 0.78, respell: 'oo', example: 'goose' },

  // Vowels — Diphthongs
  AW: { arpabet: 'AW', ipa: 'aʊ', kind: 'vowel', category: 'diphthong', openness: 0.94, sonority: 0.98, respell: 'ow', example: 'mouth' },
  AY: { arpabet: 'AY', ipa: 'aɪ', kind: 'vowel', category: 'diphthong', openness: 0.92, sonority: 0.98, respell: 'eye', example: 'price' },
  EY: { arpabet: 'EY', ipa: 'eɪ', kind: 'vowel', category: 'diphthong', openness: 0.68, sonority: 0.92, respell: 'ay', example: 'face' },
  OW: { arpabet: 'OW', ipa: 'oʊ', kind: 'vowel', category: 'diphthong', openness: 0.7, sonority: 0.92, respell: 'oh', example: 'goat' },
  OY: { arpabet: 'OY', ipa: 'ɔɪ', kind: 'vowel', category: 'diphthong', openness: 0.76, sonority: 0.94, respell: 'oy', example: 'choice' },

  // Consonants — Stops / Plosives
  P: { arpabet: 'P', ipa: 'p', kind: 'consonant', category: 'plosive_voiceless', openness: 0, sonority: 0.05, respell: 'p', example: 'pat' },
  T: { arpabet: 'T', ipa: 't', kind: 'consonant', category: 'plosive_voiceless', openness: 0, sonority: 0.05, respell: 't', example: 'top' },
  K: { arpabet: 'K', ipa: 'k', kind: 'consonant', category: 'plosive_voiceless', openness: 0, sonority: 0.05, respell: 'k', example: 'key' },
  B: { arpabet: 'B', ipa: 'b', kind: 'consonant', category: 'plosive_voiced', openness: 0, sonority: 0.16, respell: 'b', example: 'bat' },
  D: { arpabet: 'D', ipa: 'd', kind: 'consonant', category: 'plosive_voiced', openness: 0, sonority: 0.16, respell: 'd', example: 'day' },
  G: { arpabet: 'G', ipa: 'ɡ', kind: 'consonant', category: 'plosive_voiced', openness: 0, sonority: 0.16, respell: 'g', example: 'go' },

  // Affricates
  CH: { arpabet: 'CH', ipa: 'tʃ', kind: 'consonant', category: 'affricate', openness: 0, sonority: 0.14, respell: 'ch', example: 'chin' },
  JH: { arpabet: 'JH', ipa: 'dʒ', kind: 'consonant', category: 'affricate', openness: 0, sonority: 0.2, respell: 'j', example: 'jam' },

  // Fricatives & Sibilants
  F: { arpabet: 'F', ipa: 'f', kind: 'consonant', category: 'fricative', openness: 0, sonority: 0.22, respell: 'f', example: 'fin' },
  V: { arpabet: 'V', ipa: 'v', kind: 'consonant', category: 'fricative', openness: 0, sonority: 0.34, respell: 'v', example: 'van' },
  TH: { arpabet: 'TH', ipa: 'θ', kind: 'consonant', category: 'fricative', openness: 0, sonority: 0.22, respell: 'th', example: 'thin' },
  DH: { arpabet: 'DH', ipa: 'ð', kind: 'consonant', category: 'fricative', openness: 0, sonority: 0.34, respell: 'dh', example: 'this' },
  HH: { arpabet: 'HH', ipa: 'h', kind: 'consonant', category: 'fricative', openness: 0, sonority: 0.26, respell: 'h', example: 'hat' },
  S: { arpabet: 'S', ipa: 's', kind: 'consonant', category: 'sibilant', openness: 0, sonority: 0.18, respell: 's', example: 'sip' },
  Z: { arpabet: 'Z', ipa: 'z', kind: 'consonant', category: 'sibilant', openness: 0, sonority: 0.3, respell: 'z', example: 'zip' },
  SH: { arpabet: 'SH', ipa: 'ʃ', kind: 'consonant', category: 'sibilant', openness: 0, sonority: 0.2, respell: 'sh', example: 'ship' },
  ZH: { arpabet: 'ZH', ipa: 'ʒ', kind: 'consonant', category: 'sibilant', openness: 0, sonority: 0.32, respell: 'zh', example: 'vision' },

  // Nasals
  M: { arpabet: 'M', ipa: 'm', kind: 'consonant', category: 'nasal', openness: 0, sonority: 0.65, respell: 'm', example: 'map' },
  N: { arpabet: 'N', ipa: 'n', kind: 'consonant', category: 'nasal', openness: 0, sonority: 0.65, respell: 'n', example: 'nap' },
  NG: { arpabet: 'NG', ipa: 'ŋ', kind: 'consonant', category: 'nasal', openness: 0, sonority: 0.62, respell: 'ng', example: 'sing' },

  // Liquids & Glides
  L: { arpabet: 'L', ipa: 'l', kind: 'consonant', category: 'liquid', openness: 0, sonority: 0.74, respell: 'l', example: 'lip' },
  R: { arpabet: 'R', ipa: 'ɹ', kind: 'consonant', category: 'liquid', openness: 0, sonority: 0.72, respell: 'r', example: 'rip' },
  W: { arpabet: 'W', ipa: 'w', kind: 'consonant', category: 'glide', openness: 0, sonority: 0.78, respell: 'w', example: 'win' },
  Y: { arpabet: 'Y', ipa: 'j', kind: 'consonant', category: 'glide', openness: 0, sonority: 0.78, respell: 'y', example: 'yes' },
};

export const VOWEL_SET = new Set(
  Object.values(PHONEME_TABLE)
    .filter((p) => p.kind === 'vowel')
    .map((p) => p.arpabet),
);

export const DIPHTHONG_SET = new Set(['AW', 'AY', 'EY', 'OW', 'OY']);
export const VOICELESS_PLOSIVE_SET = new Set(['P', 'T', 'K']);
export const VOICED_PLOSIVE_SET = new Set(['B', 'D', 'G']);
export const SIBILANT_SET = new Set(['S', 'Z', 'SH', 'ZH', 'CH', 'JH']);

/** Legal English syllable-initial consonant clusters (Maximal Onset Principle). */
const VALID_ONSET_KEYS = new Set([
  // 2-consonant clusters
  'P L', 'P R', 'P Y',
  'B L', 'B R', 'B Y',
  'T R', 'T W', 'T Y',
  'D R', 'D W', 'D Y',
  'K L', 'K R', 'K W', 'K Y',
  'G L', 'G R', 'G W', 'G Y',
  'F L', 'F R', 'F Y',
  'V Y', 'M Y', 'N Y', 'HH Y',
  'TH R', 'TH W',
  'SH R', 'SH L', 'SH W',
  'CH R',
  'S P', 'S T', 'S K', 'S M', 'S N', 'S L', 'S W', 'S F',
  // 3-consonant clusters
  'S P L', 'S P R', 'S P Y',
  'S T R', 'S T Y',
  'S K R', 'S K W', 'S K L', 'S K Y',
]);

export function stripStress(token: string): string {
  return token.replace(/[012]$/u, '');
}

export function getStress(token: string): StressLevel {
  const m = token.match(/([012])$/u);
  if (!m) return 0;
  return Number(m[1]) as StressLevel;
}

export function isVowelToken(token: string): boolean {
  return VOWEL_SET.has(stripStress(token));
}

export function phonemeToIpa(token: string): string {
  const base = stripStress(token);
  const stress = getStress(token);
  const meta = PHONEME_TABLE[base];
  if (!meta) return base.toLowerCase();
  if (stress === 0 && meta.ipaUnstressed) return meta.ipaUnstressed;
  return meta.ipa;
}

function isValidOnsetCluster(cluster: string[]): boolean {
  if (cluster.length === 0) return true;
  if (cluster.length === 1) {
    // English phonotactic constraint: /ŋ/ cannot appear in syllable onset.
    return stripStress(cluster[0]) !== 'NG';
  }
  const key = cluster.map(stripStress).join(' ');
  return VALID_ONSET_KEYS.has(key);
}

/**
 * Splits an ARPAbet phoneme sequence into syllables using the Maximal Onset Principle.
 */
export function syllabifyArpabet(phonemes: string[]): SyllableInfo[] {
  const clean = phonemes.map((p) => p.trim().toUpperCase()).filter(Boolean);
  if (clean.length === 0) return [];

  const vowelIndices: number[] = [];
  for (let i = 0; i < clean.length; i += 1) {
    if (isVowelToken(clean[i])) vowelIndices.push(i);
  }

  // Fallback for consonant-only interjections like "shh" or "hmm".
  if (vowelIndices.length === 0) {
    return [
      {
        index: 0,
        phonemes: clean,
        onset: clean,
        nucleus: '',
        coda: [],
        stress: 0,
        arpabet: clean.join(' '),
        ipa: clean.map(phonemeToIpa).join(''),
        openness: 0.15,
        isDiphthong: false,
        isOpenSyllable: false,
        sonority: 0.3,
      },
    ];
  }

  // Compute split boundaries between consecutive vowels using maximal legal onset.
  const sylBounds: Array<{ start: number; end: number; vowelIdx: number }> = [];
  let prevStart = 0;

  for (let vi = 0; vi < vowelIndices.length; vi += 1) {
    const currVowel = vowelIndices[vi];
    if (vi === vowelIndices.length - 1) {
      sylBounds.push({ start: prevStart, end: clean.length, vowelIdx: currVowel });
      break;
    }
    const nextVowel = vowelIndices[vi + 1];
    const interveningStart = currVowel + 1;
    const interveningCount = nextVowel - interveningStart;

    let onsetStart = nextVowel; // default: 0 onset consonants
    for (let len = Math.min(3, interveningCount); len >= 1; len -= 1) {
      const candidate = clean.slice(nextVowel - len, nextVowel);
      if (isValidOnsetCluster(candidate)) {
        onsetStart = nextVowel - len;
        break;
      }
    }

    sylBounds.push({ start: prevStart, end: onsetStart, vowelIdx: currVowel });
    prevStart = onsetStart;
  }

  return sylBounds.map((bound, idx) => {
    const sylPhones = clean.slice(bound.start, bound.end);
    const vowelToken = clean[bound.vowelIdx];
    const vowelBase = stripStress(vowelToken);
    const stress = getStress(vowelToken);
    const onset = clean.slice(bound.start, bound.vowelIdx);
    const coda = clean.slice(bound.vowelIdx + 1, bound.end);
    const meta = PHONEME_TABLE[vowelBase];

    let openness = meta ? meta.openness : 0.5;
    if (vowelBase === 'AH' && stress === 0) openness = 0.45;
    if (vowelBase === 'ER' && stress === 0) openness = 0.42;

    const codaSonority =
      coda.length === 0
        ? 1.0
        : coda.reduce((acc, c) => acc + (PHONEME_TABLE[stripStress(c)]?.sonority ?? 0.2), 0) /
          coda.length;

    // Bonus for voiced/nasal/liquid codas or open syllables; penalty for heavy voiceless clusters.
    const clusterPenalty = coda.length > 1 ? Math.min(0.22, (coda.length - 1) * 0.1) : 0;
    const sonority = Math.max(0.05, Math.min(1, codaSonority - clusterPenalty));

    const ipaBody = sylPhones.map(phonemeToIpa).join('');
    const stressMark = stress === 1 ? 'ˈ' : stress === 2 ? 'ˌ' : '';

    return {
      index: idx,
      phonemes: sylPhones,
      onset,
      nucleus: vowelBase,
      coda,
      stress,
      arpabet: sylPhones.join(' '),
      ipa: `${stressMark}${ipaBody}`,
      openness: Math.round(openness * 100) / 100,
      isDiphthong: DIPHTHONG_SET.has(vowelBase),
      isOpenSyllable: coda.length === 0,
      sonority: Math.round(sonority * 100) / 100,
    };
  });
}

/**
 * Converts an ARPAbet phoneme array into proper IPA with syllable-initial stress marks (ˈ / ˌ).
 */
export function arpabetToIpa(phonemes: string[], withSyllableDots = true): string {
  const syllables = syllabifyArpabet(phonemes);
  if (syllables.length === 0) return '';
  if (syllables.length === 1) {
    // Keep stress marker only if monosyllable? Omit for clean single-syllable display or preserve if requested.
    return syllables[0].ipa.replace(/^[ˈˌ]/u, '');
  }
  const sep = withSyllableDots ? '.' : '';
  return syllables.map((s) => s.ipa).join(sep);
}

// Multi-character IPA sequences ordered longest-first for greedy tokenization.
const IPA_TO_ARPABET_PAIRS: Array<[string, string]> = [
  ['tʃ', 'CH'],
  ['dʒ', 'JH'],
  ['aʊ', 'AW'],
  ['aɪ', 'AY'],
  ['eɪ', 'EY'],
  ['oʊ', 'OW'],
  ['ɔɪ', 'OY'],
  ['ɑː', 'AA'],
  ['ɔː', 'AO'],
  ['iː', 'IY'],
  ['uː', 'UW'],
  ['ɜː', 'ER'],
  ['ɑ', 'AA'],
  ['æ', 'AE'],
  ['ʌ', 'AH1'],
  ['ə', 'AH0'],
  ['ɔ', 'AO'],
  ['ɛ', 'EH'],
  ['ɝ', 'ER1'],
  ['ɚ', 'ER0'],
  ['ɪ', 'IH'],
  ['i', 'IY'],
  ['ʊ', 'UH'],
  ['u', 'UW'],
  ['p', 'P'],
  ['t', 'T'],
  ['k', 'K'],
  ['b', 'B'],
  ['d', 'D'],
  ['ɡ', 'G'],
  ['g', 'G'],
  ['f', 'F'],
  ['v', 'V'],
  ['θ', 'TH'],
  ['ð', 'DH'],
  ['h', 'HH'],
  ['s', 'S'],
  ['z', 'Z'],
  ['ʃ', 'SH'],
  ['ʒ', 'ZH'],
  ['m', 'M'],
  ['n', 'N'],
  ['ŋ', 'NG'],
  ['l', 'L'],
  ['ɹ', 'R'],
  ['r', 'R'],
  ['w', 'W'],
  ['j', 'Y'],
];

/**
 * Converts an IPA string back into ARPAbet tokens with lexical stress numbers (0, 1, 2).
 */
export function ipaToArpabet(ipaInput: string): string[] {
  const cleaned = ipaInput.trim().replace(/^[/[]|[/\]]$/gu, '');
  if (!cleaned) return [];

  const syllableChunks = cleaned.split(/[.\s]+/u).filter(Boolean);
  const output: string[] = [];

  for (const chunk of syllableChunks) {
    let pendingStress: StressLevel | null = null;
    let i = 0;

    while (i < chunk.length) {
      const ch = chunk[i];
      if (ch === 'ˈ') {
        pendingStress = 1;
        i += 1;
        continue;
      }
      if (ch === 'ˌ') {
        pendingStress = 2;
        i += 1;
        continue;
      }
      if (ch === 'ː' || ch === '-' || ch === '\u0361') {
        i += 1;
        continue;
      }

      let matched = false;
      for (const [ipaSeq, arpa] of IPA_TO_ARPABET_PAIRS) {
        if (chunk.startsWith(ipaSeq, i)) {
          const base = stripStress(arpa);
          if (VOWEL_SET.has(base)) {
            if (/[012]$/u.test(arpa) && pendingStress === null) {
              output.push(arpa);
            } else {
              const stress: StressLevel =
                pendingStress !== null ? pendingStress : base === 'AH' && ipaSeq === 'ə' ? 0 : 0;
              output.push(`${base}${stress}`);
            }
            pendingStress = null;
          } else {
            output.push(base);
          }
          i += ipaSeq.length;
          matched = true;
          break;
        }
      }

      if (!matched) {
        i += 1;
      }
    }
  }

  return output;
}

/**
 * Computes melisma-friendliness (0..100) from syllable vowel openness, sustain sonority,
 * and articulatory consonant density. Grounded in vocal pedagogy F1/jaw-opening heuristics.
 */
export function scoreMelisma(syllables: SyllableInfo[], arpabet: string[]): {
  score: number;
  suitability: BeltSuitability;
  plosiveCount: number;
  sibilantCount: number;
} {
  let plosiveCount = 0;
  let sibilantCount = 0;
  for (const tok of arpabet) {
    const base = stripStress(tok);
    if (VOICELESS_PLOSIVE_SET.has(base) || VOICED_PLOSIVE_SET.has(base)) plosiveCount += 1;
    if (SIBILANT_SET.has(base)) sibilantCount += 1;
  }

  if (syllables.length === 0) {
    return { score: 0, suitability: 'Tight / Closed', plosiveCount, sibilantCount };
  }

  // Primary-stressed syllable dominates sustain weight in singing.
  let weightedOpen = 0;
  let weightedSonority = 0;
  let totalWeight = 0;

  for (const syl of syllables) {
    const w = syl.stress === 1 ? 2.0 : syl.stress === 2 ? 1.3 : 0.7;
    // Diphthongs remain great for sustain on their primary target (minor coordination penalty only).
    const diphAdj = syl.isDiphthong ? -0.04 : 0;
    weightedOpen += Math.max(0, syl.openness + diphAdj) * w;
    weightedSonority += syl.sonority * w;
    totalWeight += w;
  }

  const avgOpen = totalWeight > 0 ? weightedOpen / totalWeight : 0.5;
  const avgSonority = totalWeight > 0 ? weightedSonority / totalWeight : 0.5;

  const stopRatio = arpabet.length > 0 ? plosiveCount / arpabet.length : 0;
  const sibilantRatio = arpabet.length > 0 ? sibilantCount / arpabet.length : 0;
  const frictionPenalty = Math.min(22, stopRatio * 28 + sibilantRatio * 22);

  const rawScore = avgOpen * 54 + avgSonority * 42 + 8 - frictionPenalty;
  const score = Math.round(Math.max(5, Math.min(100, rawScore)));
  const suitability: BeltSuitability =
    score >= 75 ? 'Open Belt' : score >= 52 ? 'Balanced' : 'Tight / Closed';

  return { score, suitability, plosiveCount, sibilantCount };
}

/**
 * Generates transformer-friendly phonetic eye-dialect respelling from syllabified ARPAbet.
 */
export function syllablesToRespelling(
  syllables: SyllableInfo[],
  emphasizeStress: boolean,
): string {
  if (syllables.length === 0) return '';
  return syllables
    .map((syl) => {
      const piece = syl.phonemes
        .map((tok) => {
          const base = stripStress(tok);
          const stress = getStress(tok);
          const meta = PHONEME_TABLE[base];
          if (!meta) return base.toLowerCase();
          if (stress === 0 && meta.respellUnstressed) return meta.respellUnstressed;
          return meta.respell;
        })
        .join('');
      if (emphasizeStress && syllables.length > 1 && syl.stress === 1) {
        return piece.toUpperCase();
      }
      if (emphasizeStress && syllables.length === 1 && syl.stress === 1) {
        return piece.toUpperCase();
      }
      return piece;
    })
    .join('-');
}

export function getPhonemeChart(): PhonemeMeta[] {
  return Object.values(PHONEME_TABLE);
}
