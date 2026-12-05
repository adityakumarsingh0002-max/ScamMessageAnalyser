/**
 * Browser SpeechSynthesis helper for reading the Scam Shield AI safety summary
 * aloud in English (en-IN), Hindi (hi-IN), or Kannada (kn-IN) without external libraries.
 */

export const SUPPORTED_LANGUAGES = [
  {
    id: 'en',
    label: 'English',
    displayName: 'English',
    speechLang: 'en-IN',
  },
  {
    id: 'hi',
    label: 'हिंदी (Hindi)',
    displayName: 'Hindi',
    speechLang: 'hi-IN',
  },
  {
    id: 'kn',
    label: 'ಕನ್ನಡ (Kannada)',
    displayName: 'Kannada',
    speechLang: 'kn-IN',
  },
];

const PREFERRED_VOICE_PATTERNS = [
  'natural',
  'neural',
  'google',
  'microsoft aria',
  'microsoft jenny',
  'microsoft neerja',
  'microsoft prabhat',
  'microsoft swara',
  'microsoft madhur',
  'microsoft sapna',
  'microsoft gagan',
  'microsoft heera',
  'microsoft ravi',
  'microsoft hemant',
  'microsoft kalpana',
  'samantha',
  'daniel',
];

export function getLanguageConfig(languageId) {
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.id === languageId) ||
    SUPPORTED_LANGUAGES[0]
  );
}

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function pickPreferredFromPool(pool) {
  for (const pattern of PREFERRED_VOICE_PATTERNS) {
    const match = pool.find((voice) =>
      (voice.name || '').toLowerCase().includes(pattern)
    );
    if (match) return match;
  }
  return pool.find((voice) => voice.default) || pool[0] || null;
}

/**
 * Picks a suitable browser voice for the selected language.
 * Returns null if no voice for Hindi or Kannada is installed on the device.
 */
export function selectVoiceForLanguage(voices = [], languageId = 'en') {
  if (!Array.isArray(voices) || voices.length === 0) {
    return null;
  }

  if (languageId === 'hi') {
    const exactHiIn = voices.filter(
      (v) => (v.lang || '').toLowerCase() === 'hi-in'
    );
    const anyHi = voices.filter((v) =>
      (v.lang || '').toLowerCase().startsWith('hi')
    );
    return pickPreferredFromPool(exactHiIn.length > 0 ? exactHiIn : anyHi);
  }

  if (languageId === 'kn') {
    const exactKnIn = voices.filter(
      (v) => (v.lang || '').toLowerCase() === 'kn-in'
    );
    const anyKn = voices.filter((v) =>
      (v.lang || '').toLowerCase().startsWith('kn')
    );
    return pickPreferredFromPool(exactKnIn.length > 0 ? exactKnIn : anyKn);
  }

  // English (prefer en-IN first, then any clear English voice)
  const exactEnIn = voices.filter(
    (v) => (v.lang || '').toLowerCase() === 'en-in'
  );
  if (exactEnIn.length > 0) {
    return pickPreferredFromPool(exactEnIn);
  }

  const anyEn = voices.filter((v) =>
    (v.lang || '').toLowerCase().startsWith('en')
  );
  return pickPreferredFromPool(anyEn);
}

function waitForVoices(synth, timeoutMs = 450) {
  const existing = synth.getVoices();
  if (existing.length > 0) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', finish);
      resolve(synth.getVoices());
    };

    synth.addEventListener?.('voiceschanged', finish);
    setTimeout(finish, timeoutMs);
  });
}

/**
 * Builds the calm safety summary to read aloud in the selected language.
 * Intentionally excludes the raw suspicious SMS text by default.
 */
export function buildAudioSummaryText({
  language = 'en',
  riskLabel = '',
  immediateSummary = '',
  explanation = '',
  verifyGuidance = '',
  safeActions = [],
}) {
  if (language === 'hi' || language === 'kn') {
    const parts = [];
    if (immediateSummary) parts.push(immediateSummary);
    if (explanation) parts.push(explanation);
    if (Array.isArray(safeActions) && safeActions.length > 0) {
      parts.push(...safeActions.slice(0, 2));
    }
    return parts.join(' ').replace(/\s{2,}/g, ' ').trim();
  }

  const parts = ['Here is your Scam Shield AI safety summary.'];
  if (riskLabel) {
    parts.push(`Estimated risk category: ${riskLabel}.`);
  }
  if (immediateSummary) {
    parts.push(immediateSummary);
  }
  if (explanation) {
    parts.push(explanation);
  }
  if (verifyGuidance) {
    parts.push(`How to verify safely: ${verifyGuidance}`);
  }
  if (Array.isArray(safeActions) && safeActions.length > 0) {
    parts.push(`Recommended steps: ${safeActions.slice(0, 2).join(' ')}`);
  }

  return parts.join(' ').replace(/\s{2,}/g, ' ').trim();
}

export function stopSpeaking() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancel errors
  }
}

export async function speakText(
  text,
  languageId = 'en',
  { onStart, onEnd, onError } = {}
) {
  if (!isSpeechSupported()) {
    onError?.(
      'Audio playback is not available in this browser. You can still read the safety summary above.'
    );
    return;
  }

  const langConfig = getLanguageConfig(languageId);

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const voices = await waitForVoices(synth);
    const chosenVoice = selectVoiceForLanguage(voices, languageId);

    // For Hindi and Kannada, verify a matching voice is actually available on the device
    if ((languageId === 'hi' || languageId === 'kn') && !chosenVoice) {
      onError?.(
        `${langConfig.displayName} (${langConfig.speechLang}) speech voice is not available on this device or browser. You can still read the translated safety summary above.`
      );
      return;
    }

    // If voices loaded and no English voice exists at all, show a friendly message
    if (languageId === 'en' && voices.length > 0 && !chosenVoice) {
      onError?.(
        'English speech voice is not available on this device or browser. You can still read the safety summary above.'
      );
      return;
    }

    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = chosenVoice?.lang || langConfig.speechLang;
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }

    utterance.rate = 0.95;
    utterance.pitch = 1;

    utterance.onstart = () => {
      onStart?.();
    };

    utterance.onend = () => {
      onEnd?.();
    };

    utterance.onerror = (event) => {
      const errType = event?.error || '';
      if (errType === 'canceled' || errType === 'interrupted') {
        onEnd?.();
        return;
      }
      onError?.(
        `Could not play ${langConfig.displayName} audio on this device. Please read the safety summary above.`
      );
    };

    synth.speak(utterance);
  } catch {
    onError?.(
      'Audio playback is not available in this browser. You can still read the safety summary above.'
    );
  }
}
