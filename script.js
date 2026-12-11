/* ==========================================================================
   1. REAL-TIME WEBGL LIQUID GLASS REFRACTION HERO (100% file:// SAFE)
   Inspired by Speeld Studio liquid crystal dispersion sweep over typography
   ========================================================================== */
(function initLiquidGlassHero() {
  const hero = document.getElementById('hero');
  const canvas = document.getElementById('liquidGlassCanvas');
  const fallback = document.getElementById('heroFallback');
  const heroBgImg = document.getElementById('heroBgImg');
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
    uniform float u_reducedMotion;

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

      float scale = u_reducedMotion > 0.5 ? 0.0 : 1.0;

      float d1 = length(ap - b1Pos) - (0.19 * scale);
      float d2 = length(ap - b2Pos) - (0.145 * scale);
      float d3 = length(ap - b3Pos) - (0.125 * scale);

      float dAuto = smin(smin(d1, d2, 0.14), d3, 0.13) - (wob1 + wob2) * scale;

      vec2 mp = vec2((u_mouse.x - 0.5) * aspect, u_mouse.y - 0.5);
      float mRadius = mix(0.0, 0.175, u_mouseActive);
      float dMouse1 = length(ap - mp) - mRadius;
      float dMouse2 = length(ap - (mp + vec2(0.06 * sin(t * 2.2), 0.05 * cos(t * 1.9)))) - (mRadius * 0.65);
      float dMouse = smin(dMouse1, dMouse2, 0.11) - wob2 * u_mouseActive;

      float d = u_mouseActive > 0.01 ? smin(dAuto, dMouse, 0.16) : dAuto;

      if (u_clickAge > 0.0 && u_clickAge < 1.8) {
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

      // Edge chromatic prism & Fresnel rim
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

      // Translucent smoked liquid crystal body + highlights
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
      console.error(gl.getShaderInfoLog(shader));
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

  // Purely procedural 2D canvas (zero external image draws -> 100% untainted over file://)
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
    const padY = h * 0.12;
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

    // Giant Editorial Typography: NANDO / STUDIO
    const isMobile = rect.width < 640;
    const fontSize = isMobile
      ? Math.min(w * 0.18, 120 * dpr)
      : Math.min(w * 0.135, 225 * dpr);

    ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const word1 = ['N', 'A', 'N', 'D', 'O'];
    const letterSpacing = fontSize * 0.03;
    let totalW1 = 0;
    const widths1 = word1.map((ch) => {
      const m = ctx.measureText(ch).width;
      totalW1 += m + letterSpacing;
      return m;
    });
    totalW1 -= letterSpacing;

    let cursorX = isMobile ? (w - totalW1) * 0.5 : padX + gridW * 0.04;
    const line1Y = h * 0.44;

    word1.forEach((ch, idx) => {
      ctx.fillStyle = idx === 3 ? '#E85D2A' : '#F5F2EE';
      if (idx === 3) {
        ctx.shadowColor = 'rgba(232, 93, 42, 0.6)';
        ctx.shadowBlur = 24 * dpr;
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 14 * dpr;
      }
      ctx.fillText(ch, cursorX, line1Y);
      cursorX += widths1[idx] + letterSpacing;
    });

    const subFontSize = fontSize * 0.54;
    ctx.font = `600 ${subFontSize}px "Space Grotesk", sans-serif`;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 10 * dpr;
    ctx.fillStyle = 'rgba(245, 242, 238, 0.9)';
    const line2Text = 'STUDIO';
    const w2 = ctx.measureText(line2Text).width;
    const line2X = isMobile ? (w - w2) * 0.5 : padX + gridW * 0.044;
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
  const uReducedMotion = gl.getUniformLocation(program, 'u_reducedMotion');

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

    // Subtle parallax on background butterfly artwork
    if (heroBgImg && !prefersReduced) {
      const dx = (mouseTarget.x - 0.5) * -14;
      const dy = (mouseTarget.y - 0.5) * -10;
      heroBgImg.style.transform = `scale(1.04) translate(${dx}px, ${dy}px)`;
    }
  });

  hero.addEventListener('pointerleave', () => {
    mouseActiveTarget = 0;
    if (heroBgImg) {
      heroBgImg.style.transform = 'scale(1.0) translate(0px, 0px)';
    }
  });

  hero.addEventListener('pointerdown', (e) => {
    const rect = hero.getBoundingClientRect();
    clickPos.x = (e.clientX - rect.left) / rect.width;
    clickPos.y = (e.clientY - rect.top) / rect.height;
    clickTime = performance.now() * 0.001;
  });

  const startTime = performance.now() * 0.001;
  function tick() {
    const now = performance.now() * 0.001;
    const elapsed = now - startTime;

    mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * 0.09;
    mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * 0.09;
    mouseActiveCurrent += (mouseActiveTarget - mouseActiveCurrent) * 0.06;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, elapsed);
    gl.uniform2f(uMouse, mouseCurrent.x, mouseCurrent.y);
    gl.uniform1f(uMouseActive, mouseActiveCurrent);
    gl.uniform2f(uClickPos, clickPos.x, clickPos.y);
    gl.uniform1f(uClickAge, now - clickTime);
    gl.uniform1f(uReducedMotion, prefersReduced ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

/* ==========================================================================
   2. NAVBAR SCROLL STATE & GLASS CARD CURSOR SHEEN
   ========================================================================== */
const siteHeader = document.getElementById('siteHeader');
window.addEventListener(
  'scroll',
  () => {
    if (!siteHeader) return;
    siteHeader.classList.toggle('scrolled', window.scrollY > 40);
  },
  { passive: true }
);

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
   3. SCROLL REVEAL ANIMATIONS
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
  { threshold: 0.14 }
);

document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

/* ==========================================================================
   4. SELECTED WORKS FILTER + SMOKED-GLASS CASE STUDY MODAL
   ========================================================================== */
const PROJECTS = [
  {
    id: 'monolith-os',
    index: '01',
    title: 'Monolith Spatial Identity',
    category: '3D & Glass',
    year: '2026',
    image: 'images/work-monolith.jpg',
    summary:
      'Sistem antarmuka kaca asap dan identitas arsitektural 3D untuk studio kreatif generasi baru.',
    details:
      'Merancang bahasa visual berbasis smoked glass, refleksi caustics ember, dan sistem komponen interaktif dengan transisi 60fps untuk presentasi produk kelas premium.',
    tags: ['WebGL Shader', 'Glass UI', 'Art Direction'],
    metrics: [
      { label: 'Durasi Sesi', value: '+64%' },
      { label: 'Frame Rate', value: '60 fps' },
    ],
  },
  {
    id: 'aether-orbit',
    index: '02',
    title: 'Aether Orbital Experience',
    category: 'Web & Motion',
    year: '2026',
    image: 'images/work-sphere.jpg',
    summary:
      'Platform peluncuran produk interaktif dengan koreografi scroll, paralaks kaca, dan pencahayaan dinamis.',
    details:
      'Menggabungkan narasi editorial minimalis dengan elemen 3D obsidian & amber untuk menciptakan halaman peluncuran berkonversi tinggi bagi brand teknologi.',
    tags: ['HTML/CSS/JS', 'Motion', 'Interactive'],
    metrics: [
      { label: 'Konversi Lead', value: '3.4×' },
      { label: 'Lighthouse', value: '98/100' },
    ],
  },
  {
    id: 'prism-optics',
    index: '03',
    title: 'Prism Refractive Showcase',
    category: '3D & Glass',
    year: '2025',
    image: 'images/work-prism.jpg',
    summary:
      'Eksperimen tipografi refraktif dan dispersi kromatik real-time untuk galeri desain digital.',
    details:
      'Terinspirasi oleh optik lensa kristal cair, proyek ini memadukan shader GLSL kustom dengan grid arsitektural gelap agar setiap interaksi terasa hidup.',
    tags: ['GLSL', 'Typography', 'Creative Dev'],
    metrics: [
      { label: 'Interaksi', value: 'Real-time' },
      { label: 'Aset 3D', value: 'Custom' },
    ],
  },
  {
    id: 'ember-atelier',
    index: '04',
    title: 'Ember Atelier Brand System',
    category: 'Brand System',
    year: '2025',
    image: 'images/hero-butterfly.jpg',
    summary:
      'Identitas visual editorial bernuansa obsidian dan tembaga menyala untuk agensi kreatif independen.',
    details:
      'Membangun identitas menyeluruh mulai dari arah fotografi 3D, sistem grid modular, hingga deck presentasi klien yang langsung membangun kredibilitas.',
    tags: ['Brand Identity', 'Editorial Grid', 'Design System'],
    metrics: [
      { label: 'Konsistensi', value: '100%' },
      { label: 'Deliverables', value: '48+ Aset' },
    ],
  },
];

const worksGrid = document.getElementById('worksGrid');
const filterPills = document.getElementById('filterPills');
const modal = document.getElementById('projectModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const modalCta = document.getElementById('modalCta');

function renderWorks(filter = 'Semua') {
  if (!worksGrid) return;
  const list =
    filter === 'Semua'
      ? PROJECTS
      : PROJECTS.filter((p) => p.category === filter);

  worksGrid.innerHTML = list
    .map(
      (p) => `
      <article class="glass-card glass-panel glass-panel-hover work-card" data-id="${p.id}">
        <div class="card-sheen"></div>
        <div class="work-media">
          <img src="${p.image}" alt="${p.title}" loading="lazy" />
          <div class="artwork-fade"></div>
          <div class="work-badges">
            <span class="glass-panel work-cat-badge">[${p.index}] ${p.category}</span>
            <span class="glass-panel work-arrow-badge">↗</span>
          </div>
        </div>
        <div class="card-inner">
          <div class="work-title-row">
            <h3>${p.title}</h3>
            <span class="mono-label muted">${p.year}</span>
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
    card.addEventListener('click', () => {
      const project = PROJECTS.find((p) => p.id === card.dataset.id);
      if (project) openModal(project);
    });
  });
}

function openModal(p) {
  if (!modal) return;
  document.getElementById('modalImg').src = p.image;
  document.getElementById('modalImg').alt = p.title;
  document.getElementById('modalMeta').textContent = `[${p.index}] ${p.category} · ${p.year}`;
  document.getElementById('modalTitle').textContent = p.title;
  document.getElementById('modalDesc').textContent = p.details;
  document.getElementById('modalMetrics').innerHTML = p.metrics
    .map(
      (m) => `
      <div class="metric-box">
        <div class="mono-label muted">${m.label}</div>
        <div class="metric-val">${m.value}</div>
      </div>`
    )
    .join('');
  document.getElementById('modalTags').innerHTML = p.tags
    .map((t) => `<span class="tag-chip">${t}</span>`)
    .join('');

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = '';
}

if (filterPills) {
  filterPills.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    filterPills.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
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
   5. COPY EMAIL & INTERACTIVE BRIEF FORM
   ========================================================================== */
const copyEmailBtn = document.getElementById('copyEmailBtn');
const copyStatus = document.getElementById('copyStatus');
copyEmailBtn?.addEventListener('click', () => {
  navigator.clipboard?.writeText('hello@nandostudio.id');
  if (copyStatus) {
    copyStatus.textContent = 'TERSALIN ✓';
    copyStatus.style.color = '#34d399';
    setTimeout(() => {
      copyStatus.textContent = 'SALIN';
      copyStatus.style.color = '';
    }, 2200);
  }
});

const briefForm = document.getElementById('briefForm');
const formSuccess = document.getElementById('formSuccess');
const resetFormBtn = document.getElementById('resetFormBtn');

briefForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  briefForm.hidden = true;
  if (formSuccess) formSuccess.hidden = false;
  briefForm.reset();
});

resetFormBtn?.addEventListener('click', () => {
  if (formSuccess) formSuccess.hidden = true;
  if (briefForm) briefForm.hidden = false;
});
