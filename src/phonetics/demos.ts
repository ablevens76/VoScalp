import type { DemoPreset } from './types.ts';

/**
 * 100% original handcrafted demonstration pieces written specifically for VoScalp v3.
 * Zero copyrighted lyrics. Designed to highlight G2P, rhyme detection, meter scansion,
 * melisma open-vowel scoring, BPM pocket warnings, and homograph disambiguation.
 */
export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'neon-harbor',
    title: 'Neon Harbor',
    subtitle: 'Pop Hook • 108 BPM • 4/4',
    description:
      'Crisp ABAB pop chorus with open-vowel belt words, iambic shimmer, and live homographs ("live", "read").',
    tags: ['Pop', 'ABAB', 'Open Belt', 'Homographs'],
    lyrics: [
      '[Verse 1]',
      'The city glows beneath the sky',
      'We read the signs in silver rain',
      'We watch the harbor lanterns fly',
      'And live beyond the neon train',
      '',
      '[Chorus]',
      'Hold the fire, let it burn',
      'Call my name across the bay',
      'Every tide will turn and turn',
      'Still my heart is here to stay',
    ].join('\n'),
    config: {
      bpm: 108,
      beatsPerBar: 4,
      barsPerLine: 1,
      feel: 'pop',
      phonology: 'standard',
      musicalKey: 'A minor',
      styleTags: 'indie synth pop, warm analog bass, crisp snare',
      vocalPersona: 'clear tenor lead, soaring open-vowel chorus',
      defaultDeliveryTag: '[Belt]',
      lineDeliveryTags: {
        6: '[Belt]',
      },
    },
  },
  {
    id: 'clockwork-cadence',
    title: 'Clockwork Cadence',
    subtitle: 'Rap Verse • 94 BPM • 4/4',
    description:
      'Multisyllabic feminine rhymes (static/dramatic, measure/treasure, motion/ocean), internal rhyme chains, and an intentionally overcrowded bar.',
    tags: ['Rap Flow', 'Multi-Rhyme', 'Internal', 'Overcrowded Bar'],
    lyrics: [
      '[Rap Verse]',
      'Spinning out of pattern past the pocket static',
      'Every single cadence turning pure dramatic',
      'Keeping every measure like a golden treasure',
      'Writing rapid rhythm for the hidden pleasure',
      'We are riding rapid electric kinetic motion right across the deep Atlantic ocean',
      'Turn the midnight signal up and feel the motion',
      'Speakers booming slowly as the lanterns glow',
      'Let the velvet silver cadence freely flow',
    ].join('\n'),
    config: {
      bpm: 94,
      beatsPerBar: 4,
      barsPerLine: 1,
      feel: 'rap_straight',
      phonology: 'casual_sung',
      musicalKey: 'D minor',
      styleTags: 'boom bap hip hop, dusty Rhodes chords, tight punchy kick',
      vocalPersona: 'articulate baritone rap flow, crisp consonants',
      defaultDeliveryTag: '[Rap Flow]',
      lineDeliveryTags: {
        0: '[Rap Flow]',
      },
    },
  },
  {
    id: 'lanterns-moor',
    title: 'Lanterns on the Moor',
    subtitle: 'Ballad Chorus • 72 BPM • 3/4 Waltz',
    description:
      'Slow waltz phrasing engineered for sustained open vowels, whispered verse intimacy, and soaring belted lines.',
    tags: ['Ballad', '3/4 Waltz', 'Melisma', 'Whisper → Belt'],
    lyrics: [
      '[Intro]',
      'Softly falls the evening rain',
      'Far across the hollow shore',
      '',
      '[Chorus]',
      'Lanterns glow across the plain',
      'Shows the sailor home once more',
      'Amber embers warm the cold',
      'Silver echoes turn to gold',
    ].join('\n'),
    config: {
      bpm: 72,
      beatsPerBar: 3,
      barsPerLine: 1,
      feel: 'ballad',
      phonology: 'non_rhotic',
      musicalKey: 'F major',
      styleTags: 'chamber folk ballad, felt piano, warm cello drone',
      vocalPersona: 'intimate breathy verse swelling into legato belt',
      defaultDeliveryTag: '[Legato]',
      lineDeliveryTags: {
        0: '[Whisper]',
        4: '[Belt]',
      },
    },
  },
  {
    id: 'brass-and-glass',
    title: 'Brass & Glass',
    subtitle: 'Phonetic Stress Test • 126 BPM • 4/4',
    description:
      'Plosive & sibilant tongue-twister loaded with silent letters (knight, through, thought) and 6 unique homographs (11 live occurrences: wind, tear, lead, bow, bass, record).',
    tags: ['Stress Test', 'Sibilants', '6 Homographs', 'G2P Audit'],
    lyrics: [
      '[Bridge]',
      'Sharp brass bells clash past crisp glass shells',
      'The knight went through a quiet thought',
      'Cold wind will wind and tear a tear',
      'To lead like lead and bow the bow',
      'Deep bass will record every record',
      'Sixths and fifths drift swiftly past the coast',
    ].join('\n'),
    config: {
      bpm: 126,
      beatsPerBar: 4,
      barsPerLine: 1,
      feel: 'rap_double',
      phonology: 'crisp_diction',
      musicalKey: 'E minor',
      styleTags: 'percussive electro funk, dry tight mic, snappy clap',
      vocalPersona: 'hyper-articulate studio vocal, crisp plosive control',
      defaultDeliveryTag: '[Staccato]',
      lineDeliveryTags: {
        0: '[Staccato]',
      },
    },
  },
];
