class VoiceService {
  private synth: SpeechSynthesis;
  private enabled: boolean = true;
  private audioContext: AudioContext | null = null;
  private volume: number = 1;

  constructor() {
    this.synth = window.speechSynthesis;
    if (typeof AudioContext !== 'undefined') {
      this.audioContext = new AudioContext();
    }
  }

  speak(text: string, priority: boolean = false) {
    if (!this.enabled) return;

    if (priority) {
      this.synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.1;
    utterance.pitch = 1;
    utterance.volume = this.volume;

    this.synth.speak(utterance);
  }

  cancel() {
    this.synth.cancel();
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  isEnabled() {
    return this.enabled;
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  getVolume() {
    return this.volume;
  }

  playErrorSound() {
    if (!this.audioContext) return;

    const ctx = this.audioContext;
    const now = ctx.currentTime;

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(800, now);
    oscillator.frequency.setValueAtTime(400, now + 0.1);
    oscillator.frequency.setValueAtTime(800, now + 0.2);

    gainNode.gain.setValueAtTime(0.5, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

    oscillator.start(now);
    oscillator.stop(now + 0.3);
  }

  speakWithErrorSound(text: string, priority: boolean = true) {
    this.playErrorSound();
    setTimeout(() => {
      this.speak(text, priority);
    }, 350);
  }
}

export const voiceService = new VoiceService();
