class AudioFeedbackService {
  private audioContext: AudioContext | null = null;
  private enabled: boolean = true;
  private volume: number = 1;

  constructor() {
    if (typeof AudioContext !== 'undefined') {
      this.audioContext = new AudioContext();
    }
  }

  private async resumeContext() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  async playSuccessChime() {
    if (!this.enabled || !this.audioContext) return;

    await this.resumeContext();
    const ctx = this.audioContext;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99];

    notes.forEach((freq, index) => {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(freq, now + (index * 0.1));

      gainNode.gain.setValueAtTime(0.3 * this.volume, now + (index * 0.1));
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + (index * 0.1) + 0.2);

      oscillator.start(now + (index * 0.1));
      oscillator.stop(now + (index * 0.1) + 0.2);
    });
  }

  async playErrorAlert() {
    if (!this.enabled || !this.audioContext) return;

    await this.resumeContext();
    const ctx = this.audioContext;
    const now = ctx.currentTime;

    const oscillator1 = ctx.createOscillator();
    const oscillator2 = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator1.connect(gainNode);
    oscillator2.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator1.type = 'sawtooth';
    oscillator2.type = 'square';

    oscillator1.frequency.setValueAtTime(400, now);
    oscillator1.frequency.setValueAtTime(200, now + 0.1);

    oscillator2.frequency.setValueAtTime(800, now);
    oscillator2.frequency.setValueAtTime(400, now + 0.1);

    gainNode.gain.setValueAtTime(0.4 * this.volume, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

    oscillator1.start(now);
    oscillator1.stop(now + 0.3);
    oscillator2.start(now);
    oscillator2.stop(now + 0.3);
  }

  async playCelebrationSound() {
    if (!this.enabled || !this.audioContext) return;

    await this.resumeContext();
    const ctx = this.audioContext;
    const now = ctx.currentTime;

    const melody = [
      { freq: 523.25, time: 0 },
      { freq: 659.25, time: 0.15 },
      { freq: 783.99, time: 0.3 },
      { freq: 1046.50, time: 0.45 },
      { freq: 783.99, time: 0.6 },
      { freq: 1046.50, time: 0.75 },
      { freq: 1318.51, time: 0.9 }
    ];

    melody.forEach(({ freq, time }) => {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(freq, now + time);

      gainNode.gain.setValueAtTime(0.25 * this.volume, now + time);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + time + 0.15);

      oscillator.start(now + time);
      oscillator.stop(now + time + 0.15);
    });
  }

  async playWarningAlarm() {
    if (!this.enabled || !this.audioContext) return;

    await this.resumeContext();
    const ctx = this.audioContext;
    const now = ctx.currentTime;

    for (let i = 0; i < 3; i++) {
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(880, now + (i * 0.4));
      oscillator.frequency.setValueAtTime(440, now + (i * 0.4) + 0.2);

      gainNode.gain.setValueAtTime(0.35 * this.volume, now + (i * 0.4));
      gainNode.gain.setValueAtTime(0, now + (i * 0.4) + 0.35);

      oscillator.start(now + (i * 0.4));
      oscillator.stop(now + (i * 0.4) + 0.35);
    }
  }

  async playProgressTone(progress: number) {
    if (!this.enabled || !this.audioContext) return;

    await this.resumeContext();
    const ctx = this.audioContext;
    const now = ctx.currentTime;

    const baseFreq = 300;
    const freq = baseFreq + (progress * 500);

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(freq, now);

    gainNode.gain.setValueAtTime(0.2 * this.volume, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    oscillator.start(now);
    oscillator.stop(now + 0.1);
  }

  async playAmbientTone(level: number) {
    if (!this.enabled || !this.audioContext) return;

    await this.resumeContext();
    const ctx = this.audioContext;
    const now = ctx.currentTime;

    const frequencies = [261.63, 329.63, 392.00];
    const selectedFreq = frequencies[Math.min(level, frequencies.length - 1)];

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(selectedFreq, now);

    gainNode.gain.setValueAtTime(0.15 * this.volume, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

    oscillator.start(now);
    oscillator.stop(now + 0.5);
  }

  async playBeep() {
    if (!this.enabled || !this.audioContext) return;

    await this.resumeContext();
    const ctx = this.audioContext;
    const now = ctx.currentTime;

    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(800, now);

    gainNode.gain.setValueAtTime(0.3 * this.volume, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    oscillator.start(now);
    oscillator.stop(now + 0.1);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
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
}

export const audioFeedbackService = new AudioFeedbackService();
