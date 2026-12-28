// The voice in the room, so you never have to look at the phone.
// It finishes its sentences. Small talk is dropped if it is already speaking, `wait` is for things you
// need to hear next, and `urgent` interrupts: only for a change of plan that you asked for.
export class Coach {
  constructor(band) { this.band = band; this.on = true; this.synth = globalThis.speechSynthesis; this.longest = 12000; }
  /** iPhones only talk if the first word was spoken from a tap. */
  unlock() { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth?.speak(u); } catch { /* silent coach */ } }
  say(text, { urgent = false, wait = false } = {}) {
    if (!this.on || !this.synth || !text) return;
    if (urgent) this.hush();
    if (this.now) { if (wait) this.next = text; return; }
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en';
      u.rate = 1.08;
      const done = () => { // some browsers never report the end, so there is a time limit as well
        if (this.now !== u) return;
        clearTimeout(this.timer);
        this.now = null;
        const next = this.next;
        this.next = null;
        if (next) this.say(next); else this.quiet(false);
      };
      u.onend = u.onerror = done;
      this.now = u; // holding on to it also stops browsers binning it halfway through
      this.timer = setTimeout(done, this.longest);
      this.quiet(true);
      this.synth.speak(u);
    } catch { this.hush(); }
  }
  quiet(on) { if (this.low !== on) { this.low = on; this.band?.duck(on); } }
  hush() {
    clearTimeout(this.timer);
    this.now = this.next = null;
    try { this.synth?.cancel(); } catch { /* fine */ }
    this.quiet(false);
  }
}
