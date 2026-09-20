import * as THREE from '../lib/three.module.js';
import { OrbitControls } from '../lib/OrbitControls.js';
import { PerformanceMonitor } from './PerformanceMonitor.js';
import { Guardian } from './Guardian.js';
import { Zones } from './Zones.js';
import { ebookData, i18n } from './data.js';

// Intercept WebGL context creation when running in software/Canvas2D mode
// to prevent Chromium from making low-level DRI/Mesa rendernode queries.
(function installContextGuard() {
    const urlParams = new URLSearchParams(window.location.search);
    const isCanvas2dForced = urlParams.get('renderer') === 'canvas2d' ||
        urlParams.get('renderer') !== 'webgl' ||
        (typeof window.AndroidBridge !== 'undefined');

    if (isCanvas2dForced) {
        const originalGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, attributes) {
            if (type === 'webgl' || type === 'experimental-webgl' || type === 'webgl2') {
                return null;
            }
            return originalGetContext.apply(this, arguments);
        };
    }
})();

class App {
    constructor() {
        this.lang = 'en';
        this.currentRoom = 'foyer';
        this.perf = new PerformanceMonitor();
        this.canvasContainer = null;
        this.canvas = null;
        this.ctx2d = null;
        this.hasWebGL = false;
        this.renderer = null;
        this.camera = null;
        this.scene = null;
        this.controls = null;
        this.zones = null;
        this.guardian = null;
        this.init();
    }

    async init() {
        this.canvasContainer = document.getElementById('canvas-container');
        this.canvas = document.getElementById('webgl-canvas');

        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x050505);
        this.scene.fog = new THREE.FogExp2(0x050505, 0.05);

        // Perspective Camera
        const initWidth = this.getViewWidth();
        const initHeight = this.getViewHeight();
        this.camera = new THREE.PerspectiveCamera(75, initWidth / initHeight, 0.1, 1000);
        this.camera.position.set(0, 2, 10);

        // Check if Canvas 2D fallback is forced (e.g. emulator without hardware DRI rendernode)
        const urlParams = new URLSearchParams(window.location.search);
        const forceCanvas2d = urlParams.get('renderer') === 'canvas2d' ||
            urlParams.get('renderer') !== 'webgl' ||
            (typeof window.AndroidBridge !== 'undefined' && window.AndroidBridge.isCanvas2dForced && window.AndroidBridge.isCanvas2dForced());

        if (forceCanvas2d) {
            console.log("Canvas2D spatial renderer mode enabled (bypassing Mesa DRI probe).");
            this.hasWebGL = false;
            this.renderer = null;
            this.canvas.width = initWidth;
            this.canvas.height = initHeight;
            this.ctx2d = this.canvas.getContext('2d');
            this.guardian = new Guardian(this.scene);
        } else {
            // Attempt WebGL renderer creation with graceful fallback
            const perfSettings = this.perf.getSettings();
            try {
                this.renderer = new THREE.WebGLRenderer({
                    canvas: this.canvas,
                    antialias: perfSettings.antiAliasing ?? false,
                    powerPreference: "default",
                    alpha: false
                });
                const dpr = Math.min(window.devicePixelRatio || 1, perfSettings.pixelRatio || 2);
                this.renderer.setPixelRatio(dpr);
                this.renderer.setSize(initWidth, initHeight, false);
                this.hasWebGL = true;
                console.log("WebGLRenderer initialized successfully with DPR:", dpr);
            } catch (err) {
                console.warn("WebGL unavailable; enabling resilient 2D Canvas spatial renderer:", err);
                this.hasWebGL = false;
                this.renderer = null;
                this.canvas.width = initWidth;
                this.canvas.height = initHeight;
                this.ctx2d = this.canvas.getContext('2d');
            }

            if (this.hasWebGL) {
                this.canvas.addEventListener('webglcontextlost', (e) => {
                    e.preventDefault();
                    console.warn("WebGL context lost - switching to fallback loop");
                    this.hasWebGL = false;
                }, false);

                this.canvas.addEventListener('webglcontextrestored', () => {
                    console.log("WebGL context restored");
                    this.hasWebGL = true;
                }, false);

                // Mobile-first OrbitControls attached to isolated canvas container
                const controlTarget = this.canvasContainer || this.canvas;
                this.controls = new OrbitControls(this.camera, controlTarget);
                this.controls.enableDamping = true;
                this.controls.dampingFactor = 0.05;
                this.controls.maxPolarAngle = Math.PI / 2;
                this.controls.minDistance = 2;
                this.controls.maxDistance = 30;
                this.controls.touches = {
                    ONE: THREE.TOUCH.ROTATE,
                    TWO: THREE.TOUCH.DOLLY_PAN
                };

                // Lighting
                const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
                this.scene.add(ambientLight);

                const pointLight = new THREE.PointLight(0x00ffff, 2, 50);
                pointLight.position.set(0, 10, 0);
                this.scene.add(pointLight);

                // Systems
                this.zones = new Zones(this.scene);
                this.guardian = new Guardian(this.scene);
            } else {
                // Standalone Guardian for dialog in fallback mode
                this.guardian = new Guardian(this.scene);
            }
        }

