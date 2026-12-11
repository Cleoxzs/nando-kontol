/* ==========================================================================
   1. SILKY 60FPS MOUSE-REACTIVE FLUX GLASS HERO (ZERO PIXELATION, ZERO LAG)
   ========================================================================== */
(function initFluxHero() {
  const hero = document.getElementById('home');
  const plume = document.getElementById('fluxPlumeLayer');
  const cursorGlass = document.getElementById('fluxCursorGlass');
  if (!hero) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  hero.addEventListener('pointermove', (e) => {
    const rect = hero.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    if (cursorGlass) {
      cursorGlass.style.setProperty('--fx', `${(nx * 100).toFixed(2)}%`);
      cursorGlass.style.setProperty('--fy', `${(ny * 100).toFixed(2)}%`);
    }

    if (plume) {
      const dx = (nx - 0.5) * 24;
      const dy = (ny - 0.5) * 18;
      plume.style.setProperty('--px', `${dx.toFixed(1)}px`);
      plume.style.setProperty('--py', `${dy.toFixed(1)}px`);
    }
  });

  hero.addEventListener('pointerleave', () => {
    if (plume) {
      plume.style.setProperty('--px', '0px');
      plume.style.setProperty('--py', '0px');
    }
  });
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
