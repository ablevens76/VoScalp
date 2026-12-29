import { isVowelToken, PHONEME_TABLE, stripStress } from './arpabetIpa.ts';
import { extractRhymeTail } from './g2p.ts';
import type {
  AlliterationRun,
  AnalyzedWord,
  AssonanceChain,
  InternalRhymeMatch,
  LineRhymeInfo,
  RhymeMatchType,
} from './types.ts';

/**
 * Extracts multi-word tail phonemes from the end of a line starting at the last
 * content-word stressed vowel (supports feminine / multisyllabic rhymes).
 */
function getLineEndRhymeSignature(words: AnalyzedWord[]): {
  word: AnalyzedWord | null;
  tail: string | null;
  nucleus: string | null;
  coda: string | null;
  tailSyllables: number;
} {
  if (words.length === 0) {
    return { word: null, tail: null, nucleus: null, coda: null, tailSyllables: 0 };
  }
  const endWord = words[words.length - 1];
  const { tail, nucleus, tailSyllables } = extractRhymeTail(endWord.arpabet);
  if (!tail || !nucleus) {
    return { word: endWord, tail: null, nucleus: null, coda: null, tailSyllables: 0 };
  }
  const tailTokens = tail.split(' ');
  let coda: string | null = null;
  if (nucleus === 'ER') {
    // General American encodes rhotic /ɝ/ as a single token ER; expose the latent R
    // so consonance pairs like heart (AA R T) / hurt (ER T) match coda "R T".
    const rest = tailTokens.slice(1);
    coda = ['R', ...rest].join(' ');
  } else if (tailTokens.length > 1) {
    coda = tailTokens.slice(1).join(' ');
  }
  return {
    word: endWord,
    tail,
    nucleus,
    coda,
    tailSyllables,
  };
}

/** Vowel slant families (near-vowel equivalences common in modern songwriting & rap). */
const SLANT_VOWEL_FAMILY: Record<string, string> = {
  AA: 'LOW_BACK',
  AO: 'LOW_BACK',
  AH: 'MID_CENT',
  ER: 'MID_CENT',
  AE: 'FRONT_LOW',
  EH: 'FRONT_MID',
  IH: 'FRONT_HIGH',
  IY: 'FRONT_HIGH',
  UH: 'BACK_HIGH',
  UW: 'BACK_HIGH',
  AY: 'DIPH_AY',
  EY: 'DIPH_EY',
  OW: 'DIPH_OW',
  AW: 'DIPH_AW',
  OY: 'DIPH_OY',
};

function groupLetter(index: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (index < alphabet.length) return alphabet[index];
  return `R${index + 1}`;
}

/**
 * Classifies end-rhyme schemes across lyric lines (A/B/C/D...), distinguishing
 * exact, multi-syllable/feminine, identical, slant/assonance, and consonance matches.
 */
