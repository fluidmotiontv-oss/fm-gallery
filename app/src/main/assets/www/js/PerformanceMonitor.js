export class PerformanceMonitor {
    constructor() {
        this.tier = 'high'; // Default
        this.hq = true;
        this.detectHardware();
    }

    detectHardware() {
        try {
            const ua = navigator.userAgent.toLowerCase();
            const cores = navigator.hardwareConcurrency || 4;

            // In mobile WebView / container environments, use a balanced medium tier
            if (ua.includes('android') || cores <= 4) {
                this.tier = 'medium';
                this.hq = true;
            } else {
                this.tier = 'high';
                this.hq = true;
            }
        } catch (err) {
            this.tier = 'medium';
        }

        // Apply initial settings based on tier
        if (this.tier === 'low') {
            this.hq = false;
        }
    }

    getSettings() {
        return {
            pixelRatio: this.hq ? Math.min(window.devicePixelRatio, 2) : 1,
            shadows: this.hq && this.tier !== 'low',
            postProcessing: this.hq && this.tier === 'high',
            particleCount: this.hq ? (this.tier === 'high' ? 5000 : 2000) : 500,
            antiAliasing: this.hq
        };
    }

    toggle() {
        this.hq = !this.hq;
        return this.getSettings();
    }
}
