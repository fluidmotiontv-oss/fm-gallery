import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PerformanceMonitor } from './PerformanceMonitor.js';
import { Guardian } from './Guardian.js';
import { Zones } from './Zones.js';
import { ebookData, i18n } from './data.js';

class App {
    constructor() {
        this.lang = 'en';
        this.perf = new PerformanceMonitor();
        this.init();
    }

    async init() {
        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x050505);
        this.scene.fog = new THREE.FogExp2(0x050505, 0.05);

        // Camera
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 2, 10);

        // Renderer
        this.canvas = document.getElementById('webgl-canvas');
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: this.perf.getSettings().antiAliasing,
            powerPreference: "high-performance"
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(this.perf.getSettings().pixelRatio);

        // Controls
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.maxPolarAngle = Math.PI / 2;
        this.controls.minDistance = 2;
        this.controls.maxDistance = 30;

        // Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(ambientLight);

        const pointLight = new THREE.PointLight(0x00ffff, 2, 50);
        pointLight.position.set(0, 10, 0);
        this.scene.add(pointLight);

        // Systems
        this.zones = new Zones(this.scene);
        this.guardian = new Guardian(this.scene);

        // UI Events
        this.setupUI();
        
        // Hide loading
        setTimeout(() => {
            document.getElementById('loading-screen').style.opacity = '0';
            setTimeout(() => {
                document.getElementById('loading-screen').classList.add('hidden');
                this.guardian.say(i18n[this.lang].welcome);
            }, 500);
        }, 1500);

        window.addEventListener('resize', () => this.onResize());
        this.animate();
    }

    setupUI() {
        document.getElementById('performance-toggle').addEventListener('click', () => {
            const settings = this.perf.toggle();
            this.renderer.setPixelRatio(settings.pixelRatio);
            document.getElementById('performance-toggle').innerText = this.perf.hq ? 'HQ' : 'Perf';
        });

        document.getElementById('lang-toggle').addEventListener('click', () => {
            this.lang = this.lang === 'en' ? 'jp' : 'en';
            this.updateLanguage();
        });

        document.getElementById('guardian-close').addEventListener('click', () => {
            document.getElementById('guardian-bubble').classList.add('hidden');
        });
    }

    updateLanguage() {
        const t = i18n[this.lang];
        document.getElementById('loading-text').innerText = t.loading;
        document.getElementById('prompt-text').innerText = t.tap_interact;
        // Immediate guardian response in new language
        this.guardian.say(this.lang === 'en' ? "Language swapped to English." : "日本語に切り替えました。");
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const time = performance.now() * 0.001;
        
        this.controls.update();
        this.guardian.update(time);
        this.zones.update(time);
        
        this.renderer.render(this.scene, this.camera);
    }
}

new App();