        this.roomCoordinates = {
            foyer: { x: 0, y: 2, z: 10 },
            hall1: { x: 0, y: 2.5, z: -15 },
            hall2: { x: 0, y: 2.5, z: -45 },
            nexus: { x: 30, y: 2.5, z: -15 },
            lounge: { x: -30, y: 2.5, z: -15 },
            action: { x: 30, y: 2.5, z: -45 },
            water: { x: -30, y: 2.5, z: -45 },
            pipeline: { x: 0, y: 2.5, z: -70 },
            vault: { x: 0, y: 2.5, z: -95 }
        };

        // Preload low-poly background decorative assets
        this.roomAssets = {
            foyer: new Image(),
            nexus: new Image(),
            vault: new Image(),
            totem: new Image()
        };
        this.roomAssets.foyer.src = 'assets/lowpoly_foyer_obelisk.jpg';
        this.roomAssets.nexus.src = 'assets/lowpoly_lotus_nexus.jpg';
        this.roomAssets.vault.src = 'assets/lowpoly_vault_relic.jpg';
        this.roomAssets.totem.src = 'assets/lowpoly_dragon_totem.jpg';

        // UI Events
        this.setupUI();

        // Safe Area & Viewport Resize Observers
        this.setupResizeListeners();

        // Initial measurement sync
        this.onResize();

        // Hide loading screen reliably
        setTimeout(() => {
            const loader = document.getElementById('loading-screen');
            if (loader) {
                loader.style.opacity = '0';
                setTimeout(() => {
                    loader.classList.add('hidden');
                    this.guardian.say(i18n[this.lang].welcome);
                }, 400);
            }
        }, 800);

