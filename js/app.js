// app.js

/**
 * Component to handle AR Hit Test and placement
 */
AFRAME.registerComponent('ar-hit-test-listener', {
    init: function () {
        this.reticle = document.querySelector('#reticle');
        this.hamsterContainer = document.querySelector('#hamster-container');
        this.isHamsterSpawned = false;

        // "select" event corresponds to screen tap or controller trigger in WebXR
        this.el.sceneEl.addEventListener('select', (event) => {
            if (this.reticle.getAttribute('visible') && !this.isHamsterSpawned) {
                // Spawn hamster at reticle position
                this.spawnHamster(this.reticle.object3D.position, this.reticle.object3D.rotation);
            }
        });
    },

    tick: function () {
        // Need to get access to the underlying WebXR session to get hit-test results
        // A-Frame handles most of this if we separate logic, but simplistic approach:
        // Actually, A-Frame's 'ar-hit-test' system (if using a component offering it) would be easier.
        // However, standard A-Frame 'hit-test' feature in <a-scene> updates the reticle if we configure it?
        // Let's rely on manual hit test raycasting if needed, but A-Frame has built-in 'ar-hit-test' *component* in 'aframe-ar' or similar.
        // For vanilla A-Frame 1.5.0, user usually implements a hit-test loop or uses a library.
        // Wait, <a-scene webxr="requiredFeatures: hit-test"> enables the feature.
        // But mapped reticle placement typically requires a component that queries the XRFrame.
        
        const scene = this.el.sceneEl;
        const renderer = scene.renderer;
        const session = renderer.xr.getSession();
        
        if (!session) return;
        
        // Check if we have a hit-test source (this is usually set up by the system or manual code)
        // To simplify, let's use a standard pattern for A-Frame WebXR Hit Test
        // NOTE: Without an external component like 'ar-hit-test', we need raw XR code here.
        // Implementation below is a simplified version of what 'ar-hit-test' components do.
        
        if (!this.viewerSpace) {
            session.requestReferenceSpace('viewer').then((space) => {
                this.viewerSpace = space;
                session.requestHitTestSource({ space: this.viewerSpace }).then((source) => {
                    this.hitTestSource = source;
                });
            });
        }
        
        if (this.hitTestSource && !this.isHamsterSpawned) {
            const frame = scene.frame;
            if (!frame) return;
            
            const hitTestResults = frame.getHitTestResults(this.hitTestSource);
            if (hitTestResults.length > 0) {
                const pose = hitTestResults[hitTestResults.length-1].getPose(renderer.xr.getReferenceSpace());
                
                this.reticle.setAttribute('visible', 'true');
                this.reticle.object3D.position.copy(pose.transform.position);
                this.reticle.object3D.quaternion.copy(pose.transform.orientation);
            } else {
                this.reticle.setAttribute('visible', 'false');
            }
        }
    },
    
    spawnHamster: function (position, rotation) {
        this.isHamsterSpawned = true;
        this.reticle.setAttribute('visible', 'false');
        
        // Create Hamster Entity
        const hamster = document.createElement('a-entity');
        hamster.setAttribute('position', position);
        hamster.setAttribute('rotation', {x: 0, y: 0, z: 0}); // Keep upright
        hamster.setAttribute('hamster-behavior', ''); // Attach behavior
        
        // --- Constructing the Visuals (Primitive Art) ---
        // Body
        const body = document.createElement('a-sphere');
        body.setAttribute('color', '#D4A373'); // Hamster brown
        body.setAttribute('radius', '0.05');
        body.setAttribute('scale', '1 0.8 1.2'); // Oval shape
        body.setAttribute('position', '0 0.05 0'); // Lift so bottom touches ground
        hamster.appendChild(body);
        
        // Head/Face details grouped
        // Nose/Mouth area
        const snout = document.createElement('a-sphere');
        snout.setAttribute('color', '#FFF'); // White snout
        snout.setAttribute('radius', '0.025');
        snout.setAttribute('position', '0 0.04 -0.05');
        snout.setAttribute('scale', '1 0.8 0.5');
        body.appendChild(snout); // Attach to body

        const nose = document.createElement('a-sphere');
        nose.setAttribute('color', 'pink');
        nose.setAttribute('radius', '0.005');
        nose.setAttribute('position', '0 0.05 -0.065');
        body.appendChild(nose);

        // Eyes
        const leftEye = document.createElement('a-sphere');
        leftEye.setAttribute('color', 'black');
        leftEye.setAttribute('radius', '0.005');
        leftEye.setAttribute('position', '-0.02 0.06 -0.04');
        body.appendChild(leftEye);
        
        const rightEye = document.createElement('a-sphere');
        rightEye.setAttribute('color', 'black');
        rightEye.setAttribute('radius', '0.005');
        rightEye.setAttribute('position', '0.02 0.06 -0.04');
        body.appendChild(rightEye);

        // Ears
        const leftEar = document.createElement('a-sphere');
        leftEar.setAttribute('color', '#D4A373');
        leftEar.setAttribute('radius', '0.015');
        leftEar.setAttribute('position', '-0.035 0.08 -0.01');
        body.appendChild(leftEar);
        
        const rightEar = document.createElement('a-sphere');
        rightEar.setAttribute('color', '#D4A373');
        rightEar.setAttribute('radius', '0.015');
        rightEar.setAttribute('position', '0.035 0.08 -0.01');
        body.appendChild(rightEar);
        
        this.hamsterContainer.appendChild(hamster);
    }
});

