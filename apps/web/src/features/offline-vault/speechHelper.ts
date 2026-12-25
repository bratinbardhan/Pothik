export interface SpeechSynthesisLike {
  cancel: () => void;
  speak: (utterance: SpeechSynthesisUtterance) => void;
}

export interface SpeechRuntimeDeps {
  speechSynthesis?: SpeechSynthesisLike | null;
  UtteranceCtor?: (new (text?: string) => SpeechSynthesisUtterance) | null;
}

export interface SpeechResult {
  readonly spoken: boolean;
  readonly reason: "ok" | "trail_mode" | "unsupported" | "error";
  readonly message: string;
}

export interface SpeakPhraseOptions {
  trailMode?: boolean;
  deps?: SpeechRuntimeDeps;
}

function resolveSpeechSynthesis(
  deps?: SpeechRuntimeDeps
): SpeechSynthesisLike | null {
  if (deps && "speechSynthesis" in deps) {
    return deps.speechSynthesis ?? null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    return window.speechSynthesis;
  }
  return null;
}

function resolveUtteranceCtor(
  deps?: SpeechRuntimeDeps
): (new (text?: string) => SpeechSynthesisUtterance) | null {
  if (deps && "UtteranceCtor" in deps) {
    return deps.UtteranceCtor ?? null;
  }
  if (typeof SpeechSynthesisUtterance !== "undefined") {
    return SpeechSynthesisUtterance;
  }
  return null;
}

export function isSpeechPlaybackSupported(deps?: SpeechRuntimeDeps): boolean {
  const synth = resolveSpeechSynthesis(deps);
  const UtteranceCtor = resolveUtteranceCtor(deps);
  return Boolean(
    synth &&
      typeof synth.speak === "function" &&
      typeof UtteranceCtor === "function"
  );
}

export function speakPhrase(
  text: string,
  locale: string,
  options?: SpeakPhraseOptions
): SpeechResult {
  if (options?.trailMode) {
    return {
      spoken: false,
      reason: "trail_mode",
      message:
        "Voice playback pauses in Battery-Saver Trail Mode. Use the large phonetic card instead.",
    };
  }

  const synth = resolveSpeechSynthesis(options?.deps);
  const UtteranceCtor = resolveUtteranceCtor(options?.deps);

  if (
    !synth ||
    typeof synth.speak !== "function" ||
    typeof UtteranceCtor !== "function"
  ) {
    return {
      spoken: false,
      reason: "unsupported",
      message:
        "Voice playback is unavailable on this device. Show the phonetic card directly.",
    };
  }

  const cleanText = text.trim();
  if (cleanText.length === 0) {
    return {
      spoken: false,
      reason: "error",
      message: "Nothing to read aloud for this phrase.",
    };
  }

  try {
    if (typeof synth.cancel === "function") {
      synth.cancel();
    }
    const utterance = new UtteranceCtor(cleanText);
    utterance.lang = locale;
    utterance.rate = 0.92;
    synth.speak(utterance);
    return {
      spoken: true,
      reason: "ok",
      message: "Playing pronunciation",
    };
  } catch {
    return {
      spoken: false,
      reason: "error",
      message:
        "Unable to play pronunciation right now. Show the phonetic card directly.",
    };
  }
}

export function stopSpeechPlayback(deps?: SpeechRuntimeDeps): void {
  const synth = resolveSpeechSynthesis(deps);
  if (!synth || typeof synth.cancel !== "function") {
    return;
  }
  try {
    synth.cancel();
  } catch {
    // Ignore restricted WebView audio teardown errors.
  }
}