        this.animate();
    }

    getViewWidth() {
        return (this.canvasContainer && this.canvasContainer.clientWidth > 0)
            ? this.canvasContainer.clientWidth
            : (window.innerWidth || document.documentElement.clientWidth || 360);
    }

    getViewHeight() {
        return (this.canvasContainer && this.canvasContainer.clientHeight > 0)
            ? this.canvasContainer.clientHeight
            : (window.innerHeight || document.documentElement.clientHeight || 640);
    }

    setupResizeListeners() {
        const triggerResize = () => {
            this.onResize();
            // Handle Android WebView reflow latency on orientation flips
            requestAnimationFrame(() => this.onResize());
            setTimeout(() => this.onResize(), 120);
        };

        window.addEventListener('resize', triggerResize, { passive: true });
        window.addEventListener('orientationchange', triggerResize, { passive: true });

        if (window.screen && window.screen.orientation) {
            try {
                window.screen.orientation.addEventListener('change', triggerResize);
            } catch (e) {
                // Older Android WebViews fallback
            }
        }

        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', triggerResize, { passive: true });
        }
    }

    onResize() {
        const width = this.getViewWidth();
        const height = this.getViewHeight();

        if (width === 0 || height === 0) return;

        if (this.hasWebGL && this.renderer && this.camera) {
            // Immediate camera projection update
            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();

            // Pixel ratio optimization
            const perfSettings = this.perf ? this.perf.getSettings() : { pixelRatio: 1 };
            const dpr = Math.min(window.devicePixelRatio || 1, perfSettings.pixelRatio || 2);
            this.renderer.setPixelRatio(dpr);
            this.renderer.setSize(width, height, false);
        } else if (this.canvas) {
            this.canvas.width = width;
            this.canvas.height = height;
        }
    }

    setupUI() {
        // Mute / Unmute Audio Toggle
        const audioBtn = document.getElementById('audio-toggle');
        if (audioBtn) {
            audioBtn.addEventListener('click', () => {
                if (!window.audioEngine) return;
                const currentVol = window.audioEngine.isMuted ? 0 : (window.audioEngine.defaultVolume ?? 0.15);
                const nextVol = currentVol > 0 ? 0 : 0.15;
                window.audioEngine.setVolume(nextVol);
                this.updateAudioButton();

                if (nextVol === 0) {
                    this.guardian.say(this.lang === 'en' ? "Harmonic audio muted (volume 0)." : "音声をミュートしました（音量 0）。");
                } else {
                    if (this.currentRoom === 'nexus' && !window.audioEngine.isPlaying) {
                        window.audioEngine.startAmbientNexus();
                    }
                    this.guardian.say(this.lang === 'en' ? "Harmonic audio active (volume 0.15)." : "432Hzハーモニックサウンドを有効化しました（音量 0.15）。");
                }
            });
        }

        const perfBtn = document.getElementById('performance-toggle');
        if (perfBtn) {
            perfBtn.addEventListener('click', () => {
                const settings = this.perf.toggle();
                if (this.renderer) {
                    this.renderer.setPixelRatio(settings.pixelRatio);
                }
                perfBtn.innerText = this.perf.hq ? 'HQ' : 'Perf';
            });
        }

        const langBtn = document.getElementById('lang-toggle');
        if (langBtn) {
            langBtn.addEventListener('click', () => {
                this.lang = this.lang === 'en' ? 'jp' : 'en';
                this.updateLanguage();
            });
        }

        const guardianClose = document.getElementById('guardian-close');
        if (guardianClose) {
            guardianClose.addEventListener('click', () => {
                document.getElementById('guardian-bubble').classList.add('hidden');
            });
        }

        // Room Navigation buttons
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const roomKey = e.currentTarget.getAttribute('data-room');
                const targetPos = this.roomCoordinates[roomKey];
                
                if (targetPos) {
                    this.currentRoom = roomKey;

                    // Update active nav button state
                    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
                    e.currentTarget.classList.add('active');

                    this.smoothNavigate(targetPos);
                    
                    const zoneName = i18n[this.lang][roomKey] || roomKey;
                    this.guardian.say(`${this.lang === 'en' ? 'Navigating to' : 'に移動中:'} ${zoneName}`);

                    if (roomKey === 'nexus') {
                        window.audioEngine.startAmbientNexus();
                    } else {
                        window.audioEngine.stopAmbientNexus();
                    }
                }
            });
        });

        this.updateAudioButton();
    }

    updateAudioButton() {
        const audioBtn = document.getElementById('audio-toggle');
        if (!audioBtn || !window.audioEngine) return;
        const isMuted = window.audioEngine.isMuted;
        const t = i18n[this.lang];
        audioBtn.innerText = isMuted ? t.audio_muted : t.audio_unmuted;
        audioBtn.setAttribute('title', isMuted ? (this.lang === 'en' ? 'Unmute Audio' : '音声を再生') : (this.lang === 'en' ? 'Mute Audio' : '音声を消音'));
        if (isMuted) {
            audioBtn.classList.add('muted');
        } else {
            audioBtn.classList.remove('muted');
        }
    }

    smoothNavigate(pos) {
        if (this.hasWebGL && this.controls) {
            this.camera.position.set(pos.x, pos.y, pos.z);
            this.controls.target.set(pos.x, 0, pos.z - 5);
            this.controls.update();
        }
    }

    updateLanguage() {
        const t = i18n[this.lang];
        document.getElementById('loading-text').innerText = t.loading;
        document.getElementById('prompt-text').innerText = t.tap_interact;
        this.updateAudioButton();
        this.guardian.say(this.lang === 'en' ? "Language swapped to English." : "日本語に切り替えました。");
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const time = performance.now() * 0.001;
        
        if (this.hasWebGL && this.renderer) {
            if (this.controls) this.controls.update();
            if (this.guardian) this.guardian.update(time);
            if (this.zones) this.zones.update(time);
            this.renderer.render(this.scene, this.camera);
        } else {
            this.renderFallback(time);
        }
    }

    renderFallback(time) {
        const ctx = this.ctx2d || (this.canvas ? this.canvas.getContext('2d') : null);
        if (!ctx) return;
        const w = this.canvas.width || this.getViewWidth();
        const h = this.canvas.height || this.getViewHeight();

        // Gradient background
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#040711');
        grad.addColorStop(0.5, '#07162c');
        grad.addColorStop(1, '#020307');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        const horizonY = h * 0.52;

        // Perspective grid lines
        ctx.strokeStyle = 'rgba(0, 255, 230, 0.2)';
        ctx.lineWidth = 1;
        const numLines = 14;
        for (let i = 0; i <= numLines; i++) {
            const x = (w / numLines) * i;
            ctx.beginPath();
            ctx.moveTo(x, h);
            ctx.lineTo(w * 0.5 + (x - w * 0.5) * 0.15, horizonY);
            ctx.stroke();
        }

        for (let i = 1; i <= 6; i++) {
            const y = horizonY + Math.pow(i / 6, 2) * (h - horizonY);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // Room Visuals
        const centerX = w * 0.5;
        const centerY = horizonY - 40;

        // Render low-poly background decorative asset card
        const currentArt = this.roomAssets ? this.roomAssets[this.currentRoom] : null;
        if (currentArt && currentArt.complete && currentArt.naturalWidth > 0) {
            ctx.save();
            const cardW = Math.min(w * 0.82, 440);
            const cardH = cardW * 0.48;
            const cardX = centerX - cardW / 2;
            const cardY = centerY - cardH / 2 - 15;

            // Semi-transparent background art plate
            ctx.globalAlpha = 0.4;
            ctx.drawImage(currentArt, cardX, cardY, cardW, cardH);

            // Sci-fi low-poly glowing frame
            const accentColor = this.currentRoom === 'nexus' ? '#ff00aa' : (this.currentRoom === 'vault' ? '#ffaa00' : '#00ffff');
            ctx.globalAlpha = 0.8;
            ctx.strokeStyle = accentColor;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(cardX, cardY, cardW, cardH);

            // Tech corner notches
            const notch = 8;
            ctx.fillStyle = accentColor;
            ctx.fillRect(cardX, cardY, notch, 2);
            ctx.fillRect(cardX, cardY, 2, notch);
            ctx.fillRect(cardX + cardW - notch, cardY, notch, 2);
            ctx.fillRect(cardX + cardW - 2, cardY, 2, notch);
            ctx.fillRect(cardX, cardY + cardH - 2, notch, 2);
            ctx.fillRect(cardX, cardY + cardH - notch, 2, notch);
            ctx.fillRect(cardX + cardW - notch, cardY + cardH - 2, notch, 2);
            ctx.fillRect(cardX + cardW - 2, cardY + cardH - notch, 2, notch);
            ctx.restore();
        }

        if (this.currentRoom === 'foyer') {
            // Cybernetic Welcome Portal
            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.strokeStyle = '#00ffff';
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 20;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 65 + Math.sin(time * 3) * 4, 0, Math.PI * 2);
            ctx.stroke();

            ctx.rotate(time * 0.8);
            ctx.strokeStyle = '#00aaff';
            ctx.beginPath();
            ctx.arc(0, 0, 45, 0, Math.PI * 1.5);
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 15px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(this.lang === 'en' ? 'DRAGON 9 PROTOCOL — LOBBY' : 'DRAGON 9 プロトコル — ロビー', centerX, centerY + 105);
        } else if (this.currentRoom === 'nexus') {
            // Lotus Nexus with 8 glowing petals
            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.shadowColor = '#ff00aa';
            ctx.shadowBlur = 25;
            for (let i = 0; i < 8; i++) {
                ctx.rotate((Math.PI * 2) / 8);
                ctx.fillStyle = `rgba(255, 0, 180, ${0.4 + Math.sin(time * 3 + i) * 0.2})`;
                ctx.beginPath();
                ctx.ellipse(35, 0, 24, 10, 0, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.fillStyle = '#ff66cc';
            ctx.font = 'bold 15px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(this.lang === 'en' ? 'LOTUS NEXUS — 432Hz HARMONIC' : 'ロータス・ネクサス — 432Hz共鳴', centerX, centerY + 105);
        } else if (this.currentRoom === 'vault') {
            // The Vault cryptographic pedestal
            ctx.save();
            ctx.translate(centerX, centerY);
            ctx.shadowColor = '#ffaa00';
            ctx.shadowBlur = 25;
            ctx.strokeStyle = '#ffaa00';
            ctx.lineWidth = 2;
            ctx.strokeRect(-50, -40, 100, 80);

            ctx.fillStyle = 'rgba(255, 170, 0, 0.2)';
            ctx.fillRect(-50, -40, 100, 80);

            ctx.fillStyle = '#ffd700';
            ctx.font = 'bold 20px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('KEYS', 0, -5);
            ctx.font = '12px monospace';
            ctx.fillText('TO THE BOOK', 0, 15);
            ctx.restore();

            ctx.fillStyle = '#ffbb33';
            ctx.font = 'bold 15px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(this.lang === 'en' ? 'THE VAULT — LICENSE GATED' : 'ザ・ヴォルト — ライセンス保護', centerX, centerY + 105);
        }

        // Floating Dragon 9 Companion Orb
        const dragonX = centerX + Math.cos(time * 1.5) * (w * 0.28);
        const dragonY = centerY - 55 + Math.sin(time * 2.2) * 18;

        ctx.save();
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#00ffff';
        ctx.beginPath();
        ctx.arc(dragonX, dragonY, 13, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(dragonX, dragonY, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

new App();
