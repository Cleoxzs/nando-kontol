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

  const FRAGMENT_SHADER = `
    precision highp float;

    varying vec2 v_uv;
    uniform sampler2D u_texture;
    uniform vec2 u_resolution;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform float u_mouseActive;
    uniform vec2 u_clickPos;
    uniform float u_clickAge;
    uniform float u_staticMode;

    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float liquidField(vec2 p, float t) {
      float aspect = u_resolution.x / max(u_resolution.y, 1.0);
      vec2 ap = vec2((p.x - 0.5) * aspect, p.y - 0.5);

      float cycle = mod(t * 0.36, 6.28318);
      float sweepX = sin(cycle) * (0.62 * aspect);
      float sweepY = cos(cycle * 2.0) * 0.09 - 0.02;

      float wob1 = noise(ap * 3.4 + vec2(t * 0.55, -t * 0.4)) * 0.055;
      float wob2 = noise(ap * 6.0 - vec2(t * 0.7, t * 0.5)) * 0.025;

      vec2 b1Pos = vec2(sweepX, sweepY);
      vec2 b2Pos = vec2(sweepX + 0.16 * cos(t * 1.1), sweepY + 0.11 * sin(t * 1.3));
      vec2 b3Pos = vec2(sweepX - 0.15 * sin(t * 0.9), sweepY - 0.09 * cos(t * 1.2));

      float scale = u_staticMode > 0.5 ? 0.0 : 1.0;

      float d1 = length(ap - b1Pos) - (0.19 * scale);
      float d2 = length(ap - b2Pos) - (0.145 * scale);
      float d3 = length(ap - b3Pos) - (0.125 * scale);

      float dAuto = smin(smin(d1, d2, 0.14), d3, 0.13) - (wob1 + wob2) * scale;

      vec2 mp = vec2((u_mouse.x - 0.5) * aspect, u_mouse.y - 0.5);
      float mRadius = mix(0.0, 0.175, u_mouseActive * scale);
      float dMouse1 = length(ap - mp) - mRadius;
      float dMouse2 = length(ap - (mp + vec2(0.06 * sin(t * 2.2), 0.05 * cos(t * 1.9)))) - (mRadius * 0.65);
      float dMouse = smin(dMouse1, dMouse2, 0.11) - wob2 * u_mouseActive * scale;

      float d = u_mouseActive > 0.01 ? smin(dAuto, dMouse, 0.16) : dAuto;

      if (u_staticMode < 0.5 && u_clickAge > 0.0 && u_clickAge < 1.8) {
        vec2 cp = vec2((u_clickPos.x - 0.5) * aspect, u_clickPos.y - 0.5);
        float ringR = u_clickAge * 0.55;
        float ringD = abs(length(ap - cp) - ringR) - 0.028 * (1.0 - u_clickAge / 1.8);
        d = smin(d, ringD, 0.06);
      }

      return d;
    }

    float glassHeight(vec2 uv, float t) {
      float d = liquidField(uv, t);
      float h = smoothstep(0.035, -0.16, d);
      return pow(h, 0.72);
    }

    void main() {
      vec2 uv = v_uv;
      float t = u_time;

      float h = glassHeight(uv, t);
      vec4 orig = texture2D(u_texture, uv);

      if (h < 0.001) {
        gl_FragColor = orig;
        return;
      }

      vec2 eps = vec2(2.2 / u_resolution.x, 2.2 / u_resolution.y);
      float hx = glassHeight(uv + vec2(eps.x, 0.0), t) - glassHeight(uv - vec2(eps.x, 0.0), t);
      float hy = glassHeight(uv + vec2(0.0, eps.y), t) - glassHeight(uv - vec2(0.0, eps.y), t);

      vec3 normal = normalize(vec3(-hx * 5.8, -hy * 5.8, 0.42));

      float refractStrength = 0.088 * h;
      float dispersion = 0.024 * h;

      vec2 baseOffset = normal.xy * refractStrength;
      vec2 uvR = clamp(uv + baseOffset * (1.0 + dispersion * 16.0), 0.001, 0.999);
      vec2 uvG = clamp(uv + baseOffset, 0.001, 0.999);
      vec2 uvB = clamp(uv + baseOffset * (1.0 - dispersion * 18.0), 0.001, 0.999);

      vec4 sR = texture2D(u_texture, uvR);
      vec4 sG = texture2D(u_texture, uvG);
      vec4 sB = texture2D(u_texture, uvB);

      vec3 refracted = vec3(sR.r, sG.g, sB.b);
      float refractedAlpha = max(max(sR.a, sG.a), sB.a);

      float edgeMask = smoothstep(0.02, 0.30, h) * (1.0 - smoothstep(0.32, 0.88, h));
      vec3 prismTint = vec3(
        smoothstep(0.1, 0.9, abs(normal.x + normal.y)) * 0.42,
        smoothstep(0.2, 0.9, abs(normal.y)) * 0.22,
        smoothstep(0.1, 0.9, abs(normal.x - normal.y)) * 0.36
      );

      vec3 viewDir = vec3(0.0, 0.0, 1.0);
      vec3 lightDir1 = normalize(vec3(-0.45, -0.65, 0.85));
      vec3 lightDir2 = normalize(vec3(0.85, 0.25, 0.55));
      vec3 half1 = normalize(lightDir1 + viewDir);
      vec3 half2 = normalize(lightDir2 + viewDir);

      float spec1 = pow(max(dot(normal, half1), 0.0), 42.0);
      float spec2 = pow(max(dot(normal, half2), 0.0), 16.0);
      float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.6);

      vec3 glassBody = vec3(0.08, 0.055, 0.045) * 0.55;
      vec3 glassCol = mix(glassBody, refracted * 1.15, refractedAlpha);
      glassCol += prismTint * edgeMask * 0.95;
      glassCol += vec3(1.0, 0.96, 0.92) * spec1 * 0.72 * h;
      glassCol += vec3(0.96, 0.40, 0.18) * spec2 * 0.45 * h;
      glassCol += mix(vec3(0.95, 0.45, 0.22), vec3(1.0, 0.97, 0.93), 0.5) * fresnel * 0.65 * edgeMask;

      float glassAlpha = clamp(
        refractedAlpha + (0.14 * h) + (edgeMask * 0.38) + (spec1 * 0.65 * h) + (spec2 * 0.35 * h),
        0.0,
        1.0
      );

      float blend = smoothstep(0.0, 0.14, h);
      vec3 finalRgb = mix(orig.rgb, glassCol, blend);
      float finalA = mix(orig.a, glassAlpha, blend);

      gl_FragColor = vec4(finalRgb, finalA);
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

  const startTime = performance.now() * 0.001;
  function tick() {
    const now = performance.now() * 0.001;
    const elapsed = now - startTime;

    mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * 0.1;
    mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * 0.1;
    mouseActiveCurrent += (mouseActiveTarget - mouseActiveCurrent) * 0.08;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, elapsed);
    gl.uniform2f(uMouse, mouseCurrent.x, mouseCurrent.y);
    gl.uniform1f(uMouseActive, mouseActiveCurrent);
    gl.uniform2f(uClickPos, clickPos.x, clickPos.y);
    gl.uniform1f(uClickAge, now - clickTime);
    gl.uniform1f(uStaticMode, paused ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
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
