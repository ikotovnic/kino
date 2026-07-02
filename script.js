(() => {
  const FRAME_START = 3;
  const FRAME_END = 90;
  const FRAME_COUNT = FRAME_END - FRAME_START + 1;
  const FRAME_PATH = (i) => `seequence/kino_${String(FRAME_START + i).padStart(5, "0")}.jpg`;

  const loader = document.getElementById("loader");
  const loaderFill = document.getElementById("loader-fill");
  const loaderText = document.getElementById("loader-text");
  const section = document.getElementById("sequence-section");
  const canvas = document.getElementById("sequence-canvas");
  const ctx = canvas.getContext("2d");
  const title = document.getElementById("sequence-title");
  const overlay = document.getElementById("sequence-overlay");
  const subtitle = document.getElementById("sequence-subtitle");

  const TITLE_SCROLL_FRACTION = 0.25; // title animation plays over the first 25% of the section's scroll
  const TITLE_FADE_START = 0.05; // blur/opacity kick in only after this much scroll; scale runs from the very start
  const TITLE_MAX_SCALE = 12;
  const TITLE_MAX_BLUR = 30; // px

  // Subtitle picks up right where the title finishes disappearing: fades in,
  // then goes through the same scale/blur/fade-out shape as the title.
  const SUBTITLE_START = TITLE_SCROLL_FRACTION; // 0.25
  const SUBTITLE_FADE_IN_END = SUBTITLE_START + 0.05; // 0.30
  const SUBTITLE_SCALE_END = SUBTITLE_FADE_IN_END + TITLE_SCROLL_FRACTION; // 0.55, same window length as the title
  const SUBTITLE_BLUR_START = SUBTITLE_FADE_IN_END + TITLE_FADE_START; // 0.35, same relative offset as the title
  const SUBTITLE_MAX_SCALE = TITLE_MAX_SCALE;
  const SUBTITLE_MAX_BLUR = TITLE_MAX_BLUR;
  const SUBTITLE_FADE_IN_SCALE_START = 0.7; // scales up from this to 1 while it fades in

  const images = new Array(FRAME_COUNT);
  let loadedCount = 0;
  let currentFrame = -1;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let dpr = Math.max(1, window.devicePixelRatio || 1);

  function updateProgress() {
    const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
    loaderFill.style.width = pct + "%";
    loaderText.textContent = pct + "%";
  }

  function preloadImages() {
    return new Promise((resolve) => {
      for (let i = 0; i < FRAME_COUNT; i++) {
        const img = new Image();
        img.onload = img.onerror = () => {
          loadedCount++;
          updateProgress();
          if (loadedCount === FRAME_COUNT) resolve();
        };
        img.src = FRAME_PATH(i);
        images[i] = img;
      }
    });
  }

  function resizeCanvas() {
    dpr = Math.max(1, window.devicePixelRatio || 1);
    canvasWidth = canvas.clientWidth;
    canvasHeight = canvas.clientHeight;
    canvas.width = Math.round(canvasWidth * dpr);
    canvas.height = Math.round(canvasHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFrame(currentFrame === -1 ? 0 : currentFrame, true);
  }

  // Draws the image into the canvas using "cover" fit (like object-fit: cover)
  function drawFrame(index, force) {
    if (!force && index === currentFrame) return;
    const img = images[index];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    currentFrame = index;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canvasRatio = canvasWidth / canvasHeight;

    let drawWidth, drawHeight, offsetX, offsetY;
    if (imgRatio > canvasRatio) {
      drawHeight = canvasHeight;
      drawWidth = drawHeight * imgRatio;
      offsetX = (canvasWidth - drawWidth) / 2;
      offsetY = 0;
    } else {
      drawWidth = canvasWidth;
      drawHeight = drawWidth / imgRatio;
      offsetX = 0;
      offsetY = (canvasHeight - drawHeight) / 2;
    }

    ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
  }

  function getScrollProgress() {
    const rect = section.getBoundingClientRect();
    const scrollableDistance = rect.height - window.innerHeight;
    if (scrollableDistance <= 0) return 0;
    const progress = -rect.top / scrollableDistance;
    return Math.min(1, Math.max(0, progress));
  }

  // Simulates a camera flying through the title: it scales up from the very
  // start of the scroll, then blurs and fades away once past TITLE_FADE_START.
  function updateTitle(progress) {
    const t = Math.min(1, progress / TITLE_SCROLL_FRACTION);
    const scale = 1 + t * (TITLE_MAX_SCALE - 1);

    const fadeT = Math.min(
      1,
      Math.max(0, (progress - TITLE_FADE_START) / (TITLE_SCROLL_FRACTION - TITLE_FADE_START))
    );

    title.style.transform = `scale(${scale})`;
    title.style.filter = fadeT > 0 ? `blur(${(fadeT * TITLE_MAX_BLUR).toFixed(1)}px)` : "none";
    title.style.opacity = 1 - fadeT;
    overlay.style.opacity = 1 - fadeT;
  }

  // Fades in once the title is gone, then scales/blurs/fades out the same
  // way the title does (just shifted later along the scroll timeline).
  function updateSubtitle(progress) {
    if (progress <= SUBTITLE_START) {
      subtitle.style.opacity = 0;
      subtitle.style.transform = `scale(${SUBTITLE_FADE_IN_SCALE_START})`;
      subtitle.style.filter = "none";
      return;
    }

    if (progress < SUBTITLE_FADE_IN_END) {
      const inT = (progress - SUBTITLE_START) / (SUBTITLE_FADE_IN_END - SUBTITLE_START);
      const inScale = SUBTITLE_FADE_IN_SCALE_START + inT * (1 - SUBTITLE_FADE_IN_SCALE_START);
      subtitle.style.opacity = inT;
      subtitle.style.transform = `scale(${inScale})`;
      subtitle.style.filter = "none";
      return;
    }

    const t = Math.min(1, (progress - SUBTITLE_FADE_IN_END) / (SUBTITLE_SCALE_END - SUBTITLE_FADE_IN_END));
    const scale = 1 + t * (SUBTITLE_MAX_SCALE - 1);

    const fadeT = Math.min(
      1,
      Math.max(0, (progress - SUBTITLE_BLUR_START) / (SUBTITLE_SCALE_END - SUBTITLE_BLUR_START))
    );

    subtitle.style.transform = `scale(${scale})`;
    subtitle.style.filter = fadeT > 0 ? `blur(${(fadeT * SUBTITLE_MAX_BLUR).toFixed(1)}px)` : "none";
    subtitle.style.opacity = 1 - fadeT;
  }

  function onScroll() {
    const progress = getScrollProgress();
    const frameIndex = Math.round(progress * (FRAME_COUNT - 1));
    drawFrame(frameIndex, false);
    updateTitle(progress);
    updateSubtitle(progress);
  }

  // Artist block: each layer (bg, photo, both name lines, description) has
  // its own data-speed, so they all drift at different rates while scrolling.
  const artistFrame = document.getElementById("artist-frame");
  const artistLayers = artistFrame ? Array.from(artistFrame.querySelectorAll(".artist-layer")) : [];

  function updateArtistParallax() {
    if (!artistFrame) return;
    const rect = artistFrame.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return; // off-screen, skip work

    const viewportCenter = window.innerHeight / 2;
    const frameCenter = rect.top + rect.height / 2;
    const offset = viewportCenter - frameCenter; // 0 when the frame is perfectly centered

    artistLayers.forEach((layer) => {
      const speed = parseFloat(layer.dataset.speed || "0");
      const y = offset * speed;
      layer.style.transform = `translate3d(0, ${y}px, 0)`;
    });
  }

  // Lerp-based smooth scroll: Lenis eases the real scroll position toward
  // the target each frame, and every eased tick re-runs onScroll so the
  // canvas/title stay in sync with the smoothed (not raw) scroll value.
  function initSmoothScroll() {
    const lenis = new Lenis({
      duration: 0.8,
      smoothWheel: true,
    });
    lenis.on("scroll", onScroll);
    lenis.on("scroll", updateArtistParallax);

    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
  }

  async function init() {
    resizeCanvas();
    await preloadImages();
    loader.classList.add("hidden");

    drawFrame(0, true);
    initSmoothScroll();
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("orientationchange", resizeCanvas);
    window.addEventListener("resize", updateArtistParallax);
    onScroll();
    updateArtistParallax();
  }

  init();
})();
