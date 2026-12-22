// Sons et musique 100 % synthétisés avec la Web Audio API
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // n = numéro MIDI

export class Audio {
  constructor() {
    this.ctx = null; this.unlocked = false;
    this.sfxVol = 0.8; this.musicVol = 0.5;
    this.music = null; this.musicTimer = null;
    this.lastPlay = {};
  }

  /** À appeler dans un gestionnaire d'événement utilisateur (toucher / clic) */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        // iOS 17+ : jouer même si l'interrupteur silencieux est activé
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignore */ }
        this.ctx = new AC({ latencyHint: 'interactive' });
        const c = this.ctx;
        this.comp = c.createDynamicsCompressor();
        this.comp.threshold.value = -12; this.comp.ratio.value = 6;
        this.master = c.createGain(); this.master.gain.value = 0.9;
        this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol;
        this.mus = c.createGain(); this.mus.gain.value = this.musicVol * 0.5;
        this.sfx.connect(this.master); this.mus.connect(this.master);
        this.master.connect(this.comp); this.comp.connect(c.destination);
        // bruit blanc partagé
        const len = c.sampleRate * 1;
        this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state !== 'running') this.ctx.resume();
      // tampon silencieux : déverrouille réellement la sortie sur iOS
      const b = this.ctx.createBuffer(1, 1, 22050); const s = this.ctx.createBufferSource();
      s.buffer = b; s.connect(this.ctx.destination); s.start(0);
      this.unlocked = true;
    } catch (e) { console.warn('Audio indisponible', e); }
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); }

  setVolumes(sfx, music) {
    this.sfxVol = sfx; this.musicVol = music;
    if (this.ctx) { this.sfx.gain.value = sfx; this.mus.gain.value = music * 0.5; }
  }

  get ok() { return this.ctx && this.ctx.state === 'running'; }
  get t() { return this.ctx.currentTime; }

  // ------------------------------------------------------------ briques de synthèse
  osc(type, f0, f1, dur, vol, when = 0, dest = this.sfx, attack = 0.002) {
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
    return o;
  }
  noise(dur, vol, filterType, f0, f1 = f0, q = 1, when = 0, dest = this.sfx) {
    const c = this.ctx, t = c.currentTime + when;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = filterType; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  /** limite la répétition d'un même son dans un court intervalle */
  gate(name, minGap) {
    const now = performance.now();
    if (this.lastPlay[name] && now - this.lastPlay[name] < minGap) return false;
    this.lastPlay[name] = now; return true;
  }

  play(name, opt) {
    if (!this.ok) return;
    const fn = this['s_' + name];
    if (fn) { try { fn.call(this, opt); } catch (e) { /* ignore */ } }
  }

  // ------------------------------------------------------------ effets sonores
  s_shot() {
    this.noise(0.12, 0.7, 'lowpass', 6000, 800, 0.7);
    this.noise(0.05, 0.5, 'highpass', 3000, 3000, 0.5);
    this.osc('sine', 160, 45, 0.12, 0.8);
    this.osc('square', 900, 200, 0.04, 0.12);
  }
  s_smg() {
    if (!this.gate('smg', 45)) return;
    this.noise(0.07, 0.5, 'lowpass', 7000, 1200, 0.7);
    this.osc('sine', 200, 70, 0.07, 0.55);
    this.osc('square', 1400, 400, 0.03, 0.08);
  }
  s_shotgun() {
    this.noise(0.35, 1.0, 'lowpass', 4000, 200, 0.6);
    this.noise(0.08, 0.7, 'highpass', 2500, 2500, 0.5);
    this.osc('sine', 110, 30, 0.3, 1.0);
    // pompe : clac-clac
    this.noise(0.05, 0.5, 'bandpass', 1800, 1800, 3, 0.3); this.noise(0.05, 0.5, 'bandpass', 1400, 1400, 3, 0.42);
  }
  s_sniper() {
    this.noise(0.5, 1.0, 'lowpass', 9000, 300, 0.5);
    this.osc('sine', 180, 35, 0.45, 1.0);
    this.osc('triangle', 2400, 600, 0.12, 0.25);
    this.noise(0.6, 0.25, 'bandpass', 900, 400, 1, 0.12); // écho
    this.noise(0.05, 0.4, 'bandpass', 2200, 2200, 3, 0.45);
  }
  s_rocket() {
    this.noise(0.9, 0.7, 'bandpass', 600, 3000, 1.2);
    this.osc('sawtooth', 90, 260, 0.6, 0.25);
    this.osc('sine', 140, 40, 0.25, 0.8);
  }
  s_switch() { this.noise(0.04, 0.4, 'bandpass', 2500, 2500, 3); this.noise(0.05, 0.4, 'bandpass', 1600, 1600, 3, 0.12); this.osc('square', 500, 650, 0.05, 0.08, 0.12); }
  s_empty() { this.osc('square', 1800, 1700, 0.025, 0.2); this.noise(0.03, 0.3, 'highpass', 4000); }
  s_reload() {
    this.noise(0.05, 0.4, 'bandpass', 2500, 2500, 3);
    this.osc('square', 300, 260, 0.04, 0.15);
    this.noise(0.06, 0.5, 'bandpass', 1800, 1800, 4, 0.35);
    this.osc('square', 220, 200, 0.05, 0.15, 0.35);
  }
  s_reloadDone() { this.noise(0.06, 0.6, 'bandpass', 3000, 3000, 3); this.osc('square', 500, 400, 0.05, 0.2); this.osc('sine', 1200, 1500, 0.08, 0.15, 0.06); }
  s_hit() { if (!this.gate('hit', 30)) return; this.osc('square', 2200 + Math.random() * 600, 900, 0.07, 0.18); this.noise(0.05, 0.35, 'bandpass', 4500, 3000, 2); }
  s_armor() { if (!this.gate('armor', 40)) return; this.osc('triangle', 3200, 2800, 0.15, 0.2); this.osc('sine', 4100, 4000, 0.2, 0.1); }
  s_weak() { this.osc('square', 1400, 2800, 0.08, 0.15); this.osc('sine', 2800, 2800, 0.12, 0.12, 0.05); }
  s_ricochet() { if (!this.gate('rico', 50)) return; this.osc('sine', 3000 + Math.random() * 1500, 1200, 0.25, 0.12); this.noise(0.04, 0.3, 'highpass', 3000); }
  s_wall() { if (!this.gate('wall', 25)) return; this.noise(0.08, 0.4, 'bandpass', 1500, 600, 1.5); }
  s_robotDie() {
    this.osc('square', 600, 60, 0.45, 0.22); this.osc('sawtooth', 300, 40, 0.5, 0.15);
    this.noise(0.35, 0.5, 'lowpass', 3000, 200, 1);
    this.noise(0.05, 0.4, 'bandpass', 5000, 5000, 2, 0.12);
  }
  s_enemyFire() { if (!this.gate('efire', 60)) return; this.osc('sawtooth', 1400, 180, 0.22, 0.25); this.osc('square', 700, 90, 0.2, 0.15); this.noise(0.1, 0.3, 'bandpass', 2000, 500, 2); }
  s_warn() { if (!this.gate('warn', 120)) return; this.osc('square', 1760, 1760, 0.05, 0.08); }
  s_hurt() {
    this.osc('sawtooth', 220, 55, 0.5, 0.45); this.osc('square', 110, 40, 0.5, 0.35);
    this.noise(0.4, 0.7, 'lowpass', 2500, 100, 1);
  }
  s_hostage() { for (let i = 0; i < 3; i++) { this.osc('square', 880, 880, 0.1, 0.2, i * 0.18); this.osc('square', 660, 660, 0.08, 0.2, i * 0.18 + 0.09); } }
  s_saved() { [72, 76, 79, 84].forEach((n, i) => this.osc('square', NOTE(n), NOTE(n), 0.12, 0.12, i * 0.07)); }
  s_explosion() {
    this.noise(1.2, 1.0, 'lowpass', 2500, 60, 0.8);
    this.osc('sine', 120, 25, 0.8, 0.9);
    this.noise(0.15, 0.6, 'highpass', 2000, 2000, 0.5);
  }
  s_bigExplosion() { this.s_explosion(); this.noise(2.0, 0.8, 'lowpass', 1200, 40, 0.7, 0.1); this.osc('sine', 80, 20, 1.6, 0.9, 0.05); }
  s_throw() { this.noise(0.25, 0.3, 'bandpass', 600, 2400, 1.5); this.osc('square', 300, 500, 0.05, 0.1); }
  s_coin() { this.osc('square', NOTE(83), NOTE(83), 0.08, 0.2); this.osc('square', NOTE(88), NOTE(88), 0.35, 0.2, 0.08); }
  s_blip() { this.osc('square', 880, 880, 0.05, 0.12); }
  s_select() { this.osc('square', 660, 660, 0.05, 0.12); this.osc('square', 990, 990, 0.08, 0.12, 0.05); }
  s_combo(level = 1) { const n = 72 + Math.min(level, 8) * 2; this.osc('square', NOTE(n), NOTE(n), 0.06, 0.1); this.osc('square', NOTE(n + 7), NOTE(n + 7), 0.1, 0.1, 0.06); }
  s_clear() { [67, 72, 76, 79, 84].forEach((n, i) => { this.osc('square', NOTE(n), NOTE(n), 0.14, 0.13, i * 0.08); this.osc('triangle', NOTE(n - 12), NOTE(n - 12), 0.14, 0.2, i * 0.08); }); }
  s_action() { this.osc('sawtooth', NOTE(57), NOTE(57), 0.15, 0.2); this.osc('sawtooth', NOTE(64), NOTE(64), 0.3, 0.2, 0.12); this.noise(0.2, 0.4, 'highpass', 3000, 6000, 0.5); }
  s_item() { [79, 83, 86, 91].forEach((n, i) => this.osc('triangle', NOTE(n), NOTE(n), 0.1, 0.2, i * 0.05)); }
  s_life() { [72, 76, 79, 84, 88].forEach((n, i) => this.osc('square', NOTE(n), NOTE(n), 0.12, 0.14, i * 0.06)); }
  s_alarm() { for (let i = 0; i < 4; i++) { this.osc('sawtooth', 700, 1100, 0.3, 0.2, i * 0.6); this.osc('sawtooth', 1100, 700, 0.3, 0.2, i * 0.6 + 0.3); } }
  s_charge() { this.osc('sawtooth', 100, 900, 2.6, 0.12, 0, this.sfx, 0.3); this.osc('square', 50, 450, 2.6, 0.08, 0, this.sfx, 0.3); }
  s_laser() { this.osc('sawtooth', 220, 60, 0.9, 0.4); this.noise(0.9, 0.6, 'bandpass', 800, 200, 1); }
  s_missile() { if (!this.gate('missile', 80)) return; this.noise(0.6, 0.35, 'bandpass', 900, 3000, 1.5); this.osc('square', 200, 600, 0.3, 0.06); }
  s_tick() { this.osc('square', 1200, 1200, 0.04, 0.15); }
  s_gameover() { [67, 63, 60, 55].forEach((n, i) => this.osc('square', NOTE(n), NOTE(n) * 0.98, 0.35, 0.18, i * 0.3)); }
  s_door() { this.noise(0.6, 0.25, 'lowpass', 400, 900, 2); this.osc('sawtooth', 60, 80, 0.6, 0.06); }
  s_victory() {
    const seq = [[72, 0], [72, 0.12], [72, 0.24], [76, 0.36], [79, 0.6], [76, 0.84], [79, 0.96], [84, 1.2]];
    seq.forEach(([n, t]) => { this.osc('square', NOTE(n), NOTE(n), 0.22, 0.15, t); this.osc('triangle', NOTE(n - 24), NOTE(n - 24), 0.22, 0.25, t); });
  }

  // ------------------------------------------------------------ musique (séquenceur)
  playMusic(name) {
    if (!this.ctx) return;
    if (this.music && this.music.name === name) return;
    this.stopMusic();
    const song = SONGS[name]; if (!song) return;
    this.music = { name, song, step: 0, next: this.ctx.currentTime + 0.1 };
    this.musicTimer = setInterval(() => this.schedule(), 25);
  }
  stopMusic() { if (this.musicTimer) clearInterval(this.musicTimer); this.musicTimer = null; this.music = null; }

  schedule() {
    const m = this.music; if (!m || !this.ok) return;
    const c = this.ctx; const spb = 60 / m.song.bpm / 4; // durée d'une double-croche
    if (m.next < c.currentTime - 0.5) m.next = c.currentTime + 0.05; // rattrapage après suspension
    while (m.next < c.currentTime + 0.12) {
      this.playStep(m.song, m.step, m.next, spb);
      m.step = (m.step + 1) % (m.song.bars * 16);
      m.next += spb;
    }
  }

  playStep(song, step, t, spb) {
    const c = this.ctx; const bar = Math.floor(step / 16) % song.chords.length; const s = step % 16;
    const chord = song.chords[bar];
    const when = t - c.currentTime;
    const dst = this.mus;
    // batterie
    if (song.kick.includes(s)) { this.osc('sine', 150, 40, 0.18, 0.9, when, dst); }
    if (song.snare.includes(s)) { this.noise(0.14, 0.45, 'bandpass', 2200, 1500, 0.8, when, dst); this.osc('triangle', 220, 160, 0.08, 0.3, when, dst); }
    if (song.hat && s % song.hat === 0) this.noise(0.03, 0.18, 'highpass', 8000, 8000, 1, when, dst);
    // basse
    const bn = song.bass[s];
    if (bn !== null && bn !== undefined) this.note(song.bassWave || 'sawtooth', NOTE(chord[0] - 24 + bn), spb * 1.6, 0.32, when, 900);
    // arpège / mélodie
    if (song.arp && s % song.arp.every === 0) {
      const idx = (s / song.arp.every) % song.arp.pattern.length;
      const n = chord[song.arp.pattern[idx] % chord.length] + 12 * Math.floor(song.arp.pattern[idx] / chord.length) + (song.arp.oct || 0);
      this.note('square', NOTE(n), spb * 0.9, 0.07, when, 3000);
    }
    if (song.lead) {
      const ln = song.lead[(Math.floor(step / 16) % (song.lead.length / 16)) * 16 + s];
      if (ln) this.note('square', NOTE(ln), spb * 1.8, 0.09, when, 4000);
    }
    if (song.pad && s === 0) for (const n of chord) this.note('triangle', NOTE(n), spb * 15, 0.05, when, 2000, 0.2);
  }
  note(type, f, dur, vol, when, cutoff = 2000, attack = 0.005) {
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(this.mus); o.start(t); o.stop(t + dur + 0.05);
  }
}

