/* ==========================================================================
   1. REAL-TIME WEBGL LIQUID GLASS REFRACTION HERO (100% file:// SAFE)
   Sole ambient animation on page — pausable via button & static under reduced-motion
   ========================================================================== */
(function initLiquidGlassHero() {
  const hero = document.getElementById('hero');
  const canvas = document.getElementById('liquidGlassCanvas');
  const fallback = document.getElementById('heroFallback');
  const toggleBtn = document.getElementById('toggleGlassBtn');
  const toggleLabel = document.getElementById('toggleGlassLabel');
  if (!hero || !canvas) return;

  const gl = canvas.getContext('webgl', {
    antialias: true,
    alpha: true,
    premultipliedAlpha: false,
    powerPreference: 'high-performance',
  });

  if (!gl) {
    if (fallback) fallback.hidden = false;
    return;
  }

  const VERTEX_SHADER = `
    attribute vec2 a_position;
    varying vec2 v_uv;
    void main() {
      v_uv = a_position * 0.5 + 0.5;
      v_uv.y = 1.0 - v_uv.y;
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  // Fast single-pass analytical metaball Liquid Glass Refraction Shader (locked 60fps+)
  const FRAGMENT_SHADER = `
    precision mediump float;

    varying vec2 v_uv;
    uniform sampler2D u_texture;
    uniform vec2 u_resolution;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform float u_mouseActive;
    uniform vec2 u_clickPos;
    uniform float u_clickAge;
    uniform float u_staticMode;

    // Accumulate metaball potential + exact analytical gradient in ONE pass (no 5x finite diff)
    void addBlob(vec2 p, vec2 center, float r2, inout float field, inout vec2 grad) {
      vec2 diff = p - center;
      float d2 = dot(diff, diff) + 0.0045;
      float inv = r2 / d2;
      field += inv;
      grad += diff * (-2.0 * inv / d2);
    }

    void main() {
      vec2 uv = v_uv;
      vec4 orig = texture2D(u_texture, uv);

      if (u_staticMode > 0.5) {
        gl_FragColor = orig;
        return;
      }

      float t = u_time;
      float aspect = u_resolution.x / max(u_resolution.y, 1.0);
      vec2 ap = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

      float field = 0.0;
      vec2 grad = vec2(0.0);

      // Autonomous sweeping liquid crystal wave (Speeld Studio style)
      float cycle = mod(t * 0.42, 6.28318);
      float sweepX = sin(cycle) * (0.58 * aspect);
      float sweepY = cos(cycle * 2.0) * 0.08 - 0.03;

      addBlob(ap, vec2(sweepX, sweepY), 0.018, field, grad);
      addBlob(ap, vec2(sweepX + 0.14 * cos(t * 1.15), sweepY + 0.09 * sin(t * 1.35)), 0.011, field, grad);
      addBlob(ap, vec2(sweepX - 0.13 * sin(t * 0.95), sweepY - 0.08 * cos(t * 1.25)), 0.009, field, grad);

      // Interactive cursor liquid glass drop
      if (u_mouseActive > 0.01) {
        vec2 mp = vec2((u_mouse.x - 0.5) * aspect, u_mouse.y - 0.5);
        float mScale = u_mouseActive;
        addBlob(ap, mp, 0.016 * mScale, field, grad);
        addBlob(ap, mp + vec2(0.055 * sin(t * 2.1), 0.045 * cos(t * 1.8)), 0.0075 * mScale, field, grad);
      }

      // Click caustic pulse
      if (u_clickAge > 0.0 && u_clickAge < 1.4) {
        vec2 cp = vec2((u_clickPos.x - 0.5) * aspect, u_clickPos.y - 0.5);
        float fade = 1.0 - u_clickAge / 1.4;
        float dist = length(ap - cp);
        float ring = exp(-pow((dist - u_clickAge * 0.48) * 14.0, 2.0)) * fade;
        field += ring * 0.75;
        grad += normalize(ap - cp + 0.0001) * ring * 6.0;
      }

      // Smooth edge fade near viewport borders so the glass never hits a hard frame edge
      float edgeFade =
        smoothstep(0.0, 0.08, uv.x) *
        smoothstep(1.0, 0.92, uv.x) *
        smoothstep(0.0, 0.08, uv.y) *
        smoothstep(1.0, 0.92, uv.y);

      // Smooth threshold into glass dome height
      float h = smoothstep(0.62, 1.55, field) * edgeFade;
      if (h < 0.002) {
        gl_FragColor = orig;
        return;
      }

      // Isotropic smooth normal (NO boxy clamp() artifact!)
      float gLen = length(grad);
      vec2 smoothDir = grad / (gLen + 5.5);
      vec3 normal = normalize(vec3(-smoothDir * 1.15, 0.65));

      // Silky liquid refraction + crisp RGB chromatic dispersion (Speeld Studio style)
      float refractStrength = 0.068 * h;
      vec2 baseOffset = normal.xy * refractStrength;
      vec2 uvR = clamp(uv + baseOffset * 1.18, 0.002, 0.998);
      vec2 uvG = clamp(uv + baseOffset, 0.002, 0.998);
      vec2 uvB = clamp(uv + baseOffset * 0.82, 0.002, 0.998);

      vec4 sR = texture2D(u_texture, uvR);
      vec4 sG = texture2D(u_texture, uvG);
      vec4 sB = texture2D(u_texture, uvB);

      vec3 refracted = vec3(sR.r, sG.g, sB.b);
      float refractedAlpha = max(max(sR.a, sG.a), sB.a);

      // Soft organic rim prism & specular highlights
      float edgeMask = smoothstep(0.03, 0.35, h) * (1.0 - smoothstep(0.40, 0.92, h));
      vec3 prismTint = vec3(
        abs(normal.x + normal.y) * 0.34,
        abs(normal.y) * 0.16,
        abs(normal.x - normal.y) * 0.30
      );

      vec3 half1 = normalize(vec3(-0.36, -0.52, 1.38));
      vec3 half2 = normalize(vec3(0.68, 0.20, 1.24));
      float spec1 = pow(max(dot(normal, half1), 0.0), 36.0);
      float spec2 = pow(max(dot(normal, half2), 0.0), 14.0);
      float fresnel = pow(1.0 - max(normal.z, 0.0), 2.4);

      vec3 glassBody = vec3(0.08, 0.055, 0.045) * 0.45;
      vec3 glassCol = mix(glassBody, refracted * 1.14, refractedAlpha);
      glassCol += prismTint * edgeMask * 0.82;
      glassCol += vec3(1.0, 0.96, 0.92) * spec1 * 0.65 * h;
      glassCol += vec3(0.96, 0.40, 0.18) * spec2 * 0.38 * h;
      glassCol += mix(vec3(0.95, 0.45, 0.22), vec3(1.0, 0.97, 0.93), 0.5) * fresnel * 0.55 * edgeMask;

      float glassAlpha = clamp(
        refractedAlpha + (0.10 * h) + (edgeMask * 0.32) + (spec1 * 0.55 * h) + (spec2 * 0.28 * h),
        0.0,
        1.0
      );

      float blend = smoothstep(0.0, 0.18, h);
      gl_FragColor = vec4(mix(orig.rgb, glassCol, blend), mix(orig.a, glassAlpha, blend));
    }
  `;

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (fallback) fallback.hidden = false;
    return;
  }

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (fallback) fallback.hidden = false;
    return;
  }
  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  const posLoc = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const sourceCanvas = document.createElement('canvas');
  const ctx = sourceCanvas.getContext('2d');

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  function renderSourceScene() {
    if (!ctx) return;
    const rect = hero.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));

    canvas.width = w;
    canvas.height = h;
    sourceCanvas.width = w;
    sourceCanvas.height = h;
    gl.viewport(0, 0, w, h);

    ctx.clearRect(0, 0, w, h);

    // Architectural hairline grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = Math.max(1, dpr * 0.75);
    const cols = rect.width < 700 ? 3 : 5;
    const rows = 4;
    const padX = w * 0.06;
    const padY = h * 0.14;
    const gridW = w - padX * 2;
    const gridH = h - padY * 2;

    for (let i = 0; i <= cols; i++) {
      const x = Math.round(padX + (gridW / cols) * i) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, padY);
      ctx.lineTo(x, padY + gridH);
      ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      const y = Math.round(padY + (gridH / rows) * j) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(padX + gridW, y);
      ctx.stroke();
    }

    // Solid high-contrast Bricolage Grotesque display typography (H2 compliant)
    const isMobile = rect.width < 640;
    const isTablet = rect.width >= 640 && rect.width < 1024;
    const fontSize = isMobile
      ? Math.min(w * 0.165, 92 * dpr)
      : isTablet
      ? Math.min(w * 0.135, 145 * dpr)
      : Math.min(w * 0.125, 200 * dpr);

    ctx.font = `700 ${fontSize}px "Bricolage Grotesque", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const word1 = ['N', 'A', 'N', 'D', 'O'];
    const letterSpacing = fontSize * 0.025;
    let totalW1 = 0;
    const widths1 = word1.map((ch) => {
      const m = ctx.measureText(ch).width;
      totalW1 += m + letterSpacing;
      return m;
    });
    totalW1 -= letterSpacing;

    let cursorX = isMobile ? (w - totalW1) * 0.5 : padX + gridW * 0.03;
    const line1Y = isMobile ? h * 0.34 : h * 0.42;

    word1.forEach((ch, idx) => {
      ctx.fillStyle = idx === 3 ? '#E85D2A' : '#F5F2EE';
      ctx.shadowColor = idx === 3 ? 'rgba(232, 93, 42, 0.5)' : 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = (idx === 3 ? 22 : 12) * dpr;
      ctx.fillText(ch, cursorX, line1Y);
      cursorX += widths1[idx] + letterSpacing;
    });

    const subFontSize = fontSize * 0.5;
    ctx.font = `600 ${subFontSize}px "Bricolage Grotesque", sans-serif`;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 10 * dpr;
    ctx.fillStyle = '#F5F2EE';
    const line2Text = 'STUDIO';
    const w2 = ctx.measureText(line2Text).width;
    const line2X = isMobile ? (w - w2) * 0.5 : padX + gridW * 0.034;
    ctx.fillText(line2Text, line2X, line1Y + fontSize * 0.72);
    ctx.shadowBlur = 0;

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(renderSourceScene);
  }
  renderSourceScene();
  window.addEventListener('resize', renderSourceScene);

  const uRes = gl.getUniformLocation(program, 'u_resolution');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uMouse = gl.getUniformLocation(program, 'u_mouse');
  const uMouseActive = gl.getUniformLocation(program, 'u_mouseActive');
  const uClickPos = gl.getUniformLocation(program, 'u_clickPos');
  const uClickAge = gl.getUniformLocation(program, 'u_clickAge');
  const uStaticMode = gl.getUniformLocation(program, 'u_staticMode');

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = prefersReduced;

  if (toggleBtn && toggleLabel && paused) {
    toggleBtn.setAttribute('aria-pressed', 'true');
    toggleLabel.textContent = 'Jalankan Liquid Glass';
  }

  toggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    paused = !paused;
    toggleBtn.setAttribute('aria-pressed', String(paused));
    if (toggleLabel) {
      toggleLabel.textContent = paused ? 'Jalankan Liquid Glass' : 'Jeda Liquid Glass';
    }
  });

  const mouseTarget = { x: 0.5, y: 0.5 };
  const mouseCurrent = { x: 0.5, y: 0.5 };
  let mouseActiveTarget = 0;
  let mouseActiveCurrent = 0;
  const clickPos = { x: 0.5, y: 0.5 };
  let clickTime = -10;

  hero.addEventListener('pointermove', (e) => {
    const rect = hero.getBoundingClientRect();
    mouseTarget.x = (e.clientX - rect.left) / rect.width;
    mouseTarget.y = (e.clientY - rect.top) / rect.height;
    mouseActiveTarget = 1;
  });

  hero.addEventListener('pointerleave', () => {
    mouseActiveTarget = 0;
  });

  hero.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    const rect = hero.getBoundingClientRect();
    clickPos.x = (e.clientX - rect.left) / rect.width;
    clickPos.y = (e.clientY - rect.top) / rect.height;
    clickTime = performance.now() * 0.001;
  });

  let simTime = 0;
  let lastNow = performance.now() * 0.001;
  let heroVisible = true;
  let rafId = 0;

  function drawFrame() {
    const now = performance.now() * 0.001;
    // Clamp delta time so frame spikes never cause visual jumps
    const dt = Math.min(Math.max(now - lastNow, 0), 0.033);
    lastNow = now;
    if (!paused) {
      simTime += dt;
    }

    const lerpFactor = 1.0 - Math.exp(-dt * 9.0);
    mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * lerpFactor;
    mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * lerpFactor;
    mouseActiveCurrent += (mouseActiveTarget - mouseActiveCurrent) * lerpFactor;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, simTime);
    gl.uniform2f(uMouse, mouseCurrent.x, mouseCurrent.y);
    gl.uniform1f(uMouseActive, mouseActiveCurrent);
    gl.uniform2f(uClickPos, clickPos.x, clickPos.y);
    gl.uniform1f(uClickAge, now - clickTime);
    gl.uniform1f(uStaticMode, paused ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function tick() {
    if (!heroVisible) {
      rafId = 0;
      return;
    }
    drawFrame();
    if (!paused) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  }

  function ensureRunning() {
    if (!rafId && heroVisible) {
      rafId = requestAnimationFrame(tick);
    }
  }

  // Pause WebGL loop automatically when Hero is scrolled off-screen
  const heroVisObserver = new IntersectionObserver(
    (entries) => {
      heroVisible = entries[0]?.isIntersecting ?? true;
      if (heroVisible) ensureRunning();
    },
    { threshold: 0.01 }
  );
  heroVisObserver.observe(hero);

  toggleBtn?.addEventListener('click', () => {
    if (!paused) ensureRunning();
    else drawFrame();
  });

  ensureRunning();
})();

