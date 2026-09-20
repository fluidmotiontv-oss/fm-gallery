import * as THREE from '../lib/three.module.js';

export class Zones {
    constructor(scene) {
        this.scene = scene;
        this.zones = {};
        this.createEnvironment();
    }

    createEnvironment() {
        const loader = new THREE.TextureLoader();
        const gridTex = loader.load('assets/grid.jpg');
        gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
        gridTex.repeat.set(20, 20);

        // Universal Grid Floor
        const floorGeo = new THREE.PlaneGeometry(100, 100);
        const floorMat = new THREE.MeshPhongMaterial({ 
            map: gridTex,
            emissive: 0x002222,
            emissiveIntensity: 0.5
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        this.scene.add(floor);

        // Decorative Backdrop Panels & Low-Poly Sculptures
        this.createRoomBackdrop('assets/lowpoly_foyer_obelisk.jpg', 0, -8, 12, 6.75);
        this.createLowPolyObelisk(0, -3);

        // Lotus Nexus
        this.createZone('lotus', 20, 0, 0x001111);
        this.createLotus(20, 0);
        this.createRoomBackdrop('assets/lowpoly_lotus_nexus.jpg', 20, -8, 12, 6.75);

        // The Vault
        this.createZone('vault', -20, 0, 0x110000);
        this.createVaultItem(-20, 0);
        this.createRoomBackdrop('assets/lowpoly_vault_relic.jpg', -20, -8, 12, 6.75);

        // Dragon Totem pedestal in gallery
        this.createTotemPedestal(0, 7);
    }

    createRoomBackdrop(imagePath, x, z, width, height) {
        const loader = new THREE.TextureLoader();
        const tex = loader.load(imagePath);
        const geo = new THREE.PlaneGeometry(width, height);
        const mat = new THREE.MeshBasicMaterial({ 
            map: tex, 
            transparent: true,
            opacity: 0.95
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, height / 2, z);
        this.scene.add(mesh);
    }

    createLowPolyObelisk(x, z) {
        const geo = new THREE.ConeGeometry(0.8, 3.5, 4);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x00d4ff,
            roughness: 0.3,
            metalness: 0.8,
            flatShading: true,
            emissive: 0x003344
        });
        const obelisk = new THREE.Mesh(geo, mat);
        obelisk.position.set(x, 1.75, z);
        this.scene.add(obelisk);
        this.obelisk = obelisk;
    }

    createTotemPedestal(x, z) {
        const loader = new THREE.TextureLoader();
        const tex = loader.load('assets/lowpoly_dragon_totem.jpg');
        const boxGeo = new THREE.BoxGeometry(2, 2, 2);
        const boxMat = new THREE.MeshStandardMaterial({
            map: tex,
            roughness: 0.4,
            metalness: 0.6,
            flatShading: true
        });
        const totem = new THREE.Mesh(boxGeo, boxMat);
        totem.position.set(x, 1, z);
        this.scene.add(totem);
        this.totem = totem;
    }

    createZone(id, x, z, color) {
        const geo = new THREE.PlaneGeometry(15, 15);
        const mat = new THREE.MeshPhongMaterial({ color, side: THREE.DoubleSide });
        const plane = new THREE.Mesh(geo, mat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(x, 0.01, z);
        this.scene.add(plane);
        
        this.zones[id] = { position: new THREE.Vector3(x, 0, z) };
    }

    createLotus(x, z) {
        const group = new THREE.Group();
        for (let i = 0; i < 8; i++) {
            const petalGeo = new THREE.SphereGeometry(1, 16, 16);
            petalGeo.scale(0.5, 0.1, 1);
            const petalMat = new THREE.MeshPhongMaterial({ 
                color: 0xff00ff, 
                transparent: true, 
                opacity: 0.6,
                emissive: 0x330033
            });
            const petal = new THREE.Mesh(petalGeo, petalMat);
            petal.rotation.y = (i / 8) * Math.PI * 2;
            petal.position.y = 0.5;
            group.add(petal);
        }
        group.position.set(x, 0, z);
        this.scene.add(group);
        this.lotus = group;
    }

    createVaultItem(x, z) {
        // Glowing Book Model Placeholder
        const geo = new THREE.BoxGeometry(1, 1.4, 0.2);
        const mat = new THREE.MeshPhongMaterial({ color: 0xffff00, emissive: 0x444400 });
        const book = new THREE.Mesh(geo, mat);
        book.position.set(x, 1.2, z);
        this.scene.add(book);
        
        // Pedestal
        const pedGeo = new THREE.CylinderGeometry(0.5, 0.6, 1, 16);
        const pedMat = new THREE.MeshPhongMaterial({ color: 0x333333 });
        const ped = new THREE.Mesh(pedGeo, pedMat);
        ped.position.set(x, 0.5, z);
        this.scene.add(ped);

        this.vaultItem = book;
    }

    update(time) {
        if (this.lotus) {
            this.lotus.rotation.y += 0.005;
            this.lotus.children.forEach((p, i) => {
                p.rotation.x = Math.sin(time + i) * 0.2;
            });
        }
        if (this.vaultItem) {
            this.vaultItem.rotation.y += 0.01;
            this.vaultItem.position.y = 1.2 + Math.sin(time * 2) * 0.05;
        }
        if (this.obelisk) {
            this.obelisk.rotation.y += 0.008;
            this.obelisk.position.y = 1.75 + Math.sin(time * 1.5) * 0.08;
        }
        if (this.totem) {
            this.totem.rotation.y += 0.004;
        }
    }
}
