/* ═══════════════════════════════════════════════════════════════
   thegame — UTILS.JS
   Shared utility functions
   ═══════════════════════════════════════════════════════════════ */

'use strict';

const Utils = (() => {

  /* ── DOM ─────────────────────────────────────────────────────── */

  function el(id) {
    return document.getElementById(id);
  }

  function qs(selector, scope = document) {
    return scope.querySelector(selector);
  }

  function qsa(selector, scope = document) {
    return Array.from(scope.querySelectorAll(selector));
  }

  function show(element) {
    if (!element) return;
    element.classList.remove('section-hidden');
  }

  function hide(element) {
    if (!element) return;
    element.classList.add('section-hidden');
  }

  function toggle(element, condition) {
    if (!element) return;
    if (condition) {
      show(element);
    } else {
      hide(element);
    }
  }

  function addClass(element, ...classes) {
    if (!element) return;
    element.classList.add(...classes);
  }

  function removeClass(element, ...classes) {
    if (!element) return;
    element.classList.remove(...classes);
  }

  function hasClass(element, cls) {
    if (!element) return false;
    return element.classList.contains(cls);
  }

  function setContent(element, html) {
    if (!element) return;
    element.innerHTML = html;
  }

  function setText(element, text) {
    if (!element) return;
    element.textContent = text;
  }

  /* ── ANIMATION ───────────────────────────────────────────────── */

  function waitFor(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function fadeIn(element, durationMs = 250) {
    if (!element) return Promise.resolve();
    element.style.transition = `opacity ${durationMs}ms ease-out`;
    element.style.opacity = '0';
    show(element);
    return new Promise(resolve => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          element.style.opacity = '1';
          setTimeout(resolve, durationMs);
        });
      });
    });
  }

  function fadeOut(element, durationMs = 250) {
    if (!element) return Promise.resolve();
    element.style.transition = `opacity ${durationMs}ms ease-out`;
    return new Promise(resolve => {
      element.style.opacity = '0';
      setTimeout(() => {
        hide(element);
        resolve();
      }, durationMs);
    });
  }

  async function crossFade(hideEl, showEl, durationMs = 300) {
    await fadeOut(hideEl, durationMs / 2);
    await fadeIn(showEl, durationMs / 2);
  }

  function screenFlash(color = 'white', durationMs = 200) {
    const flashLayer = el('screen-flash-layer');
    if (!flashLayer) return;
    flashLayer.style.background = color;
    flashLayer.style.opacity = '1';
    setTimeout(() => {
      flashLayer.style.opacity = '0';
    }, durationMs * 0.3);
  }

  /* ── TYPEWRITER ──────────────────────────────────────────────── */

  let _typewriterActive = false;

  async function typewriter(element, text, msPerChar = 28, onDone = null) {
    if (!element) return;
    _typewriterActive = true;
    element.textContent = '';
    element.classList.remove('idle');

    for (let i = 0; i < text.length; i++) {
      if (!_typewriterActive) break;
      element.textContent += text[i];
      if (text[i] !== ' ') {
        await waitFor(msPerChar);
      }
    }

    element.classList.add('idle');
    _typewriterActive = false;
    if (onDone) onDone();
  }

  function stopTypewriter() {
    _typewriterActive = false;
  }

  /* ── STRING ──────────────────────────────────────────────────── */

  function sanitizeTag(raw) {
    // Allowed: letters, numbers, underscores, hyphens. 3–16 chars.
    return raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 16);
  }

  function validateTag(tag) {
    if (tag.length < 3) return { valid: false, reason: 'minimum 3 characters' };
    if (tag.length > 16) return { valid: false, reason: 'maximum 16 characters' };
    if (!/^[a-zA-Z]/.test(tag)) return { valid: false, reason: 'must begin with a letter' };
    if (/\s/.test(tag)) return { valid: false, reason: 'no spaces allowed' };
    return { valid: true };
  }

  function generateSerial() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 12; i++) {
      if (i > 0 && i % 4 === 0) out += '-';
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function padNumber(n, digits = 2) {
    return String(n).padStart(digits, '0');
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  /* ── RANDOM ──────────────────────────────────────────────────── */

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function randFrom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function randBool(trueProbability = 0.5) {
    return Math.random() < trueProbability;
  }

  function seededRand(seed) {
    // Simple LCG seeded random — deterministic per session
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) & 0xffffffff;
      return (s >>> 0) / 0xffffffff;
    };
  }

  /* ── DATE / TIME ─────────────────────────────────────────────── */

  function sessionSeed() {
    // Seed from session start timestamp, truncated to minute
    return Math.floor(Date.now() / 60000);
  }

  function isoDateCompact() {
    const d = new Date();
    return `${d.getFullYear()}${padNumber(d.getMonth()+1)}${padNumber(d.getDate())}`;
  }

  /* ── COLOR ───────────────────────────────────────────────────── */

  function hexToRgb(hex) {
    const r = parseInt(hex.slice(1,3), 16);
    const g = parseInt(hex.slice(3,5), 16);
    const b = parseInt(hex.slice(5,7), 16);
    return { r, g, b };
  }

  function rgbToHex(r, g, b) {
    return '#' + [r,g,b].map(v => v.toString(16).padStart(2,'0')).join('');
  }

  /* ── DEBOUNCE / THROTTLE ─────────────────────────────────────── */

  function debounce(fn, delayMs) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delayMs);
    };
  }

  function throttle(fn, limitMs) {
    let last = 0;
    return (...args) => {
      const now = Date.now();
      if (now - last >= limitMs) {
        last = now;
        fn(...args);
      }
    };
  }

  /* ── STORAGE ─────────────────────────────────────────────────── */

  function storageGet(key) {
    try {
      const raw = sessionStorage.getItem('thegame_' + key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function storageSet(key, value) {
    try {
      sessionStorage.setItem('thegame_' + key, JSON.stringify(value));
    } catch { /* storage full or unavailable */ }
  }

  /* ── BLOB / DATA URL ─────────────────────────────────────────── */

  function dataUrlToBlob(dataUrl) {
    const [header, data] = dataUrl.split(',');
    const mime = header.match(/:(.*?);/)[1];
    const binary = atob(data);
    const array = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      array[i] = binary.charCodeAt(i);
    }
    return new Blob([array], { type: mime });
  }

  /* ── CLAMP ───────────────────────────────────────────────────── */

  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  /* ── EVENT DELEGATION ────────────────────────────────────────── */

  function on(element, event, handler) {
    if (!element) return;
    element.addEventListener(event, handler);
  }

  function onDelegate(parent, event, selector, handler) {
    if (!parent) return;
    parent.addEventListener(event, e => {
      const target = e.target.closest(selector);
      if (target && parent.contains(target)) {
        handler.call(target, e, target);
      }
    });
  }

  /* ── RANK HELPERS ────────────────────────────────────────────── */

  const RANKS = ['SERF', 'CITIZEN', 'ADEPT'];

  function rankIndex(rank) {
    return RANKS.indexOf(rank.toUpperCase());
  }

  function rankClass(rank) {
    const map = { SERF: 'rank-badge-serf', CITIZEN: 'rank-badge-citizen', ADEPT: 'rank-badge-adept' };
    return map[rank.toUpperCase()] || 'rank-badge-serf';
  }

  function rankColor(rank) {
    const map = { SERF: 'var(--color-rank-serf)', CITIZEN: 'var(--color-rank-citizen)', ADEPT: 'var(--color-rank-adept)' };
    return map[rank.toUpperCase()] || 'var(--color-rank-serf)';
  }

  /* ── PUBLIC API ──────────────────────────────────────────────── */
  return {
    el, qs, qsa,
    show, hide, toggle,
    addClass, removeClass, hasClass,
    setContent, setText,
    waitFor, fadeIn, fadeOut, crossFade, screenFlash,
    typewriter, stopTypewriter,
    sanitizeTag, validateTag,
    generateSerial, padNumber, capitalize,
    randInt, randFrom, randBool, seededRand, sessionSeed,
    isoDateCompact,
    hexToRgb, rgbToHex,
    debounce, throttle,
    storageGet, storageSet,
    dataUrlToBlob,
    clamp,
    on, onDelegate,
    RANKS, rankIndex, rankClass, rankColor,
  };

})();

window.Utils = Utils;