/* ==========================================================================
   2. MOBILE NAVIGATION DRAWER & GLASS CARD CURSOR SHEEN
   ========================================================================== */
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const mobileNavDrawer = document.getElementById('mobileNavDrawer');
const menuIconOpen = document.getElementById('menuIconOpen');
const menuIconClose = document.getElementById('menuIconClose');

function setMobileMenu(open) {
  if (!mobileMenuBtn || !mobileNavDrawer) return;
  mobileNavDrawer.hidden = !open;
  mobileMenuBtn.setAttribute('aria-expanded', String(open));
  mobileMenuBtn.setAttribute('aria-label', open ? 'Tutup menu navigasi' : 'Buka menu navigasi');
  if (menuIconOpen) menuIconOpen.hidden = open;
  if (menuIconClose) menuIconClose.hidden = !open;
}

mobileMenuBtn?.addEventListener('click', () => {
  const isOpen = mobileMenuBtn.getAttribute('aria-expanded') === 'true';
  setMobileMenu(!isOpen);
});

mobileNavDrawer?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setMobileMenu(false));
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mobileNavDrawer && !mobileNavDrawer.hidden) {
    setMobileMenu(false);
    mobileMenuBtn?.focus();
  }
});

function attachGlassSheen(root = document) {
  root.querySelectorAll('.glass-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty('--mx', `${x}%`);
      card.style.setProperty('--my', `${y}%`);
    });
  });
}
attachGlassSheen();

