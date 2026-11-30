import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/heebo';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/400.css';
import './style.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { contact } from './config.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp01 = (n) => Math.min(1, Math.max(0, n));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const html = document.documentElement;

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isMobile = () => innerWidth < 861;
const saveData = navigator.connection?.saveData === true;

/* --------------------------------------------------------------------------
   Smooth scroll
   -------------------------------------------------------------------------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ autoRaf: false, lerp: 0.09, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
if (import.meta.env.DEV) window.__scroll = (y) => (lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y));
const scrollTo = (target) => {
  if (lenis) lenis.scrollTo(target, { duration: 1.5 });
  else if (typeof target === 'number') window.scrollTo({ top: target });
  else target.scrollIntoView();
};

/* --------------------------------------------------------------------------
   Lazy video helpers
   -------------------------------------------------------------------------- */
function loadVideo(v) {
  if (!v || v.dataset.loaded || !v.dataset.src) return v;
  v.dataset.loaded = '1';
  const src = v.dataset.src;
  if (src.endsWith('.mp4')) v.src = src;
  else v.innerHTML = `<source src="${src}.webm" type="video/webm"><source src="${src}.mp4" type="video/mp4">`;
  v.preload = 'auto';
  v.load();
  return v;
}
const play = (v) => { if (!v) return; loadVideo(v); const p = v.play(); if (p) p.catch(() => {}); };
const pause = (v) => { if (v && !v.paused) v.pause(); };

/* --------------------------------------------------------------------------
   Hero: WebGL scene with DOM fallback
   -------------------------------------------------------------------------- */
const hero = $('.hero');
const pauseBtn = $('.hero__pause');
let scene3d = null;
let heroPaused = false;
let playerOpen = false;
let cursor = null;

const WORKS = [
  { id: 'garden', caption: 'MON CŒUR · סרט מותג' },
  { id: 'glow', caption: "L'AMBRE · Glow" },
  { id: 'farm', caption: 'מחלבות ז׳אן · מהמשק לשולחן' },
  { id: 'bathroom', caption: 'MON CŒUR · פרסומת מוצר' },
  { id: 'protect', caption: "L'AMBRE · Protect" },
  { id: 'home', caption: 'מחלבות ז׳אן · בוקר בבית' },
  { id: 'balance', caption: "L'AMBRE · Balance" },
  { id: 'ugc', caption: 'AI UGC' },
  { id: 'reel', caption: 'BLISHOT · Showreel' },
].map((w) => ({ ...w, poster: `/media/${w.id}.webp` }));

function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

async function initScene() {
  if (reduced || !webglOK()) return null;
  const { createHero } = await import('./hero3d.js');
  html.classList.add('has-webgl');
  const api = createHero({
    canvas: $('.hero__canvas'),
    works: WORKS,
    onPick: (w) => openPlayer(w.id, w.caption || 'BLISHOT · Showreel'),
    onHover: (on) => { $('.hero__canvas').style.cursor = on ? 'pointer' : ''; cursor?.classList.toggle('is-play', on); },
  });
  if (finePointer) {
    window.addEventListener('pointermove', (e) => {
      if (!api.state.running) return;
      api.pointer((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    }, { passive: true });
  }
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !playerOpen) api.start(); else api.stop(); }, { threshold: 0 }).observe(hero);
  return api;
}

function syncPauseBtn() {
  pauseBtn.setAttribute('aria-pressed', String(heroPaused));
  pauseBtn.setAttribute('aria-label', heroPaused ? 'הפעלת האנימציה' : 'השהיית האנימציה');
}
pauseBtn.addEventListener('click', () => {
  heroPaused = !heroPaused;
  scene3d?.setPaused(heroPaused);
  syncPauseBtn();
});
syncPauseBtn();

/* --------------------------------------------------------------------------
   Intro
   -------------------------------------------------------------------------- */

