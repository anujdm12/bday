(() => {
  const envelope = document.querySelector('.envelope');
  const openBtn = document.getElementById('openBtn');
  const birthday = document.getElementById('birthday');
  openBtn.addEventListener('click', () => {
    envelope.classList.add('open');
    openBtn.disabled = true;
    openBtn.innerHTML = 'Your surprise is waiting <span>♡</span>';
    window.setTimeout(() => birthday.scrollIntoView({ behavior: 'smooth' }), 850);
  });

  const cakeScene = document.querySelector('.cake-scene');
  const blowBtn = document.getElementById('blowBtn');
  const wishMessage = document.getElementById('wishMessage');
  async function startBirthdaySong() {
    if (playing) return;
    try {
      await song.play();
      playing = true;
      musicBtn.hidden = false;
      musicBtn.classList.add('playing');
      musicBtn.setAttribute('aria-pressed', 'true');
      musicLabel.textContent = 'Pause music';
      musicBtn.querySelector('span').textContent = '♫';
    } catch (error) {
      wishMessage.textContent = 'Your birthday song could not start. Please check the audio file. ♡';
    }
  }
  blowBtn.addEventListener('click', () => {
    if (cakeScene.classList.contains('blown')) {
      cakeScene.classList.remove('blown');
      blowBtn.innerHTML = 'Blow out the candles <span>♡</span>';
      wishMessage.textContent = 'Close your eyes and make a wish…';
      return;
    }
    cakeScene.classList.add('blown');
    blowBtn.innerHTML = 'Relight the candles <span>✧</span>';
    wishMessage.textContent = 'Wish made? It’s on its way, magale. ♡';
    celebrate();
  });

  const giftBtn = document.getElementById('giftBtn');
  const finalSection = document.getElementById('final');
  giftBtn.addEventListener('click', () => {
    const opened = finalSection.classList.toggle('opened');
    giftBtn.setAttribute('aria-expanded', String(opened));
    giftBtn.querySelector('.gift-hint').textContent = opened ? 'a little love, just for you ♡' : 'tap to open ♡';
    if (opened) {
      startBirthdaySong();
      celebrate(65);
    }
  });

  // Photo selections stay in this browser; nothing is uploaded.
  document.querySelectorAll('.photo input[type=file]').forEach((input) => {
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file || !file.type.startsWith('image/')) return;
      const frame = input.closest('.photo');
      if (frame.dataset.objectUrl) URL.revokeObjectURL(frame.dataset.objectUrl);
      const objectUrl = URL.createObjectURL(file);
      frame.dataset.objectUrl = objectUrl;
      frame.style.backgroundImage = `url("${objectUrl}")`;
      frame.classList.add('has-custom-image');
      frame.classList.add('has-image');
    });
  });

  // Bring scrapbook and letter details in as they enter view.
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    });
  }, { root: document.querySelector('.app-shell > main'), threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((item) => observer.observe(item));
  const letterObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.querySelectorAll('.letter-content p').forEach((paragraph, index) => {
        window.setTimeout(() => paragraph.classList.add('shown'), index * 360);
      });
      letterObserver.unobserve(entry.target);
    });
  }, { root: document.querySelector('.app-shell > main'), threshold: 0.2 });
  letterObserver.observe(document.querySelector('.letter-paper'));

  // The supplied birthday song starts only after the visitor taps play.
  const musicBtn = document.getElementById('musicBtn');
  const musicLabel = document.getElementById('musicLabel');
  const song = document.getElementById('birthdaySong');
  let playing = false;
  musicBtn.addEventListener('click', () => {
    if (!playing) return;
    song.pause();
    playing = false;
    musicBtn.classList.remove('playing');
    musicBtn.setAttribute('aria-pressed', 'false');
    musicLabel.textContent = 'Music paused';
    musicBtn.disabled = true;
  });
  song.addEventListener('ended', () => {
    playing = false;
    musicBtn.classList.remove('playing');
    musicBtn.setAttribute('aria-pressed', 'false');
    musicLabel.textContent = 'Song finished';
    musicBtn.disabled = true;
  });

  const islandBtn = document.getElementById('islandBtn');
  let islandTimer;
  islandBtn.addEventListener('click', () => {
    const expanded = islandBtn.classList.toggle('expanded');
    islandBtn.setAttribute('aria-expanded', String(expanded));
    window.clearTimeout(islandTimer);
    if (expanded) islandTimer = window.setTimeout(() => {
      islandBtn.classList.remove('expanded');
      islandBtn.setAttribute('aria-expanded', 'false');
    }, 3200);
  });

  // Keep the glass dock in sync with the scene currently in view.
  const navItems = [...document.querySelectorAll('.nav-item')];
  const navObserver = new IntersectionObserver((entries) => {
    const visible = entries.filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    const activeId = visible.target.id === 'home' ? 'birthday' : visible.target.id;
    navItems.forEach((item) => {
      const active = item.getAttribute('href') === `#${activeId}`;
      item.classList.toggle('active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }, { root: document.querySelector('.app-shell > main'), threshold: [0.2, 0.4, 0.6] });
  document.querySelectorAll('main > section').forEach((section) => navObserver.observe(section));

  const floaties = document.querySelector('.floaties');
  for (let i = 0; i < 12; i++) {
    const heart = document.createElement('span');
    heart.className = 'float-heart';
    heart.textContent = i % 3 === 0 ? '✧' : '♡';
    heart.style.left = `${Math.random() * 100}%`;
    heart.style.setProperty('--dur', `${14 + Math.random() * 14}s`);
    heart.style.setProperty('--delay', `${-Math.random() * 24}s`);
    heart.style.fontSize = `${10 + Math.random() * 14}px`;
    floaties.appendChild(heart);
  }

  function celebrate(count = 45) {
    const layer = document.getElementById('confetti');
    const palette = ['#d39b9b', '#e6c99f', '#b98778', '#f4c9d2', '#fff1dd', '#94717a'];
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('i');
      piece.className = 'confetto';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = palette[Math.floor(Math.random() * palette.length)];
      piece.style.setProperty('--dur', `${2.6 + Math.random() * 2.8}s`);
      piece.style.animationDelay = `${Math.random() * 0.8}s`;
      piece.style.transform = `rotate(${Math.random() * 180}deg)`;
      layer.appendChild(piece);
      window.setTimeout(() => piece.remove(), 6500);
    }
  }
})();