/* ==========================================================================
   3. SCROLL REVEAL (220ms entrance per Motion table)
   ========================================================================== */
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

/* ==========================================================================
   4. SELECTED WORKS (Sample data clearly labeled; NO invented metrics)
   ========================================================================== */
const SAMPLE_PROJECTS = [
  {
    id: 'monolith-spatial',
    index: '01',
    title: 'Monolith Spatial UI',
    category: '3D & Glass',
    year: 'Sampel',
    image: 'images/work-monolith.jpg',
    alt: 'Tiga monolit kaca asap melayang dengan pita krom cair membiaskan cahaya ember oranye',
    summary:
      'Konsep antarmuka kaca asap dan arah visual arsitektural 3D untuk studio kreatif.',
    details:
      'Menyusun bahasa visual berbasis smoked glass, refleksi caustics ember, dan struktur grid modular untuk presentasi produk digital.',
    tags: ['WebGL Shader', 'Glass UI', 'Art Direction'],
    specs: [
      { label: 'Cakupan', value: 'Visual & Frontend' },
      { label: 'Teknologi', value: 'HTML, CSS, WebGL' },
    ],
  },
  {
    id: 'aether-orbital',
    index: '02',
    title: 'Aether Orbital Concept',
    category: 'Web & Motion',
    year: 'Sampel',
    image: 'images/work-sphere.jpg',
    alt: 'Bola patung obsidian dikelilingi cincin kaca buram bercahaya amber oranye',
    summary:
      'Eksplorasi halaman peluncuran produk dengan ritme tata letak editorial dan kontras gelap.',
    details:
      'Menggabungkan struktur tipografi tegas dengan aset 3D obsidian dan aksen amber untuk menonjolkan produk tanpa distraksi visual.',
    tags: ['Editorial Web', 'Motion', 'Interactive'],
    specs: [
      { label: 'Cakupan', value: 'Landing Page System' },
      { label: 'Teknologi', value: 'Vanilla JS & CSS' },
    ],
  },
  {
    id: 'prism-refractive',
    index: '03',
    title: 'Prism Refractive Lab',
    category: '3D & Glass',
    year: 'Sampel',
    image: 'images/work-prism.jpg',
    alt: 'Lensa prisma kristal melayang membiaskan berkas cahaya oranye di lantai obsidian',
    summary:
      'Eksperimen tipografi refraktif dan dispersi kromatik real-time untuk galeri desain.',
    details:
      'Terinspirasi oleh optik lensa kristal cair, memadukan shader GLSL kustom dengan grid arsitektural gelap agar interaksi terasa langsung.',
    tags: ['GLSL', 'Typography', 'Creative Dev'],
    specs: [
      { label: 'Cakupan', value: 'Shader & Typography' },
      { label: 'Teknologi', value: 'WebGL GLSL' },
    ],
  },
  {
    id: 'ember-atelier',
    index: '04',
    title: 'Ember Atelier Identity',
    category: 'Brand System',
    year: 'Sampel',
    image: 'images/hero-butterfly.jpg',
    alt: 'Tangan obsidian hitam dengan kupu-kupu kaca amber menyala di latar belakang gelap',
    summary:
      'Sistem identitas visual editorial bernuansa obsidian dan tembaga menyala untuk studio independen.',
    details:
      'Menyatukan arah fotografi 3D, sistem grid modular, dan konsistensi tipografi untuk kebutuhan web serta deck presentasi.',
    tags: ['Brand Identity', 'Editorial Grid', 'Design System'],
    specs: [
      { label: 'Cakupan', value: 'Identitas & Web' },
      { label: 'Teknologi', value: 'Design Tokens' },
    ],
  },
];

