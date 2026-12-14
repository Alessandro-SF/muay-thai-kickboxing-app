import { AUDIO_CLIPS } from '../data/audioManifest';

/** Preferred natural-sounding English voices, best first (names vary by OS/browser). */
const PREFERRED_VOICES = [
  /natural/i,
  /neural/i,
  /Google US English/i,
  /Google UK English Male/i,
  /Samantha/i,
  /Aaron|Nicky|Evan|Zoe/i,
  /Microsoft (Aria|Jenny|Guy|Davis|Andrew|Brian)/i,
  /Daniel/i,
  /Alex/i,
];

export function rankVoices(voices) {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const score = (v) => {
    const idx = PREFERRED_VOICES.findIndex((re) => re.test(v.name));
    let s = idx === -1 ? 100 : idx;
    if (/en[-_]US/i.test(v.lang)) s -= 0.5;
    if (v.localService === false) s -= 0.2; // cloud voices tend to sound better
    return s;
  };
  return [...english].sort((a, b) => score(a) - score(b));
}

/**
 * Voice coach: speaks one instruction at a time.
 *
 * - Uses a prerecorded clip when one is registered in data/audioManifest.js,
 *   otherwise the browser's speech synthesis (no paid APIs).
 * - speak() always cancels whatever is playing first, so nothing overlaps and
 *   nothing stays queued. onEnd fires once when THIS utterance finishes or fails;
 *   events from cancelled utterances are ignored (token check).
 * - Must be unlocked from a user gesture (mobile autoplay rules) via unlock().
 */
export class VoiceCoach {
  constructor() {
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    this.muted = false;
    this.rate = 1.05;
    this.volume = 1;
    this.voiceURI = '';
    this.clip = null;
    this.ctx = null;
    this.sounds = true;
    this.token = 0;
    this.live = []; // keep utterances referenced (Chrome may GC them and drop `end`)
    this.lastSource = null;
  }

  get speechSupported() {
    return !!this.synth && typeof window.SpeechSynthesisUtterance !== 'undefined';
  }

  configure({ rate, volume, voiceURI, sounds } = {}) {
    if (rate) this.rate = rate;
    if (volume !== undefined) this.volume = Math.min(1, Math.max(0, volume));
    if (voiceURI !== undefined) this.voiceURI = voiceURI;
    if (sounds !== undefined) this.sounds = sounds;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) this.ctx = new Ctx();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    } catch {
      this.ctx = null;
    }
    if (this.speechSupported) {
      try {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        this.synth.speak(u);
      } catch {
        /* ignore */
      }
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.stop();
  }

  /** Stop and discard everything (pause, end, skip). */
  stop() {
    this.token++;
    if (this.synth) {
      try {
        this.synth.cancel();
      } catch {
        /* ignore */
      }
    }
    if (this.clip) {
      this.clip.pause();
      this.clip = null;
    }
    this.live = [];
  }

  pickVoice() {
    if (!this.synth) return null;
    const voices = this.synth.getVoices() || [];
    if (this.voiceURI) {
      const chosen = voices.find((v) => v.voiceURI === this.voiceURI);
      if (chosen) return chosen;
    }
    return rankVoices(voices)[0] ?? null;
  }

  /**
   * Speak text. Returns false if nothing will be spoken (muted / unsupported),
   * in which case onEnd is NOT called and the host should time it virtually.
   */
  speak(text, { onEnd } = {}) {
    if (this.muted || !text) return false;
    this.stop();
    const token = this.token;
    let done = false;
    const finish = () => {
      if (done || token !== this.token) return;
      done = true;
      onEnd?.();
    };
    const clipSrc = AUDIO_CLIPS[text];
    if (clipSrc) {
      const audio = new Audio(clipSrc);
      audio.volume = this.volume;
      audio.onended = finish;
      this.clip = audio;
      this.lastSource = 'clip';
      audio.play().catch(() => {
        if (token === this.token) this.speakSynth(text, token, finish) || finish();
      });
      return true;
    }
    return this.speakSynth(text, token, finish);
  }

  speakSynth(text, token, finish) {
    if (!this.speechSupported) return false;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = this.rate;
      u.volume = this.volume;
      u.lang = 'en-US';
      const voice = this.pickVoice();
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      }
      u.onend = finish;
      u.onerror = finish;
      this.live.push(u);
      // Chrome sometimes leaves the engine paused after a cancel.
      if (this.synth.paused) this.synth.resume();
      this.synth.speak(u);
      this.lastSource = 'tts';
      return token === this.token;
    } catch {
      return false;
    }
  }

  /** Synthesized boxing-bell style tone (Web Audio, not a recording). */
  bell(kind = 'start') {
    if (this.muted || !this.sounds || !this.ctx) return;
    const strikes = kind === 'start' ? 1 : 3;
    for (let i = 0; i < strikes; i++) this.tone({ freq: 830, duration: 1.2, delay: i * 0.28, type: 'triangle', gain: 0.35, harmonic: 2.76 });
  }

  beep(count = 1) {
    if (this.muted || !this.sounds || !this.ctx) return;
    this.tone({ freq: count === 1 ? 1320 : 880, duration: 0.18, type: 'sine', gain: 0.25 });
  }

  tone({ freq, duration, delay = 0, type = 'sine', gain = 0.3, harmonic }) {
    try {
      const ctx = this.ctx;
      const start = ctx.currentTime + delay;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, start);
      out.gain.exponentialRampToValueAtTime(gain * this.volume + 0.0001, start + 0.01);
      out.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      out.connect(ctx.destination);
      const freqs = harmonic ? [freq, freq * harmonic] : [freq];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(f, start);
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 1 : 0.35;
        osc.connect(g).connect(out);
        osc.start(start);
        osc.stop(start + duration + 0.05);
      });
    } catch {
      /* ignore */
    }
  }
}

export function listVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return rankVoices(window.speechSynthesis.getVoices());
}