/**
 * Hamster autonomous behavior
 */
AFRAME.registerComponent('hamster-behavior', {
    init: function () {
        this.direction = new THREE.Vector3(0, 0, -1);
        this.speed = 0.1; // m/s
        this.state = 'idle'; // idle, move, rotate
        this.stateTimer = 0;
        
        // Random start rotation
        this.el.object3D.rotation.y = Math.random() * Math.PI * 2;
        this.updateDirection();
    },
    
    updateDirection: function() {
        // Get forward vector from current rotation
        this.direction.set(0, 0, -1);
        this.direction.applyEuler(this.el.object3D.rotation);
        this.direction.normalize();
    },

    tick: function (time, timeDelta) {
        const deltaSeconds = timeDelta / 1000;
        this.stateTimer -= deltaSeconds;
        
        if (this.stateTimer <= 0) {
            this.pickNewState();
        }
        
        if (this.state === 'move') {
            // Move forward
            const currentPos = this.el.object3D.position;
            currentPos.addScaledVector(this.direction, this.speed * deltaSeconds);
            
            // Hop animation (simple sine)
            const hopHeight = Math.abs(Math.sin(time * 0.01)) * 0.01;
            this.el.object3D.position.y = currentPos.y; // Keep base y, modifying specific visual mesh would be better but this is ok for simple entity
            // Actually, if we move the whole entity Y, it might float. 
            // Better to just move X/Z and assume flat floor for now.
            // Let's add hop to the body child if possible, but for now just sliding is safer for floor contact.
            // Or add slight bobbing to Y:
            // this.el.object3D.position.y = Math.abs(Math.sin(time * 0.015)) * 0.02;
        } else if (this.state === 'rotate') {
            // Rotate smoothly
            const rotSpeed = 2.0; // rad/s
            this.el.object3D.rotation.y += rotSpeed * deltaSeconds;
            this.updateDirection();
        }
    },
    
    pickNewState: function() {
        const rand = Math.random();
        if (rand < 0.6) {
            this.state = 'move';
            this.stateTimer = 1 + Math.random() * 2; // Move for 1-3s
        } else if (rand < 0.9) {
            this.state = 'idle';
            this.stateTimer = 0.5 + Math.random() * 1; // Pause for 0.5-1.5s
        } else {
            this.state = 'rotate';
            this.stateTimer = 0.5 + Math.random() * 0.5; // Turn for a bit
        }
    }
});

// Attach the listener to the scene
document.querySelector('a-scene').setAttribute('ar-hit-test-listener', '');

// UI Button Logic
document.getElementById('start-btn').addEventListener('click', function() {
    document.querySelector('a-scene').enterVR();
    document.getElementById('overlay').classList.add('hidden');
});
