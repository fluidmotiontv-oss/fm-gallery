import * as THREE from '../lib/three.module.js';

// Pre-allocated reusable math structures to ensure ZERO garbage collection in the 60+ FPS loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _targetVelocity = new THREE.Vector3();
const _nextPosition = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDirection = new THREE.Vector3(0, -1, 0);
const _tempBox = new THREE.Box3();
const _playerBox = new THREE.Box3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * High-performance Navigation Controller supporting:
 * - Desktop: WASD / Arrow Keys + Mouse Look / Orbit
 * - Mobile: Dual Touch (Left Virtual Joystick + Right Drag-to-Look)
 * - Collision detection against room boundaries & interactive obstacles
 * - Programmatic smooth camera tweening / portal transitions
 * - Zero GC per-frame allocations
 */
export class NavigationController {
    constructor(camera, domElement, scene, options = {}) {
        this.camera = camera;
        this.domElement = domElement || document.body;
        this.scene = scene;

        // Configuration
        this.moveSpeed = options.moveSpeed || 10.0;
        this.runMultiplier = options.runMultiplier || 1.8;
        this.lookSpeed = options.lookSpeed || 0.0025;
        this.damping = options.damping || 0.12;
        this.playerHeight = options.playerHeight || 1.8;

        // State
        this.enabled = true;
        this.velocity = new THREE.Vector3();
        this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
        this.targetEuler = new THREE.Euler(0, 0, 0, 'YXZ');
        
        // Key States
        this.keys = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            run: false
        };

        // Mobile Touch States
        this.touchState = {
            moveTouchId: null,
            lookTouchId: null,
            moveStart: { x: 0, y: 0 },
            moveCurrent: { x: 0, y: 0 },
            lookPrev: { x: 0, y: 0 }
        };

        // Mouse Drag States
        this.isMouseDown = false;
        this.mousePrev = { x: 0, y: 0 };

        // Collision & Boundaries
        this.colliders = [];
        this.roomBounds = [
            // Foyer
            new THREE.Box3(new THREE.Vector3(-11, 0, -11), new THREE.Vector3(11, 8, 11)),
            // Hall I (Ch 1 & 2)
            new THREE.Box3(new THREE.Vector3(-9, 0, -40), new THREE.Vector3(9, 8, -10)),
            // Hall II (Ch 3 & 4)
            new THREE.Box3(new THREE.Vector3(-9, 0, -70), new THREE.Vector3(9, 8, -40)),
            // Lotus Nexus
            new THREE.Box3(new THREE.Vector3(18, 0, -37), new THREE.Vector3(42, 8, -13)),
            // Reading Lounge
            new THREE.Box3(new THREE.Vector3(-42, 0, -37), new THREE.Vector3(-18, 8, -13)),
            // Action Zone
            new THREE.Box3(new THREE.Vector3(18, 0, -67), new THREE.Vector3(42, 8, -43)),
            // Water World
            new THREE.Box3(new THREE.Vector3(-42, 0, -67), new THREE.Vector3(-18, 8, -43)),
            // Pipeline Terminal
            new THREE.Box3(new THREE.Vector3(-10, 0, -90), new THREE.Vector3(10, 8, -70)),
            // The Vault
            new THREE.Box3(new THREE.Vector3(-11, 0, -116), new THREE.Vector3(11, 8, -94))
        ];

        // Smooth Camera Transition (Tweening) State
        this.transition = {
            active: false,
            startTime: 0,
            duration: 1500,
            startPos: new THREE.Vector3(),
            targetPos: new THREE.Vector3(),
            startEuler: new THREE.Euler(0, 0, 0, 'YXZ'),
            targetEuler: new THREE.Euler(0, 0, 0, 'YXZ'),
            onComplete: null
        };

