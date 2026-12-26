async function speech(auth) {
  const base = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '/api-proxy' : 'https://gubbu-api.westleylabs.com');
  const headers = await auth?.headers();
  const response = await fetch(base + '/speech-token', { method: 'POST', headers });
  if (!response.ok) throw new Error('Azure Speech is unavailable. Please type your message.');
  const { region, token } = await response.json();
  const sdk = await import('microsoft-cognitiveservices-speech-sdk');
  const config = sdk.SpeechConfig.fromAuthorizationToken(token, region);
  config.speechRecognitionLanguage = 'en-US';
  config.speechSynthesisVoiceName = 'en-US-JennyNeural';
  return { sdk, config };
}

export function listen(auth, onText, interim, done, error) {
  let recognizer;
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    recognizer?.close();
    done();
  }
  function fail() {
    if (!stopped) error('Azure Speech could not start. Check microphone access or type a message.');
    stop();
  }
  speech(auth).then(({ sdk, config }) => {
    if (stopped) return;
    recognizer = new sdk.SpeechRecognizer(config, sdk.AudioConfig.fromDefaultMicrophoneInput());
    recognizer.recognizing = (_, event) => { if (!stopped) interim(event.result.text); };
    recognizer.recognizeOnceAsync(result => {
      if (stopped) return;
      if (result.reason === sdk.ResultReason.Canceled) return fail();
      stop();
      if (result.text) onText(result.text);
    }, fail);
  }).catch(fail);
  return { stop, abort: stop };
}

export function speak(auth, text, done, error) {
  let player, synth;
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    player?.pause();
    player?.close();
    synth?.close();
  }
  function fail() {
    if (!stopped) error('Azure Speech could not read this reply aloud.');
    stop();
  }
  speech(auth).then(({ sdk, config }) => {
    if (stopped) return;
    player = new sdk.SpeakerAudioDestination();
    player.onAudioEnd = () => {
      if (!stopped) { stop(); done(); }
    };
    synth = new sdk.SpeechSynthesizer(config, sdk.AudioConfig.fromSpeakerOutput(player));
    synth.speakTextAsync(text, result => {
      if (result.reason === sdk.ResultReason.Canceled) fail();
    }, fail);
  }).catch(fail);
  return stop;
}
