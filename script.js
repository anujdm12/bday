(() => {
  const envelope = document.querySelector('.envelope');
  const openBtn = document.getElementById('openBtn');
  const birthday = document.getElementById('birthday');
  const topbar = document.querySelector('.topbar');
  const sceneScroller = document.querySelector('.app-shell > main');
  sceneScroller.addEventListener('scroll', () => {
    topbar.classList.toggle('scrolled-away', sceneScroller.scrollTop > 48);
  }, { passive: true });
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
  const appShell = document.getElementById('appShell');
  const mainScroller = document.querySelector('.app-shell > main');
  const letterPage = document.getElementById('letterRevealPage');
  const letterMount = document.getElementById('letterMount');
  const musicBtn = document.getElementById('musicBtn');
  const letterMusicSlot = document.getElementById('letterMusicSlot');
  let birthdayScrollPosition = 0;
  function showLetterPage() {
    const letterPaper = letterMount.querySelector('.letter-paper');
    letterPaper.classList.remove('reveal', 'visible');
    letterPaper.querySelectorAll('.letter-content p').forEach((paragraph) => paragraph.classList.remove('shown'));
    birthdayScrollPosition = mainScroller.scrollTop;
    letterPage.hidden = false;
    letterPage.classList.remove('ending-ready', 'invite-ready');
    letterMusicSlot.append(musicBtn);
    appShell.classList.add('letter-mode');
    mainScroller.scrollTop = 0;
    window.history.pushState({ birthdayLetter: true }, '', '#letter-reveal');
    requestAnimationFrame(() => {
      letterPage.classList.add('entered');
      const letterParagraphs = letterPaper.querySelectorAll('.letter-content p');
      letterParagraphs.forEach((paragraph, index) => {
        window.setTimeout(() => paragraph.classList.add('shown'), 180 + index * 360);
      });
      const lastLetterLine = 180 + Math.max(0, letterParagraphs.length - 1) * 360;
      const endingLines = [...letterPage.querySelectorAll('.ending-line')];
      const endingStart = lastLetterLine + 500;
      window.setTimeout(() => {
        letterPage.classList.add('ending-ready');
        endingLines.forEach((line, index) => window.setTimeout(() => line.classList.add('shown'), 140 + index * 460));
      }, endingStart);
      window.setTimeout(() => letterPage.classList.add('invite-ready'), endingStart + endingLines.length * 460 + 700);
    });
  }
  function closeLetterPage() {
    if (!appShell.classList.contains('letter-mode')) return;
    appShell.classList.remove('letter-mode');
    appShell.append(musicBtn);
    letterPage.classList.remove('entered');
    letterPage.hidden = true;
    mainScroller.scrollTop = birthdayScrollPosition;
  }
  document.getElementById('backToBirthday').addEventListener('click', () => window.history.back());
  window.addEventListener('popstate', closeLetterPage);
  document.getElementById('actualSurpriseBtn').addEventListener('click', (event) => {
    const surpriseButton = event.currentTarget;
    if (surpriseButton.disabled) return;
    surpriseButton.disabled = true;
    const returnAudio = { resume: playing, time: song.currentTime };
    try {
      sessionStorage.setItem('birthday-song-return', JSON.stringify(returnAudio));
      sessionStorage.setItem('surprise-letter-origin', window.location.href);
      sessionStorage.setItem('surprise-start-horse-music', '1');
    } catch (error) { /* Audio still works without session storage. */ }
    song.pause();
    document.body.classList.add('leaving-for-surprise');
    window.setTimeout(() => { window.location.href = 'surprise.html'; }, 360);
  });
  giftBtn.addEventListener('click', () => {
    if (finalSection.classList.contains('opened')) return;
    finalSection.classList.add('opened');
    giftBtn.setAttribute('aria-expanded', 'true');
    giftBtn.querySelector('.gift-hint').textContent = 'a little love, just for you ♡';
    startBirthdaySong();
    celebrate(65);
    window.setTimeout(showLetterPage, 750);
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
  // The supplied birthday song starts only after the visitor taps play.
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
  window.addEventListener('pageshow', async () => {
    let returnAudio;
    try {
      returnAudio = JSON.parse(sessionStorage.getItem('birthday-song-return') || 'null');
      sessionStorage.removeItem('birthday-song-return');
    } catch (error) { return; }
    if (!returnAudio?.resume) return;
    song.currentTime = returnAudio.time || 0;
    try {
      await song.play();
      playing = true;
      musicBtn.hidden = false;
      musicBtn.disabled = false;
      musicBtn.classList.add('playing');
      musicBtn.setAttribute('aria-pressed', 'true');
      musicLabel.textContent = 'Pause music';
    } catch (error) {
      musicLabel.textContent = 'Tap to continue birthday music';
      musicBtn.hidden = false;
      musicBtn.disabled = true;
    }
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
