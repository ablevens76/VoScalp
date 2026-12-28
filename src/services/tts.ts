import type { PhonologyProfile } from '../phonetics/types.ts';

export interface SpeakOptions {
  text: string;
  phonology: PhonologyProfile;
  bpm?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (reason: string) => void;
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/**
 * Clean wrapper around the browser Web Speech API for zero-cost offline rhythm checks.
 * Uses proper utterance lifecycle events instead of blind setTimeout guesses.
 */
export function speakPreview(options: SpeakOptions): boolean {
  if (!isTtsSupported()) {
    options.onError?.('Web Speech API is not supported in this browser.');
    return false;
  }

  const trimmed = options.text.trim();
  if (!trimmed) {
    options.onEnd?.();
    return false;
  }

  window.speechSynthesis.cancel();

  // Strip bracketed direction headers and comment lines so TTS reads only the lyric flow.
  const speakable = trimmed
    .split('\n')
    .filter((line) => !line.trim().startsWith('#') && !line.trim().startsWith('//'))
    .map((line) => line.replace(/\[[^\]]+\]/gu, '').replace(/\/\/.*$/u, '').trim())
    .filter(Boolean)
    .join('. ');

  if (!speakable) {
    options.onEnd?.();
    return false;
  }

  const utterance = new SpeechSynthesisUtterance(speakable);
  // Gently adapt speech rate to tempo while keeping intelligibility high (0.75–1.35x).
  const bpm = options.bpm ?? 100;
  utterance.rate = Math.max(0.75, Math.min(1.35, 0.72 + (bpm - 60) / 190));
  utterance.pitch = 1.0;

  const voices = window.speechSynthesis.getVoices();
  const preferredLang = options.phonology === 'non_rhotic' ? 'en-GB' : 'en-US';
  const match =
    voices.find((v) => v.lang.toLowerCase().startsWith(preferredLang.toLowerCase())) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en'));

  if (match) {
    utterance.voice = match;
  }

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = (event) => {
    if (event.error === 'canceled' || event.error === 'interrupted') {
      options.onEnd?.();
      return;
    }
    options.onError?.(`Speech synthesis error: ${event.error}`);
  };

  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeech(): void {
  if (isTtsSupported()) {
    window.speechSynthesis.cancel();
  }
}