async function intro() {
  const loader = $('.loader');
  const glyphs = $$('.g', loader);
  const dot = $('.g--dot', loader);
  const bar = $('.loader__bar span', loader);
  lenis?.stop();
  window.scrollTo(0, 0);

  gsap.set(glyphs, { y: 60, opacity: 0 });
  gsap.set(dot, { scale: 0, transformOrigin: '50% 50%' });
  const tl = gsap.timeline()
    .to(glyphs, { y: 0, opacity: 1, duration: 1, stagger: 0.05, ease: 'expo.out' })
    .to(dot, { scale: 1, duration: 0.6, ease: 'back.out(3)' }, '-=0.45')
    .to(bar, { scaleX: 0.7, duration: 1.2, ease: 'power2.out' }, 0);

  const ready = Promise.race([
    Promise.all([document.fonts?.ready, initScene().then((s) => { scene3d = s; })]),
    new Promise((r) => setTimeout(r, 3500)),
  ]);
  await Promise.all([tl, ready]);
  scene3d?.renderOnce();

  await gsap.timeline()
    .to(bar, { scaleX: 1, duration: 0.35, ease: 'power2.inOut' })
    .to(loader, { opacity: 0, duration: 0.7, ease: 'power2.inOut' }, '+=0.05');
  loader.remove();
  html.classList.remove('is-loading');
  lenis?.start();
  revealHero();
  ScrollTrigger.refresh();
}

