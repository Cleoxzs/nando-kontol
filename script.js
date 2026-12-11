/* ==========================================================================
   1. SILKY 60FPS WEBGL LIQUID GLASS REFRACTION ON FOLDER "Portfolio" TITLE
   Single-pass analytical metaballs + isotropic smooth normal + edge fade
   ========================================================================== */
(function initFolderLiquidGlass() {
  const stage = document.getElementById('liquidStage');
  const canvas = document.getElementById('liquidGlassCanvas');
  const fallback = document.getElementById('heroFallback');
  const toggleBtn = document.getElementById('toggleGlassBtn');
  const toggleLabel = document.getElementById('toggleGlassLabel');
  if (!stage || !canvas) return;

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
    precision mediump float;

    varying vec2 v_uv;
    uniform sampler2D u_texture;
    uniform vec2 u_resolution;
    uniform float u_time;
    uniform vec2 u_mouse;
    uniform float u_mouseActive;
    uniform float u_staticMode;

    void addBlob(vec2 p, vec2 center, float r2, inout float field, inout vec2 grad) {
      vec2 diff = p - center;
      float d2 = dot(diff, diff) + 0.008;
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

      // Gentle liquid glass wave sweeping smoothly across "Portfolio"
      float cycle = mod(t * 0.45, 6.28318);
      float sweepX = sin(cycle) * (0.48 * aspect);
      float sweepY = cos(cycle * 2.0) * 0.08;

      addBlob(ap, vec2(sweepX, sweepY), 0.032, field, grad);
      addBlob(ap, vec2(sweepX + 0.22 * cos(t * 1.1), sweepY + 0.12 * sin(t * 1.3)), 0.020, field, grad);
      addBlob(ap, vec2(sweepX - 0.18 * sin(t * 0.9), sweepY - 0.10 * cos(t * 1.2)), 0.016, field, grad);

      // Cursor-following liquid glass lens
      if (u_mouseActive > 0.01) {
        vec2 mp = vec2((u_mouse.x - 0.5) * aspect, u_mouse.y - 0.5);
        addBlob(ap, mp, 0.030 * u_mouseActive, field, grad);
      }

      // Soft border fade so glass never hits a hard edge
      float edgeFade =
        smoothstep(0.0, 0.10, uv.x) *
        smoothstep(1.0, 0.90, uv.x) *
        smoothstep(0.0, 0.14, uv.y) *
        smoothstep(1.0, 0.86, uv.y);

      float h = smoothstep(0.65, 1.55, field) * edgeFade;
      if (h < 0.002) {
        gl_FragColor = orig;
        return;
      }

      // Smooth isotropic normal (zero boxy clamp artifact)
      float gLen = length(grad);
      vec2 smoothDir = grad / (gLen + 5.0);
      vec3 normal = normalize(vec3(-smoothDir * 1.1, 0.68));

      float refractStrength = 0.062 * h;
      vec2 baseOffset = normal.xy * refractStrength;
      vec2 uvR = clamp(uv + baseOffset * 1.18, 0.002, 0.998);
      vec2 uvG = clamp(uv + baseOffset, 0.002, 0.998);
      vec2 uvB = clamp(uv + baseOffset * 0.82, 0.002, 0.998);

      vec4 sR = texture2D(u_texture, uvR);
      vec4 sG = texture2D(u_texture, uvG);
      vec4 sB = texture2D(u_texture, uvB);

      vec3 refracted = vec3(sR.r, sG.g, sB.b);
      float refractedAlpha = max(max(sR.a, sG.a), sB.a);

      float edgeMask = smoothstep(0.04, 0.36, h) * (1.0 - smoothstep(0.42, 0.92, h));
      vec3 prismTint = vec3(
        abs(normal.x + normal.y) * 0.30,
        abs(normal.y) * 0.18,
        abs(normal.x - normal.y) * 0.28
      );

      vec3 half1 = normalize(vec3(-0.36, -0.52, 1.38));
      float spec1 = pow(max(dot(normal, half1), 0.0), 34.0);
      float fresnel = pow(1.0 - max(normal.z, 0.0), 2.4);

      vec3 glassBody = vec3(0.11, 0.11, 0.12) * 0.45;
      vec3 glassCol = mix(glassBody, refracted * 1.12, refractedAlpha);
      glassCol += prismTint * edgeMask * 0.72;
      glassCol += vec3(1.0, 0.98, 0.96) * spec1 * 0.62 * h;
      glassCol += vec3(0.95, 0.50, 0.28) * fresnel * 0.38 * edgeMask;

      float glassAlpha = clamp(
        refractedAlpha + (0.08 * h) + (edgeMask * 0.26) + (spec1 * 0.45 * h),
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

  function renderTitleTexture() {
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));

    canvas.width = w;
    canvas.height = h;
    sourceCanvas.width = w;
    sourceCanvas.height = h;
    gl.viewport(0, 0, w, h);

    ctx.clearRect(0, 0, w, h);

    // Bold tight-tracked "Portfolio" matching reference cover
    const fontSize = Math.min(w * 0.215, h * 0.68);
    ctx.font = `700 ${fontSize}px "Bricolage Grotesque", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ECECEF';

    const text = 'Portfolio';
    const x = w * 0.04;
    const y = h * 0.48;
    ctx.fillText(text, x, y);

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(renderTitleTexture);
  }
  renderTitleTexture();
  window.addEventListener('resize', renderTitleTexture);

  const uRes = gl.getUniformLocation(program, 'u_resolution');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uMouse = gl.getUniformLocation(program, 'u_mouse');
  const uMouseActive = gl.getUniformLocation(program, 'u_mouseActive');
  const uStaticMode = gl.getUniformLocation(program, 'u_staticMode');

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = prefersReduced;

  if (toggleBtn && toggleLabel && paused) {
    toggleBtn.setAttribute('aria-pressed', 'true');
    toggleLabel.textContent = 'Play Glass';
  }

  const mouseTarget = { x: 0.5, y: 0.5 };
  const mouseCurrent = { x: 0.5, y: 0.5 };
  let mouseActiveTarget = 0;
  let mouseActiveCurrent = 0;

  stage.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseTarget.x = (e.clientX - rect.left) / rect.width;
    mouseTarget.y = (e.clientY - rect.top) / rect.height;
    mouseActiveTarget = 1;
  });

  stage.addEventListener('pointerleave', () => {
    mouseActiveTarget = 0;
  });

  let simTime = 0;
  let lastNow = performance.now() * 0.001;
  let visible = true;
  let rafId = 0;

  function drawFrame() {
    const now = performance.now() * 0.001;
    const dt = Math.min(Math.max(now - lastNow, 0), 0.033);
    lastNow = now;
    if (!paused) simTime += dt;

    const lerp = 1.0 - Math.exp(-dt * 9.0);
    mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * lerp;
    mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * lerp;
    mouseActiveCurrent += (mouseActiveTarget - mouseActiveCurrent) * lerp;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, simTime);
    gl.uniform2f(uMouse, mouseCurrent.x, mouseCurrent.y);
    gl.uniform1f(uMouseActive, mouseActiveCurrent);
    gl.uniform1f(uStaticMode, paused ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function tick() {
    if (!visible) {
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
    if (!rafId && visible) {
      lastNow = performance.now() * 0.001;
      rafId = requestAnimationFrame(tick);
    }
  }

  const visObserver = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible) ensureRunning();
    },
    { threshold: 0.01 }
  );
  visObserver.observe(stage);

  toggleBtn?.addEventListener('click', () => {
    paused = !paused;
    toggleBtn.setAttribute('aria-pressed', String(paused));
    if (toggleLabel) toggleLabel.textContent = paused ? 'Play Glass' : 'Pause Glass';
    if (!paused) ensureRunning();
    else drawFrame();
  });

  ensureRunning();
})();

/* ==========================================================================
   2. ACTIVE NAV SCROLL SPY & MOBILE MENU
   ========================================================================== */
const navLinks = document.querySelectorAll('.nav-link[data-section]');
const sections = ['home', 'about', 'why', 'projects', 'contact']
  .map((id) => document.getElementById(id))
  .filter(Boolean);

const spyObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        navLinks.forEach((link) => {
          link.classList.toggle('active', link.dataset.section === id);
        });
      }
    });
  },
  { rootMargin: '-40% 0px -50% 0px' }
);
sections.forEach((sec) => spyObserver.observe(sec));

const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const mobileNavDrawer = document.getElementById('mobileNavDrawer');
const menuIconOpen = document.getElementById('menuIconOpen');
const menuIconClose = document.getElementById('menuIconClose');

function setMobileMenu(open) {
  if (!mobileMenuBtn || !mobileNavDrawer) return;
  mobileNavDrawer.hidden = !open;
  mobileMenuBtn.setAttribute('aria-expanded', String(open));
  if (menuIconOpen) menuIconOpen.hidden = open;
  if (menuIconClose) menuIconClose.hidden = !open;
}

mobileMenuBtn?.addEventListener('click', () => {
  setMobileMenu(mobileMenuBtn.getAttribute('aria-expanded') !== 'true');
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

/* ==========================================================================
   3. GLASS CARD SHEEN & SCROLL REVEAL
   ========================================================================== */
function attachGlassSheen(root = document) {
  root.querySelectorAll('.glass-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${((e.clientX - rect.left) / rect.width) * 100}%`);
      card.style.setProperty('--my', `${((e.clientY - rect.top) / rect.height) * 100}%`);
    });
  });
}
attachGlassSheen();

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
   4. FOLDER-TAB PROJECT ARCHIVE + MODAL (Sample data labeled)
   ========================================================================== */