const worksGrid = document.getElementById('worksGrid');
const filterPills = document.getElementById('filterPills');
const modal = document.getElementById('projectModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const modalCta = document.getElementById('modalCta');
let lastFocusedElement = null;

function renderWorks(filter = 'Semua') {
  if (!worksGrid) return;
  const list =
    filter === 'Semua'
      ? SAMPLE_PROJECTS
      : SAMPLE_PROJECTS.filter((p) => p.category === filter);

  worksGrid.innerHTML = list
    .map(
      (p) => `
      <article class="glass-card glass-surface work-card" data-id="${p.id}" data-sample="true" tabindex="0" role="button" aria-label="Buka detail ${p.title}">
        <div class="card-sheen" aria-hidden="true"></div>
        <div class="work-media">
          <img src="${p.image}" alt="${p.alt}" loading="lazy" />
          <div class="artwork-fade" aria-hidden="true"></div>
          <div class="work-badges">
            <span class="glass-surface work-cat-badge">[${p.index}] ${p.category}</span>
            <span class="glass-surface work-arrow-badge" aria-hidden="true">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M7 17L17 7M7 7h10v10" />
              </svg>
            </span>
          </div>
        </div>
        <div class="card-inner">
          <div class="work-title-row">
            <h3>${p.title}</h3>
            <span class="tech-label muted">${p.year}</span>
          </div>
          <p class="work-summary">${p.summary}</p>
          <div class="tag-list">
            ${p.tags.map((t) => `<span class="tag-chip">${t}</span>`).join('')}
          </div>
        </div>
      </article>
    `
    )
    .join('');

  attachGlassSheen(worksGrid);

  worksGrid.querySelectorAll('.work-card').forEach((card) => {
    const activate = () => {
      const project = SAMPLE_PROJECTS.find((p) => p.id === card.dataset.id);
      if (project) openModal(project);
    };
    card.addEventListener('click', activate);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
  });
}

function openModal(p) {
  if (!modal) return;
  lastFocusedElement = document.activeElement;
  const img = document.getElementById('modalImg');
  img.src = p.image;
  img.alt = p.alt;
  document.getElementById('modalMeta').textContent = `[${p.index}] ${p.category} · ${p.year}`;
  document.getElementById('modalTitle').textContent = p.title;
  document.getElementById('modalDesc').textContent = p.details;
  document.getElementById('modalSpecs').innerHTML = p.specs
    .map(
      (s) => `
      <div class="spec-box">
        <div class="tech-label muted">${s.label}</div>
        <div class="spec-val">${s.value}</div>
      </div>`
    )
    .join('');
  document.getElementById('modalTags').innerHTML = p.tags
    .map((t) => `<span class="tag-chip">${t}</span>`)
    .join('');

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  closeModalBtn?.focus();
}

function closeModal() {
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = '';
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
  }
}

