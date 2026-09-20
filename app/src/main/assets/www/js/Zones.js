import * as THREE from '../lib/three.module.js';

export class ThemeParkZones {
    constructor(scene) {
        this.scene = scene;
        this.zonesGroup = new THREE.Group();
        this.scene.add(this.zonesGroup);
        this.interactiveObjects = [];
        this.textureLoader = new THREE.TextureLoader();

        // Load Sovereign Asset Textures
        this.textures = {
            ch1: this.textureLoader.load('assets/ch1_hero_origin_anamorphic.png'),
            ch2: this.textureLoader.load('assets/ch2_hero_kinetic_lotus.png'),
            ch3: this.textureLoader.load('assets/ch3_hero_vault_pedestal.png'),
            license: this.textureLoader.load('assets/ch3_license_emblem.png'),
            foyerTotem: this.textureLoader.load('assets/lowpoly_foyer_obelisk.jpg'),
            lotusNexus: this.textureLoader.load('assets/lowpoly_lotus_nexus.jpg'),
            vaultRelic: this.textureLoader.load('assets/lowpoly_vault_relic.jpg'),
            dragonTotem: this.textureLoader.load('assets/lowpoly_dragon_totem.jpg')
        };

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

    createGalleryDisplayPane(x, y, z, rotY, texture, assetId, emissiveColor = 0x00ffff, width = 5.6, height = 2.8) {
        const group = new THREE.Group();
        group.position.set(x, y, z);
        group.rotation.y = rotY;

        // Front Artwork Display Screen
        const paneGeo = new THREE.PlaneGeometry(width, height);
        const paneMat = new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.2,
            metalness: 0.3,
            emissive: emissiveColor,
            emissiveIntensity: 0.25,
            side: THREE.DoubleSide
        });
        const pane = new THREE.Mesh(paneGeo, paneMat);
        pane.userData = { type: 'sovereignAsset', assetId: assetId, interactive: true };
        group.add(pane);
        this.interactiveObjects.push(pane);

        // Frame back & borders
        const frameGeo = new THREE.BoxGeometry(width + 0.3, height + 0.3, 0.2);
        const frameMat = new THREE.MeshStandardMaterial({
            color: 0x0c1e34,
            metalness: 0.9,
            roughness: 0.1
        });
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.set(0, 0, -0.11);
        group.add(frame);

        // Neon Edge Bevels
        const edgeGeo = new THREE.BoxGeometry(width + 0.4, height + 0.4, 0.05);
        const edgeMat = new THREE.MeshBasicMaterial({ color: emissiveColor, wireframe: true });
        const edge = new THREE.Mesh(edgeGeo, edgeMat);
        edge.position.set(0, 0, 0.01);
        group.add(edge);

