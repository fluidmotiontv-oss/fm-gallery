import * as THREE from '../lib/three.module.js';

export class ThemeParkZones {
    constructor(scene) {
        this.scene = scene;
        this.zonesGroup = new THREE.Group();
        this.scene.add(this.zonesGroup);
        this.interactiveObjects = [];

        this.buildAllZones();
    }

    buildAllZones() {
        this.buildFoyer();
        this.buildHalls();
        this.buildLotusNexus();
        this.buildReadingLounge();
        this.buildActionZone();
        this.buildWaterWorld();
        this.buildPipelineTerminal();
        this.buildVault();
    }

    createRoomFloor(x, z, color = 0x0a192f, sizeX = 20, sizeZ = 20) {
        const geom = new THREE.PlaneGeometry(sizeX, sizeZ);
        const mat = new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.4,
            metalness: 0.8,
            side: THREE.DoubleSide
        });
        const floor = new THREE.Mesh(geom, mat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(x, 0, z);
        floor.receiveShadow = true;
        this.zonesGroup.add(floor);

        const grid = new THREE.GridHelper(sizeX, 10, 0x00ffff, 0x1e3a8a);
        grid.position.set(x, 0.01, z);
        this.zonesGroup.add(grid);
    }

    buildFoyer() {
        this.createRoomFloor(0, 0, 0x070d1a, 22, 22);
        
        // Welcome Desk
        const deskGeo = new THREE.BoxGeometry(4, 1.2, 1.5);
        const deskMat = new THREE.MeshStandardMaterial({ color: 0x112240, roughness: 0.2 });
        const desk = new THREE.Mesh(deskGeo, deskMat);
        desk.position.set(0, 0.6, -4);
        desk.userData = { type: 'zoneInfo', zone: 'foyer' };
        this.zonesGroup.add(desk);
        this.interactiveObjects.push(desk);

        // Neon Archway
        const archGeo = new THREE.TorusGeometry(6, 0.15, 16, 100, Math.PI);
        const archMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
        const arch = new THREE.Mesh(archGeo, archMat);
        arch.position.set(0, 0, -10);
        this.zonesGroup.add(arch);
    }

    buildHalls() {
        // Hall I (Chapters 1 & 2)
        this.createRoomFloor(0, -25, 0x0b132b, 18, 30);
        for (let i = 0; i < 2; i++) {
            const paneGeo = new THREE.BoxGeometry(4, 3, 0.2);
            const paneMat = new THREE.MeshStandardMaterial({ color: 0x172a45, emissive: 0x004466, emissiveIntensity: 0.4 });
            const pane = new THREE.Mesh(paneGeo, paneMat);
            pane.position.set(i === 0 ? -5 : 5, 2.5, -20 - (i * 8));
            pane.userData = { type: 'chapter', id: i === 0 ? 'ch1' : 'ch2' };
            this.zonesGroup.add(pane);
            this.interactiveObjects.push(pane);
        }

        // Hall II (Chapters 3 & 4)
        this.createRoomFloor(0, -55, 0x091428, 18, 30);
        for (let i = 0; i < 2; i++) {
            const paneGeo = new THREE.BoxGeometry(4, 3, 0.2);
            const paneMat = new THREE.MeshStandardMaterial({ color: 0x172a45, emissive: 0x004466, emissiveIntensity: 0.4 });
            const pane = new THREE.Mesh(paneGeo, paneMat);
            pane.position.set(i === 0 ? -5 : 5, 2.5, -50 - (i * 8));
            pane.userData = { type: 'chapter', id: i === 0 ? 'ch3' : 'ch4' };
            this.zonesGroup.add(pane);
            this.interactiveObjects.push(pane);
        }
    }

    buildLotusNexus() {
        this.createRoomFloor(30, -25, 0x0d0221, 24, 24);

        // Interactive Zone Information Pillar
        const pillarGeo = new THREE.CylinderGeometry(0.8, 1, 2, 16);
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3b0764, metalness: 0.7 });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(30, 1, -20);
        pillar.userData = { type: 'zoneInfo', zone: 'nexus' };
        this.zonesGroup.add(pillar);
        this.interactiveObjects.push(pillar);

        // 3D WebGL Lotus Flower Visualizer
        this.lotusGroup = new THREE.Group();
        this.lotusGroup.position.set(30, 1.8, -27);
        
        const petalCount = 12;
        for (let i = 0; i < petalCount; i++) {
            const angle = (i / petalCount) * Math.PI * 2;
            const petalGeo = new THREE.ConeGeometry(0.8, 3.2, 4);
            const petalMat = new THREE.MeshStandardMaterial({
                color: 0xff00aa,
                emissive: 0xaa00aa,
                emissiveIntensity: 0.6,
                roughness: 0.3,
                wireframe: true
            });
            const petal = new THREE.Mesh(petalGeo, petalMat);
            petal.rotation.z = Math.PI / 4;
            petal.rotation.y = angle;
            petal.position.set(Math.cos(angle) * 1.5, 0, Math.sin(angle) * 1.5);
            this.lotusGroup.add(petal);
        }
        this.zonesGroup.add(this.lotusGroup);
    }

    buildReadingLounge() {
        this.createRoomFloor(-30, -25, 0x101820, 24, 24);

        const kioskGeo = new THREE.CylinderGeometry(1, 1.2, 2, 16);
        const kioskMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.9 });
        const kiosk = new THREE.Mesh(kioskGeo, kioskMat);
        kiosk.position.set(-30, 1, -25);
        this.zonesGroup.add(kiosk);

        const tabGeo = new THREE.BoxGeometry(2.5, 1.8, 0.1);
        const tabMat = new THREE.MeshBasicMaterial({ color: 0x00ffcc });
        const tablet = new THREE.Mesh(tabGeo, tabMat);
        tablet.position.set(-30, 2.5, -25);
        tablet.rotation.x = -0.3;
        tablet.userData = { type: 'zoneInfo', zone: 'lounge' };
        this.zonesGroup.add(tablet);
        this.interactiveObjects.push(tablet);
    }

    buildActionZone() {
        this.createRoomFloor(30, -55, 0x1f1a0a, 24, 24);

        const rampGeo = new THREE.BoxGeometry(6, 1.5, 4);
        const rampMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
        const ramp = new THREE.Mesh(rampGeo, rampMat);
        ramp.position.set(30, 0.75, -55);
        ramp.rotation.y = 0.5;
        ramp.userData = { type: 'zoneInfo', zone: 'action' };
        this.zonesGroup.add(ramp);
        this.interactiveObjects.push(ramp);
    }

    buildWaterWorld() {
        this.createRoomFloor(-30, -55, 0x022c22, 24, 24);

        const poolGeo = new THREE.BoxGeometry(14, 0.5, 10);
        const poolMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.7, roughness: 0.1 });
        const pool = new THREE.Mesh(poolGeo, poolMat);
        pool.position.set(-30, 0.25, -55);
        pool.userData = { type: 'zoneInfo', zone: 'water' };
        this.zonesGroup.add(pool);
        this.interactiveObjects.push(pool);
    }

    buildPipelineTerminal() {
        this.createRoomFloor(0, -80, 0x111827, 20, 20);

        const consoleGeo = new THREE.BoxGeometry(3, 1.2, 1.5);
        const consoleMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.8 });
        const consoleMesh = new THREE.Mesh(consoleGeo, consoleMat);
        consoleMesh.position.set(0, 0.6, -80);
        consoleMesh.userData = { type: 'pipeline' };
        this.zonesGroup.add(consoleMesh);
        this.interactiveObjects.push(consoleMesh);
    }

    buildVault() {
        this.createRoomFloor(0, -105, 0x18181b, 22, 22);

        const pedGeo = new THREE.CylinderGeometry(1.5, 1.8, 1.5, 32);
        const pedMat = new THREE.MeshStandardMaterial({ color: 0x713f12, metalness: 0.8, roughness: 0.2 });
        const pedestal = new THREE.Mesh(pedGeo, pedMat);
        pedestal.position.set(0, 0.75, -105);
        this.zonesGroup.add(pedestal);

        const bookGeo = new THREE.BoxGeometry(1.6, 2.2, 0.4);
        const bookMat = new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xd97706,
            emissiveIntensity: 0.8,
            metalness: 0.5,
            roughness: 0.2
        });
        this.centralBook = new THREE.Mesh(bookGeo, bookMat);
        this.centralBook.position.set(0, 2.3, -105);
        this.centralBook.userData = { type: 'vaultBook' };
        this.zonesGroup.add(this.centralBook);
        this.interactiveObjects.push(this.centralBook);
    }

    update(delta) {
        if (this.lotusGroup) {
            this.lotusGroup.rotation.y += delta * 0.5;
        }
        if (this.centralBook) {
            this.centralBook.rotation.y += delta * 0.8;
            this.centralBook.position.y = 2.3 + Math.sin(Date.now() * 0.003) * 0.15;
        }
    }
}

export const Zones = ThemeParkZones;
export default ThemeParkZones;