        this.init();
    }

    init() {
        this.euler.setFromQuaternion(this.camera.quaternion);
        this.targetEuler.copy(this.euler);

        this.setupKeyboardListeners();
        this.setupMouseListeners();
        this.setupTouchListeners();
        this.createVirtualJoystickUI();
    }

    setColliders(objects) {
        this.colliders = objects || [];
    }

    setupKeyboardListeners() {
        window.addEventListener('keydown', (e) => {
            if (!this.enabled || this.transition.active) return;
            switch (e.code) {
                case 'KeyW':
                case 'ArrowUp':
                    this.keys.forward = true;
                    break;
                case 'KeyS':
                case 'ArrowDown':
                    this.keys.backward = true;
                    break;
                case 'KeyA':
                case 'ArrowLeft':
                    this.keys.left = true;
                    break;
                case 'KeyD':
                case 'ArrowRight':
                    this.keys.right = true;
                    break;
                case 'ShiftLeft':
                case 'ShiftRight':
                    this.keys.run = true;
                    break;
            }
        });

        window.addEventListener('keyup', (e) => {
            switch (e.code) {
                case 'KeyW':
                case 'ArrowUp':
                    this.keys.forward = false;
                    break;
                case 'KeyS':
                case 'ArrowDown':
                    this.keys.backward = false;
                    break;
                case 'KeyA':
                case 'ArrowLeft':
                    this.keys.left = false;
                    break;
                case 'KeyD':
                case 'ArrowRight':
                    this.keys.right = false;
                    break;
                case 'ShiftLeft':
                case 'ShiftRight':
                    this.keys.run = false;
                    break;
            }
        });
    }

    setupMouseListeners() {
        this.domElement.addEventListener('mousedown', (e) => {
            if (!this.enabled || e.button !== 0) return;
            this.isMouseDown = true;
            this.mousePrev.x = e.clientX;
            this.mousePrev.y = e.clientY;
        });

        window.addEventListener('mousemove', (e) => {
            if (!this.enabled || !this.isMouseDown || this.transition.active) return;
            const dx = e.clientX - this.mousePrev.x;
            const dy = e.clientY - this.mousePrev.y;
            this.mousePrev.x = e.clientX;
            this.mousePrev.y = e.clientY;

            this.targetEuler.y -= dx * this.lookSpeed;
            this.targetEuler.x -= dy * this.lookSpeed;
            // Pitch clamp [-85°, 85°]
            this.targetEuler.x = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.targetEuler.x));
        });

        window.addEventListener('mouseup', () => {
            this.isMouseDown = false;
        });
    }

    setupTouchListeners() {
        const touchZone = this.domElement;

        touchZone.addEventListener('touchstart', (e) => {
            if (!this.enabled || this.transition.active) return;
            const halfWidth = window.innerWidth / 2;

            for (let i = 0; i < e.changedTouches.length; i++) {
                const touch = e.changedTouches[i];
                if (touch.clientX < halfWidth && this.touchState.moveTouchId === null) {
                    // Left screen half: Virtual movement joystick
                    this.touchState.moveTouchId = touch.identifier;
                    this.touchState.moveStart.x = touch.clientX;
                    this.touchState.moveStart.y = touch.clientY;
                    this.touchState.moveCurrent.x = touch.clientX;
                    this.touchState.moveCurrent.y = touch.clientY;
                    this.updateJoystickUI(true);
                } else if (touch.clientX >= halfWidth && this.touchState.lookTouchId === null) {
                    // Right screen half: Drag to look
                    this.touchState.lookTouchId = touch.identifier;
                    this.touchState.lookPrev.x = touch.clientX;
                    this.touchState.lookPrev.y = touch.clientY;
                }
            }
        }, { passive: false });

        touchZone.addEventListener('touchmove', (e) => {
            if (!this.enabled || this.transition.active) return;
            for (let i = 0; i < e.changedTouches.length; i++) {
                const touch = e.changedTouches[i];
                if (touch.identifier === this.touchState.moveTouchId) {
                    this.touchState.moveCurrent.x = touch.clientX;
                    this.touchState.moveCurrent.y = touch.clientY;
                    this.updateJoystickUI(true);
                } else if (touch.identifier === this.touchState.lookTouchId) {
                    const dx = touch.clientX - this.touchState.lookPrev.x;
                    const dy = touch.clientY - this.touchState.lookPrev.y;
                    this.touchState.lookPrev.x = touch.clientX;
                    this.touchState.lookPrev.y = touch.clientY;

                    this.targetEuler.y -= dx * this.lookSpeed * 1.5;
                    this.targetEuler.x -= dy * this.lookSpeed * 1.5;
                    this.targetEuler.x = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, this.targetEuler.x));
                }
            }
        }, { passive: false });

        const onTouchEnd = (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const touch = e.changedTouches[i];
                if (touch.identifier === this.touchState.moveTouchId) {
                    this.touchState.moveTouchId = null;
                    this.updateJoystickUI(false);
                } else if (touch.identifier === this.touchState.lookTouchId) {
                    this.touchState.lookTouchId = null;
                }
            }
        };

        touchZone.addEventListener('touchend', onTouchEnd);
        touchZone.addEventListener('touchcancel', onTouchEnd);
    }

    createVirtualJoystickUI() {
        if (document.getElementById('virtual-joystick-base')) return;

        const base = document.createElement('div');
        base.id = 'virtual-joystick-base';
        base.style.cssText = `
            position: fixed;
            bottom: 30px;
            left: 30px;
            width: 100px;
            height: 100px;
            border-radius: 50%;
            background: rgba(0, 255, 255, 0.1);
            border: 2px solid rgba(0, 255, 255, 0.4);
            pointer-events: none;
            display: none;
            z-index: 50;
            backdrop-filter: blur(4px);
        `;

        const thumb = document.createElement('div');
        thumb.id = 'virtual-joystick-thumb';
        thumb.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            width: 40px;
            height: 40px;
            margin-left: -20px;
            margin-top: -20px;
            border-radius: 50%;
            background: rgba(0, 255, 255, 0.6);
            box-shadow: 0 0 10px rgba(0, 255, 255, 0.8);
            transform: translate(0px, 0px);
        `;

        base.appendChild(thumb);
        document.body.appendChild(base);
        this.joystickBase = base;
        this.joystickThumb = thumb;
    }

    updateJoystickUI(active) {
        if (!this.joystickBase || !this.joystickThumb) return;
        if (!active) {
            this.joystickBase.style.display = 'none';
            this.joystickThumb.style.transform = 'translate(0px, 0px)';
            return;
        }

        this.joystickBase.style.display = 'block';
        this.joystickBase.style.left = `${this.touchState.moveStart.x - 50}px`;
        this.joystickBase.style.top = `${this.touchState.moveStart.y - 50}px`;

        const dx = this.touchState.moveCurrent.x - this.touchState.moveStart.x;
        const dy = this.touchState.moveCurrent.y - this.touchState.moveStart.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const maxDist = 45;
        const angle = Math.atan2(dy, dx);
        const clampedDist = Math.min(dist, maxDist);

        const thumbX = Math.cos(angle) * clampedDist;
        const thumbY = Math.sin(angle) * clampedDist;

        this.joystickThumb.style.transform = `translate(${thumbX}px, ${thumbY}px)`;
    }

    /**
     * Programmatically tween camera to a target room/zone position with smooth easing
     */
    transitionTo(targetPos, targetLookAt, duration = 1200, onComplete = null) {
        this.transition.active = true;
        this.transition.startTime = performance.now();
        this.transition.duration = duration;
        this.transition.startPos.copy(this.camera.position);
        this.transition.targetPos.copy(targetPos);
        this.transition.onComplete = onComplete;

        // Calculate target Euler rotation from targetLookAt
        if (targetLookAt) {
            const dummyCamera = this.camera.clone();
            dummyCamera.position.copy(targetPos);
            dummyCamera.lookAt(targetLookAt);
            this.transition.targetEuler.setFromQuaternion(dummyCamera.quaternion);
        } else {
            this.transition.targetEuler.copy(this.targetEuler);
        }

        this.transition.startEuler.copy(this.euler);
    }

    checkRoomBoundaries(pos) {
        // Must be inside at least one connected room bounding box
        for (let i = 0; i < this.roomBounds.length; i++) {
            if (this.roomBounds[i].containsPoint(pos)) {
                return true;
            }
        }
        return false;
    }

    checkObstacleCollisions(pos) {
        _playerBox.min.set(pos.x - 0.5, pos.y - 1.5, pos.z - 0.5);
        _playerBox.max.set(pos.x + 0.5, pos.y + 0.5, pos.z + 0.5);

        for (let i = 0; i < this.colliders.length; i++) {
            const obj = this.colliders[i];
            if (!obj.geometry) continue;

            if (!obj.geometry.boundingBox) {
                obj.geometry.computeBoundingBox();
            }
            _tempBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);

            if (_playerBox.intersectsBox(_tempBox)) {
                return true; // Collision detected
            }
        }
        return false;
    }

    update(delta = 0.016) {
        if (!this.enabled) return;

        // Handle active transition tween
        if (this.transition.active) {
            const elapsed = performance.now() - this.transition.startTime;
            const progress = Math.min(elapsed / this.transition.duration, 1.0);
            
            // Smooth cubic ease-in-out
            const ease = progress < 0.5
                ? 4 * progress * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 3) / 2;

            this.camera.position.lerpVectors(this.transition.startPos, this.transition.targetPos, ease);

            // Interpolate Euler angles
            this.euler.x = THREE.MathUtils.lerp(this.transition.startEuler.x, this.transition.targetEuler.x, ease);
            this.euler.y = THREE.MathUtils.lerp(this.transition.startEuler.y, this.transition.targetEuler.y, ease);
            this.targetEuler.copy(this.euler);
            this.camera.quaternion.setFromEuler(this.euler);

            if (progress >= 1.0) {
                this.transition.active = false;
                if (typeof this.transition.onComplete === 'function') {
                    this.transition.onComplete();
                }
            }
            return;
        }

        // Smooth Look Damping
        this.euler.x = THREE.MathUtils.damp(this.euler.x, this.targetEuler.x, 15, delta);
        this.euler.y = THREE.MathUtils.damp(this.euler.y, this.targetEuler.y, 15, delta);
        this.camera.quaternion.setFromEuler(this.euler);

        // Movement Direction Vector Calculation
        _moveDir.set(0, 0, 0);

        // Keyboard inputs
        if (this.keys.forward) _moveDir.z -= 1;
        if (this.keys.backward) _moveDir.z += 1;
        if (this.keys.left) _moveDir.x -= 1;
        if (this.keys.right) _moveDir.x += 1;

        // Touch Joystick inputs
        if (this.touchState.moveTouchId !== null) {
            const dx = this.touchState.moveCurrent.x - this.touchState.moveStart.x;
            const dy = this.touchState.moveCurrent.y - this.touchState.moveStart.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 8) {
                _moveDir.x += (dx / 45);
                _moveDir.z += (dy / 45);
            }
        }

        if (_moveDir.lengthSq() > 0) {
            _moveDir.normalize();
        }

        // Project movement direction onto camera planar heading (Yaw only)
        _forward.set(0, 0, -1).applyAxisAngle(_up, this.euler.y);
        _right.set(1, 0, 0).applyAxisAngle(_up, this.euler.y);

        const currentSpeed = (this.keys.run ? this.moveSpeed * this.runMultiplier : this.moveSpeed);
        _targetVelocity.set(0, 0, 0);
        _targetVelocity.addScaledVector(_forward, -_moveDir.z * currentSpeed);
        _targetVelocity.addScaledVector(_right, _moveDir.x * currentSpeed);

        // Smooth Acceleration & Deceleration (Damping)
        this.velocity.lerp(_targetVelocity, 1.0 - Math.exp(-this.damping * 60 * delta));

        if (this.velocity.lengthSq() > 0.0001) {
            _nextPosition.copy(this.camera.position);

            // Test X movement with collision checks
            _nextPosition.x += this.velocity.x * delta;
            if (this.checkRoomBoundaries(_nextPosition) && !this.checkObstacleCollisions(_nextPosition)) {
                this.camera.position.x = _nextPosition.x;
            }

            // Test Z movement with collision checks
            _nextPosition.copy(this.camera.position);
            _nextPosition.z += this.velocity.z * delta;
            if (this.checkRoomBoundaries(_nextPosition) && !this.checkObstacleCollisions(_nextPosition)) {
                this.camera.position.z = _nextPosition.z;
            }
        }

        // Lock player height
        this.camera.position.y = this.playerHeight;
    }
}
