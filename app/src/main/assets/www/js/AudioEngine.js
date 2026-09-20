class AudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.oscillators = [];
        this.isPlaying = false;
        this.isMuted = false;
        this.defaultVolume = 0.15;
    }

    init() {
        if (this.ctx) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.isMuted ? 0 : this.defaultVolume; // Soft ambient volume
        this.masterGain.connect(this.ctx.destination);
    }

    startAmbientNexus() {
        if (this.isPlaying) return;
        this.init();

        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }

        // 432Hz Base Root & Harmonic intervals for meditative synch
        // Root: 432 Hz, Perfect Fifth: 648 Hz, Octave: 864 Hz
        const frequencies = [108, 216, 432, 648, 864];

        frequencies.forEach((freq, index) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = index % 2 === 0 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

            // Gentle LFO-like modulation envelope
            gain.gain.setValueAtTime(0.02 / (index + 1), this.ctx.currentTime);

            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start();

            this.oscillators.push({ osc, gain });
        });

        this.isPlaying = true;

        // Apply current volume based on mute state
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.defaultVolume, this.ctx.currentTime);
        }
    }

    stopAmbientNexus() {
        if (!this.isPlaying) return;
        this.oscillators.forEach(item => {
            try {
                item.osc.stop();
                item.osc.disconnect();
            } catch (e) {
                // Ignore if already stopped
            }
        });
        this.oscillators = [];
        this.isPlaying = false;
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
            this.masterGain.gain.setValueAtTime(clamped, this.ctx.currentTime);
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
    }

    unmute() {
        this.isMuted = false;
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.defaultVolume, this.ctx.currentTime);
        }
    }
}

window.audioEngine = new AudioEngine();

