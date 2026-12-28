import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeLyrics,
  analyzeWordToken,
  applyPhonologyProfile,
  arpabetToIpa,
  buildPhoneticIrJson,
  compileLrc,
  compilePrompt,
  computeLineDensity,
  DEMO_PRESETS,
  detectAlliterationForLine,
  detectAssonanceForLine,
  detectEndRhymes,
  detectInternalRhymes,
  HOMOGRAPHS,
  ipaToArpabet,
  LEXICON_SIZE,
  PHONEME_TABLE,
  PRONUNCIATION_LEXICON,
  ruleBasedG2P,
  scanLineMeter,
  stripStress,
  syllabifyArpabet,
  VOWEL_SET,
} from '../src/phonetics/index.ts';

describe('Lexicon integrity & phoneme inventory', () => {
  it('contains a rich curated lexicon with only valid ARPAbet tokens and stressed vowels', () => {
    assert.ok(LEXICON_SIZE >= 500, `Expected >=500 lexicon words, got ${LEXICON_SIZE}`);

    for (const [word, tokens] of Object.entries(PRONUNCIATION_LEXICON)) {
      assert.ok(!word.includes('_'), `Suffix leak in lexicon key: ${word}`);
      assert.ok(tokens.length > 0, `Empty tokens for ${word}`);
      for (const tok of tokens) {
        const base = stripStress(tok);
        assert.ok(PHONEME_TABLE[base], `Unknown phoneme "${tok}" in word "${word}"`);
        if (VOWEL_SET.has(base)) {
          assert.match(tok, /^[A-Z]+[012]$/u, `Vowel "${tok}" missing stress digit in "${word}"`);
        }
      }
    }
  });

  it('contains 24 valid homographs with at least 2 distinct pronunciations each', () => {
    const keys = Object.keys(HOMOGRAPHS);
    assert.equal(keys.length, 24);
    for (const word of keys) {
      const opts = HOMOGRAPHS[word];
      assert.ok(opts.length >= 2, `Homograph ${word} needs >=2 options`);
      assert.notEqual(
        opts[0].arpabet.join(' '),
        opts[1].arpabet.join(' '),
        `Homograph ${word} options must differ`,
      );
    }
  });
});

describe('ARPAbet <-> IPA conversion & Maximal Onset syllabification', () => {
  it('distinguishes stressed AH1 (ʌ) from unstressed schwa AH0 (ə) and ER1 (ɝ) from ER0 (ɚ)', () => {
    assert.equal(arpabetToIpa(['AH0', 'B', 'AH1', 'V']), 'ə.ˈbʌv');
    assert.equal(arpabetToIpa(['B', 'ER1', 'D']), 'bɝd');
    assert.equal(arpabetToIpa(['W', 'AO1', 'T', 'ER0']), 'ˈwɔ.tɚ');
  });

  it('places primary (ˈ) and secondary (ˌ) stress markers at syllable onset', () => {
    assert.equal(arpabetToIpa(['M', 'IH1', 'D', 'N', 'AY2', 'T']), 'ˈmɪd.ˌnaɪt');
    assert.equal(arpabetToIpa(['S', 'IH1', 'T', 'IY0']), 'ˈsɪ.ti');
    assert.equal(arpabetToIpa(['G', 'R', 'IY1', 'N']), 'ɡɹin'); // script g U+0261
  });

  it('round-trips IPA back to ARPAbet with lexical stress preserved', () => {
    const back1 = ipaToArpabet('/ˈsɪ.ti/');
    assert.deepEqual(back1, ['S', 'IH1', 'T', 'IY0']);

    const back2 = ipaToArpabet('ə.ˈbʌv');
    assert.deepEqual(back2, ['AH0', 'B', 'AH1', 'V']);

    const back3 = ipaToArpabet('/ˌɛn.ɚˈdʒɛ.tɪk/');
    assert.deepEqual(back3, ['EH2', 'N', 'ER0', 'JH', 'EH1', 'T', 'IH0', 'K']);
  });

  it('syllabifies multisyllabic words and consonant-only interjections safely', () => {
    const syls = syllabifyArpabet(['AH2', 'N', 'B', 'IH0', 'L', 'IY1', 'V', 'AH0', 'B', 'AH0', 'L']);
    assert.equal(syls.length, 5);
    assert.equal(syls[2].stress, 1);

    // NG must never be moved to syllable onset
    const singSyl = syllabifyArpabet(['S', 'IH1', 'NG', 'ER0']);
    assert.deepEqual(singSyl[0].coda, ['NG']);
    assert.deepEqual(singSyl[1].onset, []);

    const hmm = syllabifyArpabet(['HH', 'M']);
    assert.equal(hmm.length, 1);
    assert.equal(hmm[0].nucleus, '');
  });
});