if (filterPills) {
  filterPills.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    filterPills.querySelectorAll('.filter-btn').forEach((b) => {
      b.classList.remove('active');
      b.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    renderWorks(btn.dataset.filter);
  });
}

closeModalBtn?.addEventListener('click', closeModal);
modalCta?.addEventListener('click', closeModal);
modal?.addEventListener('click', (e) => {
  if (e.target === modal) closeModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal && !modal.hidden) closeModal();
});

renderWorks();

/* ==========================================================================
   5. FORM VALIDATION STATES (Accessible inline feedback)
   ========================================================================== */
const briefForm = document.getElementById('briefForm');
const formSuccess = document.getElementById('formSuccess');
const resetFormBtn = document.getElementById('resetFormBtn');

function setFieldError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const error = document.getElementById(errorId);
  if (!input || !error) return;
  if (message) {
    input.setAttribute('aria-invalid', 'true');
    error.textContent = message;
  } else {
    input.removeAttribute('aria-invalid');
    error.textContent = '';
  }
}

briefForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nameVal = document.getElementById('inputName')?.value.trim() || '';
  const emailVal = document.getElementById('inputEmail')?.value.trim() || '';
  const briefVal = document.getElementById('inputBrief')?.value.trim() || '';

  let valid = true;
  if (!nameVal) {
    setFieldError('inputName', 'errorName', 'Nama wajib diisi.');
    valid = false;
  } else {
    setFieldError('inputName', 'errorName', '');
  }

  if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
    setFieldError('inputEmail', 'errorEmail', 'Masukkan alamat email yang valid.');
    valid = false;
  } else {
    setFieldError('inputEmail', 'errorEmail', '');
  }

  if (briefVal.length < 10) {
    setFieldError('inputBrief', 'errorBrief', 'Tuliskan minimal 10 karakter tentang proyek Anda.');
    valid = false;
  } else {
    setFieldError('inputBrief', 'errorBrief', '');
  }

  if (!valid) return;

  briefForm.hidden = true;
  if (formSuccess) formSuccess.hidden = false;
  briefForm.reset();
});

resetFormBtn?.addEventListener('click', () => {
  if (formSuccess) formSuccess.hidden = true;
  if (briefForm) briefForm.hidden = false;
});
