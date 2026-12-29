export type StressLevel = 0 | 1 | 2;

export type PronunciationSource = 'lexicon' | 'morphology' | 'rule' | 'override';

export type PhonologyProfile =
  | 'standard'
  | 'non_rhotic'
  | 'casual_sung'
  | 'crisp_diction';

export type VocalFeel = 'ballad' | 'pop' | 'rap_straight' | 'rap_double';

export type ExportFormat = 'suno' | 'udio' | 'tts' | 'ir_json';

export type RespellMode = 'smart' | 'all' | 'original';

export type SpacingStyle = 'hyphen' | 'dot' | 'underscore' | 'comma';

export type MeterFoot =
  | 'iambic'
  | 'trochaic'
  | 'anapestic'
  | 'dactylic'
  | 'spondaic'
  | 'mixed';

export type RhymeMatchType = 'exact' | 'multi' | 'slant' | 'consonance' | 'identical' | 'none';

export type DensityStatus = 'empty' | 'sparse' | 'in_pocket' | 'tight' | 'overcrowded';

export type BeltSuitability = 'Open Belt' | 'Balanced' | 'Tight / Closed';

export interface HomographOption {
  label: string;
  arpabet: string[];
  gloss: string;
}

export interface SyllableInfo {
  index: number;
  phonemes: string[];
  onset: string[];
  nucleus: string;
  coda: string[];
  stress: StressLevel;
  arpabet: string;
  ipa: string;
  openness: number; // 0..1 articulatory vowel openness (F1 proxy)
  isDiphthong: boolean;
  isOpenSyllable: boolean;
  sonority: number; // 0..1 coda/sustain friendliness
}

export interface WordEditOverride {
  customRespelling?: string;
  customArpabet?: string[];
  homographIndex?: number;
  emphasizeStress?: boolean;
  pauseUnits?: number; // 0..3
  isLocked?: boolean;
}

export interface AnalyzedWord {
  id: string;
  lineIndex: number;
  wordIndex: number;
  raw: string;
  normalized: string;
  leadingPunct: string;
  trailingPunct: string;
  arpabet: string[];
  arpabetString: string;
  ipa: string;
  respelling: string;
  syllables: SyllableInfo[];
  syllableCount: number;
  source: PronunciationSource;
  isFunctionWord: boolean;
  prosodicStress: StressLevel[];
  melismaScore: number; // 0..100
  beltSuitability: BeltSuitability;
  plosiveCount: number;
  sibilantCount: number;
  onsetConsonant: string | null;
  rhymeTail: string | null;
  rhymeNucleus: string | null;
  isHomograph: boolean;
  homographOptions?: HomographOption[];
  selectedHomographIndex: number;
  emphasizeStress: boolean;
  pauseUnits: number;
  isLocked: boolean;
  alliterationGroup?: number;
  internalRhymeGroup?: string;
  assonanceVowel?: string;
}

export interface StressArcPoint {
  index: number;
  x: number; // 0..100 normalized position across line
  y: number; // 0..1 normalized stress prominence
  stress: StressLevel;
  word: string;
  syllableLabel: string;
  vowel: string;
  ipa: string;
  openness: number;
  beatPosition: number; // 1..beatsPerBar*barsPerLine
}

export interface MeterAnalysis {
  foot: MeterFoot;
  footLabel: string;
  footCount: number;
  lengthLabel: string;
  fullLabel: string;
  confidence: number; // 0..1
  pattern: StressLevel[];
  scansionMarks: string; // e.g. "˘ / ˘ / ˘ / ˘ /"
  footBoundaries: number[]; // indices where feet begin
  downbeatClashes: number[]; // indices where weak function word lands on heavy beat
}

export interface DensityAnalysis {
  syllables: number;
  secondsAvailable: number;
  syllablesPerSecond: number;
  syllablesPerBeat: number;
  targetMinSps: number;
  targetMaxSps: number;
  status: DensityStatus;
  warning: string | null;
}

export interface LineRhymeInfo {
  schemeLetter: string; // 'A', 'B', ... or '-' for empty/unrhymed
  groupIndex: number;
  matchType: RhymeMatchType;
  matchedWithLines: number[]; // 0-based lyric line indices
  rhymeTail: string | null;
  rhymeNucleus: string | null;
  syllablesMatched: number;
}

export interface InternalRhymeMatch {
  group: string;
  words: Array<{ lineIndex: number; wordIndex: number; text: string }>;
  tail: string;
}

export interface AlliterationRun {
  consonant: string;
  ipa: string;
  lineIndex: number;
  wordIndices: number[];
  words: string[];
}

export interface AssonanceChain {
  vowel: string;
  ipa: string;
  lineIndex: number;
  count: number;
  words: string[];
}

export interface AnalyzedLine {
  lineIndex: number; // 0-based source line index
  lyricLineIndex: number; // 0-based non-section lyric line index (-1 for section/blank)
  rawText: string;
  isBlank: boolean;
  isSectionTag: boolean;
  sectionTag?: string;
  deliveryHint?: string;
  words: AnalyzedWord[];
  syllableCount: number;
  ipa: string;
  arpabet: string;
  melismaScore: number;
  beltSuitability: BeltSuitability;
  plosiveCount: number;
  sibilantCount: number;
  rhyme: LineRhymeInfo;
  meter: MeterAnalysis;
  density: DensityAnalysis;
  stressArc: StressArcPoint[];
  assonanceChains: AssonanceChain[];
  alliterationRuns: AlliterationRun[];
  startTimeSeconds: number;
  durationSeconds: number;
}

export interface AnalysisSummary {
  totalLines: number;
  lyricLines: number;
  totalWords: number;
  totalSyllables: number;
  lexiconHits: number;
  morphologyHits: number;
  ruleHits: number;
  overrideHits: number;
  lexiconCoveragePct: number;
  avgMelismaScore: number;
  rhymeScheme: string; // e.g. "A B A B"
  dominantMeter: string;
  densityWarnings: number;
  overcrowdedLines: number;
  tightLines: number;
  homographCount: number;
  plosiveTotal: number;
  sibilantTotal: number;
  syllableConsistencyCv: number; // coefficient of variation
  estimatedDurationSeconds: number;
}

export interface AnalysisConfig {
  bpm: number;
  beatsPerBar: number;
  barsPerLine: number;
  feel: VocalFeel;
  phonology: PhonologyProfile;
  musicalKey: string;
  styleTags: string;
  vocalPersona: string;
  defaultDeliveryTag: string;
  lineDeliveryTags?: Record<number, string>;
}

export interface LyricAnalysis {
  config: AnalysisConfig;
  lines: AnalyzedLine[];
  summary: AnalysisSummary;
  internalRhymes: InternalRhymeMatch[];
  alliterationRuns: AlliterationRun[];
  homographs: Array<{
    wordId: string;
    lineIndex: number;
    word: string;
    options: HomographOption[];
    selectedIndex: number;
  }>;
}

export interface DemoPreset {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  tags: string[];
  lyrics: string;
  config: Partial<AnalysisConfig>;
}
