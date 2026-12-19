/**
 * Procedural Web Audio synthesizer for realistic mobile repair bench SFX.
 * Zero external audio assets required.
 */
class BenchAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  // Continuous hot air loop nodes
  private blowerGain: GainNode | null = null;
  private blowerFilter: BiquadFilterNode | null = null;
  private sizzleGain: GainNode | null = null;
  private blowerActive = false;

  // Active continuity beep
  private beepOsc: OscillatorNode | null = null;
  private beepGain: GainNode | null = null;
  private beepTimer: number | null = null;

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopHotAir();
      this.stopContinuityBeep();
    }
  }

  public isMuted() {
    return this.muted;
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      data[i] = last * 2.5 + white * 0.25;
    }
    this.noiseBuffer = buffer;
  }

  public playProbeTouch(isShort: boolean, isOpen: boolean) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // Crisp metallic probe tick
    const tickOsc = this.ctx.createOscillator();
    const tickGain = this.ctx.createGain();
    tickOsc.type = 'triangle';
    tickOsc.frequency.setValueAtTime(1600, now);
    tickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.028);
    tickGain.gain.setValueAtTime(0.08, now);
    tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    tickOsc.connect(tickGain);
    tickGain.connect(this.ctx.destination);
    tickOsc.start(now);
    tickOsc.stop(now + 0.035);

    this.stopContinuityBeep();
    if (isShort) {
      // Classic loud multimeter continuity beep
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2820, now);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 3900;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.015);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      this.beepOsc = osc;
      this.beepGain = gain;
      this.beepTimer = window.setTimeout(() => this.stopContinuityBeep(), 520);
    } else if (!isOpen) {
      // Subtle healthy single blip
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1320, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  public stopContinuityBeep() {
    if (this.beepTimer !== null) {
      window.clearTimeout(this.beepTimer);
      this.beepTimer = null;
    }
    if (this.beepOsc && this.beepGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.beepGain.gain.cancelScheduledValues(now);
        this.beepGain.gain.linearRampToValueAtTime(0.0001, now + 0.02);
        this.beepOsc.stop(now + 0.025);
      } catch {
        // ignore already stopped
      }
    }
    this.beepOsc = null;
    this.beepGain = null;
  }

  public startHotAir(tempC: number, airflowPct: number, hasFlux: boolean) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer) return;

    if (!this.blowerActive) {
      this.blowerActive = true;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.6;
      filter.frequency.value = 420 + airflowPct * 6.5;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.001;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();

      // High-freq flux sizzle layer
      const sizSrc = this.ctx.createBufferSource();
      sizSrc.buffer = this.noiseBuffer;
      sizSrc.loop = true;
      const sizFilter = this.ctx.createBiquadFilter();
      sizFilter.type = 'highpass';
      sizFilter.frequency.value = 4200;
      const sizGain = this.ctx.createGain();
      sizGain.gain.value = 0.0001;
      sizSrc.connect(sizFilter);
      sizFilter.connect(sizGain);
      sizGain.connect(this.ctx.destination);
      sizSrc.start();

      this.blowerFilter = filter;
      this.blowerGain = gain;
      this.sizzleGain = sizGain;
    }

    this.updateHotAir(tempC, airflowPct, hasFlux);
  }

  public updateHotAir(tempC: number, airflowPct: number, hasFlux: boolean) {
    if (!this.ctx || !this.blowerActive || !this.blowerGain || !this.blowerFilter) return;
    const now = this.ctx.currentTime;
    const flowNorm = Math.max(0.15, Math.min(1, airflowPct / 100));
    const tempNorm = Math.max(0, Math.min(1, (tempC - 150) / 300));
    this.blowerFilter.frequency.setTargetAtTime(360 + flowNorm * 720 + tempNorm * 240, now, 0.06);
    this.blowerGain.gain.setTargetAtTime(0.03 + flowNorm * 0.085, now, 0.06);
    if (this.sizzleGain) {
      const sizzleLevel = hasFlux && tempC > 220 ? 0.025 + tempNorm * 0.028 : 0.0001;
      this.sizzleGain.gain.setTargetAtTime(sizzleLevel, now, 0.08);
    }
  }

  public stopHotAir() {
    if (!this.blowerActive || !this.ctx) return;
    this.blowerActive = false;
    const now = this.ctx.currentTime;
    if (this.blowerGain) {
      this.blowerGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
    if (this.sizzleGain) {
      this.sizzleGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
    this.blowerGain = null;
    this.blowerFilter = null;
    this.sizzleGain = null;
  }

  public playShieldPop(removing: boolean) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(removing ? 320 : 540, now);
    osc.frequency.exponentialRampToValueAtTime(removing ? 780 : 210, now + 0.09);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playFluxBrush() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, now);
    filter.frequency.linearRampToValueAtTime(2400, now + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.2);
  }

  public playTweezerClick() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2200, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playSolderReflowComplete() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.07, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.24);
    });
  }

  public playRelayClick(on: boolean) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 920 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.03);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playBootChime() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.095;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playWarningBuzz() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playCustomerBell() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Soft classic storefront door chime
    [880, 1174.66].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.14;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
      osc.connect(gain);
      gain.connect(this.ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  public dispose() {
    this.stopHotAir();
    this.stopContinuityBeep();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const benchAudio = new BenchAudioEngine();
