/* "Wave to unlock": a camera demo in the FYP card.
   main.js loads this file only when the visitor presses "try it with your
   camera". Order: ask for the camera first, then load MediaPipe Tasks Vision
   (GestureRecognizer, default model) from a CDN. Everything runs in the
   browser; no frame leaves the page. The camera stops on close, when the tab
   is hidden and when the panel scrolls out of view. */
(function () {
  'use strict';
  const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
  const WORDS = { Open_Palm: 'hello', ILoveYou: 'i love you', Thumb_Up: 'nice' };
  const UNLOCK_KEY = 'wave-unlocked';
  const HOLD = 4;          // frames a gesture must hold before it is shown
  const MIN_SCORE = 0.6;

  let lib = null, rec = null;   // shared across opens: the model loads once per visit

  function mount(host, opts) {
    host.innerHTML =
      `<div class="wave-bar mono"><span>wave-to-unlock · camera demo</span>` +
      `<button type="button" class="wave-x">close <kbd>esc</kbd></button></div>` +
      `<div class="wave-grid">` +
      `<div class="wave-stage"><video playsinline muted aria-hidden="true"></video><canvas aria-hidden="true"></canvas>` +
      `<div class="wave-msg mono" role="status"></div>` +
      `<p class="wave-cap mono" aria-live="polite"><span class="wave-word"></span></p></div>` +
      `<div class="wave-side">` +
      `<p class="wave-h mono">try one of these</p>` +
      `<ul class="wave-keys mono">` +
      `<li data-g="Open_Palm"><b>open palm</b><span>hello</span></li>` +
      `<li data-g="Thumb_Up"><b>thumbs up</b><span>nice</span></li>` +
      `<li data-g="ILoveYou"><b>thumb, index and pinky up</b><span>i love you · unlocks something</span></li>` +
      `</ul>` +
      `<p class="wave-reward" hidden></p>` +
      `<p class="wave-note wave-push">Demo with MediaPipe's built-in gestures, not my trained FYP model.</p>` +
      `<p class="wave-note">Runs in your browser. Nothing is uploaded or recorded.</p>` +
      `</div></div>`;
    const $ = (s) => host.querySelector(s);
    const video = $('video'), canvas = $('canvas'), ctx = canvas.getContext('2d');
    const msg = $('.wave-msg'), word = $('.wave-word'), reward = $('.wave-reward');
    const keys = [...host.querySelectorAll('.wave-keys li')];
    let stream = null, raf = 0, lastT = -1, running = false, cand = '', held = 0, shown = '', idle = 0, draw = null;

    const unlocked = () => { try { return localStorage.getItem(UNLOCK_KEY) === '1'; } catch (e) { return false; } };
    function showReward() {
      reward.hidden = false;
      reward.innerHTML = 'Unlocked: thanks for signing back. A hidden console command is open now: type <code>sign</code> in the console below.';
    }
    if (unlocked()) showReward();

    function say(text, retry) {
      msg.innerHTML = '';
      msg.hidden = !text;
      if (!text) return;
      msg.appendChild(document.createElement('p')).textContent = text;
      if (retry) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'wave-retry'; b.textContent = retry;
        b.addEventListener('click', start);
        msg.appendChild(b);
      }
    }
    function setWord(g) {
      shown = g;
      word.textContent = g ? WORDS[g] : 'show me your hand';
      word.classList.toggle('on', !!g);
      keys.forEach((k) => k.classList.toggle('on', k.dataset.g === g));
      if (g === 'ILoveYou' && !unlocked()) {
        try { localStorage.setItem(UNLOCK_KEY, '1'); } catch (e) {}
        showReward();
        document.dispatchEvent(new CustomEvent('sfx', { detail: 'unlock' }));
        opts.onUnlock && opts.onUnlock();
      }
    }

    function stop(why) {
      running = false;
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
      video.srcObject = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setWord('');
      word.textContent = '';
      if (why) say(why, 'start camera again');
    }

    async function loadModel() {
      if (rec) return;
      lib = lib || await import(MP + '/vision_bundle.mjs');
      const files = await lib.FilesetResolver.forVisionTasks(MP + '/wasm');
      // CPU on purpose: on machines without a real GPU the GPU path can run
      // without errors yet never find a hand. CPU is quick enough at 640x480.
      rec = await lib.GestureRecognizer.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 1
      });
    }

    async function start() {
      if (running) return;
      running = true;
      host.scrollIntoView({ block: 'nearest', behavior: 'instant' });   // instant: the scroll-away check must see it on screen
      say('Asking for your camera...');
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
        } catch (e) {
          // a camera that was just released can briefly report as missing or busy: one plain retry
          if (!e || !/NotFound|NotReadable|Overconstrained|Abort/.test(e.name)) throw e;
          await new Promise((r) => setTimeout(r, 500));
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
      } catch (e) {
        running = false;
        const n = e && e.name;
        if (n === 'NotAllowedError' || n === 'SecurityError') say('Camera permission was blocked. Allow the camera for this site in your browser settings, then try again.', 'try again');
        else if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') say('No camera found on this device.', 'try again');
        else if (n === 'NotReadableError') say('The camera is busy in another app. Close it there, then try again.', 'try again');
        else say('The camera could not start.', 'try again');
        return;
      }
      if (!running) { stop(); return; }   // closed while the prompt was open
      opts.track && opts.track('camera-demo');
      video.srcObject = stream;
      try { await video.play(); } catch (e) {}
      if (!rec) say('Loading the hand model (about 23 MB, first time only)...');
      try { await loadModel(); } catch (e) {
        stop();
        say('Could not load the hand model. It needs an internet connection.', 'try again');
        return;
      }
      if (!running) return;
      draw = draw || new lib.DrawingUtils(ctx);
      say('');
      setWord('');
      loop();
    }

    function loop() {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      if (video.readyState < 2 || video.currentTime === lastT) return;
      lastT = video.currentTime;
      if (canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
      let r;
      try { r = rec.recognizeForVideo(video, performance.now()); } catch (e) { return; }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      (r.landmarks || []).forEach((lm) => {
        draw.drawConnectors(lm, lib.GestureRecognizer.HAND_CONNECTIONS, { color: '#C6F432', lineWidth: 4 });
        draw.drawLandmarks(lm, { color: '#FF5A4E', lineWidth: 1, radius: 3 });
      });
      const top = r.gestures && r.gestures[0] && r.gestures[0][0];
      const g = top && top.score >= MIN_SCORE && WORDS[top.categoryName] ? top.categoryName : '';
      if (g) {
        idle = 0;
        held = g === cand ? held + 1 : 1;
        cand = g;
        if (held >= HOLD && g !== shown) setWord(g);
      } else if (shown && ++idle > 20) { cand = ''; held = 0; setWord(''); }
    }

    function close() {
      stop();
      host.hidden = true;
      opts.onClose && opts.onClose();
    }
    $('.wave-x').addEventListener('click', close);
    host.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden && running) stop('Camera stopped while the tab was hidden.'); });
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && running && stream) stop('Camera stopped when you scrolled away.');
    }).observe(host);

    return { start, stop, close };
  }

  window.Wave = { mount };
})();
