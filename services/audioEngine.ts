import { Note, WebPlugin, PluginType, DrumPreset } from '../types';

interface Voice {
  osc: OscillatorNode;
  filter: BiquadFilterNode;
  env: GainNode;
  startTime: number;
  baseFreq: number;
  vibratoGain?: GainNode;
  lfo?: OscillatorNode;
}

export class AudioEngine {
  ctx: AudioContext;
  masterGain: GainNode;
  compressor: DynamicsCompressorNode;
  noiseBuffer: AudioBuffer;
  
  trackNodes: Map<string, {
    input: GainNode;      // Entry point
    eqLow: BiquadFilterNode;
    eqMid: BiquadFilterNode;
    eqHigh: BiquadFilterNode;
    gain: GainNode;       // Volume
    pan: StereoPannerNode;
    analyser: AnalyserNode;
    activeOscillators: Voice[];
    plugins: WebPlugin[];
    currentPitchBend: number;
    currentModWheel: number;
    effectNodes: AudioNode[];
    effectLFOs: OscillatorNode[];
  }> = new Map();

  activeVoices: Map<string, Voice> = new Map();

  constructor() {
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)({
      latencyHint: 'interactive',
    });
    this.masterGain = this.ctx.createGain();
    this.compressor = this.ctx.createDynamicsCompressor();
    
    this.masterGain.connect(this.compressor);
    this.compressor.connect(this.ctx.destination);
    