export function detectEndRhymes(linesWords: AnalyzedWord[][]): {
  lineRhymes: LineRhymeInfo[];
  schemeString: string;
} {
  const sigs = linesWords.map(getLineEndRhymeSignature);
  const count = linesWords.length;

  const lineRhymes: LineRhymeInfo[] = sigs.map((sig) => ({
    schemeLetter: '-',
    groupIndex: -1,
    matchType: 'none',
    matchedWithLines: [],
    rhymeTail: sig.tail,
    rhymeNucleus: sig.nucleus,
    syllablesMatched: 0,
  }));

  let nextGroup = 0;

  // Pass 1: exact / multi-syllable / identical rhyme groups
  for (let i = 0; i < count; i += 1) {
    const sigI = sigs[i];
    if (!sigI.tail || lineRhymes[i].groupIndex >= 0) continue;

    const exactMembers: number[] = [i];
    for (let j = i + 1; j < count; j += 1) {
      const sigJ = sigs[j];
      if (!sigJ.tail || lineRhymes[j].groupIndex >= 0) continue;
      if (sigI.tail === sigJ.tail) {
        exactMembers.push(j);
      }
    }

    if (exactMembers.length >= 2) {
      const gIdx = nextGroup;
      nextGroup += 1;
      const letter = groupLetter(gIdx);
      for (const m of exactMembers) {
        const peers = exactMembers.filter((p) => p !== m);
        const selfWord = sigs[m].word?.normalized;
        const allIdentical = peers.every((p) => sigs[p].word?.normalized === selfWord);
        const matchType: RhymeMatchType = allIdentical
          ? 'identical'
          : sigs[m].tailSyllables >= 2
            ? 'multi'
            : 'exact';
        lineRhymes[m] = {
          ...lineRhymes[m],
          schemeLetter: letter,
          groupIndex: gIdx,
          matchType,
          matchedWithLines: peers,
          syllablesMatched: sigs[m].tailSyllables,
        };
      }
    }
  }

  // Pass 2: slant / assonance matches among remaining ungrouped lines
  for (let i = 0; i < count; i += 1) {
    const sigI = sigs[i];
    if (!sigI.nucleus || lineRhymes[i].groupIndex >= 0) continue;

    const slantMembers: number[] = [i];
    for (let j = i + 1; j < count; j += 1) {
      const sigJ = sigs[j];
      if (!sigJ.nucleus || lineRhymes[j].groupIndex >= 0) continue;
      const sameVowel = sigI.nucleus === sigJ.nucleus;
      const sameFamilyWithCoda =
        SLANT_VOWEL_FAMILY[sigI.nucleus] === SLANT_VOWEL_FAMILY[sigJ.nucleus] &&
        Boolean(sigI.coda && sigJ.coda && sigI.coda === sigJ.coda);
      if (sameVowel || sameFamilyWithCoda) {
        slantMembers.push(j);
      }
    }

    if (slantMembers.length >= 2) {
      const gIdx = nextGroup;
      nextGroup += 1;
      const letter = groupLetter(gIdx).toLowerCase(); // lowercase marks slant/assonance!
      for (const m of slantMembers) {
        lineRhymes[m] = {
          ...lineRhymes[m],
          schemeLetter: letter,
          groupIndex: gIdx,
          matchType: 'slant',
          matchedWithLines: slantMembers.filter((p) => p !== m),
          syllablesMatched: 1,
        };
      }
    }
  }

  // Pass 3: consonance fallback (same final coda cluster, different vowel)
  for (let i = 0; i < count; i += 1) {
    const sigI = sigs[i];
    if (!sigI.coda || lineRhymes[i].groupIndex >= 0) continue;
    const consMembers: number[] = [i];
    for (let j = i + 1; j < count; j += 1) {
      const sigJ = sigs[j];
      if (!sigJ.coda || lineRhymes[j].groupIndex >= 0) continue;
      if (sigI.coda === sigJ.coda) {
        consMembers.push(j);
      }
    }
    if (consMembers.length >= 2) {
      const gIdx = nextGroup;
      nextGroup += 1;
      const letter = groupLetter(gIdx).toLowerCase();
      for (const m of consMembers) {
        lineRhymes[m] = {
          ...lineRhymes[m],
          schemeLetter: `${letter}*`,
          groupIndex: gIdx,
          matchType: 'consonance',
          matchedWithLines: consMembers.filter((p) => p !== m),
          syllablesMatched: 0,
        };
      }
    }
  }

  // Pass 4: label singletons sequentially if non-empty
  for (let i = 0; i < count; i += 1) {
    if (lineRhymes[i].groupIndex < 0 && sigs[i].tail) {
      const gIdx = nextGroup;
      nextGroup += 1;
      lineRhymes[i].schemeLetter = groupLetter(gIdx);
      lineRhymes[i].groupIndex = gIdx;
      lineRhymes[i].matchType = 'none';
    }
  }

  // Pass 5: canonicalize rhyme letters by order of first appearance (standard prosody convention)
  const remap = new Map<number, number>();
  let canonicalNext = 0;
  for (let i = 0; i < count; i += 1) {
    const r = lineRhymes[i];
    if (r.groupIndex < 0) continue;
    let mapped = remap.get(r.groupIndex);
    if (mapped === undefined) {
      mapped = canonicalNext;
      canonicalNext += 1;
      remap.set(r.groupIndex, mapped);
    }
    const baseLetter = groupLetter(mapped);
    if (r.matchType === 'slant') {
      r.schemeLetter = baseLetter.toLowerCase();
    } else if (r.matchType === 'consonance') {
      r.schemeLetter = `${baseLetter.toLowerCase()}*`;
    } else {
      r.schemeLetter = baseLetter;
    }
    r.groupIndex = mapped;
  }

  const schemeString = lineRhymes.map((r) => r.schemeLetter).join(' ');
  return { lineRhymes, schemeString };
}

/**
 * Detects internal rhymes within the same line or across adjacent lyric lines.
 * Ignores trivial function words and identical word repetitions.
 */