describe('G2P, morphology, phonology profiles & melisma scoring', () => {
  it('applies exact English plural/past allomorphy via morphology lookup', () => {
    // Voiceless stop -> /S/
    const sparks = analyzeWordToken('sparks', 0, 0, 'standard');
    assert.equal(sparks.arpabet[sparks.arpabet.length - 1], 'S');

    // Voiced consonant -> /Z/
    const drums = analyzeWordToken('drums', 0, 0, 'standard');
    assert.equal(drums.arpabet[drums.arpabet.length - 1], 'Z');

    // Sibilant stem -> /IH0 Z/
    const wishes = analyzeWordToken('wishes', 0, 0, 'standard');
    assert.deepEqual(wishes.arpabet.slice(-2), ['IH0', 'Z']);
    assert.equal(wishes.source, 'morphology');

    // Past tense after /T/ -> /IH0 D/
    const drifted = analyzeWordToken('drifted', 0, 0, 'standard');
    assert.deepEqual(drifted.arpabet.slice(-2), ['IH0', 'D']);

    // Past tense after voiceless stop -> /T/
    const sparked = analyzeWordToken('sparked', 0, 0, 'standard');
    assert.equal(sparked.arpabet[sparked.arpabet.length - 1], 'T');
    assert.equal(sparked.source, 'morphology');
  });

  it('produces valid stressed ARPAbet from rule-based G2P on unseen coinages', () => {
    for (const word of ['starquake', 'synthwave', 'photonix', 'kryptonic', 'nebulation']) {
      const phones = ruleBasedG2P(word);
      assert.ok(phones.length >= 2, `Expected phones for ${word}`);
      assert.ok(
        phones.some((p) => p.endsWith('1')),
        `Expected primary stress in rule G2P for ${word}: ${phones.join(' ')}`,
      );
      for (const p of phones) {
        assert.ok(PHONEME_TABLE[stripStress(p)], `Invalid rule phoneme ${p} for ${word}`);
      }
    }
  });

  it('applies non-rhotic coda /r/ dropping and casual sung g-dropping', () => {
    const rhoticStar = applyPhonologyProfile(['S', 'T', 'AA1', 'R'], 'standard', 'star');
    assert.deepEqual(rhoticStar, ['S', 'T', 'AA1', 'R']);

    const nonRhoticStar = applyPhonologyProfile(['S', 'T', 'AA1', 'R'], 'non_rhotic', 'star');
    assert.deepEqual(nonRhoticStar, ['S', 'T', 'AA1']);

    const casualRunning = applyPhonologyProfile(
      ['R', 'AH1', 'N', 'IH0', 'NG'],
      'casual_sung',
      'running',
    );
    assert.deepEqual(casualRunning, ['R', 'AH1', 'N', 'IH0', 'N']);
  });

  it('scores open vowels higher for melisma/belting than tight plosive-heavy words', () => {
    const glow = analyzeWordToken('glow', 0, 0, 'standard');
    const star = analyzeWordToken('star', 0, 0, 'standard');
    const click = analyzeWordToken('click', 0, 0, 'standard');
    const sixths = analyzeWordToken('sixths', 0, 0, 'standard');

    assert.ok(glow.melismaScore > click.melismaScore, 'glow should outscore click on melisma');
    assert.ok(star.melismaScore > sixths.melismaScore, 'star should outscore sixths on melisma');
    assert.ok(click.plosiveCount >= 2, 'click has voiceless plosives /k/ /k/');
    assert.ok(sixths.sibilantCount >= 2, 'sixths has sibilants /s/ /s/');
  });
});