function revealHero() {
  if (scene3d) gsap.fromTo(scene3d.state, { intro: 0 }, { intro: 1, duration: 2.6, ease: 'expo.out' });
  gsap.timeline({ delay: 0.5 })
    .from('.hero__title .mask > span', { yPercent: 110, duration: 1.3, stagger: 0.12, ease: 'expo.out' })
    .from('.hero__lead, .hero__actions', { y: 20, opacity: 0, duration: 1, stagger: 0.1, ease: 'expo.out' }, 0.35)
    .fromTo('.site-header', { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', clearProps: 'transform' }, 0.2)
    .from('.hero__pause', { opacity: 0, duration: 0.8 }, 0.6);
}

/* --------------------------------------------------------------------------
   Scroll choreography
   -------------------------------------------------------------------------- */
function setupScroll() {
  ScrollTrigger.create({
    trigger: hero, start: 'top top', end: 'bottom top',
    onUpdate: (self) => { if (scene3d) scene3d.state.scroll = self.progress; },
  });
  gsap.fromTo('.hero__content', { y: 0, opacity: 1 }, { y: -80, opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: hero, start: 'top top', end: '60% top', scrub: true } });
  gsap.to('.hero__fallback', { scale: 0.85, y: 80, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });

  const statement = $('[data-words]');
  splitWords(statement);
  gsap.to($$('.w', statement), { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: statement, start: 'top 80%', end: 'bottom 50%', scrub: true } });
  gsap.from('.studio__text', { y: 30, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.studio__text', start: 'top 88%' } });
  gsap.from('.clients li', { y: 20, opacity: 0, duration: 1, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.clients', start: 'top 92%' } });

  $$('.section-head, .faq__list').forEach((el) => {
    gsap.from(el, { y: 50, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 86%' } });
  });
  gsap.from('.more__grid .card', { y: 80, opacity: 0, rotateX: -12, transformPerspective: 900, duration: 1.3, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.more__grid', start: 'top 85%' } });
  gsap.from('.bento .svc', { y: 90, opacity: 0, rotateX: -14, transformPerspective: 1100, duration: 1.4, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.bento', start: 'top 82%' } });
  gsap.from('.why__item', { y: 70, opacity: 0, rotateY: 10, transformPerspective: 1000, duration: 1.3, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: '.why__grid', start: 'top 82%' } });

  gsap.from('.contact__title .mask > span', { yPercent: 110, duration: 1.3, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.contact__title', start: 'top 82%' } });
  gsap.from('.contact__lead, .contact__links', { y: 30, opacity: 0, duration: 1.1, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: '.contact__lead', start: 'top 90%' } });
  gsap.from('.brief', { y: 60, opacity: 0, rotateX: 10, transformPerspective: 1200, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: '.brief', start: 'top 88%' } });
  gsap.fromTo('.lens3d', { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'top 30%', scrub: true } });
  gsap.fromTo('.footer__logo', { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.site-footer', start: 'top bottom', end: 'center bottom', scrub: true } });

  setupProcess();
}

function splitWords(el) {
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.append(part);
          else { const s = document.createElement('span'); s.className = 'w'; s.textContent = part; frag.append(s); }
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    });
  };
  walk(el);
}

/* --------------------------------------------------------------------------
   Process: from prompt to frame
   -------------------------------------------------------------------------- */
const PROMPT = 'Luxury marble bathroom at night, warm brass light. A woman in a silk robe opens the mirror cabinet, and a living jungle bursts out, wrapping the Mon Cœur bottles. Cinematic, 35mm, shallow depth of field.';

function setupProcess() {
  const pin = $('.process__pin');
  const v = $('.scrub');
  const frameEl = $('.process__frame');
  const steps = $$('.step');
  const descs = $$('.step-desc p');
  const typed = $('.prompt__typed');
  const prompt = $('.prompt');
  const rec = $('.rec');
  const tc = $('.tc');
  const wave = $('.wave');
  const formats = $('.formats');
  const bar = $('.process__bar span');

  wave.innerHTML = '<i></i>'.repeat(36);
  const bars = $$('i', wave);
  const seeds = bars.map((_, i) => 0.35 + 0.65 * Math.abs(Math.sin(i * 12.9898) * 0.5 + Math.sin(i * 3.1) * 0.5));

  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    loadVideo(v);
    const p = v.play();
    if (p) p.then(() => { if (!reduced) v.pause(); }).catch(() => {});
    io.disconnect();
  }, { rootMargin: '150% 0px' }).observe(pin);

  if (reduced) {
    v.controls = true; v.loop = true;
    steps.forEach((s) => s.classList.add('is-active'));
    formats.classList.add('is-on');
    return;
  }

  const B = [0, 0.16, 0.34, 0.7, 0.87, 1.0001];
  const LABELS = ['', 'STORYBOARD', 'GENERATING', 'EDIT · SOUND', 'FINAL CUT'];
  let stage = -1, target = 0, active = false;
  const fmt = (t) => {
    const f = Math.floor((t % 1) * 25), s = Math.floor(t) % 60, m = Math.floor(t / 60);
    return `00:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
  };

  function render(p) {
    const st = B.findIndex((b, i) => p >= b && p < B[i + 1]);
    if (st !== stage) {
      stage = st;
      steps.forEach((s, i) => { s.classList.toggle('is-active', i === st); s.classList.toggle('is-done', i < st); });
      descs.forEach((d, i) => d.classList.toggle('is-active', i === st));
      rec.textContent = LABELS[st] || '';
      rec.style.opacity = st >= 1 ? 1 : 0;
      tc.style.opacity = st >= 1 ? 1 : 0;
      wave.style.opacity = st === 3 ? 1 : 0;
      formats.classList.toggle('is-on', st === 4);
    }
    const n = Math.round(clamp01(p / 0.14) * PROMPT.length);
    if (typed.textContent.length !== n) typed.textContent = PROMPT.slice(0, n);
    prompt.style.opacity = 1 - clamp01((p - 0.15) / 0.05);
    const g = 1 - clamp01((p - 0.3) / 0.08);
    v.style.filter = g > 0.001 ? `grayscale(${g}) contrast(${1 + 0.4 * g}) brightness(${1 + 0.08 * g})` : 'none';
    const d = v.duration || 15.2;
    target = clamp01((p - 0.16) / (0.86 - 0.16)) * (d - 0.05);
    tc.textContent = fmt(target);
    if (st === 3) {
      const k = (p - B[3]) / (B[4] - B[3]);
      bars.forEach((b, i) => { b.style.transform = `scaleY(${0.08 + seeds[i] * Math.abs(Math.sin(k * 18 + i * 0.7)) * 0.92})`; });
    }
    // The frame turns to face you as the film comes alive
    const turn = 1 - smooth(0.1, 0.5, p);
    frameEl.style.transform = `rotateY(${(isMobile() ? 10 : 22) * turn}deg) rotateX(${6 * turn}deg) translateZ(${-120 * turn}px)`;
    bar.style.transform = `scaleX(${p})`;
  }

  const tick = () => {
    if (!active) return;
    if (v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - target) > 0.03) v.currentTime = target;
    requestAnimationFrame(tick);
  };

  ScrollTrigger.create({
    trigger: pin, start: 'top top', end: () => '+=' + innerHeight * (isMobile() ? 3.4 : 4.2), pin: true, anticipatePin: 1,
    onUpdate: (self) => render(self.progress),
    onToggle: (self) => { active = self.isActive; if (active) requestAnimationFrame(tick); },
    onRefresh: (self) => render(self.progress),
  });
  render(0);
}

/* --------------------------------------------------------------------------
   Cards: hover previews, services, tilt
   -------------------------------------------------------------------------- */
function setupCards() {
  const cards = $$('.card');
  const start = (card) => { const v = $('video', card); loadVideo(v); v.addEventListener('playing', () => card.classList.add('is-playing'), { once: true }); play(v); };
  const stop = (card) => { card.classList.remove('is-playing'); pause($('video', card)); };
  if (finePointer) {
    cards.forEach((c) => {
      c.addEventListener('pointerenter', () => start(c));
      c.addEventListener('pointerleave', () => stop(c));
      c.addEventListener('focus', () => start(c));
      c.addEventListener('blur', () => stop(c));
    });
  } else if (!reduced && !saveData) {
    const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start(e.target) : stop(e.target))), { threshold: 0.8 });
    cards.forEach((c) => io.observe(c));
  }
  $$('[data-play]').forEach((b) => b.addEventListener('click', () => openPlayer(b.dataset.play, b.dataset.caption)));

  const svcs = $$('.svc');
  if (finePointer) {
    svcs.forEach((s) => {
      const v = $('video', s);
      s.addEventListener('pointerenter', () => { play(v); s.classList.add('is-live'); });
      s.addEventListener('pointerleave', () => { pause(v); s.classList.remove('is-live'); });
    });
    const io = new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { loadVideo($('video', e.target)); o.unobserve(e.target); } }), { rootMargin: '200px' });
    svcs.forEach((s) => io.observe(s));
  } else if (!reduced && !saveData) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const v = $('video', e.target);
      if (e.isIntersecting) { play(v); e.target.classList.add('is-live'); } else { pause(v); e.target.classList.remove('is-live'); }
    }), { threshold: 0.6 });
    svcs.forEach((s) => io.observe(s));
  }

  if (finePointer && !reduced) {
    $$('.tilt').forEach((el) => {
      const rx = gsap.quickTo(el, 'rotateX', { duration: 0.8, ease: 'expo.out' });
      const ry = gsap.quickTo(el, 'rotateY', { duration: 0.8, ease: 'expo.out' });
      gsap.set(el, { transformPerspective: 900 });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        rx((0.5 - y) * 9); ry((x - 0.5) * 11);
        el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`);
      });
      el.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
  }
}

/* --------------------------------------------------------------------------
   Player
   -------------------------------------------------------------------------- */
const dialog = $('.player');
const pv = $('.player__video');
function openPlayer(id, caption) {
  if (!id) return;
  playerOpen = true;
  scene3d?.stop();
  $$('.card video, .svc video').forEach(pause);
  $('.player__caption').textContent = caption || '';
  pv.innerHTML = `<source src="/media/${id}.webm" type="video/webm"><source src="/media/${id}.mp4" type="video/mp4">`;
  pv.poster = `/media/${id}.jpg`;
  pv.load();
  dialog.showModal();
  lenis?.stop();
  const p = pv.play(); if (p) p.catch(() => {});
  if (!reduced) gsap.fromTo('.player__inner', { scale: 0.92, opacity: 0, rotateX: 8, transformPerspective: 1200 }, { scale: 1, opacity: 1, rotateX: 0, duration: 0.8, ease: 'expo.out' });
}
function closePlayer() {
  if (reduced) return dialog.close();
  gsap.to('.player__inner', { scale: 0.95, opacity: 0, duration: 0.35, ease: 'power2.in', onComplete: () => dialog.close() });
}
$('.player__close').addEventListener('click', closePlayer);
dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target.classList.contains('player__inner')) closePlayer(); });
dialog.addEventListener('close', () => {
  playerOpen = false;
  pv.pause(); pv.innerHTML = ''; pv.removeAttribute('src'); pv.load();
  gsap.set('.player__inner', { clearProps: 'all' });
  lenis?.start();
  if (hero.getBoundingClientRect().bottom > 0) scene3d?.start();
});

