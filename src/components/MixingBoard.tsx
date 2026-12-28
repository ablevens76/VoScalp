import React from 'react';
import { DELIVERY_TAG_OPTIONS } from '../phonetics/index.ts';
import type { AnalyzedLine, LyricAnalysis, WordEditOverride } from '../phonetics/types.ts';
import { WordCard } from './WordCard.tsx';

interface MixingBoardProps {
  analysis: LyricAnalysis;
  onUpdateOverride: (wordId: string, patch: Partial<WordEditOverride>) => void;
  onSetLineDeliveryTag: (lineIndex: number, tag: string) => void;
}

function getRhymeBadgeClass(line: AnalyzedLine): string {
  switch (line.rhyme.matchType) {
    case 'multi':
      return 'badge-coral';
    case 'exact':
      return 'badge-amber';
    case 'slant':
    case 'consonance':
      return 'badge-violet';
    case 'identical':
      return 'badge-neutral';
    default:
      return 'badge-neutral';
  }
}

function getDensityBadgeClass(status: AnalyzedLine['density']['status']): string {
  switch (status) {
    case 'overcrowded':
      return 'badge-coral';
    case 'tight':
      return 'badge-amber';
    case 'in_pocket':
      return 'badge-emerald';
    case 'sparse':
      return 'badge-cyan';
    default:
      return 'badge-neutral';
  }
}

export const MixingBoard: React.FC<MixingBoardProps> = ({
  analysis,
  onUpdateOverride,
  onSetLineDeliveryTag,
}) => {
  const nonBlankLines = analysis.lines.filter((l) => !l.isBlank);

  if (nonBlankLines.length === 0) {
    return (
      <div className="empty-stage">
        <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true" opacity="0.35">
          <path
            d="M8 38 C16 38, 18 16, 26 16 C34 16, 34 46, 42 46 C48 46, 50 22, 56 28"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
        <p style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#cbd5e1' }}>
          Stage Is Ready
        </p>
        <p style={{ margin: 0, fontSize: '0.82rem', maxWidth: '340px' }}>
          Pick an original demo preset on the left or type lyrics to run real-time offline G2P,
          rhyme detection, meter scansion, and BPM groove checks.
        </p>
      </div>
    );
  }

  return (
    <div className="mixing-scroll">
      {nonBlankLines.map((line) => {
        if (line.isSectionTag) {
          const deliveryVal = analysis.config.lineDeliveryTags?.[line.lineIndex] ?? '';
          return (
            <div key={`sec-${line.lineIndex}`} className="section-banner">
              <span>{line.rawText}</span>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.68rem', color: '#94a3b8' }}>
                Delivery
                <select
                  className="line-delivery-select"
                  aria-label={`Vocal delivery tag for ${line.rawText}`}
                  value={deliveryVal}
                  onChange={(e) => onSetLineDeliveryTag(line.lineIndex, e.target.value)}
                >
                  {DELIVERY_TAG_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          );
        }

        const deliveryVal = analysis.config.lineDeliveryTags?.[line.lineIndex] ?? '';
        const blockClass = [
          'line-block',
          line.density.status === 'overcrowded' ? 'overcrowded' : '',
          line.density.status === 'tight' ? 'tight' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <article key={`ln-${line.lineIndex}`} className={blockClass} aria-label={`Line ${line.lyricLineIndex + 1}: ${line.rawText}`}>
            <div className="line-header">
              <div className="line-meta-left">
                <span className="line-num">L{line.lyricLineIndex + 1}</span>
                <span
                  className={`badge ${getRhymeBadgeClass(line)}`}
                  title={`Rhyme group ${line.rhyme.schemeLetter} (${line.rhyme.matchType})`}
                >
                  RHYME {line.rhyme.schemeLetter}
                  {line.rhyme.matchType === 'multi'
                    ? ' • MULTI'
                    : line.rhyme.matchType === 'slant'
                      ? ' • SLANT'
                      : line.rhyme.matchType === 'consonance'
                        ? ' • CONS'
                        : line.rhyme.matchType === 'identical'
                          ? ' • SAME'
                          : ''}
                </span>
                <span className="badge badge-cyan" title={`Syllables: ${line.syllableCount}`}>
                  {line.syllableCount} SYL
                </span>
                <span
                  className="badge badge-neutral"
                  title={`Scansion marks: ${line.meter.scansionMarks}`}
                >
                  {line.meter.fullLabel}
                </span>
                <span
                  className={`badge ${getDensityBadgeClass(line.density.status)}`}
                  title={`${line.density.syllablesPerSecond} syl/s across ${line.density.secondsAvailable}s (${line.density.syllablesPerBeat} syl/beat)`}
                >
                  {line.density.syllablesPerSecond} syl/s
                </span>
              </div>

              <div className="line-meta-right">
                <span
                  className={`badge ${line.melismaScore >= 75 ? 'badge-emerald' : line.melismaScore >= 52 ? 'badge-amber' : 'badge-coral'}`}
                  title="Average vowel openness & sustain friendliness"
                >
                  {line.beltSuitability} ({line.melismaScore})
                </span>
                <select
                  className="line-delivery-select"
                  aria-label={`Vocal delivery tag for line ${line.lyricLineIndex + 1}`}
                  value={deliveryVal}
                  onChange={(e) => onSetLineDeliveryTag(line.lineIndex, e.target.value)}
                >
                  {DELIVERY_TAG_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.value}>
                      {opt.label === 'None' ? 'Tag…' : opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Line IPA & scansion ribbon */}
            <div className="line-ipa-strip">
              <span style={{ color: '#38bdf8' }}>/{line.ipa}/</span>
              <span style={{ color: '#fbbf24' }} title="Stress pattern (˘ unstressed, / primary, \ secondary)">
                {line.meter.scansionMarks}
              </span>
              {line.assonanceChains.length > 0 && (
                <span style={{ color: '#c4b5fd' }}>
                  Assonance: {line.assonanceChains.slice(0, 2).map((a) => `/${a.ipa}/×${a.count}`).join(', ')}
                </span>
              )}
              {(line.plosiveCount > 0 || line.sibilantCount > 0) && (
                <span style={{ color: '#94a3b8' }}>
                  Plosives: {line.plosiveCount} • Sibilants: {line.sibilantCount}
                </span>
              )}
            </div>

            {line.density.warning && (
              <div
                className={`density-warning ${
                  line.density.status === 'tight'
                    ? 'tight'
                    : line.density.status === 'sparse'
                      ? 'sparse'
                      : ''
                }`}
                role="status"
              >
                {line.density.warning}
              </div>
            )}

            <div className="word-grid">
              {line.words.map((word) => (
                <WordCard key={word.id} word={word} onUpdateOverride={onUpdateOverride} />
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
};
