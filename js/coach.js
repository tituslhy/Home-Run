// The voice in the room, so you never have to look at the phone.
export class Coach {
  constructor(band) { this.band = band; this.on = true; this.synth = globalThis.speechSynthesis; }
  /** iPhones only talk if the first word was spoken from a tap. */
  unlock() { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth?.speak(u); } catch { /* silent coach */ } }
  say(text, { urgent = false } = {}) {
    if (!this.on || !this.synth || !text) return;
    try {
      if (urgent) this.synth.cancel();
      else if (this.synth.speaking && this.synth.pending) return; // never build a queue of old news
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en';
      u.rate = 1.08;
      u.onstart = () => this.band?.duck(true);
      u.onend = u.onerror = () => this.band?.duck(false);
      this.synth.speak(u);
    } catch { /* silent coach */ }
  }
  hush() { try { this.synth?.cancel(); } catch { /* fine */ } this.band?.duck(false); }
}
