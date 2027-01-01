export type ReadingState = 'idle' | 'loading' | 'playing' | 'unavailable';

/** Only called by the read button. Never let the browser select a default voice. */
export function readLocally(text: string, ar: boolean, update: (state: ReadingState) => void) {
  const synth = window.speechSynthesis;
  const language = ar ? 'ar' : 'en';
  let speech: SpeechSynthesisUtterance | undefined;
  let timer: number | undefined;
  let done = false;

  function stopWaiting() {
    if (timer === undefined) return;
    window.clearTimeout(timer);
    synth.removeEventListener('voiceschanged', tryVoice);
    timer = undefined;
  }

  function finish(state: ReadingState) {
    if (done) return;
    done = true;
    stopWaiting();
    update(state);
  }

  function tryVoice() {
    if (done || speech) return;
    try {
      const voices = synth
        .getVoices()
        .filter(
          (voice) => voice.localService === true && voice.lang.toLowerCase().split(/[-_]/)[0] === language,
        );
      const voice = voices.find((v) => v.default) ?? voices[0];
      if (!voice) return;
      stopWaiting();
      speech = new window.SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      speech.onend = () => finish('idle');
      speech.onerror = () => finish('unavailable');
      update('playing');
      synth.speak(speech);
    } catch {
      finish('unavailable');
    }
  }

  if (synth && window.SpeechSynthesisUtterance) {
    // Some browsers first populate the voice list after getVoices() returns.
    tryVoice();
    if (!speech && !done && typeof synth.addEventListener === 'function') {
      update('loading');
      synth.addEventListener('voiceschanged', tryVoice);
      timer = window.setTimeout(() => finish('unavailable'), 1600);
    } else if (!speech) finish('unavailable');
  } else {
    finish('unavailable');
  }

  return () => {
    if (done) return;
    done = true;
    stopWaiting();
    if (speech) synth.cancel();
  };
}