/* --------------------------------------------------------------------------
   Header, menu, anchors
   -------------------------------------------------------------------------- */
function setupNav() {
  const header = $('.site-header');
  const nav = $('#nav');
  const btn = $('.menu-btn');
  let last = 0;
  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'סגירת תפריט' : 'פתיחת תפריט');
    if (open) { lenis?.stop(); $('a', nav).focus({ preventScroll: true }); } else lenis?.start();
  };
  btn.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); btn.focus(); } });
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 40);
    header.classList.toggle('is-hidden', !nav.classList.contains('is-open') && y > last && y > innerHeight * 0.8);
    last = y;
  }, { passive: true });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.dataset.contact) return;
    const id = a.getAttribute('href');
    const el = id === '#top' ? document.body : $(id);
    if (!el) return;
    e.preventDefault();
    if (nav.classList.contains('is-open')) setMenu(false);
    scrollTo(id === '#top' ? 0 : el);
    if (id !== '#top') { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
  });
  $('.to-top').addEventListener('click', () => scrollTo(0));
}

/* --------------------------------------------------------------------------
   Cursor + magnetic
   -------------------------------------------------------------------------- */
function setupPointer() {
  if (!finePointer || reduced) return;
  html.classList.add('has-cursor');
  cursor = $('.cursor');
  const xTo = gsap.quickTo(cursor, 'x', { duration: 0.4, ease: 'power3.out' });
  const yTo = gsap.quickTo(cursor, 'y', { duration: 0.4, ease: 'power3.out' });
  window.addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); cursor.classList.remove('is-hidden'); }, { passive: true });
  document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
  document.addEventListener('pointerover', (e) => {
    const t = e.target;
    if (t.closest('.hero__canvas')) return;
    cursor.classList.toggle('is-play', !!t.closest('[data-cursor="play"]'));
    cursor.classList.toggle('is-link', !t.closest('[data-cursor="play"]') && !!t.closest('a, button, summary, label, input, textarea'));
  });
  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.28, y: (e.clientY - r.top - r.height / 2) * 0.34, duration: 0.6, ease: 'power3.out' });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' }));
  });
}

