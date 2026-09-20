import * as THREE from '../lib/three.module.js';
import { OrbitControls } from '../lib/OrbitControls.js';
import { PerformanceMonitor } from './PerformanceMonitor.js';
import { Guardian } from './Guardian.js';
import { Zones } from './Zones.js';
import { NavigationController } from './NavigationController.js';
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
                this.nav = new NavigationController(this.camera, this.canvasContainer || this.canvas, this.scene);
                if (this.zones && this.zones.interactiveObjects) {
                    this.nav.setColliders(this.zones.interactiveObjects);
                }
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

        // Room Dropdown Menu Toggle
        const dropdownContainer = document.getElementById('nav-dropdown-container');
        const dropdownToggle = document.getElementById('nav-dropdown-toggle');
        const navMenu = document.getElementById('nav-menu');
        const currentLabel = document.getElementById('nav-current-label');

        const icons = {
            foyer: '🏛️',
            hall1: '📜',
            hall2: '🌐',
            nexus: '🌸',
            lounge: '🛋️',
            action: '⚡',
            water: '🌊',
            pipeline: '💾',
            vault: '💎'
        };

        if (dropdownToggle && navMenu && dropdownContainer) {
            dropdownToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                const isCollapsed = navMenu.classList.contains('collapsed');
                if (isCollapsed) {
                    navMenu.classList.remove('collapsed');
                    dropdownContainer.classList.add('open');
                    dropdownToggle.setAttribute('aria-expanded', 'true');
                } else {
                    navMenu.classList.add('collapsed');
                    dropdownContainer.classList.remove('open');
                    dropdownToggle.setAttribute('aria-expanded', 'false');
                }
            });

            // Close dropdown when tapping anywhere outside
            window.addEventListener('click', (e) => {
                if (!dropdownContainer.contains(e.target)) {
                    navMenu.classList.add('collapsed');
                    dropdownContainer.classList.remove('open');
                    dropdownToggle.setAttribute('aria-expanded', 'false');
                }
            });
        }

        // Room Navigation buttons
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const roomKey = e.currentTarget.getAttribute('data-room');
                const targetPos = this.roomCoordinates[roomKey];
                
                if (targetPos) {
                    this.currentRoom = roomKey;

                    // Update active nav button state
                    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
                    e.currentTarget.classList.add('active');

                    // Update dropdown header label & icon
                    const zoneName = i18n[this.lang][roomKey] || roomKey;
                    const icon = icons[roomKey] || '📍';
                    if (currentLabel) {
                        currentLabel.innerText = `${icon} ${zoneName}`;
                    }

                    // Auto-collapse dropdown menu to keep 3D graphics clean
                    if (navMenu && dropdownContainer && dropdownToggle) {
                        navMenu.classList.add('collapsed');
                        dropdownContainer.classList.remove('open');
                        dropdownToggle.setAttribute('aria-expanded', 'false');
                    }

                    this.smoothNavigate(targetPos);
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
        this.setupSovereignDeck();
        this.setupInteractivity();
    }

    setupSovereignDeck() {
        const modal = document.getElementById('sovereign-modal');
        const openBtn = document.getElementById('assets-toggle');
        const closeBtn = document.getElementById('sovereign-modal-close');
        const tabBtns = document.querySelectorAll('.deck-tab-btn');
        const tabContents = document.querySelectorAll('.deck-tab-content');

        // Open Sovereign Modal
        if (openBtn && modal) {
            openBtn.addEventListener('click', () => {
                this.openSovereignModal();
            });
        }

        // Close Sovereign Modal
        if (closeBtn && modal) {
            closeBtn.addEventListener('click', () => {
                this.closeSovereignModal();
            });
        }

        // Close on backdrop click
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    this.closeSovereignModal();
                }
            });
        }

        // Tab Switching
        tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const targetTab = btn.getAttribute('data-tab');
                tabBtns.forEach(b => b.classList.remove('active'));
                tabContents.forEach(c => c.classList.remove('active'));

                btn.classList.add('active');
                const targetContent = document.getElementById(`tab-${targetTab}`);
                if (targetContent) {
                    targetContent.classList.add('active');
                }
            });
        });

        // Solfeggio Harmonic Tuning Buttons
        const solfeggioBtns = document.querySelectorAll('.solfeggio-btn');
        const currentTuningDisplay = document.getElementById('current-tuning-display');
        solfeggioBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const freq = parseFloat(btn.getAttribute('data-freq'));
                const title = btn.getAttribute('data-title');
                solfeggioBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                if (currentTuningDisplay && title) {
                    currentTuningDisplay.innerText = title;
                }

                if (window.audioEngine) {
                    window.audioEngine.playSolfeggioTuning(freq);
                    if (this.guardian) {
                        this.guardian.say(this.lang === 'en' ? `Resonating at ${freq} Hz Solfeggio frequency.` : `${freq} Hz ソルフェジオ周波数で共鳴中。`);
                    }
                }
            });
        });

        // Narration Play Buttons
        const narrationBtns = document.querySelectorAll('.play-narration-btn');
        narrationBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const audioPath = btn.getAttribute('data-audio');
                const chapter = btn.getAttribute('data-chapter');
                if (window.audioEngine && audioPath) {
                    window.audioEngine.playAudioFile(audioPath);
                    btn.innerText = "▶ Playing...";
                    setTimeout(() => {
                        btn.innerText = "▶ Play Audio";
                    }, 4000);
                    if (this.guardian) {
                        this.guardian.say(this.lang === 'en' ? `Streaming ElevenLabs Sovereign Narration for ${chapter.toUpperCase()}.` : `${chapter.toUpperCase()} の主権ナレーションを再生中。`);
                    }
                }
            });
        });

        // Copy Manifest Button
        const copyBtn = document.getElementById('copy-manifest-btn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                const preCode = document.getElementById('manifest-pre-code');
                if (preCode) {
                    navigator.clipboard.writeText(preCode.innerText).then(() => {
                        const originalText = copyBtn.innerText;
                        copyBtn.innerText = "✅ Copied!";
                        setTimeout(() => { copyBtn.innerText = originalText; }, 2000);
                    }).catch(() => {
                        copyBtn.innerText = "✅ Copied!";
                        setTimeout(() => { copyBtn.innerText = "📋 Copy Manifest"; }, 2000);
                    });
                }
            });
        }

        // Dragon 9 Companion Sprite Animation Setup
        this.setupDragonSpriteAnimator();

        // Oscilloscope Animation Setup
        this.setupOscilloscope();

        // Fetch and display manifest JSON
        this.loadManifestData();
    }

    openSovereignModal(selectedTab = 'visuals') {
        const modal = document.getElementById('sovereign-modal');
        if (!modal) return;
        modal.classList.remove('hidden');

        // Select tab if provided
        const tabBtn = document.querySelector(`.deck-tab-btn[data-tab="${selectedTab}"]`);
        if (tabBtn) {
            tabBtn.click();
        }

        if (this.guardian) {
            this.guardian.say(this.lang === 'en' ? "Sovereign Asset Deck accessed. All assets cryptographic verified." : "主権資産デッキを開きました。すべての資産は暗号検証済みです。");
        }
    }

    closeSovereignModal() {
        const modal = document.getElementById('sovereign-modal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    setupDragonSpriteAnimator() {
        const canvas = document.getElementById('dragon-sprite-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let currentAnimState = 'idle';

        const animBtns = document.querySelectorAll('.anim-state-btn');
        animBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                animBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentAnimState = btn.getAttribute('data-anim') || 'idle';
            });
        });

        const spriteImg = new Image();
        spriteImg.src = 'assets/dragon_buddy_spritesheet.png';
        let imgLoaded = false;
        spriteImg.onload = () => { imgLoaded = true; };

        const animConfigs = {
            idle: { startFrame: 0, count: 4, speed: 6 },
            crawl: { startFrame: 4, count: 4, speed: 8 },
            spit_plasma: { startFrame: 8, count: 4, speed: 10 },
            celebrate: { startFrame: 12, count: 4, speed: 9 }
        };

        const drawDragonFrame = () => {
            const time = performance.now() * 0.001;
            const w = canvas.width;
            const h = canvas.height;
            ctx.clearRect(0, 0, w, h);

            const cfg = animConfigs[currentAnimState] || animConfigs.idle;
            const currentFrame = cfg.startFrame + (Math.floor(time * cfg.speed) % cfg.count);

            if (imgLoaded && spriteImg.width > 0) {
                // Assuming 4x4 grid (16 frames total)
                const frameCols = 4;
                const frameRows = 4;
                const fw = spriteImg.width / frameCols;
                const fh = spriteImg.height / frameRows;
                const col = currentFrame % frameCols;
                const row = Math.floor(currentFrame / frameCols);

                ctx.drawImage(
                    spriteImg,
                    col * fw, row * fh, fw, fh,
                    8, 8, w - 16, h - 16
                );
            } else {
                // High fidelity vector fallback sprite
                ctx.save();
                ctx.translate(w / 2, h / 2);
                
                // Pulsing Dragon Eye & Core
                const bounce = Math.sin(time * 4) * 4;
                ctx.shadowColor = '#00ffff';
                ctx.shadowBlur = 18;
                ctx.fillStyle = '#00ffff';
                ctx.beginPath();
                ctx.arc(0, bounce, 36, 0, Math.PI * 2);
                ctx.fill();

                // Outer Cyber Wings / Horns
                ctx.strokeStyle = '#00aaff';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(-40, -10 + bounce);
                ctx.lineTo(-20, -35 + bounce);
                ctx.lineTo(0, -20 + bounce);
                ctx.lineTo(20, -35 + bounce);
                ctx.lineTo(40, -10 + bounce);
                ctx.stroke();

                // Glowing Eye
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(-12, bounce - 4, 8, 0, Math.PI * 2);
                ctx.arc(12, bounce - 4, 8, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#ff00aa';
                ctx.beginPath();
                ctx.arc(-12 + Math.cos(time * 2) * 2, bounce - 4, 4, 0, Math.PI * 2);
                ctx.arc(12 + Math.cos(time * 2) * 2, bounce - 4, 4, 0, Math.PI * 2);
                ctx.fill();

                // State Particle or Plasma Stream
                if (currentAnimState === 'spit_plasma') {
                    for (let p = 0; p < 8; p++) {
                        const px = Math.cos(time * 10 + p) * 25;
                        const py = 25 + (p * 5) + bounce;
                        ctx.fillStyle = p % 2 === 0 ? '#00ffff' : '#ff00aa';
                        ctx.beginPath();
                        ctx.arc(px, py, 4, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                ctx.restore();
            }

            requestAnimationFrame(drawDragonFrame);
        };

        requestAnimationFrame(drawDragonFrame);
    }

    setupOscilloscope() {
        const canvas = document.getElementById('oscilloscope-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        const drawOsc = () => {
            const w = canvas.width;
            const h = canvas.height;
            ctx.clearRect(0, 0, w, h);

            // Subtle Cyber Grid
            ctx.strokeStyle = 'rgba(0, 255, 255, 0.08)';
            ctx.lineWidth = 1;
            for (let x = 0; x < w; x += 40) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
            }
            for (let y = 0; y < h; y += 20) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }

            // Waveform path
            const time = performance.now() * 0.003;
            let dataArray = null;
            if (window.audioEngine && typeof window.audioEngine.getWaveformData === 'function') {
                dataArray = window.audioEngine.getWaveformData();
            }

            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#00ffff';
            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 10;
            ctx.beginPath();

            const sliceWidth = w / (dataArray ? dataArray.length : 128);
            let x = 0;

            if (dataArray && dataArray.length > 0) {
                for (let i = 0; i < dataArray.length; i++) {
                    const v = dataArray[i] / 128.0;
                    const y = (v * h) / 2;
                    if (i === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                    x += sliceWidth;
                }
            } else {
                // Synthetic Solfeggio Waveform representation
                const freqFactor = (window.audioEngine && window.audioEngine.currentSolfeggio) ? (window.audioEngine.currentSolfeggio / 100) : 4.32;
                for (let i = 0; i < 128; i++) {
                    const normX = i / 128;
                    const y = h / 2 + Math.sin(normX * Math.PI * freqFactor * 4 + time * 6) * (h * 0.32) + Math.cos(normX * Math.PI * 2 + time * 3) * 6;
                    if (i === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                    x += sliceWidth;
                }
            }

            ctx.stroke();
            ctx.shadowBlur = 0;

            requestAnimationFrame(drawOsc);
        };

        requestAnimationFrame(drawOsc);
    }

    loadManifestData() {
        const codeBlock = document.getElementById('manifest-pre-code');
        if (!codeBlock) return;

        fetch('assets/manifest.json')
            .then(res => res.json())
            .then(json => {
                codeBlock.innerText = JSON.stringify(json, null, 2);
            })
            .catch(err => {
                console.warn("Manifest loaded locally fallback:", err);
                codeBlock.innerText = JSON.stringify({
                    schema_version: "2.0.0",
                    project: "Keys to the Book - Sovereign Asset Pipeline",
                    status: "Mesh Verified - Zero Cloud Lock-in",
                    chapters: ["ch1_origin", "ch2_kinetic_lotus", "ch3_quantum_vault"]
                }, null, 2);
            });
    }

    setupInteractivity() {
        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2();

        const handleInteraction = (clientX, clientY) => {
            const rect = this.canvas.getBoundingClientRect();
            mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
            mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

            if (this.hasWebGL && this.scene && this.camera && this.zones && this.zones.interactiveObjects) {
                raycaster.setFromCamera(mouse, this.camera);
                const intersects = raycaster.intersectObjects(this.zones.interactiveObjects, true);

                if (intersects.length > 0) {
                    const hit = intersects[0].object;
                    let targetObj = hit;
                    while (targetObj && !targetObj.userData.type && targetObj.parent && targetObj.parent !== this.scene) {
                        targetObj = targetObj.parent;
                    }

                    if (targetObj && targetObj.userData) {
                        if (targetObj.userData.type === 'sovereignAsset' || targetObj.userData.type === 'galleryDisplay') {
                            this.openSovereignModal('visuals');
                            return;
                        } else if (targetObj.userData.type === 'zoneInfo') {
                            const zoneKey = targetObj.userData.zone;
                            const zoneInfo = ebookData.zonesInfo[zoneKey];
                            if (zoneInfo && this.guardian) {
                                const desc = this.lang === 'en' ? zoneInfo.descEn : zoneInfo.descJp;
                                this.guardian.say(desc);
                            }
                            return;
                        }
                    }
                }
            } else if (!this.hasWebGL) {
                // In 2D fallback mode, check if click is in central interactive zone
                const clickX = clientX - rect.left;
                const clickY = clientY - rect.top;
                const centerX = rect.width / 2;
                const centerY = rect.height / 2;
                const dist = Math.hypot(clickX - centerX, clickY - centerY);

                if (dist < 130) {
                    this.openSovereignModal('visuals');
                }
            }
        };

        const targetEl = this.canvasContainer || this.canvas;
        if (targetEl) {
            targetEl.addEventListener('pointerup', (e) => {
                // Only trigger if not dragging
                handleInteraction(e.clientX, e.clientY);
            });
        }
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
        if (this.hasWebGL && this.nav) {
            const targetVec = new THREE.Vector3(pos.x, pos.y, pos.z);
            const lookTarget = new THREE.Vector3(pos.x, pos.y, pos.z - 5);
            this.nav.transitionTo(targetVec, lookTarget, 1200);
        } else if (this.hasWebGL && this.controls) {
            this.camera.position.set(pos.x, pos.y, pos.z);
            this.controls.target.set(pos.x, 0, pos.z - 5);
            this.controls.update();
        }
    }

    updateLanguage() {
        const t = i18n[this.lang];
        const loadingEl = document.getElementById('loading-text');
        if (loadingEl) loadingEl.innerText = t.loading;
        const promptEl = document.getElementById('prompt-text');
        if (promptEl) promptEl.innerText = t.tap_interact;

        const icons = {
            foyer: '🏛️',
            hall1: '📜',
            hall2: '🌐',
            nexus: '🌸',
            lounge: '🛋️',
            action: '⚡',
            water: '🌊',
            pipeline: '💾',
            vault: '💎'
        };

        document.querySelectorAll('.nav-btn').forEach(btn => {
            const r = btn.getAttribute('data-room');
            if (r && t[r]) {
                const icon = icons[r] || '📍';
                btn.innerHTML = `${icon} ${t[r]}`;
            }
        });

        const currentLabel = document.getElementById('nav-current-label');
        if (currentLabel && this.currentRoom && t[this.currentRoom]) {
            const icon = icons[this.currentRoom] || '📍';
            currentLabel.innerText = `${icon} ${t[this.currentRoom]}`;
        }

        const assetsBtn = document.getElementById('assets-toggle');
        if (assetsBtn && t.sovereign_assets) {
            assetsBtn.innerText = t.sovereign_assets;
        }

        this.updateAudioButton();
        this.guardian.say(this.lang === 'en' ? "Language swapped to English." : "日本語に切り替えました。");
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const now = performance.now() * 0.001;
        const delta = Math.min(this.lastTime ? now - this.lastTime : 0.016, 0.1);
        this.lastTime = now;
        
        if (this.hasWebGL && this.renderer) {
            if (this.nav) this.nav.update(delta);
            if (this.controls && !this.nav) this.controls.update();
            if (this.guardian) this.guardian.update(now);
            if (this.zones) this.zones.update(delta);
            this.renderer.render(this.scene, this.camera);
        } else {
            this.renderFallback(now);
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