        this.zonesGroup.add(group);
        return group;
    }

    buildFoyer() {
        this.createRoomFloor(0, 0, 0x070d1a, 22, 22);
        
        // Welcome Desk / Orientation Terminal
        const deskGeo = new THREE.BoxGeometry(4, 1.2, 1.5);
        const deskMat = new THREE.MeshStandardMaterial({ color: 0x112240, roughness: 0.2 });
        const desk = new THREE.Mesh(deskGeo, deskMat);
        desk.position.set(0, 0.6, -4);
        desk.userData = { type: 'zoneInfo', zone: 'foyer', interactive: true };
        this.zonesGroup.add(desk);
        this.interactiveObjects.push(desk);

        // Foyer Sovereign Obelisk Totem
        const obeliskGeo = new THREE.BoxGeometry(1.8, 4.5, 1.8);
        const obeliskMat = new THREE.MeshStandardMaterial({
            map: this.textures.foyerTotem,
            roughness: 0.3,
            metalness: 0.6,
            emissive: 0x00ffff,
            emissiveIntensity: 0.2
        });
        const obelisk = new THREE.Mesh(obeliskGeo, obeliskMat);
        obelisk.position.set(-6.5, 2.25, 0);
        obelisk.userData = { type: 'sovereignAsset', assetId: 'foyerTotem', interactive: true };
        this.zonesGroup.add(obelisk);
        this.interactiveObjects.push(obelisk);

        // Neon Archway
        const archGeo = new THREE.TorusGeometry(6, 0.15, 16, 100, Math.PI);
        const archMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
        const arch = new THREE.Mesh(archGeo, archMat);
        arch.position.set(0, 0, -10);
        this.zonesGroup.add(arch);
    }

    buildHalls() {
        // Hall I (Chapters 1 & 2 Gallery)
        this.createRoomFloor(0, -25, 0x0b132b, 18, 30);
        
        // Ch1 "The Origin" Anamorphic Still (Left Wall)
        this.createGalleryDisplayPane(-5.8, 2.8, -20, Math.PI / 6, this.textures.ch1, 'ch1', 0x00ffff, 5.2, 2.6);

        // Ch2 "Kinetic Synthesis" Lotus Still (Right Wall)
        this.createGalleryDisplayPane(5.8, 2.8, -28, -Math.PI / 6, this.textures.ch2, 'ch2', 0xff00aa, 5.2, 2.6);

        // Hall II (Chapters 3 & Dragon Totem Gallery)
        this.createRoomFloor(0, -55, 0x091428, 18, 30);

        // Ch3 "Quantum Horizon" Vault Keyframe (Left Wall)
        this.createGalleryDisplayPane(-5.8, 2.8, -50, Math.PI / 6, this.textures.ch3, 'ch3', 0xffaa00, 5.2, 2.6);

        // Dragon 9 Totem Showcase (Right Wall)
        const totemGeo = new THREE.BoxGeometry(2, 4.8, 2);
        const totemMat = new THREE.MeshStandardMaterial({
            map: this.textures.dragonTotem,
            roughness: 0.3,
            metalness: 0.7,
            emissive: 0x00ffcc,
            emissiveIntensity: 0.3
        });
        const totem = new THREE.Mesh(totemGeo, totemMat);
        totem.position.set(5.8, 2.4, -58);
        totem.userData = { type: 'sovereignAsset', assetId: 'dragonTotem', interactive: true };
        this.zonesGroup.add(totem);
        this.interactiveObjects.push(totem);
    }

    buildLotusNexus() {
        this.createRoomFloor(30, -25, 0x0d0221, 24, 24);

        // Interactive Zone Information Pillar with Lotus Texture
        const pillarGeo = new THREE.CylinderGeometry(0.9, 1.1, 2.2, 16);
        const pillarMat = new THREE.MeshStandardMaterial({
            map: this.textures.lotusNexus,
            color: 0xaa2288,
            metalness: 0.7,
            roughness: 0.2
        });
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(30, 1.1, -20);
        pillar.userData = { type: 'sovereignAsset', assetId: 'ch2', interactive: true };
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
        tablet.userData = { type: 'zoneInfo', zone: 'lounge', interactive: true };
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
        ramp.userData = { type: 'zoneInfo', zone: 'action', interactive: true };
        this.zonesGroup.add(ramp);
        this.interactiveObjects.push(ramp);
    }

    buildWaterWorld() {
        this.createRoomFloor(-30, -55, 0x022c22, 24, 24);

        const poolGeo = new THREE.BoxGeometry(14, 0.5, 10);
        const poolMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.7, roughness: 0.1 });
        const pool = new THREE.Mesh(poolGeo, poolMat);
        pool.position.set(-30, 0.25, -55);
        pool.userData = { type: 'zoneInfo', zone: 'water', interactive: true };
        this.zonesGroup.add(pool);
        this.interactiveObjects.push(pool);
    }

    buildPipelineTerminal() {
        this.createRoomFloor(0, -80, 0x111827, 20, 20);

        const consoleGeo = new THREE.BoxGeometry(3, 1.2, 1.5);
        const consoleMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.8 });
        const consoleMesh = new THREE.Mesh(consoleGeo, consoleMat);
        consoleMesh.position.set(0, 0.6, -80);
        consoleMesh.userData = { type: 'pipeline', interactive: true };
        this.zonesGroup.add(consoleMesh);
        this.interactiveObjects.push(consoleMesh);
    }

    buildVault() {
        this.createRoomFloor(0, -105, 0x18181b, 22, 22);

        // Vault Relic Pedestal
        const pedGeo = new THREE.CylinderGeometry(1.6, 2.0, 1.6, 32);
        const pedMat = new THREE.MeshStandardMaterial({
            map: this.textures.vaultRelic,
            roughness: 0.3,
            metalness: 0.8
        });
        const pedestal = new THREE.Mesh(pedGeo, pedMat);
        pedestal.position.set(0, 0.8, -105);
        pedestal.userData = { type: 'sovereignAsset', assetId: 'ch3', interactive: true };
        this.zonesGroup.add(pedestal);
        this.interactiveObjects.push(pedestal);

        // Central Holographic Book with License Emblem Cover
        const bookGeo = new THREE.BoxGeometry(1.8, 2.4, 0.45);
        const bookMat = new THREE.MeshStandardMaterial({
            map: this.textures.license,
            emissive: 0xd97706,
            emissiveIntensity: 0.6,
            metalness: 0.6,
            roughness: 0.2
        });
        this.centralBook = new THREE.Mesh(bookGeo, bookMat);
        this.centralBook.position.set(0, 2.4, -105);
        this.centralBook.userData = { type: 'sovereignAsset', assetId: 'license', interactive: true };
        this.zonesGroup.add(this.centralBook);
        this.interactiveObjects.push(this.centralBook);
    }

    update(delta) {
        if (this.lotusGroup) {
            this.lotusGroup.rotation.y += delta * 0.5;
        }
        if (this.centralBook) {
            this.centralBook.rotation.y += delta * 0.8;
            this.centralBook.position.y = 2.4 + Math.sin(Date.now() * 0.003) * 0.15;
        }
    }
}

export const Zones = ThemeParkZones;
export default ThemeParkZones;