describe('Rhyme scheme, internal rhyme, assonance & phonetic alliteration', () => {
  it('detects ABAB exact rhymes and multi-syllable feminine rhymes', () => {
    const lines = [
      ['sky'],
      ['rain'],
      ['fly'],
      ['train'],
    ].map((ws, li) => ws.map((w, wi) => analyzeWordToken(w, li, wi, 'standard')));
    const res = detectEndRhymes(lines);
    assert.equal(res.schemeString, 'A B A B');
    assert.equal(res.lineRhymes[0].matchType, 'exact');

    const multiLines = [
      ['static'],
      ['dramatic'],
      ['measure'],
      ['treasure'],
    ].map((ws, li) => ws.map((w, wi) => analyzeWordToken(w, li, wi, 'standard')));
    const multiRes = detectEndRhymes(multiLines);
    assert.equal(multiRes.schemeString, 'A A B B');
    assert.equal(multiRes.lineRhymes[0].matchType, 'multi');
    assert.ok(multiRes.lineRhymes[0].syllablesMatched >= 2);
  });

  it('distinguishes slant/assonance, consonance, and identical repetitions', () => {
    const slantLines = [['dream'], ['beat']].map((ws, li) =>
      ws.map((w, wi) => analyzeWordToken(w, li, wi, 'standard')),
    );
    const slantRes = detectEndRhymes(slantLines);
    assert.equal(slantRes.lineRhymes[0].matchType, 'slant');
    assert.equal(slantRes.lineRhymes[0].schemeLetter, 'a');

    const consLines = [['heart'], ['hurt']].map((ws, li) =>
      ws.map((w, wi) => analyzeWordToken(w, li, wi, 'standard')),
    );
    const consRes = detectEndRhymes(consLines);
    assert.equal(consRes.lineRhymes[0].matchType, 'consonance');

    const sameLines = [['turn'], ['turn']].map((ws, li) =>
      ws.map((w, wi) => analyzeWordToken(w, li, wi, 'standard')),
    );
    const sameRes = detectEndRhymes(sameLines);
    assert.equal(sameRes.lineRhymes[0].matchType, 'identical');

    // Chronological rhyme-letter ordering: unrhymed lines come first as A, B then paired rhyme is C C
    const orderedLines = [['storm'], ['calm'], ['glow'], ['flow']].map((ws, li) =>
      ws.map((w, wi) => analyzeWordToken(w, li, wi, 'standard')),
    );
    const orderedRes = detectEndRhymes(orderedLines);
    assert.equal(orderedRes.schemeString, 'A B C C');
  });

  it('detects internal rhymes, assonance chains, and true phonetic onset alliteration', () => {
    const lineWords = ['Spinning', 'socket', 'like', 'a', 'rocket'].map((w, i) =>
      analyzeWordToken(w, 0, i, 'standard'),
    );
    const internal = detectInternalRhymes([lineWords]);
    assert.ok(internal.length >= 1, 'Expected internal rhyme socket/rocket');
    assert.ok(internal.some((m) => m.words.length === 2));

    // Phonetic onset alliteration: "city" (/s/) + "silver" (/s/) DO match; "cat" (/k/) does NOT.
    const allitWords = ['city', 'cat', 'silver', 'sound'].map((w, i) =>
      analyzeWordToken(w, 0, i, 'standard'),
    );
    const runs = detectAlliterationForLine(allitWords, 0);
    assert.equal(runs.length, 1);
    assert.equal(runs[0].consonant, 'S');
    assert.deepEqual(runs[0].words, ['city', 'silver', 'sound']);

    // Silent-letter phonetic match: "knife" (/n/) + "night" (/n/)
    const silentWords = ['knife', 'in', 'night'].map((w, i) =>
      analyzeWordToken(w, 1, i, 'standard'),
    );
    const silentRuns = detectAlliterationForLine(silentWords, 1);
    assert.equal(silentRuns.length, 1);
    assert.equal(silentRuns[0].consonant, 'N');

    // Assonance chain on /AY/
    const assoWords = ['bright', 'light', 'shines', 'tonight'].map((w, i) =>
      analyzeWordToken(w, 2, i, 'standard'),
    );
    const asso = detectAssonanceForLine(assoWords, 2);
    assert.ok(asso.some((a) => a.vowel === 'AY' && a.count >= 3));
  });
});