export function detectInternalRhymes(linesWords: AnalyzedWord[][]): InternalRhymeMatch[] {
  const byTail = new Map<string, Array<{ lineIndex: number; wordIndex: number; text: string; norm: string }>>();

  for (const words of linesWords) {
    for (const w of words) {
      if (w.isFunctionWord || !w.rhymeTail || w.arpabet.length < 2) continue;
      const existing = byTail.get(w.rhymeTail) ?? [];
      existing.push({
        lineIndex: w.lineIndex,
        wordIndex: w.wordIndex,
        text: w.raw,
        norm: w.normalized,
      });
      byTail.set(w.rhymeTail, existing);
    }
  }

  const matches: InternalRhymeMatch[] = [];
  let idx = 1;

  for (const [tail, occs] of byTail.entries()) {
    const distinctWords = new Set(occs.map((o) => o.norm));
    if (distinctWords.size < 2) continue;

    // Require at least one pair within the same line or adjacent lines, and not exclusively end-of-line pairs
    let hasInternalPair = false;
    for (let a = 0; a < occs.length; a += 1) {
      for (let b = a + 1; b < occs.length; b += 1) {
        if (occs[a].norm === occs[b].norm) continue;
        const lineA = linesWords.find((lw) => lw[0]?.lineIndex === occs[a].lineIndex);
        const lineB = linesWords.find((lw) => lw[0]?.lineIndex === occs[b].lineIndex);
        const isEndA = lineA ? occs[a].wordIndex === lineA.length - 1 : false;
        const isEndB = lineB ? occs[b].wordIndex === lineB.length - 1 : false;
        const closeLines = Math.abs(occs[a].lineIndex - occs[b].lineIndex) <= 1;
        if (closeLines && !(isEndA && isEndB)) {
          hasInternalPair = true;
          break;
        }
      }
      if (hasInternalPair) break;
    }

    if (!hasInternalPair) continue;

    const groupLabel = `I${idx}`;
    idx += 1;

    // Annotate words directly
    for (const o of occs) {
      const lineWords = linesWords.find((lw) => lw[0]?.lineIndex === o.lineIndex);
      const target = lineWords?.[o.wordIndex];
      if (target && !target.internalRhymeGroup) {
        target.internalRhymeGroup = groupLabel;
      }
    }

    matches.push({
      group: groupLabel,
      words: occs.map(({ lineIndex, wordIndex, text }) => ({ lineIndex, wordIndex, text })),
      tail,
    });
  }

  return matches;
}

/**
 * Detects assonance chains (3+ content/stressed vowel matches OR 2+ in short lines
 * sharing the exact same stressed vowel phoneme inside a single line).
 */
export function detectAssonanceForLine(words: AnalyzedWord[], lineIndex: number): AssonanceChain[] {
  const vowelHits = new Map<string, string[]>();

  for (const w of words) {
    if (w.isFunctionWord) continue;
    const seenInWord = new Set<string>();
    for (let sIdx = 0; sIdx < w.syllables.length; sIdx += 1) {
      const syl = w.syllables[sIdx];
      if (syl.stress !== 1 && w.syllables.length > 1) continue;
      if (!syl.nucleus || !isVowelToken(syl.nucleus)) continue;
      if (seenInWord.has(syl.nucleus)) continue;
      seenInWord.add(syl.nucleus);
      const arr = vowelHits.get(syl.nucleus) ?? [];
      arr.push(w.normalized);
      vowelHits.set(syl.nucleus, arr);
    }
  }

  const chains: AssonanceChain[] = [];
  for (const [vowel, wordList] of vowelHits.entries()) {
    const distinct = new Set(wordList);
    if (distinct.size >= 2) {
      const meta = PHONEME_TABLE[stripStress(vowel)];
      chains.push({
        vowel,
        ipa: meta?.ipa ?? vowel.toLowerCase(),
        lineIndex,
        count: distinct.size,
        words: Array.from(distinct),
      });
      for (const w of words) {
        if (distinct.has(w.normalized) && !w.assonanceVowel) {
          w.assonanceVowel = meta?.ipa ?? vowel.toLowerCase();
        }
      }
    }
  }

  chains.sort((a, b) => b.count - a.count);
  return chains;
}

/**
 * Detects phonetic onset alliteration (e.g., "city / silver" share /s/, "knife / night" share /n/,
 * "city / cat" do NOT share onset). Checks content words within a 2-word proximity window.
 */
export function detectAlliterationForLine(
  words: AnalyzedWord[],
  lineIndex: number,
  groupOffset = 1,
): AlliterationRun[] {
  const contentPositions: Array<{ idx: number; onset: string; raw: string }> = [];
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    if (w.isFunctionWord || !w.onsetConsonant) continue;
    contentPositions.push({ idx: i, onset: w.onsetConsonant, raw: w.raw });
  }

  const runs: AlliterationRun[] = [];
  let cursor = 0;
  let nextGroup = groupOffset;

  while (cursor < contentPositions.length) {
    const start = contentPositions[cursor];
    const matched = [start];
    let probe = cursor + 1;

    while (probe < contentPositions.length) {
      const prev = matched[matched.length - 1];
      const curr = contentPositions[probe];
      // Allow at most 2 skipped words between alliterating content words.
      if (curr.idx - prev.idx <= 3 && curr.onset === start.onset) {
        matched.push(curr);
        probe += 1;
      } else if (curr.idx - prev.idx <= 2) {
        probe += 1;
      } else {
        break;
      }
    }

    if (matched.length >= 2) {
      const gId = nextGroup;
      nextGroup += 1;
      for (const m of matched) {
        words[m.idx].alliterationGroup = gId;
      }
      runs.push({
        consonant: start.onset,
        ipa: PHONEME_TABLE[start.onset]?.ipa ?? start.onset.toLowerCase(),
        lineIndex,
        wordIndices: matched.map((m) => m.idx),
        words: matched.map((m) => m.raw),
      });
      // Advance past the last matched item
      const lastIdx = matched[matched.length - 1].idx;
      while (cursor < contentPositions.length && contentPositions[cursor].idx <= lastIdx) {
        cursor += 1;
      }
    } else {
      cursor += 1;
    }
  }

  return runs;
}
