import * as THREE from '../lib/three.module.js';

export class Guardian {
    constructor(scene) {
        this.scene = scene;
        this.mesh = null;
        this.createPlaceholder();
        this.isTalking = false;
        this.textQueue = [];
    }

    createPlaceholder() {
        // A floating procedural "plasma" sphere as the Dragon 9 avatar
        const group = new THREE.Group();
        
        const geometry = new THREE.SphereGeometry(0.5, 32, 32);
        const material = new THREE.MeshPhongMaterial({
            color: 0x00ffff,
            emissive: 0x008888,
            transparent: true,
            opacity: 0.8,
            wireframe: true
        });
        
        this.mesh = new THREE.Mesh(geometry, material);
        group.add(this.mesh);

        // Core glow
        const coreGeo = new THREE.SphereGeometry(0.2, 16, 16);
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const core = new THREE.Mesh(coreGeo, coreMat);
        group.add(core);

        this.group = group;
        this.group.position.set(2, 1.5, -2);
        this.scene.add(this.group);
    }

    update(time) {
        if (this.group) {
            this.group.position.y = 1.5 + Math.sin(time * 2) * 0.1;
            this.mesh.rotation.y += 0.01;
            this.mesh.rotation.z += 0.005;
        }
    }

    say(text, duration = 5000) {
        const bubble = document.getElementById('guardian-bubble');
        const textBox = document.getElementById('guardian-text');
        
        textBox.innerText = text;
        bubble.classList.remove('hidden');
        
        if (this.hideTimeout) clearTimeout(this.hideTimeout);
        this.hideTimeout = setTimeout(() => {
            bubble.classList.add('hidden');
        }, duration);
    }
}