const SAMPLE_PROJECTS = [
  {
    id: 'monolith-spatial',
    index: '01',
    title: 'Monolith Spatial UI',
    category: '3D & Glass',
    year: 'Sample',
    image: 'images/work-monolith.jpg',
    alt: 'Tiga monolit kaca asap melayang dengan pita krom cair membiaskan cahaya ember oranye',
    summary: 'Konsep antarmuka kaca asap dan arah visual arsitektural 3D untuk studio kreatif.',
    details: 'Menyusun bahasa visual berbasis smoked glass, refleksi caustics ember, dan struktur grid modular untuk presentasi produk digital.',
    tags: ['WebGL Shader', 'Glass UI', 'Art Direction'],
    specs: [
      { label: 'Scope', value: 'Visual & Frontend' },
      { label: 'Stack', value: 'HTML, CSS, WebGL' },
    ],
  },
  {
    id: 'aether-orbital',
    index: '02',
    title: 'Aether Orbital Concept',
    category: 'Web & Motion',
    year: 'Sample',
    image: 'images/work-sphere.jpg',
    alt: 'Bola patung obsidian dikelilingi cincin kaca buram bercahaya amber oranye',
    summary: 'Eksplorasi halaman peluncuran produk dengan ritme tata letak editorial gelap.',
    details: 'Menggabungkan struktur tipografi tegas dengan aset 3D obsidian dan aksen amber untuk menonjolkan produk tanpa distraksi visual.',
    tags: ['Editorial Web', 'Motion', 'Interactive'],
    specs: [
      { label: 'Scope', value: 'Landing Page System' },
      { label: 'Stack', value: 'Vanilla JS & CSS' },
    ],
  },
  {
    id: 'prism-refractive',
    index: '03',
    title: 'Prism Refractive Lab',
    category: '3D & Glass',
    year: 'Sample',
    image: 'images/work-prism.jpg',
    alt: 'Lensa prisma kristal melayang membiaskan berkas cahaya oranye di lantai obsidian',
    summary: 'Eksperimen tipografi refraktif dan dispersi kromatik real-time untuk galeri desain.',
    details: 'Terinspirasi oleh optik lensa kristal cair, memadukan shader GLSL kustom dengan grid arsitektural gelap agar interaksi terasa langsung.',
    tags: ['GLSL', 'Typography', 'Creative Dev'],
    specs: [
      { label: 'Scope', value: 'Shader & Typography' },
      { label: 'Stack', value: 'WebGL GLSL' },
    ],
  },
  {
    id: 'ember-atelier',
    index: '04',
    title: 'Ember Atelier Identity',
    category: 'Brand System',
    year: 'Sample',
    image: 'images/hero-butterfly.jpg',
    alt: 'Tangan obsidian hitam dengan kupu-kupu kaca amber menyala di latar belakang gelap',
    summary: 'Sistem identitas visual editorial bernuansa obsidian dan tembaga menyala untuk studio independen.',
    details: 'Menyatukan arah fotografi 3D, sistem grid modular, dan konsistensi tipografi untuk kebutuhan web serta deck presentasi.',
    tags: ['Brand Identity', 'Editorial Grid', 'Design System'],
    specs: [
      { label: 'Scope', value: 'Identity & Web' },
      { label: 'Stack', value: 'Design Tokens' },
    ],
  },
];

