(() => {
  const cinema = document.getElementById('cinema');
  const stage = document.getElementById('horseStage');
  const host = document.getElementById('threeHost');
  const fallback = document.getElementById('fallbackHorse');
  const message = document.getElementById('finalMessage');
  const messageLines = [...document.querySelectorAll('.message-line')];
  const audioFallback = document.getElementById('audioFallback');
  const soundToggle = document.getElementById('soundToggle');
  const soundLabel = document.getElementById('soundLabel');
  const volumeSlider = document.getElementById('volumeSlider');
  let timers = [];
  let audioTimers = [];
  let animationFrame = 0;
  let sequenceStart = performance.now();
  let audioContext = null;
  let masterGain = null;
  let pianoTimer = 0;
  let noteIndex = 0;
  let muted = false;
  let renderer = null;
  let scene = null;
  let camera = null;
  let horse = null;
  let spotlight = null;
  let dustPoints = null;
  let dustPositions = null;
  let resizeObserver = null;
  let cleaned = false;

  function later(callback, delay) {
    const id = window.setTimeout(callback, delay);
    timers.push(id);
    return id;
  }
  function audioLater(callback, delay) {
    const id = window.setTimeout(callback, delay);
    audioTimers.push(id);
    return id;
  }

  function makeDust() {
    const field = document.getElementById('dustField');
    const dustCount = window.innerWidth < 600 ? 30 : 52;
    for (let index = 0; index < dustCount; index++) {
      const mote = document.createElement('i');
      mote.className = 'dust';
      mote.style.left = `${Math.random() * 100}%`;
      mote.style.setProperty('--duration', `${8 + Math.random() * 13}s`);
      mote.style.setProperty('--delay', `${-Math.random() * 18}s`);
      mote.style.setProperty('--drift', `${-45 + Math.random() * 90}px`);
      mote.style.opacity = String(.25 + Math.random() * .7);
      field.appendChild(mote);
    }
  }

  function playNote(frequency, duration = 2.4, volume = .075) {
    if (!audioContext || !masterGain || muted) return;
    const start = audioContext.currentTime;
    const noteGain = audioContext.createGain();
    noteGain.gain.setValueAtTime(.0001, start);
    noteGain.gain.exponentialRampToValueAtTime(volume, start + .018);
    noteGain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    noteGain.connect(masterGain);
    [1, 2, 3].forEach((partial, index) => {
      const oscillator = audioContext.createOscillator();
      const partialGain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency * partial;
      partialGain.gain.value = [1, .22, .07][index];
      oscillator.connect(partialGain).connect(noteGain);
      oscillator.start(start);
      oscillator.stop(start + duration + .05);
    });
    audioLater(() => noteGain.disconnect(), duration * 1000 + 250);
  }

  const melody = [
    [392, 523, 659], [349, 440, 587], [330, 494, 587], [294, 440, 523],
    [392, 523, 659], [349, 466, 587], [330, 440, 554], [262, 392, 523]
  ];
  function pianoStep() {
    if (!audioContext || cleaned) return;
    const chord = melody[noteIndex % melody.length];
    playNote(chord[0] / 2, 3.5, .08);
    playNote(chord[1], 2.8, .045);
    audioLater(() => playNote(chord[2], 2.2, .038), 140);
    noteIndex++;
    pianoTimer = audioLater(pianoStep, 1450);
  }

  async function startPiano() {
    try {
      if (!audioContext) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) throw new Error('Web Audio is unavailable');
        audioContext = new AudioCtx();
        masterGain = audioContext.createGain();
        masterGain.gain.value = Number(volumeSlider.value) / 100;
        masterGain.connect(audioContext.destination);
      }
      if (audioContext.state === 'suspended') await audioContext.resume();
      if (audioContext.state !== 'running') throw new Error('Audio is blocked');
      audioFallback.hidden = true;
      soundToggle.disabled = false;
      soundLabel.textContent = muted ? 'Unmute piano' : 'Mute piano';
      soundToggle.setAttribute('aria-pressed', String(muted));
      if (!pianoTimer) pianoStep();
      return true;
    } catch (error) {
      audioFallback.hidden = false;
      soundLabel.textContent = 'Piano unavailable';
      return false;
    }
  }

  soundToggle.addEventListener('click', async () => {
    if (!audioContext || audioContext.state !== 'running') {
      await startPiano();
      return;
    }
    muted = !muted;
    masterGain.gain.setTargetAtTime(muted ? 0 : Number(volumeSlider.value) / 100, audioContext.currentTime, .08);
    soundToggle.setAttribute('aria-pressed', String(muted));
    soundLabel.textContent = muted ? 'Unmute piano' : 'Mute piano';
  });
  volumeSlider.addEventListener('input', () => {
    if (!masterGain || !audioContext) return;
    if (!muted) masterGain.gain.setTargetAtTime(Number(volumeSlider.value) / 100, audioContext.currentTime, .04);
  });
  audioFallback.addEventListener('click', startPiano);

  function smooth(value) {
    const x = Math.max(0, Math.min(1, value));
    return x * x * (3 - 2 * x);
  }
  function revealMessage() {
    message.hidden = false;
    requestAnimationFrame(() => message.classList.add('visible'));
    messageLines.forEach((line, index) => {
      later(() => line.classList.add('shown'), 160 + index * 390);
    });
    later(() => message.classList.add('all-shown'), 160 + messageLines.length * 390 + 350);
  }

  function startCinematic() {
    timers.forEach(window.clearTimeout);
    timers = [];
    message.classList.remove('visible', 'all-shown');
    messageLines.forEach((line) => line.classList.remove('shown'));
    message.hidden = true;
    cinema.classList.remove('warmth', 'horse-entered');
    sequenceStart = performance.now();
    if (horse) horse.position.x = -3.7;
    later(() => cinema.classList.add('warmth'), 320);
    later(() => cinema.classList.add('horse-entered'), 1500);
    later(revealMessage, 4900);
  }

  function createWoodTexture(THREE) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, 512, 512);
    gradient.addColorStop(0, '#b47a43');
    gradient.addColorStop(.28, '#754629');
    gradient.addColorStop(.48, '#d09a59');
    gradient.addColorStop(.72, '#704123');
    gradient.addColorStop(1, '#bd8549');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 512, 512);
    for (let line = 0; line < 150; line++) {
      const x = Math.random() * 512;
      const bend = 2 + Math.random() * 16;
      context.beginPath();
      context.moveTo(x, 0);
      context.bezierCurveTo(x + bend, 150, x - bend, 340, x + (Math.random() - .5) * 18, 512);
      context.strokeStyle = line % 6 === 0 ? 'rgba(48,24,12,.24)' : 'rgba(255,211,142,.09)';
      context.lineWidth = line % 8 === 0 ? 2.1 : .65;
      context.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  function createHorse(THREE) {
    const pivot = new THREE.Group();
    const woodMap = createWoodTexture(THREE);
    const wood = new THREE.MeshStandardMaterial({ map: woodMap, roughness: .48, metalness: .02 });
    const darkWood = new THREE.MeshStandardMaterial({ color: '#5b351f', roughness: .52, map: woodMap });
    const maneMaterial = new THREE.MeshStandardMaterial({ color: '#39261c', roughness: .83 });
    const leather = new THREE.MeshStandardMaterial({ color: '#57262b', roughness: .72 });
    const brass = new THREE.MeshStandardMaterial({ color: '#b98a4f', metalness: .56, roughness: .36 });
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: '#1b100b', roughness: .24 });

    function addMesh(geometry, material, position, scale) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      if (scale) mesh.scale.set(...scale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      pivot.add(mesh);
      return mesh;
    }
    function addTube(points, radius, material) {
      const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
      return addMesh(new THREE.TubeGeometry(curve, 48, radius, 8, false), material, [0, 0, 0]);
    }
    function extrudedShape(pointsBuilder, material, depth = .42, bevel = .055) {
      const shape = new THREE.Shape();
      pointsBuilder(shape);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: bevel, bevelThickness: bevel, curveSegments: 12 });
      geometry.translate(0, 0, -depth / 2);
      return addMesh(geometry, material, [0, 0, 0]);
    }

    // Paired curved rockers and their small carved supports.
    [-.39, .39].forEach((z) => {
      addTube([[-1.56, -1.22, z], [-1.3, -1.38, z], [-.62, -1.5, z], [0, -1.54, z], [.7, -1.49, z], [1.34, -1.35, z], [1.58, -1.18, z]], .085, darkWood);
      addTube([[-1.48, -1.19, z + (z > 0 ? .02 : -.02)], [-.65, -1.44, z + (z > 0 ? .02 : -.02)], [.1, -1.47, z + (z > 0 ? .02 : -.02)], [1.48, -1.17, z + (z > 0 ? .02 : -.02)]], .018, brass);
      addTube([[-.84, -.1, z], [-.8, -.68, z], [-.67, -1.36, z]], .045, wood);
      addTube([[.78, -.07, z], [.81, -.69, z], [.72, -1.36, z]], .045, wood);
    });

    // Smooth turned legs, joint caps and dark wooden hooves.
    function limb(a, b, r1, r2) {
      const start = new THREE.Vector3(...a);
      const end = new THREE.Vector3(...b);
      const direction = new THREE.Vector3().subVectors(end, start);
      const mesh = addMesh(new THREE.CylinderGeometry(r2, r1, direction.length(), 16, 1), wood, [0, 0, 0]);
      mesh.position.copy(start).add(end).multiplyScalar(.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      return mesh;
    }
    const legs = [
      [[-.82, -.08, -.27], [-.92, -.67, -.3], [-.72, -1.18, -.3]],
      [[-.7, -.12, .3], [-.92, -.66, .34], [-.78, -1.17, .34]],
      [[.63, -.05, -.29], [.84, -.66, -.31], [.71, -1.17, -.31]],
      [[.72, -.1, .31], [.94, -.65, .34], [.83, -1.15, .34]]
    ];
    legs.forEach(([shoulder, knee, hoof]) => {
      limb(shoulder, knee, .16, .12);
      limb(knee, hoof, .12, .085);
      addMesh(new THREE.SphereGeometry(.135, 16, 12), darkWood, knee);
      const foot = addMesh(new THREE.CylinderGeometry(.13, .16, .16, 16), maneMaterial, [hoof[0], hoof[1] - .03, hoof[2]]);
      foot.rotation.z = -.05;
    });

    const body = addMesh(new THREE.SphereGeometry(1, 48, 32), wood, [-.02, .12, 0], [1.28, .56, .43]);
    body.rotation.z = -.025;
    addMesh(new THREE.SphereGeometry(.45, 32, 20), wood, [-.82, .22, 0], [.6, .53, .42]);

    // A single beveled neck/head profile gives the toy a carved silhouette.
    extrudedShape((shape) => {
      shape.moveTo(-.35, -.18);
      shape.bezierCurveTo(-.12, .26, .18, .72, .34, 1.13);
      shape.bezierCurveTo(.48, 1.53, .68, 1.82, 1.02, 1.9);
      shape.bezierCurveTo(1.25, 1.96, 1.4, 1.79, 1.47, 1.62);
      shape.lineTo(1.82, 1.57);
      shape.bezierCurveTo(2.02, 1.54, 2.14, 1.42, 2.07, 1.3);
      shape.bezierCurveTo(1.99, 1.16, 1.76, 1.13, 1.53, 1.18);
      shape.bezierCurveTo(1.27, 1.21, 1.12, 1.04, 1.02, .82);
      shape.lineTo(.7, .02);
      shape.closePath();
    }, wood, .55, .065).position.set(.3, .12, 0);
    // Cheek, muzzle and alert carved ears.
    addMesh(new THREE.SphereGeometry(.27, 28, 20), wood, [1.73, 1.43, .015], [.38, .2, .32]);
    extrudedShape((shape) => { shape.moveTo(0, 0); shape.quadraticCurveTo(.12, .55, .42, .8); shape.quadraticCurveTo(.48, .52, .27, .06); shape.closePath(); }, wood, .15, .018).position.set(1.03, 1.84, -.03);
    extrudedShape((shape) => { shape.moveTo(0, 0); shape.quadraticCurveTo(.02, .48, .25, .7); shape.quadraticCurveTo(.37, .42, .21, .02); shape.closePath(); }, darkWood, .12, .014).position.set(.8, 1.88, .2);
    addMesh(new THREE.SphereGeometry(.055, 16, 12), eyeMaterial, [1.47, 1.59, .285]);
    addMesh(new THREE.SphereGeometry(.018, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe0ae' }), [1.485, 1.61, .33]);
    addTube([[-1.02, .42, 0], [-1.34, .55, 0], [-1.52, .33, 0], [-1.32, .05, 0]], .075, maneMaterial);

    // Carved mane ridges, wood grain marks, saddle and brass tack.
    for (let index = 0; index < 6; index++) {
      const startX = .45 + index * .075;
      addTube([[startX, 1.0 + index * .12, .3], [startX + .12, 1.24 + index * .1, .31], [startX + .25, 1.43 + index * .08, .28]], .024, brass);
    }
    addMesh(new THREE.SphereGeometry(.55, 32, 18), leather, [-.03, .62, .01], [.83, .17, .46]).rotation.z = -.08;
    addTube([[-.83, .64, .31], [-.35, .72, .42], [.28, .65, .31]], .022, brass);
    addTube([[-1.02, .2, .34], [-.55, .4, .44], [0, .44, .45], [.6, .28, .36]], .012, brass);
    addMesh(new THREE.TorusGeometry(.15, .025, 8, 24), brass, [.44, .36, .45], [1, .75, .5]).rotation.z = -.3;

    // The near-side wood grain is intentionally subtle, like varnished timber.
    for (let line = 0; line < 7; line++) {
      const y = .12 + (line - 3) * .105;
      addTube([[-.9, y, .389], [-.48, y + .04, .414], [0, y + .02, .43], [.47, y - .04, .395]], .008, brass);
    }
    return pivot;
  }

  function createThreeScene(THREE) {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: window.innerWidth > 600, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 600 ? 1.25 : 1.6));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    host.replaceChildren(renderer.domElement);

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#0b0806', .045);
    camera = new THREE.PerspectiveCamera(35, width / height, .1, 50);
    camera.position.set(0, 1.7, 8.8);
    camera.lookAt(0, .42, 0);
    scene.add(new THREE.HemisphereLight('#805b38', '#100b08', .62));
    const warmLight = new THREE.PointLight('#ffbf66', 8, 12, 1.6);
    warmLight.position.set(-1.5, 3.5, 3.2);
    scene.add(warmLight);
    spotlight = new THREE.SpotLight('#ffd596', 42, 18, Math.PI / 5, .62, 1.2);
    spotlight.position.set(1.5, 6.3, 4.4);
    spotlight.target.position.set(0, .25, 0);
    spotlight.castShadow = true;
    spotlight.shadow.mapSize.set(512, 512);
    spotlight.shadow.camera.near = .5;
    spotlight.shadow.camera.far = 14;
    scene.add(spotlight, spotlight.target);
    const rim = new THREE.DirectionalLight('#d8924a', 1.25);
    rim.position.set(-4, 3, -2);
    scene.add(rim);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#100c09', roughness: .95, metalness: .02 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.13;
    floor.receiveShadow = true;
    scene.add(floor);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .47 }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, -1.115, 0);
    shadow.scale.set(1.5, .36, 1);
    scene.add(shadow);

    horse = createHorse(THREE);
    horse.position.set(-3.7, .18, 0);
    scene.add(horse);

    const count = window.innerWidth < 600 ? 100 : 180;
    dustPositions = new Float32Array(count * 3);
    for (let index = 0; index < count; index++) {
      dustPositions[index * 3] = (Math.random() - .5) * 10;
      dustPositions[index * 3 + 1] = Math.random() * 5 - 1.5;
      dustPositions[index * 3 + 2] = (Math.random() - .5) * 5;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    dustPoints = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ color: '#ffd48d', size: .035, transparent: true, opacity: .7, depthWrite: false, sizeAttenuation: true }));
    scene.add(dustPoints);

    resizeObserver = new ResizeObserver(() => {
      if (!renderer || !camera) return;
      const nextWidth = Math.max(1, stage.clientWidth);
      const nextHeight = Math.max(1, stage.clientHeight);
      renderer.setSize(nextWidth, nextHeight, false);
      camera.aspect = nextWidth / nextHeight;
      camera.updateProjectionMatrix();
    });
    resizeObserver.observe(stage);
    cinema.classList.add('three-ready');
  }

  async function loadThree() {
    try {
      const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
      createThreeScene(THREE);
    } catch (error) {
      // A handcrafted SVG scene remains visible if WebGL or the library is unavailable.
      console.info('Using the built-in rocking horse scene.', error);
    }
  }

  function animate(now) {
    if (cleaned) return;
    const elapsed = now - sequenceStart;
    if (horse) {
      const arrival = smooth((elapsed - 450) / 2700);
      horse.position.x = -3.7 + arrival * 3.7;
      horse.rotation.z = Math.sin(elapsed * .00165) * .026 * Math.min(1, arrival * 1.8);
      horse.position.y = .18 + Math.sin(elapsed * .0033) * .018;
    }
    if (camera) {
      const zoom = smooth(elapsed / 7600);
      camera.position.z = 8.8 - zoom * 1.4;
      camera.position.x = Math.sin(elapsed * .00018) * .11;
      camera.position.y = 1.7 + Math.sin(elapsed * .00022) * .045;
      camera.lookAt(0, .42, 0);
    }
    if (spotlight) spotlight.intensity = 28 + smooth((elapsed - 300) / 2400) * 16;
    if (dustPoints && dustPositions) {
      const array = dustPoints.geometry.attributes.position.array;
      for (let index = 1; index < array.length; index += 3) {
        array[index] += .0025;
        if (array[index] > 3.8) array[index] = -1.4;
      }
      dustPoints.geometry.attributes.position.needsUpdate = true;
    }
    if (renderer && scene && camera) renderer.render(scene, camera);
    animationFrame = requestAnimationFrame(animate);
  }

  function cleanup() {
    if (cleaned) return;
    cleaned = true;
    timers.forEach(window.clearTimeout);
    timers = [];
    window.clearTimeout(pianoTimer);
    audioTimers.forEach(window.clearTimeout);
    audioTimers = [];
    cancelAnimationFrame(animationFrame);
    if (resizeObserver) resizeObserver.disconnect();
    if (renderer) {
      if (scene) scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            if (material.map) material.map.dispose();
            material.dispose();
          });
        }
      });
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      renderer = null;
      scene = null;
      camera = null;
      horse = null;
      spotlight = null;
      dustPoints = null;
      dustPositions = null;
    }
    if (audioContext && audioContext.state !== 'closed') audioContext.close();
  }

  function returnToLetter() {
    cleanup();
    if (window.history.length > 1) window.history.back();
    else window.location.href = sessionStorage.getItem('surprise-letter-origin') || 'index.html#letter-reveal';
  }
  document.getElementById('backToLetter').addEventListener('click', returnToLetter);
  document.getElementById('messageBack').addEventListener('click', returnToLetter);
  document.getElementById('replaySurprise').addEventListener('click', () => {
    if (cleaned) return;
    startCinematic();
  });
  window.addEventListener('pagehide', cleanup, { once: true });

  makeDust();
  cinema.classList.add('arrived');
  later(() => cinema.classList.add('warmth'), 450);
  startCinematic();
  let startFromBirthdayButton = false;
  try {
    startFromBirthdayButton = sessionStorage.getItem('surprise-start-piano') === '1';
    sessionStorage.removeItem('surprise-start-piano');
  } catch (error) { /* The on-screen piano button remains available. */ }
  if (startFromBirthdayButton) startPiano();
  else audioFallback.hidden = false;
  loadThree();
  animationFrame = requestAnimationFrame(animate);
})();