describe('Meter scansion & BPM syllable-density calculator', () => {
  it('classifies iambic tetrameter and iambic pentameter accurately', () => {
    const tetra = 'The city glows beneath the sky'
      .split(' ')
      .map((w, i) => analyzeWordToken(w, 0, i, 'standard'));
    const scan4 = scanLineMeter(tetra, 4, 1);
    assert.equal(scan4.foot, 'iambic');
    assert.equal(scan4.footCount, 4);
    assert.equal(scan4.lengthLabel, 'Tetrameter');
    assert.ok(scan4.confidence >= 0.85);

    const penta = 'And in the quiet night we hold the flame'
      .split(' ')
      .map((w, i) => analyzeWordToken(w, 0, i, 'standard'));
    const scan5 = scanLineMeter(penta, 4, 1);
    assert.equal(scan5.foot, 'iambic');
    assert.equal(scan5.footCount, 5);
    assert.equal(scan5.lengthLabel, 'Pentameter');
  });

  it('classifies trochaic and spondaic lines', () => {
    const trochee = 'Silver shadows falling slowly'
      .split(' ')
      .map((w, i) => analyzeWordToken(w, 0, i, 'standard'));
    const scan = scanLineMeter(trochee, 4, 1);
    assert.equal(scan.foot, 'trochaic');
    assert.ok(scan.confidence >= 0.85);

    const spondee = 'Gold flame bright night storm'
      .split(' ')
      .map((w, i) => analyzeWordToken(w, 0, i, 'standard'));
    const spScan = scanLineMeter(spondee, 4, 1);
    assert.equal(spScan.foot, 'spondaic');
  });

  it('computes accurate BPM density timing and emits overcrowded / sparse warnings', () => {
    // 1 bar of 4/4 at 120 BPM = 2.0 seconds exactly
    const ok = computeLineDensity(8, 120, 4, 1, 'pop');
    assert.equal(ok.secondsAvailable, 2);
    assert.equal(ok.syllablesPerSecond, 4);
    assert.equal(ok.syllablesPerBeat, 2);
    assert.equal(ok.status, 'in_pocket');
    assert.equal(ok.warning, null);

    // 16 syl in 2.0 s = 8.0 syl/s -> overcrowded for ballad & pop
    const packed = computeLineDensity(16, 120, 4, 1, 'pop');
    assert.equal(packed.status, 'overcrowded');
    assert.ok(packed.warning && packed.warning.includes('Overcrowded'));

    // 2 syl in 2.0 s = 1.0 syl/s -> sparse for pop
    const sparse = computeLineDensity(2, 120, 4, 1, 'pop');
    assert.equal(sparse.status, 'sparse');

    // Extreme BPM clamped safely (no NaN / Infinity)
    const clamped = computeLineDensity(6, 0, 4, 1, 'ballad');
    assert.ok(Number.isFinite(clamped.syllablesPerSecond));
  });
});

