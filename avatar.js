// avatar.js

let scene, camera, renderer, clock;
let avatarGroup, head, torso, mouth;
let isSpeaking = false;
let isMouseDragging = false;
let previousMousePosition = { x: 0, y: 0 };

function setAvatarSpeakingState(state) {
    isSpeaking = state;
}

function lookAtScreen(ndcX, ndcY) {
    if (head) {
        const maxRotation = 0.3;
        head.rotation.x = Math.max(-maxRotation, Math.min(maxRotation, -ndcY * 0.5));
    }
}

// Adatta renderer e camera sul resize (responsive)
function onWindowResize(canvas) {
    const container = canvas.parentElement;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}

// Init principale da chiamare su <canvas>
function initAvatar(canvas) {
    clock = new THREE.Clock();
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a2a2e);

    camera = new THREE.PerspectiveCamera(75, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
    camera.position.z = 15;
    camera.position.y = 2;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;

    // Luci
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
    directionalLight.position.set(10, 10, 10);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    // Materiali
    const helmetMaterial = new THREE.MeshStandardMaterial({ color: 0xffeb3b, roughness: 0.3, metalness: 0.2 });
    const jacketMaterial = new THREE.MeshStandardMaterial({ color: 0xff9900, roughness: 0.7 });
    const shirtMaterial = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.8 });
    const trousersMaterial = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.7 });
    const skinMaterial = new THREE.MeshStandardMaterial({ color: 0xffdbac, roughness: 0.6 });
    const mouthMaterial = new THREE.MeshStandardMaterial({ color: 0x9e2a2b });

    avatarGroup = new THREE.Group();
    avatarGroup.position.y = 1;

    // --- Testa principale (casco)
    head = new THREE.Mesh(new THREE.SphereGeometry(2, 32, 32), helmetMaterial);
    head.position.y = 4.5;
    head.castShadow = true;
    avatarGroup.add(head);

    // --- Tesa casco davanti
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.2, 32, 1, false, 0, Math.PI), helmetMaterial);
    brim.rotation.y = Math.PI;
    brim.position.set(0, -1.6, 0.2);
    head.add(brim);

    // --- Volto (faccia) - visibilissima!
    const face = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 32), skinMaterial);
    face.position.set(0, 0.1, 1.25); // Più avanti!
    head.add(face);

    // --- Bocca
    mouth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.3), mouthMaterial);
    mouth.position.set(0, -0.7, 1.35);
    face.add(mouth);

    // --- Occhi
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x000000 });
    const eyeGeo = new THREE.SphereGeometry(0.15, 16, 16);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMaterial);
    leftEye.position.set(-0.43, 0.35, 1.5);
    face.add(leftEye);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMaterial);
    rightEye.position.set(0.43, 0.35, 1.5);
    face.add(rightEye);

    // --- Naso
    const noseGeo = new THREE.ConeGeometry(0.18, 0.44, 16);
    const nose = new THREE.Mesh(noseGeo, skinMaterial);
    nose.position.set(0, 0, 1.6);
    nose.rotation.x = Math.PI / 2;
    face.add(nose);

    // --- Orecchie ai lati
    const earGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.13, 16);
    const leftEar = new THREE.Mesh(earGeo, skinMaterial);
    leftEar.position.set(-1.3, 0, 0.2);
    leftEar.rotation.z = Math.PI / 2;
    face.add(leftEar);
    const rightEar = new THREE.Mesh(earGeo, skinMaterial);
    rightEar.position.set(1.3, 0, 0.2);
    rightEar.rotation.z = Math.PI / 2;
    face.add(rightEar);

    // --- Torso / Corpo
    torso = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.7, 4, 32), jacketMaterial);
    torso.position.y = 0.5;
    torso.castShadow = true;
    avatarGroup.add(torso);

    // --- Collo
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1, 32), shirtMaterial);
    neck.position.y = 3;
    avatarGroup.add(neck);

    // --- Gambe
    const legGeo = new THREE.CylinderGeometry(0.5, 0.4, 4.5, 32);
    const leftLeg = new THREE.Mesh(legGeo, trousersMaterial);
    leftLeg.position.set(-1, -4, 0); leftLeg.castShadow = true; avatarGroup.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeo, trousersMaterial);
    rightLeg.position.set(1, -4, 0); rightLeg.castShadow = true; avatarGroup.add(rightLeg);

    // --- Braccia
    const armGeo = new THREE.CylinderGeometry(0.4, 0.3, 3.5, 32);
    const leftArm = new THREE.Mesh(armGeo, shirtMaterial);
    leftArm.position.set(-2.5, 1, 0); leftArm.rotation.z = 0.2; leftArm.castShadow = true; avatarGroup.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, shirtMaterial);
    rightArm.position.set(2.5, 1, 0); rightArm.rotation.z = -0.2; rightArm.castShadow = true; avatarGroup.add(rightArm);

    // --- Spalle
    const shoulderGeo = new THREE.SphereGeometry(0.48, 16, 16);
    const leftShoulder = new THREE.Mesh(shoulderGeo, jacketMaterial);
    leftShoulder.position.set(-2, 2.5, 0); leftShoulder.castShadow = true; avatarGroup.add(leftShoulder);
    const rightShoulder = new THREE.Mesh(shoulderGeo, jacketMaterial);
    rightShoulder.position.set(2, 2.5, 0); rightShoulder.castShadow = true; avatarGroup.add(rightShoulder);

    // --- Mani/Guanti
    const gloveMaterial = new THREE.MeshStandardMaterial({ color: 0xffdbac, roughness: 0.6 }); // Skin tone o guanto bianco
    const handGeo = new THREE.SphereGeometry(0.5, 16, 16);
    const leftHand = new THREE.Mesh(handGeo, gloveMaterial);
    leftHand.position.set(0, -1.8, 0);
    leftArm.add(leftHand);
    const rightHand = new THREE.Mesh(handGeo, gloveMaterial);
    rightHand.position.set(0, -1.8, 0);
    rightArm.add(rightHand);

    // --- Scarpe/Scarponi
    const bootMaterial = new THREE.MeshStandardMaterial({ color: 0x4f4f4f, roughness: 0.5 });
    const bootGeo = new THREE.BoxGeometry(1.5, 0.7, 1.8);
    const leftBoot = new THREE.Mesh(bootGeo, bootMaterial);
    leftBoot.position.set(-1, -6.2, 0.7); leftBoot.castShadow = true; avatarGroup.add(leftBoot);
    const rightBoot = new THREE.Mesh(bootGeo, bootMaterial);
    rightBoot.position.set(1, -6.2, 0.7); rightBoot.castShadow = true; avatarGroup.add(rightBoot);

    scene.add(avatarGroup);

    // Eventi drag
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mouseleave', onMouseUp);
    window.addEventListener('resize', () => onWindowResize(canvas));
    onWindowResize(canvas);

    animate();

    return {
        setSpeaking: setAvatarSpeakingState,
        lookAtScreen: lookAtScreen,
        raw: { renderer, head }
    };
}

function animate() {
    requestAnimationFrame(animate);
    const elapsedTime = clock.getElapsedTime();

    // Rotazione head
    if (head && !isMouseDragging) head.rotation.y = Math.sin(elapsedTime * 0.5) * 0.1;

    // Torso respira
    if (torso) {
        torso.rotation.z = Math.sin(elapsedTime * 0.3) * 0.04;
        const breath = 1 + Math.sin(elapsedTime * 1.5) * 0.03;
        torso.scale
    }

    // Bocca che parla
    if (isSpeaking && mouth) mouth.scale.y = 1 + Math.sin(elapsedTime * 30) * 0.8;
    else if (mouth) mouth.scale.y = 1;

    renderer.render(scene, camera);
}

// Drag mouse per ruotare avatar
function onMouseDown(e) { isMouseDragging = true; previousMousePosition.x = e.clientX; }
function onMouseMove(e) {
    if (!isMouseDragging) return;
    const deltaX = e.clientX - previousMousePosition.x;
    avatarGroup.rotation.y += deltaX * 0.01;
    previousMousePosition.x = e.clientX;
}
function onMouseUp() { isMouseDragging = false; }
