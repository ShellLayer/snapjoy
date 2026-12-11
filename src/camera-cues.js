// All output is local. Never ask the browser to pick a default speech service:
// on some computers the default voice is backed by an online service.
function localMandarin(synth) {
  try {
    const voices = synth.getVoices().filter(v => v.localService &&
      /^(?:cmn|zh)(?:$|[-_](?:CN|Hans|Hant|TW|SG)(?:$|[-_]))/i.test(v.lang));
    return voices.find(v => /[-_](?:CN|Hans)/i.test(v.lang)) || voices[0];
  } catch { return null; }
}

export class CameraCues {
  constructor(onStatus = () => {}) {
    this.mode = this.status = 'off';
    this.onStatus = onStatus;
    this.nodes = new Set();
    this.voicesChanged = () => {
      this.voice = localMandarin(this.synth);
      this.updateStatus();
    };
  }

  updateStatus() {
    const next = this.mode === 'off' ? 'off' :
      this.mode === 'voice' && this.voice ? 'voice' :
      this.audioUnavailable ? 'unavailable' : this.mode === 'voice' ? 'fallback' : 'tone';
    if (this.status !== next) {
      this.status = next;
      this.onStatus(next);
    }
  }

  setMode(mode) {
    this.stop();
    this.synth?.removeEventListener?.('voiceschanged', this.voicesChanged);
    this.mode = ['tone', 'voice'].includes(mode) ? mode : 'off';
    this.voice = this.synth = null;
    if (this.mode === 'voice' && window.SpeechSynthesisUtterance) {
      this.synth = window.speechSynthesis;
      this.synth?.addEventListener?.('voiceschanged', this.voicesChanged);
      this.voice = localMandarin(this.synth);
    }
    this.updateStatus();
  }

  // Call from a user gesture. Audio must never delay or abort the real shutter.
  prepare() {
    if (this.mode === 'off') return;
    try {
      if (!this.audio || this.audio.state === 'closed') this.audio = new AudioContext();
      this.audioUnavailable = false;
      if (this.audio.state === 'suspended') {
        this.audio.resume().catch(() => {
          this.audioUnavailable = true;
          this.updateStatus();
        });
      }
    } catch { this.audioUnavailable = true; }
    this.updateStatus();
  }

  tone(hz, duration, delay = 0, volume = .09) {
    if (this.mode === 'off' || this.audioUnavailable || !this.audio) return;
    try {
      const ctx = this.audio, t = ctx.currentTime + delay;
      const oscillator = ctx.createOscillator(), gain = ctx.createGain();
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + .007);
      gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.onended = () => { this.nodes.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(t);
      oscillator.stop(t + duration + .01);
      this.nodes.add(oscillator);
    } catch {
      this.audioUnavailable = true;
      this.updateStatus();
    }
  }

  cancelSpeech() {
    if (!this.current) return;
    clearTimeout(this.current.timeout);
    this.current = null;
    try { this.synth.cancel(); } catch {}
  }

  speak(text, action) {
    if (this.mode !== 'voice' || !this.voice) return false;
    this.cancelSpeech();
    const cue = this.current = { action };
    const fallback = () => {
      if (this.current !== cue) return;
      this.cancelSpeech();
      this.voice = null;
      this.updateStatus();
      this.tone(659, .14);
    };
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = this.voice;
      utterance.lang = this.voice.lang;
      utterance.volume = .82;
      utterance.rate = action ? 1.25 : 1.35;
      utterance.onstart = () => clearTimeout(cue.timeout);
      utterance.onend = () => {
        clearTimeout(cue.timeout);
        if (this.current === cue) this.current = null;
      };
      utterance.onerror = fallback;
      // Drop a hung voice before it can read an old number over a later shot.
      cue.timeout = setTimeout(fallback, 850);
      this.synth.speak(utterance);
    } catch { fallback(); }
    return true;
  }

  preview() {
    this.stop();
    this.prepare();
    if (!this.speak('看镜头，笑一笑', true)) {
      this.tone(523, .22);
      this.tone(659, .22, .13);
      this.tone(784, .3, .26);
    }
  }

  prompt(text) {
    if (this.mode === 'off' || !text) return;
    this.speak(text, true);
  }

  tick(n) {
    if (this.mode === 'off' || n < 1 || n > 3) return;
    // Brief action prompts have priority over numbers. Some local engines
    // retain a tail of silence after speaking; numbers must never queue up.
    if (this.current?.action) return;
    if (!this.speak(['', '一', '二', '三'][n], false)) this.tone([0, 784, 659, 523][n], .17);
  }

  shutter() {
    this.cancelSpeech();
    this.tone(988, .12);
    this.tone(1319, .23, .055, .065);
  }

  stop() {
    this.cancelSpeech();
    for (const node of this.nodes) {
      try { node.stop(); } catch {}
    }
    this.nodes.clear();
  }
}
