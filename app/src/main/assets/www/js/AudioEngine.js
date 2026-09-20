class AudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.analyser = null;
        this.oscillators = [];
        this.currentAudioElement = null;
        this.currentSolfeggioFreq = 432;
        this.isPlaying = false;
        this.isMuted = false;
        this.defaultVolume = 0.15;
    }

    init() {
        if (this.ctx) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();

        // Master Gain
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.isMuted ? 0 : this.defaultVolume;

        // Analyser Node for Live Waveform & Spectrum Visualization
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.8;

        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
    }

    getWaveformData() {
        if (!this.analyser) return new Uint8Array(64).fill(128);
        const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteTimeDomainData(dataArray);
        return dataArray;
    }

    startAmbientNexus() {
        this.playSolfeggioTuning(432);
    }

    playSolfeggioTuning(baseFreq = 432) {
        this.init();
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        this.stopAllSynthesizers();

        this.currentSolfeggioFreq = baseFreq;

        // Harmonic series relative to base frequency:
        // Sub-octave (/2), Base root (*1), Fifth (*1.5), Octave (*2)
        const harmonics = [
            { freq: baseFreq * 0.5, type: 'sine', gainVal: 0.04 },
            { freq: baseFreq, type: 'sine', gainVal: 0.06 },
            { freq: baseFreq * 1.5, type: 'triangle', gainVal: 0.02 },
            { freq: baseFreq * 2.0, type: 'sine', gainVal: 0.015 }
        ];

        harmonics.forEach(({ freq, type, gainVal }) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

            gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(gainVal, this.ctx.currentTime + 1.2);

            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start();

            this.oscillators.push({ osc, gain });
        });

        this.isPlaying = true;
        if (this.masterGain) {
            this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.defaultVolume, this.ctx.currentTime);
        }
    }

    stopAllSynthesizers() {
        this.oscillators.forEach(item => {
            try {
                item.gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.3);
                setTimeout(() => {
                    item.osc.stop();
                    item.osc.disconnect();
                }, 350);
            } catch (e) {
                // Ignore if stopped
            }
        });
        this.oscillators = [];
        this.isPlaying = false;
    }

    stopAmbientNexus() {
        this.stopAllSynthesizers();
        this.stopCurrentAudio();
    }

    playAudioFile(filePath, loop = false) {
        this.stopCurrentAudio();
        try {
            const audio = new Audio(filePath);
            audio.loop = loop;
            audio.volume = this.isMuted ? 0 : this.defaultVolume * 1.5;
            audio.play().catch(() => {
                // Audio autoplay might require gesture
            });
            this.currentAudioElement = audio;
            return audio;
        } catch (e) {
            console.warn('Audio playback not supported for file:', filePath);
            return null;
        }
    }

    stopCurrentAudio() {
        if (this.currentAudioElement) {
            try {
                this.currentAudioElement.pause();
                this.currentAudioElement.currentTime = 0;
            } catch (e) {}
            this.currentAudioElement = null;
        }
    }

    setVolume(level) {
        const clamped = Math.max(0, Math.min(1, level));
        if (clamped > 0) {
            this.defaultVolume = clamped;
            this.isMuted = false;
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
        } else {
            this.isMuted = true;
        }
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : clamped, this.ctx.currentTime);
        }
        if (this.currentAudioElement) {
            this.currentAudioElement.volume = this.isMuted ? 0 : Math.min(1, this.defaultVolume * 1.5);
        }
    }

    toggleMute() {
        if (this.isMuted) {
            this.unmute();
        } else {
            this.mute();
        }
        return this.isMuted;
    }

    mute() {
        this.isMuted = true;
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
        }
        if (this.currentAudioElement) {
            this.currentAudioElement.volume = 0;
        }
    }

    unmute() {
        this.isMuted = false;
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.defaultVolume, this.ctx.currentTime);
        }
        if (this.currentAudioElement) {
            this.currentAudioElement.volume = Math.min(1, this.defaultVolume * 1.5);
        }
    }
}

window.audioEngine = new AudioEngine();