/* --------------------------------------------------------------------------
   Contact
   -------------------------------------------------------------------------- */
function setupContact() {
  const wa = contact.whatsapp.replace(/\D/g, '');
  const links = {
    whatsapp: wa ? `https://wa.me/${wa}` : '',
    email: contact.email ? `mailto:${contact.email}` : '',
    instagram: contact.instagram ? `https://instagram.com/${contact.instagram.replace(/^@/, '')}` : '',
  };
  $$('[data-contact]').forEach((a) => {
    const href = links[a.dataset.contact];
    if (href) a.href = href; else a.addEventListener('click', (e) => e.preventDefault());
  });
  if (contact.email) $('[data-contact-text="email"]').textContent = contact.email;
  if (contact.instagram) $('[data-contact-text="instagram"]').textContent = '@' + contact.instagram.replace(/^@/, '');

  const form = $('.brief');
  const status = $('.brief__status');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const input = $('#f-name');
    if (!name) {
      input.closest('.field').classList.add('is-invalid'); input.setAttribute('aria-invalid', 'true');
      status.textContent = 'רק שם, ואפשר לשלוח.'; input.focus(); return;
    }
    input.closest('.field').classList.remove('is-invalid'); input.removeAttribute('aria-invalid');
    const brand = String(data.get('brand') || '').trim();
    const type = String(data.get('type') || '');
    const msg = String(data.get('msg') || '').trim();
    const text = `היי! כאן ${name}${brand ? ` (${brand})` : ''}. הגעתי מהאתר של BLISHOT ואשמח לדבר על ${type || 'פרויקט חדש'}.${msg ? `\n\n${msg}` : ''}`;
    if (wa) { window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); status.textContent = 'נפתח וואטסאפ עם ההודעה שלכם. רק ללחוץ שליחה.'; }
    else if (contact.email) { location.href = `mailto:${contact.email}?subject=${encodeURIComponent('פנייה מהאתר: ' + (brand || name))}&body=${encodeURIComponent(text)}`; status.textContent = 'נפתח המייל עם ההודעה שלכם.'; }
    else status.textContent = 'פרטי הקשר יעלו לאתר בקרוב.';
  });
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */
$('[data-year]').textContent = new Date().getFullYear();
setupNav();
setupCards();
setupContact();
setupPointer();

if (reduced) {
  setupProcess();
} else {
  setupScroll();
  intro();
}
window.addEventListener('load', () => ScrollTrigger.refresh());
