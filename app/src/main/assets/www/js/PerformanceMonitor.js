export class PerformanceMonitor {
    constructor() {
        this.tier = 'high'; // Default
        this.hq = true;
        this.detectHardware();
    }

    detectHardware() {
        try {
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl', { powerPreference: 'default' }) || canvas.getContext('experimental-webgl');
            
            if (!gl) {
                this.tier = 'low';
                this.hq = false;
                return;
            }

            const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
            if (debugInfo) {
                const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL).toLowerCase();
                console.log("Renderer detected:", renderer);
                
                // Detection for software, emulation, llvmpipe, or budget mobile chipsets
                if (renderer.includes('llvmpipe') || renderer.includes('swiftshader') || renderer.includes('software') || renderer.includes('mesa')) {
                    this.tier = 'low';
                } else if (renderer.includes('mali-4') || renderer.includes('mali-t') || renderer.includes('adreno (tm) 3') || renderer.includes('adreno (tm) 4')) {
                    this.tier = 'low';
                } else if (renderer.includes('adreno (tm) 5') || renderer.includes('mali-g')) {
                    this.tier = 'medium';
                } else {
                    this.tier = 'high';
                }
            }

            // Immediately release probe context so MESA doesn't hold open DRI file descriptors
            const loseExt = gl.getExtension('WEBGL_lose_context');
            if (loseExt) {
                loseExt.loseContext();
            }
        } catch (err) {
            console.warn("WebGL tier probe warning:", err);
            this.tier = 'low';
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