// Accords (MIDI), basses en offsets de demi-tons (null = silence)
const Am = [69, 72, 76], F = [65, 69, 72], G = [67, 71, 74], E = [64, 68, 71], C = [60, 64, 67], Dm = [62, 65, 69], Bb = [58, 62, 65], A = [57, 61, 64];
const SONGS = {
  title: {
    bpm: 100, bars: 4, chords: [Am, F, C, G], kick: [0, 8], snare: [], hat: 4,
    bass: [0, null, null, null, 12, null, null, null, 0, null, null, null, 12, null, 7, null],
    arp: { every: 2, pattern: [0, 1, 2, 3, 2, 1, 0, 1], oct: 0 }, pad: true, bassWave: 'triangle',
  },
  stage: {
    bpm: 138, bars: 4, chords: [Am, F, G, E], kick: [0, 6, 8, 14], snare: [4, 12], hat: 2,
    bass: [0, null, 12, 0, null, 0, 12, null, 0, null, 12, 0, 7, null, 12, null],
    arp: { every: 1, pattern: [0, 1, 2, 4, 2, 1], oct: 0 },
    lead: [
      81, 0, 0, 84, 0, 0, 83, 0, 81, 0, 79, 0, 76, 0, 0, 0,
      77, 0, 0, 81, 0, 0, 79, 0, 77, 0, 76, 0, 72, 0, 0, 0,
      79, 0, 0, 83, 0, 0, 81, 0, 79, 0, 76, 0, 74, 0, 0, 0,
      76, 0, 80, 0, 83, 0, 0, 0, 80, 0, 76, 0, 71, 0, 0, 0,
    ],
  },
  boss: {
    bpm: 156, bars: 4, chords: [Dm, Bb, C, A], kick: [0, 3, 6, 8, 11, 14], snare: [4, 12], hat: 1,
    bass: [0, 0, 12, 0, 0, 12, 0, 10, 0, 0, 12, 0, 13, 12, 10, 7],
    arp: { every: 1, pattern: [0, 2, 1, 3, 2, 4], oct: 12 },
  },
};
