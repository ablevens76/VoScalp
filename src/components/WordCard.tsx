import React from 'react';
import type { AnalyzedWord, WordEditOverride } from '../phonetics/types.ts';

interface WordCardProps {
  word: AnalyzedWord;
  onUpdateOverride: (wordId: string, patch: Partial<WordEditOverride>) => void;
}

function getMelismaColor(score: number): string {
  if (score >= 75) return '#34d399';
  if (score >= 52) return '#f59e0b';
  return '#fb7185';
}

export const WordCard: React.FC<WordCardProps> = ({ word, onUpdateOverride }) => {
  const inputId = `respell-${word.id}`;
  const homographId = `homo-${word.id}`;

  return (
    <div
      className={[
        'word-card',
        word.isLocked ? 'locked' : '',
        word.isHomograph ? 'homograph' : '',
        word.emphasizeStress ? 'stressed' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Header: Original token + Lock toggle */}
      <div className="word-top">
        <span className="word-raw" title={word.raw}>
          {word.raw}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
          {word.internalRhymeGroup && (
            <span
              className="badge badge-violet"
              style={{ fontSize: '0.56rem', padding: '0 4px' }}
              title="Internal rhyme group"
            >
              {word.internalRhymeGroup}
            </span>
          )}
          {word.alliterationGroup !== undefined && (
            <span
              className="badge badge-cyan"
              style={{ fontSize: '0.56rem', padding: '0 4px' }}
              title={`Alliteration on /${word.onsetConsonant?.toLowerCase() ?? ''}/`}
            >
              A{word.alliterationGroup}
            </span>
          )}
          <button
            type="button"
            className={`icon-btn ${word.isLocked ? 'locked' : ''}`}
            aria-label={word.isLocked ? `Unlock ${word.raw}` : `Lock ${word.raw}`}
            aria-pressed={word.isLocked}
            title={word.isLocked ? 'Locked (click to unlock)' : 'Lock word edit'}
            onClick={() => onUpdateOverride(word.id, { isLocked: !word.isLocked })}
          >
            {word.isLocked ? '🔒' : '🔓'}
          </button>
        </div>
      </div>

      {/* Editable phonetic respelling */}
      <div>
        <label htmlFor={inputId} className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
          Phonetic respelling for {word.raw}
        </label>
        <input
          id={inputId}
          type="text"
          className={`word-respell-input ${word.emphasizeStress ? 'stressed' : ''}`}
          value={word.respelling}
          disabled={word.isLocked}
          spellCheck={false}
          aria-label={`Phonetic respelling for ${word.raw}`}
          onChange={(e) => onUpdateOverride(word.id, { customRespelling: e.target.value })}
        />
      </div>

      {/* IPA & ARPAbet readouts */}
      <div className="word-phon-readout">
        <span className="word-ipa" title={`IPA: /${word.ipa}/`}>
          /{word.ipa}/
        </span>
        <span className="word-arpa" title={`ARPAbet: ${word.arpabetString}`}>
          {word.arpabetString}
        </span>
      </div>

      {/* Syllable stress chips */}
      <div className="syllable-chips" aria-label="Syllable stress markers">
        {word.syllables.map((syl, idx) => {
          const st = word.prosodicStress[idx] ?? syl.stress;
          return (
            <span
              key={`${word.id}-s-${idx}`}
              className={`syl-chip s${st}`}
              title={`Syllable ${idx + 1}: ${syl.arpabet} • stress=${st} • openness=${Math.round(syl.openness * 100)}%`}
            >
              {st === 1 ? 'ˈ' : st === 2 ? 'ˌ' : ''}
              {syl.ipa.replace(/^[ˈˌ]/u, '')}
            </span>
          );
        })}
      </div>

      {/* Homograph sense picker */}
      {word.isHomograph && word.homographOptions && (
        <div>
          <label
            htmlFor={homographId}
            style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}
          >
            Select pronunciation sense for homograph {word.raw}
          </label>
          <select
            id={homographId}
            className="homograph-select"
            value={word.selectedHomographIndex}
            disabled={word.isLocked}
            onChange={(e) =>
              onUpdateOverride(word.id, {
                homographIndex: Number(e.target.value),
                customRespelling: undefined,
              })
            }
          >
            {word.homographOptions.map((opt, idx) => (
              <option key={opt.label} value={idx}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Melisma / Open-vowel bar */}
      <div className="melisma-meter" title={`Melisma score: ${word.melismaScore}/100 (${word.beltSuitability})`}>
        <div
          className="melisma-fill"
          style={{
            width: `${word.melismaScore}%`,
            background: getMelismaColor(word.melismaScore),
          }}
        />
      </div>

      <div className="word-tags">
        <span className={`source-tag ${word.source}`} title={`Pronunciation source: ${word.source}`}>
          {word.source}
        </span>
        <span className="tabular" title={`Melisma-friendliness: ${word.beltSuitability}`}>
          MEL {word.melismaScore}
        </span>
      </div>

      {/* Stress & pause controls */}
      <div className="word-footer">
        <button
          type="button"
          className={`stress-toggle ${word.emphasizeStress ? 'active' : ''}`}
          aria-pressed={word.emphasizeStress}
          disabled={word.isLocked}
          onClick={() =>
            onUpdateOverride(word.id, { emphasizeStress: !word.emphasizeStress })
          }
        >
          STRESS
        </button>

        <div className="pause-group" role="group" aria-label={`Trailing pause units for ${word.raw}`}>
          {[1, 2, 3].map((unit) => {
            const active = unit <= word.pauseUnits;
            return (
              <button
                key={unit}
                type="button"
                className={`pause-btn ${active ? 'active' : ''}`}
                disabled={word.isLocked}
                aria-label={`Set ${unit} pause beat${unit > 1 ? 's' : ''} after ${word.raw}`}
                aria-pressed={active}
                title={`${unit} pause mark${unit > 1 ? 's' : ''}`}
                onClick={() =>
                  onUpdateOverride(word.id, {
                    pauseUnits: word.pauseUnits === unit ? 0 : unit,
                  })
                }
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