describe('Homograph overrides, prompt compiler & exporters', () => {
  it('switches homograph pronunciation cleanly and reflects in rhyme/IPA output', () => {
    const base = analyzeLyrics('I read the page\nThe ink was red');
    // Default read = /riːd/ (IY) != red (/ɛ/, EH)
    assert.equal(base.lines[0].words[1].ipa, 'ɹid');

    const overridden = analyzeLyrics(
      'I read the page\nThe ink was red',
      {},
      { 'w-0-1-read': { homographIndex: 1 } },
    );
    assert.equal(overridden.lines[0].words[1].ipa, 'ɹɛd');
    assert.equal(overridden.lines[0].words[1].source, 'override');
  });

  it('compiles Suno, Udio, TTS, valid JSON IR, and BPM-synced LRC files', () => {
    const analysis = analyzeLyrics(
      '[Chorus]\nHold the fire, let it burn\nWe read the signs tonight',
      {
        bpm: 120,
        beatsPerBar: 4,
        barsPerLine: 1,
        musicalKey: 'C minor',
        styleTags: 'dark synthwave',
        lineDeliveryTags: { 0: '[Belt]' },
      },
      { 'w-1-2-fire': { emphasizeStress: true, pauseUnits: 2 } },
    );

    const suno = compilePrompt(analysis, {
      format: 'suno',
      respellMode: 'smart',
      spacingStyle: 'hyphen',
      includeStyleHeader: true,
      includeDeliveryTags: true,
      includeHomographLegend: true,
      includePhoneticNotes: false,
    });
    assert.ok(suno.includes('[Style: dark synthwave]'));
    assert.ok(suno.includes('[Tempo: 120 BPM, 4/4]'));
    assert.ok(suno.includes('[Belt]'));
    assert.ok(suno.includes('--'));
    assert.ok(suno.includes('Pronunciation Cues'));

    const udio = compilePrompt(analysis, {
      format: 'udio',
      respellMode: 'all',
      spacingStyle: 'hyphen', // automatically converted to ellipsis dots for Udio
      includeStyleHeader: true,
      includeDeliveryTags: true,
      includeHomographLegend: false,
      includePhoneticNotes: false,
    });
    assert.ok(udio.includes('Prompt Tags:'));
    assert.ok(udio.includes('....'));

    const tts = compilePrompt(analysis, {
      format: 'tts',
      respellMode: 'original',
      spacingStyle: 'comma',
      includeStyleHeader: true,
      includeDeliveryTags: false,
      includeHomographLegend: true,
      includePhoneticNotes: true,
    });
    assert.ok(tts.includes('# VoScalp TTS'));
    assert.ok(tts.includes('/ '));

    const irJson = buildPhoneticIrJson(analysis);
    const parsed = JSON.parse(irJson) as { schema: string; lines: unknown[] };
    assert.equal(parsed.schema, 'voscalp.phonetic-ir/v3');
    assert.ok(parsed.lines.length >= 2);

    const lrc = compileLrc(analysis);
    assert.ok(lrc.includes('[00:00.00][Chorus]'));
    assert.ok(lrc.includes('[00:02.00]We read the signs tonight'));
  });
});

describe('Built-in original demo presets end-to-end', () => {
  it('analyzes all 4 original demos cleanly with expected flagship features', () => {
    assert.equal(DEMO_PRESETS.length, 4);

    for (const preset of DEMO_PRESETS) {
      const result = analyzeLyrics(preset.lyrics, preset.config);
      assert.ok(result.summary.lyricLines >= 4, `${preset.id} lyric lines`);
      assert.ok(result.summary.lexiconCoveragePct >= 90, `${preset.id} coverage was ${result.summary.lexiconCoveragePct}%`);
      assert.ok(result.summary.avgMelismaScore > 25);
    }

    // Clockwork Cadence should catch the intentionally overcrowded bar AND multi-syllable rhymes
    const rap = analyzeLyrics(DEMO_PRESETS[1].lyrics, DEMO_PRESETS[1].config);
    assert.ok(rap.summary.overcrowdedLines >= 1, 'Expected overcrowded bar warning in Clockwork Cadence');
    assert.ok(
      rap.lines.some((l) => l.rhyme.matchType === 'multi'),
      'Expected multi-syllable rhyme match in Clockwork Cadence',
    );
    assert.ok(rap.internalRhymes.length >= 1, 'Expected internal rhyme in Clockwork Cadence');

    // Brass & Glass should detect all 6 homographs
    const stressTest = analyzeLyrics(DEMO_PRESETS[3].lyrics, DEMO_PRESETS[3].config);
    assert.ok(stressTest.summary.homographCount >= 6, `Expected >=6 homographs, got ${stressTest.summary.homographCount}`);
  });
});
