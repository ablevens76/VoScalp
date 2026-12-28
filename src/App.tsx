import { useEffect, useMemo, useRef, useState } from 'react';
import { Header, type StudioTab } from './components/Header.tsx';
import { LyricInputPanel } from './components/LyricInputPanel.tsx';
import { MixingBoard } from './components/MixingBoard.tsx';
import { PromptCompilerPanel } from './components/PromptCompilerPanel.tsx';
import { ReferenceTab } from './components/ReferenceTab.tsx';
import { ScansionVisualizer } from './components/ScansionVisualizer.tsx';
import {
  analyzeLyrics,
  compileLrc,
  compilePrompt,
  DEFAULT_ANALYSIS_CONFIG,
  DEMO_PRESETS,
  downloadTextFile,
  LEXICON_SIZE,
} from './phonetics/index.ts';
import type {
  AnalysisConfig,
  DemoPreset,
  WordEditOverride,
} from './phonetics/types.ts';

const INITIAL_PRESET = DEMO_PRESETS[0];

export function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('workbench');
  const [activePresetId, setActivePresetId] = useState<string | null>(INITIAL_PRESET.id);
  const [lyrics, setLyrics] = useState<string>(INITIAL_PRESET.lyrics);
  const [config, setConfig] = useState<AnalysisConfig>({
    ...DEFAULT_ANALYSIS_CONFIG,
    ...INITIAL_PRESET.config,
  });
  const [wordOverrides, setWordOverrides] = useState<Record<string, WordEditOverride>>({});
  const [dockToast, setDockToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showDockToast = (msg: string, ms = 2200) => {
    setDockToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setDockToast(null), ms);
  };

  const analysis = useMemo(
    () => analyzeLyrics(lyrics, config, wordOverrides),
    [lyrics, config, wordOverrides],
  );

  const quickSunoPreview = useMemo(
    () =>
      compilePrompt(analysis, {
        format: 'suno',
        respellMode: 'smart',
        spacingStyle: 'hyphen',
        includeStyleHeader: false,
        includeDeliveryTags: true,
        includeHomographLegend: false,
        includePhoneticNotes: false,
      }),
    [analysis],
  );

  const handleLyricsChange = (nextText: string) => {
    setActivePresetId(null);
    setLyrics(nextText);
  };

  const handleConfigChange = (patch: Partial<AnalysisConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectPreset = (preset: DemoPreset) => {
    setActivePresetId(preset.id);
    setLyrics(preset.lyrics);
    setWordOverrides({});
    setConfig({
      ...DEFAULT_ANALYSIS_CONFIG,
      ...preset.config,
      lineDeliveryTags: { ...(preset.config.lineDeliveryTags ?? {}) },
    });
  };

  const handleUpdateOverride = (wordId: string, patch: Partial<WordEditOverride>) => {
    setWordOverrides((prev) => {
      const merged: WordEditOverride = { ...(prev[wordId] ?? {}), ...patch };
      if (merged.customRespelling === '') {
        delete merged.customRespelling;
      }
      const hasAnyValue =
        merged.customRespelling !== undefined ||
        (merged.customArpabet && merged.customArpabet.length > 0) ||
        merged.homographIndex !== undefined ||
        Boolean(merged.emphasizeStress) ||
        Boolean(merged.pauseUnits) ||
        Boolean(merged.isLocked);
      if (!hasAnyValue) {
        const next = { ...prev };
        delete next[wordId];
        return next;
      }
      return {
        ...prev,
        [wordId]: merged,
      };
    });
  };

  const handleSetLineDeliveryTag = (lineIndex: number, tag: string) => {
    setConfig((prev) => {
      const nextTags = { ...(prev.lineDeliveryTags ?? {}) };
      if (!tag) {
        delete nextTags[lineIndex];
      } else {
        nextTags[lineIndex] = tag;
      }
      return { ...prev, lineDeliveryTags: nextTags };
    });
  };

  const handleResetEdits = () => {
    setWordOverrides({});
    showDockToast('Cleared manual word overrides', 2000);
  };

  const handleQuickCopy = async () => {
    try {
      await navigator.clipboard.writeText(quickSunoPreview);
      showDockToast('Copied Suno prompt');
    } catch {
      showDockToast('Copy blocked — open Prompt Studio');
    }
  };

  const handleQuickLrc = () => {
    downloadTextFile('voscalp-synced.lrc', compileLrc(analysis), 'text/plain;charset=utf-8');
    showDockToast('Exported .lrc');
  };

  const { summary } = analysis;

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        lexiconSize={LEXICON_SIZE}
      />

      {activeTab === 'workbench' && (
        <main className="workspace-grid">
          <LyricInputPanel
            lyrics={lyrics}
            onLyricsChange={handleLyricsChange}
            config={config}
            onConfigChange={handleConfigChange}
            activePresetId={activePresetId}
            onSelectPreset={handleSelectPreset}
            onResetEdits={handleResetEdits}
            hasEdits={Object.keys(wordOverrides).length > 0}
            summary={summary}
          />

          <section className="center-stage" aria-label="Phonetic mixing board">
            {/* Live Telemetry Strip */}
            <div className="telemetry-bar" role="region" aria-label="Live prosody telemetry">
              <div className="kpi-card">
                <span className="kpi-label">Rhyme Scheme</span>
                <span className="kpi-value coral" title={summary.rhymeScheme}>
                  {summary.rhymeScheme}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Dominant Meter</span>
                <span className="kpi-value amber">{summary.dominantMeter}</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Avg Melisma</span>
                <span
                  className={`kpi-value ${summary.avgMelismaScore >= 75 ? 'emerald' : summary.avgMelismaScore >= 52 ? 'amber' : 'coral'}`}
                >
                  {summary.avgMelismaScore}/100
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Pocket Flags</span>
                <span
                  className={`kpi-value ${summary.overcrowdedLines > 0 ? 'coral' : summary.tightLines > 0 ? 'amber' : 'emerald'}`}
                >
                  {summary.densityWarnings === 0
                    ? 'In Pocket'
                    : `${summary.densityWarnings} Warn`}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Homographs</span>
                <span className={`kpi-value ${summary.homographCount > 0 ? 'violet' : ''}`}>
                  {summary.homographCount}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Lexicon Hit</span>
                <span className="kpi-value cyan">{summary.lexiconCoveragePct}%</span>
              </div>
            </div>

            <MixingBoard
              analysis={analysis}
              onUpdateOverride={handleUpdateOverride}
              onSetLineDeliveryTag={handleSetLineDeliveryTag}
            />

            {/* Quick Output Dock */}
            <div className="dock-strip">
              <div className="dock-preview" title="Smart Suno output preview">
                {dockToast
                  ? `✓ ${dockToast}`
                  : quickSunoPreview.replace(/\n+/g, '  ↵  ') || 'Compiled prompt appears here...'}
              </div>
              <div className="action-group">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setActiveTab('scansion')}
                >
                  Stress-Arc &rarr;
                </button>
                <button type="button" className="btn btn-amber" onClick={handleQuickLrc}>
                  .LRC
                </button>
                <button type="button" className="btn btn-primary" onClick={handleQuickCopy}>
                  Copy Suno
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {activeTab === 'scansion' && <ScansionVisualizer analysis={analysis} />}
      {activeTab === 'compiler' && <PromptCompilerPanel analysis={analysis} />}
      {activeTab === 'reference' && <ReferenceTab />}
    </div>
  );
}

export default App;
