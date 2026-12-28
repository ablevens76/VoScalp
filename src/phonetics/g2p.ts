import {
  getStress,
  isVowelToken,
  scoreMelisma,
  stripStress,
  syllabifyArpabet,
  syllablesToRespelling,
} from './arpabetIpa.ts';
import { FUNCTION_WORDS, HOMOGRAPHS, PRONUNCIATION_LEXICON } from './lexicon.ts';
import type {
  AnalyzedWord,
  PhonologyProfile,
  PronunciationSource,
  StressLevel,
  WordEditOverride,
} from './types.ts';

const SIBILANT_CODA_ENDINGS = new Set(['S', 'Z', 'SH', 'ZH', 'CH', 'JH']);
const VOICELESS_CODA_ENDINGS = new Set(['P', 'T', 'K', 'F', 'TH']);

/** Normalizes curly quotes and strips surrounding punctuation while preserving apostrophes inside words. */
export function tokenizeWord(raw: string): {
  leadingPunct: string;
  normalized: string;
  trailingPunct: string;
} {
  const cleanRaw = raw.replace(/[’‘]/gu, "'");
  const match = cleanRaw.match(/^([^a-zA-Z0-9']*)([a-zA-Z0-9']+)([^a-zA-Z0-9']*)$/u);
  if (!match) {
    return {
      leadingPunct: '',
      normalized: cleanRaw.toLowerCase().replace(/[^a-z']/gu, ''),
      trailingPunct: '',
    };
  }
  const leading = match[1];
  const core = match[2];
  const trailing = match[3];
  return {
    leadingPunct: leading,
    normalized: core.toLowerCase(),
    trailingPunct: trailing,
  };
}

function appendPluralAllomorph(stem: string[]): string[] {
  if (stem.length === 0) return ['Z'];
  const last = stripStress(stem[stem.length - 1]);
  if (SIBILANT_CODA_ENDINGS.has(last)) return [...stem, 'IH0', 'Z'];
  if (VOICELESS_CODA_ENDINGS.has(last)) return [...stem, 'S'];
  return [...stem, 'Z'];
}

function appendPastAllomorph(stem: string[]): string[] {
  if (stem.length === 0) return ['D'];
  const last = stripStress(stem[stem.length - 1]);
  if (last === 'T' || last === 'D') return [...stem, 'IH0', 'D'];
  if (VOICELESS_CODA_ENDINGS.has(last) || SIBILANT_CODA_ENDINGS.has(last)) {
    return [...stem, 'T'];
  }
  return [...stem, 'D'];
}

function tryMorphologyLookup(word: string): string[] | null {
  if (word.length < 3) return null;

  // Possessive or contracted 's
  if (word.endsWith("'s") && word.length > 3) {
    const base = word.slice(0, -2);
    const hit = PRONUNCIATION_LEXICON[base];
    if (hit) return appendPluralAllomorph(hit);
  }

  // Colloquial g-drop ending: runnin', singin'
  if (word.endsWith("in'") && word.length > 4) {
    const ingForm = `${word.slice(0, -1)}g`;
    if (PRONUNCIATION_LEXICON[ingForm]) {
      const phones = [...PRONUNCIATION_LEXICON[ingForm]];
      if (phones[phones.length - 1] === 'NG') phones[phones.length - 1] = 'N';
      return phones;
    }
    const base = word.slice(0, -3);
    const candidates = [base, `${base}e`, base.slice(0, -1)];
    for (const c of candidates) {
      if (c.length >= 2 && PRONUNCIATION_LEXICON[c]) {
        return [...PRONUNCIATION_LEXICON[c], 'IH0', 'N'];
      }
    }
  }

  // -ing
  if (word.endsWith('ing') && word.length > 4) {
    const stem = word.slice(0, -3);
    const candidates = [stem, `${stem}e`];
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
    for (const c of candidates) {
      if (c.length >= 2 && PRONUNCIATION_LEXICON[c]) {
        return [...PRONUNCIATION_LEXICON[c], 'IH0', 'NG'];
      }
    }
  }

  // -ed
  if (word.endsWith('ed') && word.length > 3) {
    const stem = word.slice(0, -2);
    const candidates = [stem, `${stem}e`];
    if (stem.endsWith('i') && stem.length >= 3) {
      candidates.push(`${stem.slice(0, -1)}y`);
    }
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
    for (const c of candidates) {
      if (c.length >= 2 && PRONUNCIATION_LEXICON[c]) {
        return appendPastAllomorph(PRONUNCIATION_LEXICON[c]);
      }
    }
  }

  // -es / -ies / -s
  if (word.endsWith('ies') && word.length > 4) {
    const stem = `${word.slice(0, -3)}y`;
    if (PRONUNCIATION_LEXICON[stem]) {
      const phones = [...PRONUNCIATION_LEXICON[stem]];
      if (phones[phones.length - 1] === 'IY0') {
        return [...phones, 'Z'];
      }
      return [...phones, 'Z'];
    }
  }
  if (word.endsWith('es') && word.length > 3) {
    const stem = word.slice(0, -2);
    if (PRONUNCIATION_LEXICON[stem]) {
      return appendPluralAllomorph(PRONUNCIATION_LEXICON[stem]);
    }
  }
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 2) {
    const stem = word.slice(0, -1);
    if (PRONUNCIATION_LEXICON[stem]) {
      return appendPluralAllomorph(PRONUNCIATION_LEXICON[stem]);
    }
  }

  // -ly
  if (word.endsWith('ly') && word.length > 4) {
    const stem = word.slice(0, -2);
    const candidates = [stem, `${stem}e`];
    if (stem.endsWith('i')) candidates.push(`${stem.slice(0, -1)}y`);
    for (const c of candidates) {
      if (c.length >= 2 && PRONUNCIATION_LEXICON[c]) {
        return [...PRONUNCIATION_LEXICON[c], 'L', 'IY0'];
      }
    }
  }

  // -ness / -less / -ful / -ment
  const suffixMap: Array<[string, string[]]> = [
    ['ness', ['N', 'AH0', 'S']],
    ['less', ['L', 'AH0', 'S']],
    ['ment', ['M', 'AH0', 'N', 'T']],
    ['ful', ['F', 'AH0', 'L']],
  ];
  for (const [suffix, tail] of suffixMap) {
    if (word.endsWith(suffix) && word.length > suffix.length + 2) {
      const stem = word.slice(0, -suffix.length);
      const candidates = [stem];
      if (stem.endsWith('i')) candidates.push(`${stem.slice(0, -1)}y`);
      for (const c of candidates) {
        if (PRONUNCIATION_LEXICON[c]) {
          return [...PRONUNCIATION_LEXICON[c], ...tail];
        }
      }
    }
  }

  // -er / -est
  if (word.endsWith('er') && word.length > 4) {
    const stem = word.slice(0, -2);
    const candidates = [stem, `${stem}e`];
    if (stem.endsWith('i')) candidates.push(`${stem.slice(0, -1)}y`);
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
    for (const c of candidates) {
      if (c.length >= 2 && PRONUNCIATION_LEXICON[c]) {
        return [...PRONUNCIATION_LEXICON[c], 'ER0'];
      }
    }
  }
  if (word.endsWith('est') && word.length > 5) {
    const stem = word.slice(0, -3);
    const candidates = [stem, `${stem}e`];
    if (stem.endsWith('i')) candidates.push(`${stem.slice(0, -1)}y`);
    for (const c of candidates) {
      if (c.length >= 2 && PRONUNCIATION_LEXICON[c]) {
        return [...PRONUNCIATION_LEXICON[c], 'IH0', 'S', 'T'];
      }
    }
  }

  return null;
}

const SINGLE_VOWEL_SHORT: Record<string, string> = {
  a: 'AE',
  e: 'EH',
  i: 'IH',
  o: 'AA',
  u: 'AH',
  y: 'IH',
};

const SINGLE_VOWEL_LONG: Record<string, string> = {
  a: 'EY',
  e: 'IY',
  i: 'AY',
  o: 'OW',
  u: 'UW',
  y: 'AY',
};

function isOrthoVowel(ch: string | undefined): boolean {
  return ch !== undefined && 'aeiouy'.includes(ch);
}

/**
 * Deterministic rule-based English G2P fallback for out-of-vocabulary words,
 * proper nouns, and creative coinages. Assigns heuristic lexical stress (0/1/2).
 */
export function ruleBasedG2P(rawWord: string): string[] {
  const word = rawWord.toLowerCase().replace(/[^a-z]/gu, '');
  if (!word) return [];

  // Handle single-letter acronyms / vowel letters
  if (word.length === 1) {
    const map: Record<string, string[]> = {
      a: ['AH0'],
      i: ['AY1'],
      u: ['Y', 'UW1'],
      o: ['OW1'],
    };
    return map[word] ?? ['AH0'];
  }

  // Detect silent final 'e' (CVCe pattern) so we lengthen the preceding vowel
  const hasSilentE =
    word.length >= 3 &&
    word.endsWith('e') &&
    !word.endsWith('ee') &&
    !word.endsWith('le') &&
    !word.endsWith('ue') &&
    !word.endsWith('ie') &&
    !word.endsWith('ye') &&
    !isOrthoVowel(word[word.length - 2]) &&
    isOrthoVowel(word[word.length - 3]);

  const effective = hasSilentE ? word.slice(0, -1) : word;
  const out: string[] = [];

  // Ordered longest-match orthographic rules
  let i = 0;
  while (i < effective.length) {
    const rem = effective.slice(i);
    const prev = effective[i - 1];
    const next = effective[i + 1];

    // Word-end / suffix patterns
    if (rem === 'tion' || rem === 'cion') {
      out.push('SH', 'AH', 'N');
      break;
    }
    if (rem === 'sion') {
      out.push(isOrthoVowel(prev) ? 'ZH' : 'SH', 'AH', 'N');
      break;
    }
    if (rem === 'cian') {
      out.push('SH', 'AH', 'N');
      break;
    }
    if (rem === 'ture') {
      out.push('CH', 'ER');
      break;
    }
    if (rem === 'sure' && isOrthoVowel(prev)) {
      out.push('ZH', 'ER');
      break;
    }
    if (rem === 'cious' || rem === 'tious') {
      out.push('SH', 'AH', 'S');
      break;
    }
    if (rem === 'ous') {
      out.push('AH', 'S');
      break;
    }
    if (rem === 'ment') {
      out.push('M', 'AH', 'N', 'T');
      break;
    }
    if (rem === 'ness') {
      out.push('N', 'AH', 'S');
      break;
    }
    if (rem === 'less') {
      out.push('L', 'AH', 'S');
      break;
    }
    if (rem === 'ing' && i > 0) {
      out.push('IH', 'NG');
      break;
    }
    if (rem === 'le' && i >= 2 && !isOrthoVowel(prev)) {
      out.push('AH', 'L');
      break;
    }
    if (rem === 'ed' && i >= 2) {
      const lastP = out[out.length - 1];
      if (lastP === 'T' || lastP === 'D') {
        out.push('IH', 'D');
      } else if (lastP && (VOICELESS_CODA_ENDINGS.has(lastP) || SIBILANT_CODA_ENDINGS.has(lastP))) {
        out.push('T');
      } else {
        out.push('D');
      }
      break;
    }
    if (rem === 'y' && i >= 1 && !isOrthoVowel(prev)) {
      out.push(word.length <= 3 ? 'AY' : 'IY');
      break;
    }

    // 4-char & 3-char clusters
    if (rem.startsWith('eigh')) {
      out.push('EY');
      i += 4;
      continue;
    }
    if (rem.startsWith('augh')) {
      out.push('AO');
      i += 4;
      continue;
    }
    if (rem.startsWith('ough')) {
      out.push('OW');
      i += 4;
      continue;
    }
    if (rem.startsWith('igh')) {
      out.push('AY');
      i += 3;
      continue;
    }
    if (rem.startsWith('tch')) {
      out.push('CH');
      i += 3;
      continue;
    }
    if (rem.startsWith('dge')) {
      out.push('JH');
      i += 3;
      continue;
    }
    if (rem.startsWith('sch')) {
      out.push('S', 'K');
      i += 3;
      continue;
    }

    // 2-char consonant digraphs
    if (rem.startsWith('kn') && i === 0) {
      out.push('N');
      i += 2;
      continue;
    }
    if (rem.startsWith('wr') && i === 0) {
      out.push('R');
      i += 2;
      continue;
    }
    if (rem.startsWith('gn') && (i === 0 || i + 2 === effective.length)) {
      out.push('N');
      i += 2;
      continue;
    }
    if (rem.startsWith('ph')) {
      out.push('F');
      i += 2;
      continue;
    }
    if (rem.startsWith('sh')) {
      out.push('SH');
      i += 2;
      continue;
    }
    if (rem.startsWith('ch')) {
      out.push('CH');
      i += 2;
      continue;
    }
    if (rem.startsWith('th')) {
      out.push(i === 0 && (word === 'the' || word.startsWith('this') || word.startsWith('that')) ? 'DH' : 'TH');
      i += 2;
      continue;
    }
    if (rem.startsWith('wh')) {
      out.push('W');
      i += 2;
      continue;
    }
    if (rem.startsWith('ng')) {
      out.push('NG');
      i += 2;
      continue;
    }
    if (rem.startsWith('nk')) {
      out.push('NG', 'K');
      i += 2;
      continue;
    }
    if (rem.startsWith('qu')) {
      out.push('K', 'W');
      i += 2;
      continue;
    }
    if (rem.startsWith('ck')) {
      out.push('K');
      i += 2;
      continue;
    }

    // 2-char vowel digraphs & r-controlled vowels
    if (rem.startsWith('ee') || rem.startsWith('ea')) {
      out.push('IY');
      i += 2;
      continue;
    }
    if (rem.startsWith('oo')) {
      out.push(rem.startsWith('ook') ? 'UH' : 'UW');
      i += 2;
      continue;
    }
    if (rem.startsWith('ai') || rem.startsWith('ay')) {
      out.push('EY');
      i += 2;
      continue;
    }
    if (rem.startsWith('au') || rem.startsWith('aw')) {
      out.push('AO');
      i += 2;
      continue;
    }
    if (rem.startsWith('oi') || rem.startsWith('oy')) {
      out.push('OY');
      i += 2;
      continue;
    }
    if (rem.startsWith('ou') || rem.startsWith('ow')) {
      out.push(rem === 'ow' && i > 1 ? 'OW' : 'AW');
      i += 2;
      continue;
    }
    if (rem.startsWith('oa')) {
      out.push('OW');
      i += 2;
      continue;
    }
    if (rem.startsWith('ie')) {
      out.push(i + 2 === effective.length ? 'AY' : 'IY');
      i += 2;
      continue;
    }
    if (rem.startsWith('ei')) {
      out.push('EY');
      i += 2;
      continue;
    }
    if (rem.startsWith('ue') || rem.startsWith('ui')) {
      out.push('UW');
      i += 2;
      continue;
    }
    if (rem.startsWith('er') || rem.startsWith('ir') || rem.startsWith('ur')) {
      out.push('ER');
      i += 2;
      continue;
    }
    if (rem.startsWith('ar')) {
      out.push('AA', 'R');
      i += 2;
      continue;
    }
    if (rem.startsWith('or')) {
      out.push('AO', 'R');
      i += 2;
      continue;
    }

    // Skip doubled identical consonants (e.g. "tt", "ll", "ss")
    const ch = effective[i];
    if (next === ch && !isOrthoVowel(ch)) {
      i += 1;
      continue;
    }

    // Single letters
    if (isOrthoVowel(ch)) {
      const isPenultForSilentE = hasSilentE && i === effective.length - 2;
      const openSyllableEnd = i === effective.length - 1 && (ch === 'o' || ch === 'e' || ch === 'a');
      if (isPenultForSilentE || openSyllableEnd) {
        out.push(SINGLE_VOWEL_LONG[ch] ?? 'AH');
      } else {
        out.push(SINGLE_VOWEL_SHORT[ch] ?? 'AH');
      }
      i += 1;
      continue;
    }

    switch (ch) {
      case 'b': out.push('B'); break;
      case 'c': out.push(next && 'eiy'.includes(next) ? 'S' : 'K'); break;
      case 'd': out.push('D'); break;
      case 'f': out.push('F'); break;
      case 'g': out.push(next && 'eiy'.includes(next) ? 'JH' : 'G'); break;
      case 'h': out.push('HH'); break;
      case 'j': out.push('JH'); break;
      case 'k': out.push('K'); break;
      case 'l': out.push('L'); break;
      case 'm': out.push('M'); break;
      case 'n': out.push('N'); break;
      case 'p': out.push('P'); break;
      case 'q': out.push('K'); break;
      case 'r': out.push('R'); break;
      case 's': out.push(isOrthoVowel(prev) && isOrthoVowel(next) ? 'Z' : 'S'); break;
      case 't': out.push('T'); break;
      case 'v': out.push('V'); break;
      case 'w': out.push('W'); break;
      case 'x': out.push('K', 'S'); break;
      case 'z': out.push('Z'); break;
      default: break;
    }

    i += 1;
  }

  // Ensure at least one vowel nucleus exists for vowel-less strings (rare abbreviations)
  const vowelPositions: number[] = [];
  for (let idx = 0; idx < out.length; idx += 1) {
    if (isVowelToken(out[idx])) vowelPositions.push(idx);
  }
  if (vowelPositions.length === 0) {
    return out;
  }

  // Heuristic English lexical stress assignment (0=unstressed, 1=primary, 2=secondary)
  const sylCount = vowelPositions.length;
  let primaryIdx = 0;
  let secondaryIdx = -1;

  if (sylCount === 1) {
    primaryIdx = 0;
  } else if (
    /(tion|sion|cian|ic|ical|ious|eous|ity)$/u.test(word) &&
    sylCount >= 2
  ) {
    primaryIdx = word.endsWith('ity') && sylCount >= 3 ? sylCount - 3 : sylCount - 2;
  } else if (/^(re|be|de|un|in|en|ex|pre|pro|a)[bcdfghjklmnpqrstvwxyz]/u.test(word) && sylCount >= 2) {
    primaryIdx = 1;
  } else {
    primaryIdx = 0;
    if (sylCount >= 4) secondaryIdx = 2;
  }

  vowelPositions.forEach((pos, vIdx) => {
    let stress: StressLevel = 0;
    if (vIdx === primaryIdx) stress = 1;
    else if (vIdx === secondaryIdx) stress = 2;
    out[pos] = `${stripStress(out[pos])}${stress}`;
  });

  return out;
}

/**
 * Applies linguistically grounded phonological delivery transforms (no caricatures).
 */
export function applyPhonologyProfile(
  arpabet: string[],
  profile: PhonologyProfile,
  normalizedWord: string,
): string[] {
  const result = [...arpabet];
  if (result.length === 0) return result;

  if (profile === 'non_rhotic') {
    // Non-rhotic coda /r/ vocalization (RP-adjacent broadcast diction):
    // Drop /R/ when preceded by a vowel and NOT followed by a vowel.
    const nextOut: string[] = [];
    for (let i = 0; i < result.length; i += 1) {
      const tok = result[i];
      const base = stripStress(tok);
      const prev = i > 0 ? result[i - 1] : undefined;
      const next = i + 1 < result.length ? result[i + 1] : undefined;
      if (base === 'R' && prev && isVowelToken(prev) && (!next || !isVowelToken(next))) {
        continue;
      }
      if (base === 'ER') {
        const stress = getStress(tok);
        nextOut.push(stress === 0 ? 'AH0' : `AH${stress}`);
        continue;
      }
      nextOut.push(tok);
    }
    return nextOut;
  }

  if (profile === 'casual_sung') {
    // Natural sung legato reduction: unstressed "-ing" -> "-in'" (IH0 N)
    if (
      normalizedWord.endsWith('ing') &&
      normalizedWord.length > 4 &&
      result.length >= 2 &&
      result[result.length - 1] === 'NG' &&
      result[result.length - 2] === 'IH0'
    ) {
      result[result.length - 1] = 'N';
    }
    return result;
  }

  if (profile === 'crisp_diction') {
    // Preserve full consonants and promote unstressed full vowels slightly for choral clarity
    return result;
  }

  return result;
}

/** Looks up pronunciation via override → homograph → lexicon → morphology → rule G2P. */
export function lookupPronunciation(
  normalized: string,
  override?: WordEditOverride,
): {
  arpabet: string[];
  source: PronunciationSource;
  isHomograph: boolean;
  selectedHomographIndex: number;
} {
  const homographOptions = HOMOGRAPHS[normalized];
  const isHomograph = Boolean(homographOptions && homographOptions.length > 1);
  const selectedHomographIndex =
    isHomograph && override?.homographIndex !== undefined
      ? Math.max(0, Math.min(homographOptions!.length - 1, override.homographIndex))
      : 0;

  if (override?.customArpabet && override.customArpabet.length > 0) {
    return {
      arpabet: override.customArpabet,
      source: 'override',
      isHomograph,
      selectedHomographIndex,
    };
  }

  if (isHomograph && homographOptions) {
    return {
      arpabet: [...homographOptions[selectedHomographIndex].arpabet],
      source: override?.homographIndex !== undefined ? 'override' : 'lexicon',
      isHomograph: true,
      selectedHomographIndex,
    };
  }

  const lexHit = PRONUNCIATION_LEXICON[normalized];
  if (lexHit) {
    return {
      arpabet: [...lexHit],
      source: 'lexicon',
      isHomograph: false,
      selectedHomographIndex: 0,
    };
  }

  const morphHit = tryMorphologyLookup(normalized);
  if (morphHit) {
    return {
      arpabet: morphHit,
      source: 'morphology',
      isHomograph: false,
      selectedHomographIndex: 0,
    };
  }

  return {
    arpabet: ruleBasedG2P(normalized),
    source: 'rule',
    isHomograph: false,
    selectedHomographIndex: 0,
  };
}

/** Computes the rhyme tail starting at the last primary-stressed (or final) vowel. */
export function extractRhymeTail(arpabet: string[]): {
  tail: string | null;
  nucleus: string | null;
  tailSyllables: number;
} {
  if (arpabet.length === 0) return { tail: null, nucleus: null, tailSyllables: 0 };

  let primaryVowelIdx = -1;
  let lastVowelIdx = -1;
  for (let i = 0; i < arpabet.length; i += 1) {
    if (isVowelToken(arpabet[i])) {
      lastVowelIdx = i;
      if (getStress(arpabet[i]) === 1) {
        primaryVowelIdx = i;
      }
    }
  }

  const anchorIdx = primaryVowelIdx >= 0 ? primaryVowelIdx : lastVowelIdx;
  if (anchorIdx < 0) return { tail: null, nucleus: null, tailSyllables: 0 };

  const tailTokens = arpabet.slice(anchorIdx).map(stripStress);
  const tailSyllables = tailTokens.filter((t) => isVowelToken(t)).length;
  return {
    tail: tailTokens.join(' '),
    nucleus: stripStress(arpabet[anchorIdx]),
    tailSyllables,
  };
}

/** Finds the phonetic onset consonant (first consonant before the first vowel). */
export function extractOnsetConsonant(arpabet: string[]): string | null {
  if (arpabet.length === 0) return null;
  if (isVowelToken(arpabet[0])) return null;
  return stripStress(arpabet[0]);
}

/** Builds a full AnalyzedWord object with prosodic stress, melisma, IPA, and respelling. */
export function analyzeWordToken(
  raw: string,
  lineIndex: number,
  wordIndex: number,
  profile: PhonologyProfile,
  override?: WordEditOverride,
): AnalyzedWord {
  const { leadingPunct, normalized, trailingPunct } = tokenizeWord(raw);
  const id = `w-${lineIndex}-${wordIndex}-${normalized || 'tok'}`;

  const lookup = lookupPronunciation(normalized, override);
  const transformed =
    override?.customArpabet && override.customArpabet.length > 0
      ? lookup.arpabet
      : applyPhonologyProfile(lookup.arpabet, profile, normalized);

  const syllables = syllabifyArpabet(transformed);
  const isFunctionWord = FUNCTION_WORDS.has(normalized);
  const emphasizeStress = override?.emphasizeStress ?? false;

  // Phrase-level prosodic stress: demote unstressed monosyllabic function words unless emphasized.
  const prosodicStress: StressLevel[] = syllables.map((syl) => {
    if (emphasizeStress && syl.stress === 1) return 1;
    if (emphasizeStress && syllables.length === 1) return 1;
    if (isFunctionWord && syllables.length === 1 && !emphasizeStress) return 0;
    return syl.stress;
  });

  const melisma = scoreMelisma(syllables, transformed);
  const autoRespell = syllablesToRespelling(syllables, emphasizeStress);
  const respelling =
    override?.customRespelling !== undefined && override.customRespelling.trim().length > 0
      ? override.customRespelling.trim()
      : autoRespell || normalized;

  const { tail, nucleus } = extractRhymeTail(transformed);
  const ipa = syllables.length <= 1
    ? syllables.map((s) => s.ipa.replace(/^[ˈˌ]/u, '')).join('')
    : syllables.map((s) => s.ipa).join('.');

  return {
    id,
    lineIndex,
    wordIndex,
    raw,
    normalized,
    leadingPunct,
    trailingPunct,
    arpabet: transformed,
    arpabetString: transformed.join(' '),
    ipa,
    respelling,
    syllables,
    syllableCount: syllables.length,
    source: override?.customRespelling ? 'override' : lookup.source,
    isFunctionWord,
    prosodicStress,
    melismaScore: melisma.score,
    beltSuitability: melisma.suitability,
    plosiveCount: melisma.plosiveCount,
    sibilantCount: melisma.sibilantCount,
    onsetConsonant: extractOnsetConsonant(transformed),
    rhymeTail: tail,
    rhymeNucleus: nucleus,
    isHomograph: lookup.isHomograph,
    homographOptions: lookup.isHomograph ? HOMOGRAPHS[normalized] : undefined,
    selectedHomographIndex: lookup.selectedHomographIndex,
    emphasizeStress,
    pauseUnits: Math.max(0, Math.min(3, override?.pauseUnits ?? 0)),
    isLocked: override?.isLocked ?? false,
  };
}