const worksGrid = document.getElementById('worksGrid');
const filterPills = document.getElementById('filterPills');
const modal = document.getElementById('projectModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const modalCta = document.getElementById('modalCta');
let lastFocusedElement = null;

function renderWorks(filter = 'All') {
  if (!worksGrid) return;
  const list = filter === 'All' ? SAMPLE_PROJECTS : SAMPLE_PROJECTS.filter((p) => p.category === filter);

  worksGrid.innerHTML = list
    .map(
      (p) => `
      <div class="work-card-wrap">
        <span class="work-folder-tab">[${p.index}] ${p.category}</span>
        <article class="glass-card glass-surface work-card" data-id="${p.id}" data-sample="true" tabindex="0" role="button" aria-label="Open details for ${p.title}">
          <div class="card-sheen" aria-hidden="true"></div>
          <div class="work-media">
            <img src="${p.image}" alt="${p.alt}" loading="lazy" />
            <div class="artwork-fade" aria-hidden="true"></div>
            <span class="work-arrow-badge" aria-hidden="true">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M7 17L17 7M7 7h10v10" />
              </svg>
            </span>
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
      </div>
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
  document.getElementById('modalTags').innerHTML = p.tags.map((t) => `<span class="tag-chip">${t}</span>`).join('');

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

filterPills?.addEventListener('click', (e) => {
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
   5. VALIDATED CONTACT BRIEF FORM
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
