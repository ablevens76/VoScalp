import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  compileLrc,
  compilePrompt,
  downloadTextFile,
} from '../phonetics/index.ts';
import type {
  ExportFormat,
  LyricAnalysis,
  RespellMode,
  SpacingStyle,
} from '../phonetics/types.ts';
import { isTtsSupported, speakPreview, stopSpeech } from '../services/tts.ts';

interface PromptCompilerPanelProps {
  analysis: LyricAnalysis;
}

export const PromptCompilerPanel: React.FC<PromptCompilerPanelProps> = ({ analysis }) => {
  const [format, setFormat] = useState<ExportFormat>('suno');
  const [respellMode, setRespellMode] = useState<RespellMode>('smart');
  const [spacingStyle, setSpacingStyle] = useState<SpacingStyle>('hyphen');
  const [includeStyleHeader, setIncludeStyleHeader] = useState(true);
  const [includeDeliveryTags, setIncludeDeliveryTags] = useState(true);
  const [includeHomographLegend, setIncludeHomographLegend] = useState(true);
  const [includePhoneticNotes, setIncludePhoneticNotes] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
      stopSpeech();
    };
  }, []);

  const compiled = useMemo(
    () =>
      compilePrompt(analysis, {
        format,
        respellMode,
        spacingStyle,
        includeStyleHeader,
        includeDeliveryTags,
        includeHomographLegend,
        includePhoneticNotes,
      }),
    [
      analysis,
      format,
      respellMode,
      spacingStyle,
      includeStyleHeader,
      includeDeliveryTags,
      includeHomographLegend,
      includePhoneticNotes,
    ],
  );

  const flashStatus = (text: string, isError = false) => {
    setStatusMsg({ text, isError });
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => setStatusMsg(null), 2800);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(compiled);
      flashStatus('Copied to clipboard');
    } catch {
      flashStatus('Clipboard permission denied — select & copy manually', true);
    }
  };

  const handleDownloadTxt = () => {
    const ext = format === 'ir_json' ? 'json' : 'txt';
    const mime = format === 'ir_json' ? 'application/json' : 'text/plain;charset=utf-8';
    downloadTextFile(`voscalp-${format}.${ext}`, compiled, mime);
    flashStatus(`Downloaded voscalp-${format}.${ext}`);
  };

  const handleDownloadLrc = () => {
    const lrc = compileLrc(analysis);
    downloadTextFile('voscalp-synced.lrc', lrc, 'text/plain;charset=utf-8');
    flashStatus('Downloaded BPM-synced voscalp-synced.lrc');
  };

  const handleDownloadJson = () => {
    const json = compilePrompt(analysis, {
      format: 'ir_json',
      respellMode,
      spacingStyle,
      includeStyleHeader,
      includeDeliveryTags,
      includeHomographLegend,
      includePhoneticNotes,
    });
    downloadTextFile('voscalp-phonetic-ir.json', json, 'application/json');
    flashStatus('Downloaded voscalp-phonetic-ir.json');
  };

  const handleToggleTts = () => {
    if (isSpeaking) {
      stopSpeech();
      setIsSpeaking(false);
      return;
    }
    const ok = speakPreview({
      text: compiled,
      phonology: analysis.config.phonology,
      bpm: analysis.config.bpm,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (reason) => {
        setIsSpeaking(false);
        flashStatus(reason, true);
      },
    });
    if (ok) {
      setIsSpeaking(true);
    }
  };

  return (
    <div className="workspace-full">
      <div className="compiler-layout">
        {/* Controls Column */}
        <aside className="card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', height: 'fit-content' }}>
          <div>
            <h2 className="card-title">Prompt Compiler Settings</h2>
            <p className="card-sub" style={{ marginBottom: 0 }}>
              100% deterministic local compilation — no LLM hallucinations or API keys.
            </p>
          </div>

          <div className="field">
            <label htmlFor="export-format" className="field-label">
              Target Format
            </label>
            <select
              id="export-format"
              className="select"
              value={format}
              onChange={(e) => setFormat(e.target.value as ExportFormat)}
            >
              <option value="suno">Suno Structured Prompt</option>
              <option value="udio">Udio Bracket &amp; Pause Prompt</option>
              <option value="tts">Local TTS / Voiceover + IPA</option>
              <option value="ir_json">Phonetic IR (.json)</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="respell-mode" className="field-label">
              Respelling Strategy
            </label>
            <select
              id="respell-mode"
              className="select"
              value={respellMode}
              onChange={(e) => setRespellMode(e.target.value as RespellMode)}
            >
              <option value="smart">Smart (edited, stressed, rule &amp; homographs)</option>
              <option value="all">Full Phonetic Respelling (all words)</option>
              <option value="original">Original Spelling + Caps Stress Only</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="pause-style" className="field-label">
              Pause / Rhythm Marker
            </label>
            <select
              id="pause-style"
              className="select"
              value={spacingStyle}
              onChange={(e) => setSpacingStyle(e.target.value as SpacingStyle)}
            >
              <option value="hyphen">Hyphens ( - / -- )</option>
              <option value="dot">Ellipsis Pauses ( .. / .... )</option>
              <option value="underscore">Underscores ( _ / __ )</option>
              <option value="comma">Commas ( , / ,, )</option>
            </select>
          </div>

          <hr className="divider" />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={includeStyleHeader}
                onChange={(e) => setIncludeStyleHeader(e.target.checked)}
              />
              Include Tempo / Key / Style header
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={includeDeliveryTags}
                onChange={(e) => setIncludeDeliveryTags(e.target.checked)}
              />
              Include [Belt] / [Whisper] delivery tags
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={includeHomographLegend}
                onChange={(e) => setIncludeHomographLegend(e.target.checked)}
              />
              Append homograph pronunciation cues
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={includePhoneticNotes}
                onChange={(e) => setIncludePhoneticNotes(e.target.checked)}
              />
              Inline IPA / syllable metadata
            </label>
          </div>

          {analysis.homographs.length > 0 && (
            <>
              <hr className="divider" />
              <div>
                <div className="section-heading" style={{ marginBottom: '6px' }}>
                  <span>Homographs Detected</span>
                  <span className="badge badge-violet">{analysis.homographs.length}</span>
                </div>
                <ul className="mini-list">
                  {analysis.homographs.slice(0, 6).map((h) => (
                    <li key={h.wordId} className="mini-item" style={{ padding: '6px 8px', fontSize: '0.7rem' }}>
                      <strong style={{ color: '#c4b5fd' }}>{h.word}</strong>
                      <span className="mono" style={{ color: '#94a3b8' }}>
                        {h.options[h.selectedIndex]?.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </aside>

        {/* Compiled Output Column */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className="toolbar-row">
            <div>
              <h2 className="card-title" style={{ marginBottom: '2px' }}>
                Compiled Vocal Prompt ({format.toUpperCase()})
              </h2>
              <span className="mono" style={{ fontSize: '0.68rem', color: '#8496b0' }}>
                {analysis.summary.lyricLines} lines • {analysis.summary.totalSyllables} syllables •{' '}
                {analysis.config.bpm} BPM • Scheme: {analysis.summary.rhymeScheme}
              </span>
            </div>

            <div className="action-group">
              <button
                type="button"
                className={`btn ${isSpeaking ? 'btn-danger' : ''}`}
                disabled={!isTtsSupported() || format === 'ir_json'}
                onClick={handleToggleTts}
                title={
                  isTtsSupported()
                    ? 'Audition rhythm using your browser Web Speech API'
                    : 'Web Speech API unavailable in this browser'
                }
              >
                {isSpeaking ? 'Stop TTS' : 'Preview TTS'}
              </button>
              <button type="button" className="btn btn-primary" onClick={handleCopy}>
                Copy Output
              </button>
              <button type="button" className="btn" onClick={handleDownloadTxt}>
                Export {format === 'ir_json' ? '.json' : '.txt'}
              </button>
              <button type="button" className="btn btn-amber" onClick={handleDownloadLrc}>
                Export .lrc
              </button>
              <button type="button" className="btn" onClick={handleDownloadJson}>
                Export IR .json
              </button>
            </div>
          </div>

          {statusMsg && (
            <div className={`status-toast ${statusMsg.isError ? 'error' : ''}`} role="status">
              {statusMsg.text}
            </div>
          )}

          <label htmlFor="compiled-output" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
            Compiled output prompt
          </label>
          <textarea
            id="compiled-output"
            readOnly
            className="output-area"
            value={compiled}
            spellCheck={false}
          />
          <p style={{ margin: 0, fontSize: '0.72rem', color: '#8496b0' }}>
            Tip: For Suno/Udio, keep Smart respelling enabled so normal words stay clean while homographs,
            rule-estimated words, and your custom overrides get explicit pronunciation guidance.
          </p>
        </section>
      </div>
    </div>
  );
};
