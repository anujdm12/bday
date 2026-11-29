(() => {
  const cinema = document.getElementById('cinema');
  const stage = document.getElementById('horseStage');
  const host = document.getElementById('threeHost');
  const fallback = document.getElementById('fallbackHorse');
  const fallbackLegs = [...fallback.querySelectorAll('.walk-leg')];
  const fallbackFigure = fallback.querySelector('.horse-figure');
  const waitOverlay = document.getElementById('waitOverlay');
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
  let groundShadow = null;
  let travelStart = -2.1;
  let travelEnd = 2.1;
  let trackingRatio = .35;
  let cameraStartZ = 14.5;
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

  function finishWalkingSequence() {
    cinema.classList.add('walk-paused');
    waitOverlay.classList.add('leaving');
    later(() => {
      waitOverlay.hidden = true;
      revealMessage();
    }, 760);
  }

  function startCinematic() {
    timers.forEach(window.clearTimeout);
    timers = [];
    message.classList.remove('visible', 'all-shown');
    messageLines.forEach((line) => line.classList.remove('shown'));
    message.hidden = true;
    cinema.classList.remove('warmth', 'horse-entered', 'walk-paused');
    waitOverlay.hidden = false;
    waitOverlay.classList.remove('leaving');
    waitOverlay.classList.add('active');
    sequenceStart = performance.now();
    if (horse) horse.position.x = travelStart;
    fallback.style.setProperty('--walk-x', '0px');
    fallbackLegs.forEach((leg) => leg.setAttribute('transform', 'rotate(0 0 0)'));
    later(() => cinema.classList.add('warmth'), 180);
    later(() => cinema.classList.add('horse-entered'), 650);
    later(finishWalkingSequence, 10000);
  }

  function createHorse(THREE) {
    const horse = new THREE.Group();
    const legs = [];
    const ivory = new THREE.MeshPhysicalMaterial({ color: '#f7f3e6', roughness: .28, clearcoat: .8, clearcoatRoughness: .22 });
    const ivoryShade = new THREE.MeshPhysicalMaterial({ color: '#ddd5c3', roughness: .36, clearcoat: .45 });
    const gold = new THREE.MeshStandardMaterial({ color: '#d69a33', metalness: .24, roughness: .4 });
    const goldLight = new THREE.MeshStandardMaterial({ color: '#f2cf63', metalness: .2, roughness: .32 });
    const red = new THREE.MeshStandardMaterial({ color: '#bd302b', roughness: .43 });
    const green = new THREE.MeshStandardMaterial({ color: '#25834f', roughness: .45 });
    const dark = new THREE.MeshStandardMaterial({ color: '#34261e', roughness: .48 });
    const eye = new THREE.MeshStandardMaterial({ color: '#17110c', roughness: .18 });

    function add(geometry, material, position, scale, parent = horse) {
      const item = new THREE.Mesh(geometry, material);
      item.position.set(...position);
      if (scale) item.scale.set(...scale);
      item.castShadow = true;
      item.receiveShadow = true;
      parent.add(item);
      return item;
    }
    function tube(points, radius, material) {
      const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
      return add(new THREE.TubeGeometry(curve, 32, radius, 8, false), material, [0, 0, 0]);
    }
    function profile(draw, material, depth = .44, bevel = .045, position = [0, 0, 0]) {
      const shape = new THREE.Shape();
      draw(shape);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSegments: 3, bevelSize: bevel, bevelThickness: bevel, curveSegments: 14 });
      geometry.translate(0, 0, -depth / 2);
      if (material.map && geometry.attributes.uv) {
        const positions = geometry.attributes.position;
        const uvs = geometry.attributes.uv;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let index = 0; index < positions.count; index++) {
          minX = Math.min(minX, positions.getX(index));
          minY = Math.min(minY, positions.getY(index));
          maxX = Math.max(maxX, positions.getX(index));
          maxY = Math.max(maxY, positions.getY(index));
        }
        for (let index = 0; index < positions.count; index++) {
          uvs.setXY(index, (positions.getX(index) - minX) / (maxX - minX), (positions.getY(index) - minY) / (maxY - minY));
        }
        uvs.needsUpdate = true;
      }
      return add(geometry, material, position);
    }
    function makeLeg(x, z, phase, fore) {
      const hip = new THREE.Group();
      hip.position.set(x, -.06, z);
      horse.add(hip);
      const upperLength = fore ? .53 : .5;
      add(new THREE.CylinderGeometry(.095, .155, upperLength, 18), ivory, [0, -upperLength / 2, 0], null, hip);
      const knee = new THREE.Group();
      knee.position.y = -upperLength;
      hip.add(knee);
      add(new THREE.SphereGeometry(.12, 18, 14), ivoryShade, [0, 0, 0], null, knee);
      const lowerLength = .54;
      add(new THREE.CylinderGeometry(.075, .105, lowerLength, 16), ivory, [0, -lowerLength / 2, 0], null, knee);
      const hoof = add(new THREE.CylinderGeometry(.105, .15, .16, 16), dark, [.015, -lowerLength - .035, 0], null, knee);
      hoof.rotation.z = -.05;
      const band = add(new THREE.TorusGeometry(.09, .014, 6, 20), gold, [0, -lowerLength + .06, 0], null, knee);
      band.rotation.x = Math.PI / 2;
      legs.push({ hip, knee, phase, fore });
    }

    // The carved ivory body and the far pair of slender wooden legs.
    makeLeg(-.72, -.25, 0, false);
    makeLeg(.63, -.25, Math.PI, true);
    const body = add(new THREE.SphereGeometry(1, 48, 32), ivory, [-.04, .4, 0], [1.23, .58, .43]);
    body.rotation.z = -.035;
    add(new THREE.SphereGeometry(.42, 32, 24), ivory, [-.78, .39, 0], [.65, .54, .39]);
    profile((shape) => {
      shape.moveTo(-.34, -.2);
      shape.bezierCurveTo(-.08, .28, .22, .68, .4, 1.08);
      shape.bezierCurveTo(.58, 1.48, .73, 1.83, 1.02, 1.92);
      shape.bezierCurveTo(1.28, 1.99, 1.44, 1.79, 1.47, 1.57);
      shape.lineTo(1.83, 1.54);
      shape.bezierCurveTo(2.02, 1.52, 2.15, 1.39, 2.04, 1.27);
      shape.bezierCurveTo(1.91, 1.14, 1.69, 1.16, 1.48, 1.19);
      shape.bezierCurveTo(1.23, 1.21, 1.11, .99, .99, .75);
      shape.lineTo(.67, -.02);
      shape.closePath();
    }, ivory, .5, .055, [.28, .38, 0]);

    // Tail, upright ears, muzzle and the small red-and-gold bridle.
    tube([[-1.02, .55, 0], [-1.34, .66, 0], [-1.48, .44, 0], [-1.32, .16, 0]], .075, ivoryShade);
    profile((shape) => { shape.moveTo(0, 0); shape.quadraticCurveTo(.1, .47, .37, .75); shape.quadraticCurveTo(.46, .47, .25, .02); shape.closePath(); }, ivoryShade, .12, .018, [.88, 2.18, -.05]);
    profile((shape) => { shape.moveTo(0, 0); shape.quadraticCurveTo(.04, .39, .28, .61); shape.quadraticCurveTo(.37, .38, .21, .02); shape.closePath(); }, ivory, .11, .016, [.7, 2.22, .2]);
    add(new THREE.SphereGeometry(.24, 28, 20), ivory, [1.95, 1.78, .02], [.43, .22, .3]);
    add(new THREE.SphereGeometry(.052, 16, 12), eye, [1.55, 1.96, .265]);
    add(new THREE.SphereGeometry(.018, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff1c8' }), [1.565, 1.98, .302]);
    tube([[1.18, 1.93, .275], [1.53, 2.05, .28], [1.87, 1.89, .25], [2.07, 1.72, .19]], .025, red);
    tube([[1.18, 1.89, .29], [1.53, 2.01, .295], [1.87, 1.85, .26]], .012, goldLight);
    add(new THREE.SphereGeometry(.06, 16, 12), red, [1.18, 1.9, .3]);
    add(new THREE.SphereGeometry(.047, 16, 12), goldLight, [1.26, 1.92, .32]);
    add(new THREE.SphereGeometry(.05, 16, 12), red, [2.04, 1.75, .22]);

    // Hand-painted blue saddle cloth, with repeating Indian folk flowers and gold edging.
    const clothCanvas = document.createElement('canvas');
    clothCanvas.width = 512;
    clothCanvas.height = 384;
    const ctx = clothCanvas.getContext('2d');
    ctx.fillStyle = '#124568';
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = '#f3c94f';
    ctx.lineWidth = 15;
    ctx.strokeRect(12, 12, 488, 360);
    ctx.strokeStyle = '#d84939';
    ctx.lineWidth = 6;
    ctx.strokeRect(31, 30, 450, 324);
    const flowerColors = ['#e84a3c', '#eec849', '#3caa72'];
    for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
      const x = 82 + col * 116;
      const y = 82 + row * 108;
      ctx.save();
      ctx.translate(x, y);
      for (let petal = 0; petal < 8; petal++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.ellipse(0, -23, 10, 20, 0, 0, Math.PI * 2);
        ctx.fillStyle = flowerColors[(row + col) % flowerColors.length];
        ctx.fill();
        ctx.strokeStyle = '#ffe79a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#f6d258';
      ctx.fill();
      ctx.restore();
    }
    const clothTexture = new THREE.CanvasTexture(clothCanvas);
    clothTexture.colorSpace = THREE.SRGBColorSpace;
    clothTexture.anisotropy = 4;
    const clothMaterial = new THREE.MeshPhysicalMaterial({ map: clothTexture, roughness: .42, clearcoat: .35, side: THREE.DoubleSide });
    profile((shape) => {
      shape.moveTo(-1.02, .66);
      shape.quadraticCurveTo(-.4, .86, .37, .72);
      shape.lineTo(.62, .52);
      shape.lineTo(.55, -.28);
      shape.quadraticCurveTo(.2, -.44, -.16, -.37);
      shape.lineTo(-.78, -.3);
      shape.lineTo(-1.06, .08);
      shape.closePath();
    }, clothMaterial, .035, .012, [0, .37, .445]);
    tube([[-1.03, 1.03, .47], [-.5, 1.16, .47], [.18, 1.08, .47], [.57, .89, .47], [.52, .11, .47], [.1, -.02, .47], [-.77, .07, .47], [-1.03, .45, .47], [-1.03, 1.03, .47]], .024, goldLight);
    function rosette(x, y, material) {
      for (let petal = 0; petal < 6; petal++) {
        const angle = petal * Math.PI / 3;
        const bead = add(new THREE.SphereGeometry(.055, 12, 10), material, [x + Math.cos(angle) * .09, y + Math.sin(angle) * .09, .49], [.72, 1.5, .35]);
        bead.rotation.z = angle;
      }
      add(new THREE.SphereGeometry(.045, 12, 10), goldLight, [x, y, .51]);
    }
    rosette(-.62, .73, red);
    rosette(-.08, .58, gold);
    rosette(.34, .68, green);
    add(new THREE.SphereGeometry(.14, 20, 14), red, [-.98, .84, .5], [.8, 1.05, .45]);
    add(new THREE.SphereGeometry(.085, 18, 12), goldLight, [-.98, .84, .57]);

    // Textured yellow-gold mane and painted neck rosette.
    for (let strand = 0; strand < 8; strand++) {
      const x = .63 + strand * .063;
      const y = 1.26 + strand * .095;
      tube([[x, y, .29], [x + .12, y + .19, .31], [x + .22, y + .37, .25]], .018, strand % 2 ? goldLight : gold);
    }
    add(new THREE.SphereGeometry(.14, 24, 18), red, [.46, .74, .45], [.78, 1.12, .4]);
    add(new THREE.SphereGeometry(.07, 16, 12), goldLight, [.46, .74, .51]);

    // Near-side legs are layered in front of the folk-art cloth.
    makeLeg(-.72, .28, Math.PI, false);
    makeLeg(.63, .28, 0, true);
    horse.userData.legs = legs;
    return horse;
  }

  function createThreeScene(THREE) {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    const aspect = width / height;
    const portrait = aspect < .8;
    cameraStartZ = portrait ? 14.5 : 9.4;
    travelStart = portrait ? -2.1 : -6.4;
    travelEnd = portrait ? 2.1 : 6.4;
    trackingRatio = portrait ? .35 : .4;
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: window.innerWidth > 600, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 600 ? 1.25 : 1.6));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    host.replaceChildren(renderer.domElement);

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#191108', .035);
    camera = new THREE.PerspectiveCamera(35, width / height, .1, 50);
    camera.position.set(0, 1.35, cameraStartZ);
    camera.lookAt(0, .55, 0);
    scene.add(new THREE.HemisphereLight('#f0d4a0', '#21170e', .92));
    const warmLight = new THREE.PointLight('#ffcf7b', 12, 16, 1.45);
    warmLight.position.set(-1.5, 3.8, 3.5);
    scene.add(warmLight);
    spotlight = new THREE.SpotLight('#ffe0a0', 48, 20, Math.PI / 4.7, .62, 1.1);
    spotlight.position.set(1, 6.2, 4.8);
    spotlight.target.position.set(0, .25, 0);
    spotlight.castShadow = true;
    spotlight.shadow.mapSize.set(512, 512);
    spotlight.shadow.camera.near = .5;
    spotlight.shadow.camera.far = 14;
    scene.add(spotlight, spotlight.target);
    const rim = new THREE.DirectionalLight('#f1b766', 1.6);
    rim.position.set(-4, 3.5, -2);
    scene.add(rim);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#21180f', roughness: .86, metalness: .03 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.13;
    floor.receiveShadow = true;
    scene.add(floor);
    groundShadow = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshBasicMaterial({ color: '#080604', transparent: true, opacity: .58 }));
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.set(travelStart, -1.12, 0);
    groundShadow.scale.set(1.5, .3, 1);
    scene.add(groundShadow);

    horse = createHorse(THREE);
    horse.position.set(travelStart, .06, 0);
    horse.scale.setScalar(portrait ? 1.03 : 1.14);
    const fadeMaterials = new Set();
    horse.traverse((object) => {
      if (!object.material) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        material.transparent = true;
        material.opacity = 0;
        fadeMaterials.add(material);
      });
    });
    horse.userData.fadeMaterials = [...fadeMaterials];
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
      cameraStartZ = camera.aspect < .8 ? 14.5 : 9.4;
      camera.position.z = cameraStartZ;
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
      console.info('Using the built-in folk-art horse scene.', error);
    }
  }

  function animate(now) {
    if (cleaned) return;
    const elapsed = now - sequenceStart;
    const progress = smooth(elapsed / 10000);
    const gait = elapsed * Math.PI * 2 / 1700;
    const walkAmount = 1 - smooth((elapsed - 10000) / 1150);
    const horseX = travelStart + (travelEnd - travelStart) * progress;
    const fallbackTravel = (progress - .5) * stage.clientWidth * .72;
    fallback.style.setProperty('--walk-x', `${fallbackTravel}px`);
    fallbackLegs.forEach((leg, index) => {
      const phase = [0, Math.PI, Math.PI, 0][index] || 0;
      const swing = Math.sin(gait + phase);
      leg.setAttribute('transform', `rotate(${swing * 15 * walkAmount} 0 0)`);
    });
    fallbackFigure.setAttribute('transform', `translate(0 ${-Math.abs(Math.sin(gait * 2)) * 2 * walkAmount})`);
    if (horse) {
      const arrival = smooth(elapsed / 1050);
      horse.position.x = horseX;
      horse.position.y = .06 + Math.abs(Math.sin(gait * 2)) * .024 * walkAmount;
      horse.userData.legs.forEach((leg) => {
        const swing = Math.sin(gait + leg.phase);
        leg.hip.rotation.z = swing * (leg.fore ? .34 : .3) * walkAmount;
        leg.knee.rotation.z = Math.max(0, -swing) * .58 * walkAmount;
      });
      horse.userData.fadeMaterials.forEach((material) => { material.opacity = arrival; });
      if (groundShadow) {
        groundShadow.position.x = horseX;
        groundShadow.material.opacity = .58 * arrival;
      }
    }
    if (camera) {
      const zoom = smooth(elapsed / 10000);
      const trackX = horseX * trackingRatio;
      camera.position.z = cameraStartZ - zoom * (cameraStartZ > 10 ? .55 : .8);
      camera.position.x = trackX;
      camera.position.y = 1.35 + Math.sin(elapsed * .00016) * .025;
      camera.lookAt(trackX, .48, 0);
    }
    if (spotlight) spotlight.intensity = 28 + smooth(elapsed / 2200) * 18;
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