    this.masterGain.gain.value = 0.8;
    this.noiseBuffer = this.createNoiseBuffer();
  }

  createNoiseBuffer() {
    const bufferSize = this.ctx.sampleRate * 2; // 2 seconds of noise
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  async resume() {
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  playClick(isStrong: boolean) {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const now = this.ctx.currentTime;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isStrong ? 1200 : 800, now);
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(0.2, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  createTrack(id: string) {
    const input = this.ctx.createGain();
    
    // EQ Nodes
    const eqLow = this.ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 320;
    eqLow.gain.value = 0;

    const eqMid = this.ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1000;
    eqMid.Q.value = 1.0;
    eqMid.gain.value = 0;

    const eqHigh = this.ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 3200;
    eqHigh.gain.value = 0;

    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 256;

    // Chain: Input -> EQ Low -> EQ Mid -> EQ High -> Gain -> Pan -> Master
    input.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(gain);
    gain.connect(pan);
    pan.connect(this.masterGain);

    this.trackNodes.set(id, {
      input,
      eqLow,
      eqMid,
      eqHigh,
      gain,
      pan,
      analyser,
      activeOscillators: [],
      plugins: [],
      currentPitchBend: 0,
      currentModWheel: 0,
      effectNodes: [],
      effectLFOs: []
    });
  }

  deleteTrack(id: string) {
    const nodes = this.trackNodes.get(id);
    if (nodes) {
      this.stopTrackSounds(id);
      // Cleanup effect nodes
      nodes.effectLFOs.forEach(lfo => {
        try { lfo.stop(); } catch(e) {}
        lfo.disconnect();
      });
      nodes.effectNodes.forEach(node => {
        try { node.disconnect(); } catch(e) {}
      });
      nodes.input.disconnect();
      nodes.gain.disconnect();
      nodes.pan.disconnect();
      this.trackNodes.delete(id);
    }
  }

  private stopTrackSounds(trackId: string) {
    const nodes = this.trackNodes.get(trackId);
    if (!nodes) return;
    nodes.activeOscillators.forEach(v => {
      try { v.osc.stop(); } catch(e) {}
      if (v.lfo) try { v.lfo.stop(); v.lfo.disconnect(); } catch(e) {}
      if (v.vibratoGain) v.vibratoGain.disconnect();
      v.osc.disconnect();
      v.filter.disconnect();
      v.env.disconnect();
    });
    nodes.activeOscillators = [];
  }

  setTrackVolume(id: string, value: number) {
    const nodes = this.trackNodes.get(id);
    if (nodes) nodes.gain.gain.setTargetAtTime(value, this.ctx.currentTime, 0.02);
  }

  setTrackPan(id: string, value: number) {
    const nodes = this.trackNodes.get(id);
    if (nodes) nodes.pan.pan.setTargetAtTime(value, this.ctx.currentTime, 0.02);
  }

  setTrackEQ(id: string, low: number, mid: number, high: number) {
    const nodes = this.trackNodes.get(id);
    if (nodes) {
        nodes.eqLow.gain.setTargetAtTime(low, this.ctx.currentTime, 0.1);
        nodes.eqMid.gain.setTargetAtTime(mid, this.ctx.currentTime, 0.1);
        nodes.eqHigh.gain.setTargetAtTime(high, this.ctx.currentTime, 0.1);
    }
  }

  setTrackPitchBend(id: string, value: number) {
    const nodes = this.trackNodes.get(id);
    if (!nodes) return;
    nodes.currentPitchBend = value; // -1 to 1
    
    // Range: 2 semitones
    const bendFactor = Math.pow(2, (value * 2) / 12);
    
    // Update active voices for this track
    // Note: activeVoices Map keys are `${trackId}-${pitch}`, but we also have activeOscillators array in trackNodes
    nodes.activeOscillators.forEach(voice => {
        const targetFreq = voice.baseFreq * bendFactor;
        voice.osc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.05);
    });
  }

  setTrackModulation(id: string, value: number) {
    const nodes = this.trackNodes.get(id);
    if (!nodes) return;
    nodes.currentModWheel = value; // 0 to 1
    
    // Update active voices
    const depth = value * 20; // Max 20Hz vibrato depth
    nodes.activeOscillators.forEach(voice => {
        if (voice.vibratoGain) {
            voice.vibratoGain.gain.setTargetAtTime(depth, this.ctx.currentTime, 0.05);
        }
    });
  }

  stopAll() {
    this.trackNodes.forEach((_, id) => this.stopTrackSounds(id));
    this.activeVoices.forEach(v => {
      try { v.osc.stop(); } catch(e) {}
      if (v.lfo) try { v.lfo.stop(); v.lfo.disconnect(); } catch(e) {}
      if (v.vibratoGain) v.vibratoGain.disconnect();
      v.osc.disconnect();
      v.filter.disconnect();
      v.env.disconnect();
    });
    this.activeVoices.clear();
  }

  private getSynthParams(trackId: string) {
    const nodes = this.trackNodes.get(trackId);
    const synth = nodes?.plugins.find(p => p.name === 'NebulaSynth');
    if (!synth) return {
      type: 'sawtooth' as OscillatorType,
      attack: 0.01, decay: 0.1, sustain: 0.5, release: 0.1,
      cutoff: 2000, res: 1, detune: 0
    };

    const p = synth.params;
    const types: OscillatorType[] = ['sine', 'square', 'sawtooth', 'triangle'];
    return {
      type: types[Math.floor(p.waveform * 3.99)] || 'sawtooth',
      attack: Math.max(0.001, p.attack * 2),
      decay: Math.max(0.001, p.decay * 2),
      sustain: p.sustain,
      release: Math.max(0.01, p.release * 3),
      cutoff: Math.pow(p.cutoff, 2) * 15000 + 50,
      res: p.resonance * 20,
      detune: (p.detune - 0.5) * 100
    };
  }

  private getDrumPresetParams(trackId: string) {
    const nodes = this.trackNodes.get(trackId);
    const plugin = nodes?.plugins.find(p => p.name === 'DrumMachine');
    const preset = (plugin?.params['preset'] || 0) as number;
    // Map 0 -> Electronic, 1 -> Analog, 2 -> LoFi
    if (preset === 1) return 'Analog';
    if (preset === 2) return 'LoFi';
    return 'Electronic';
  }

  triggerDrum(trackId: string, pitch: number, velocity: number, when?: number) {
    const nodes = this.trackNodes.get(trackId);
    if (!nodes) return;
    const now = when ?? this.ctx.currentTime;
    const dest = nodes.input;
    const preset = this.getDrumPresetParams(trackId);

    // Multipliers for preset characteristics
    const freqMult = preset === 'LoFi' ? 0.8 : (preset === 'Analog' ? 0.9 : 1.0);
    const decayMult = preset === 'LoFi' ? 0.5 : (preset === 'Analog' ? 1.2 : 1.0);

    if (pitch === 36) { // Kick
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const startFreq = preset === 'Analog' ? 120 : 150;
        const endFreq = preset === 'LoFi' ? 30 : 0.01;
        
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.5 * decayMult);
        gain.gain.setValueAtTime(velocity, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5 * decayMult);
        
        if (preset === 'LoFi') {
             const shaper = this.ctx.createWaveShaper();
             shaper.curve = this.makeDistortionCurve(20);
             osc.connect(gain);
             gain.connect(shaper);
             shaper.connect(dest);
        } else {
             osc.connect(gain);
             gain.connect(dest);
        }
        osc.start(now);
        osc.stop(now + 0.5 * decayMult);
    } 
    else if (pitch === 37) { // Snare
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = this.noiseBuffer;
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = preset === 'Analog' ? 'lowpass' : 'bandpass';
        noiseFilter.frequency.value = preset === 'Analog' ? 3000 : 1000;
        const noiseEnv = this.ctx.createGain();
        noiseEnv.gain.setValueAtTime(velocity, now);
        noiseEnv.gain.exponentialRampToValueAtTime(0.01, now + 0.2 * decayMult);
        
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180 * freqMult, now);
        const oscEnv = this.ctx.createGain();
        oscEnv.gain.setValueAtTime(velocity * 0.5, now);
        oscEnv.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        
        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(noiseEnv);
        noiseEnv.connect(dest);
        osc.connect(oscEnv);
        oscEnv.connect(dest);
        
        noiseSrc.start(now);
        noiseSrc.stop(now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    }
    else if (pitch === 38) { // Clap
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1500;
        filter.Q.value = 1;
        const env = this.ctx.createGain();
        
        env.gain.setValueAtTime(0, now);
        env.gain.linearRampToValueAtTime(velocity, now + 0.01);
        env.gain.linearRampToValueAtTime(0, now + 0.02);
        env.gain.linearRampToValueAtTime(velocity, now + 0.03);
        env.gain.linearRampToValueAtTime(0, now + 0.04);
        env.gain.linearRampToValueAtTime(velocity, now + 0.05);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        
        noiseSrc.connect(filter);
        filter.connect(env);
        env.connect(dest);
        noiseSrc.start(now);
        noiseSrc.stop(now + 0.3);
    }
    else if (pitch === 39) { // Rim
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800 * freqMult, now);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(velocity * 0.7, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.05);
    }
    else if (pitch === 40) { // Tom
        const osc = this.ctx.createOscillator();
        osc.frequency.setValueAtTime(100 * freqMult, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.3);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(velocity * 0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 0.3);
    }
    else if (pitch === 41) { // Closed HiHat
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = preset === 'LoFi' ? 2000 : 6000;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(velocity * 0.6, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.05 * decayMult);
        
        src.connect(filter);
        filter.connect(env);
        env.connect(dest);
        src.start(now);
        src.stop(now + 0.1);
    }
    else if (pitch === 42) { // Open HiHat
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 6000;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(velocity * 0.6, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.3 * decayMult);
        
        src.connect(filter);
        filter.connect(env);
        env.connect(dest);
        src.start(now);
        src.stop(now + 0.5);
    }
    else if (pitch === 43) { // Crash
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 4000;
        const env = this.ctx.createGain();
        env.gain.setValueAtTime(velocity * 0.5, now);
        env.gain.exponentialRampToValueAtTime(0.001, now + 1.5 * decayMult);
        
        src.connect(filter);
        filter.connect(env);
        env.connect(dest);
        src.start(now);
        src.stop(now + 2.0);
    }
  }

  triggerAttack(trackId: string, pitch: number, velocity: number) {
    const nodes = this.trackNodes.get(trackId);
    if (!nodes) return;

    if (nodes.plugins.some(p => p.name === 'DrumMachine')) {
        this.triggerDrum(trackId, pitch, velocity / 127);
        return;
    }

    this.triggerRelease(trackId, pitch);

    const params = this.getSynthParams(trackId);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    const now = this.ctx.currentTime;

    // Vibrato LFO Setup
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 5; // 5Hz Vibrato
    lfoGain.gain.value = nodes.currentModWheel * 20; // Initial depth
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(now);

    const baseFreq = 440 * Math.pow(2, (pitch - 69) / 12);
    // Apply Pitch Bend
    const bendFactor = Math.pow(2, (nodes.currentPitchBend * 2) / 12);
    
    osc.type = params.type;
    osc.frequency.setValueAtTime(baseFreq * bendFactor, now);
    osc.detune.setValueAtTime(params.detune, now);
    
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(params.cutoff, now);
    filter.Q.setValueAtTime(params.res, now);

    osc.connect(filter);
    filter.connect(env);
    env.connect(nodes.input);

    const targetVel = (velocity / 127);
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(targetVel, now + params.attack);
    env.gain.linearRampToValueAtTime(targetVel * params.sustain, now + params.attack + params.decay);

    osc.start(now);
    const voice: Voice = { osc, filter, env, startTime: now, baseFreq, lfo, vibratoGain: lfoGain };
    this.activeVoices.set(`${trackId}-${pitch}`, voice);
    nodes.activeOscillators.push(voice);
  }

  triggerRelease(trackId: string, pitch: number) {
    const voiceId = `${trackId}-${pitch}`;
    const voice = this.activeVoices.get(voiceId);
    if (voice) {
      const nodes = this.trackNodes.get(trackId);
      const params = this.getSynthParams(trackId);
      const now = this.ctx.currentTime;
      voice.env.gain.cancelScheduledValues(now);
      voice.env.gain.setValueAtTime(voice.env.gain.value, now);
      voice.env.gain.exponentialRampToValueAtTime(0.001, now + params.release);
      voice.osc.stop(now + params.release);
      if (voice.lfo) voice.lfo.stop(now + params.release);
      
      const v = voice;
      setTimeout(() => {
        v.osc.disconnect();
        v.filter.disconnect();
        v.env.disconnect();
        if (v.lfo) { v.lfo.disconnect(); }
        if (v.vibratoGain) { v.vibratoGain.disconnect(); }
        
        if (nodes) {
            const index = nodes.activeOscillators.indexOf(v);
            if (index > -1) nodes.activeOscillators.splice(index, 1);
        }
      }, params.release * 1000 + 50);
      this.activeVoices.delete(voiceId);
    }
  }

  playNote(trackId: string, note: Note, bpm: number, startTimeOffset: number = 0) {
    const nodes = this.trackNodes.get(trackId);
    if (!nodes) return;

    if (nodes.plugins.some(p => p.name === 'DrumMachine')) {
        const secondsPerBeat = 60 / bpm;
        const start = this.ctx.currentTime + (note.startTime * secondsPerBeat) - startTimeOffset;
        if (start >= this.ctx.currentTime) {
            this.triggerDrum(trackId, note.pitch, note.velocity, start);
        }
        return;
    }

    const params = this.getSynthParams(trackId);
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    const now = this.ctx.currentTime;
    
    const secondsPerBeat = 60 / bpm;
    const start = now + (note.startTime * secondsPerBeat) - startTimeOffset;
    const duration = note.duration * secondsPerBeat;
    
    if (start + duration < now) return;
    const playStart = Math.max(now, start);
    
    // Playback Notes don't typically use live pitch bend, but we could apply current state if needed.
    // For playback, usually automation is used. For now, we assume simple playback.
    
    osc.type = params.type;
    osc.frequency.setValueAtTime(440 * Math.pow(2, (note.pitch - 69) / 12), playStart);
    osc.detune.setValueAtTime(params.detune, playStart);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(params.cutoff, playStart);
    filter.Q.setValueAtTime(params.res, playStart);
    
    osc.connect(filter);
    filter.connect(env);
    env.connect(nodes.input);

    const targetVel = note.velocity;
    env.gain.setValueAtTime(0, playStart);
    env.gain.linearRampToValueAtTime(targetVel, playStart + params.attack);
    env.gain.linearRampToValueAtTime(targetVel * params.sustain, playStart + params.attack + params.decay);
    env.gain.setValueAtTime(targetVel * params.sustain, playStart + duration);
    env.gain.exponentialRampToValueAtTime(0.001, playStart + duration + params.release);

    osc.start(playStart);
    osc.stop(playStart + duration + params.release);
    
    const voice: Voice = { osc, filter, env, startTime: playStart, baseFreq: osc.frequency.value };
    nodes.activeOscillators.push(voice);
    osc.onended = () => {
        osc.disconnect();
        filter.disconnect();
        env.disconnect();
        const index = nodes.activeOscillators.indexOf(voice);
        if (index > -1) nodes.activeOscillators.splice(index, 1);
    };
  }

  applyPlugins(trackId: string, plugins: WebPlugin[]) {
    const nodes = this.trackNodes.get(trackId);
    if (!nodes) return;
    nodes.plugins = plugins;

    // Cleanup old effect nodes
    nodes.effectLFOs.forEach(lfo => {
      try { lfo.stop(); } catch(e) {}
      lfo.disconnect();
    });
    nodes.effectNodes.forEach(node => {
      try { node.disconnect(); } catch(e) {}
    });
    nodes.effectLFOs = [];
    nodes.effectNodes = [];

    nodes.eqHigh.disconnect();

    let lastNode: AudioNode = nodes.eqHigh;

    plugins.forEach(p => {
        if (!p.active || p.type === PluginType.INSTRUMENT) return;
        
        if (p.name === 'Delay') {
            const delay = this.ctx.createDelay();
            delay.delayTime.value = p.params['time'] || 0.3;
            const feedback = this.ctx.createGain();
            feedback.gain.value = p.params['feedback'] || 0.4;
            const dry = this.ctx.createGain();
            const wet = this.ctx.createGain();
            const mix = p.params['mix'] || 0.5;
            dry.gain.value = 1 - mix;
            wet.gain.value = mix;

            lastNode.connect(delay);
            lastNode.connect(dry);
            delay.connect(feedback);
            feedback.connect(delay);
            delay.connect(wet);

            const out = this.ctx.createGain();
            dry.connect(out);
            wet.connect(out);
            lastNode = out;

            nodes.effectNodes.push(delay, feedback, dry, wet, out);
        } else if (p.name === 'Distortion') {
            const shaper = this.ctx.createWaveShaper();
            shaper.curve = this.makeDistortionCurve(p.params['amount'] * 100 || 50);
            shaper.oversample = '4x';
            lastNode.connect(shaper);
            lastNode = shaper;

            nodes.effectNodes.push(shaper);
        } else if (p.name === 'Reverb') {
            const delay = this.ctx.createDelay();
            delay.delayTime.value = 0.05;
            const fb = this.ctx.createGain();
            fb.gain.value = p.params['amount'] || 0.6;
            const mix = p.params['mix'] || 0.4;

            const dry = this.ctx.createGain();
            dry.gain.value = 1 - mix;
            const wet = this.ctx.createGain();
            wet.gain.value = mix;

            lastNode.connect(dry);
            lastNode.connect(delay);
            delay.connect(fb);
            fb.connect(delay);
            delay.connect(wet);

            const out = this.ctx.createGain();
            dry.connect(out);
            wet.connect(out);
            lastNode = out;

            nodes.effectNodes.push(delay, fb, dry, wet, out);
        } else if (p.name === 'Chorus') {
            const delay = this.ctx.createDelay();
            const lfo = this.ctx.createOscillator();
            const depth = this.ctx.createGain();

            lfo.frequency.value = 1.5;
            depth.gain.value = 0.002 * (p.params['amount'] || 0.5);
            lfo.connect(depth);
            depth.connect(delay.delayTime);
            lfo.start();

            const dry = this.ctx.createGain();
            const wet = this.ctx.createGain();
            dry.gain.value = 0.5;
            wet.gain.value = 0.5;

            lastNode.connect(dry);
            lastNode.connect(delay);
            delay.connect(wet);

            const out = this.ctx.createGain();
            dry.connect(out);
            wet.connect(out);
            lastNode = out;

            nodes.effectLFOs.push(lfo);
            nodes.effectNodes.push(delay, depth, dry, wet, out);
        }
    });

    lastNode.connect(nodes.gain);
  }

  makeDistortionCurve(amount: number) {
    const k = typeof amount === 'number' ? amount : 50;
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }
}

export const audioEngine = new AudioEngine();