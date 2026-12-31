class RetroAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public shoot(): void {
    this.playTone(760, 260, 0.055, 'square', 0.04);
  }

  public hit(): void {
    this.playTone(210, 90, 0.045, 'triangle', 0.05);
  }

  public enemyDown(): void {
    this.playTone(320, 680, 0.08, 'square', 0.06);
  }

  public dash(): void {
    this.playTone(280, 980, 0.14, 'sawtooth', 0.07);
  }

  public justDodge(): void {
    this.playTone(620, 1280, 0.14, 'square', 0.09);
    setTimeout(() => this.playTone(980, 1560, 0.12, 'triangle', 0.08), 55);
  }

  public parryCue(): void {
    // Crisp crystalline glint chime (subtle twin-sine sparkle right before impact)
    this.playTone(1760, 2640, 0.055, 'sine', 0.05);
    this.playTone(2637, 3520, 0.045, 'sine', 0.035);
  }

  public parrySuccess(): void {
    // Metallic clang + resonant ring ("GAKIN!!") for satisfying parry feedback!
    this.playTone(320, 140, 0.08, 'sawtooth', 0.09);
    this.playTone(1046, 1568, 0.14, 'triangle', 0.095);
    setTimeout(() => this.playTone(2093, 1760, 0.16, 'sine', 0.075), 35);
  }

  public emp(): void {
    this.playTone(540, 70, 0.35, 'sawtooth', 0.11);
  }

  public overdrive(): void {
    this.playTone(300, 900, 0.22, 'square', 0.08);
  }

  public playerHit(): void {
    this.playTone(170, 55, 0.18, 'sawtooth', 0.1);
  }

  public levelUp(): void {
    this.playTone(440, 554, 0.09, 'square', 0.07);
    setTimeout(() => this.playTone(554, 659, 0.09, 'square', 0.07), 75);
    setTimeout(() => this.playTone(659, 880, 0.16, 'square', 0.08), 150);
  }

  public bossAlert(): void {
    this.playTone(220, 160, 0.22, 'sawtooth', 0.1);
    setTimeout(() => this.playTone(220, 160, 0.24, 'sawtooth', 0.1), 240);
  }

  public upgradeBuy(): void {
    this.playTone(520, 780, 0.08, 'triangle', 0.08);
    setTimeout(() => this.playTone(780, 1040, 0.11, 'square', 0.07), 65);
  }

  public gameOver(): void {
    this.playTone(300, 140, 0.2, 'sawtooth', 0.09);
    setTimeout(() => this.playTone(180, 60, 0.36, 'sawtooth', 0.1), 180);
  }
}

export const audio = new RetroAudio();
