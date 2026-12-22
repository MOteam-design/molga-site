/* consent.js — cookie-баннер «Принять / Отклонить», счётчики Яндекс.Метрики и GA4 только после согласия,
   глобальная функция целей window.__molgaTrack(name, params) и авто-цели по кликам.

   Классический скрипт (defer), без модулей и зависимостей; синтаксис ES5.
   Подключается в BaseLayout.astro (главная) и PageLayout.astro (все внутренние страницы).
   Контракт с layouts: window.__MOLGA_ANALYTICS__ = { ymId: '', ga4Id: '' } (пустые ID — демо-режим:
   счётчики не загружаются, событий в сеть нет, только журнал window.__molgaEventsLog).
   Согласие хранится в localStorage: ключ molga_cookie_consent_v1, значения 'granted' | 'denied'.
   Документация — docs/ANALYTICS.md; тест — qa/test_consent.py. */
(function () {
  'use strict';

  var STORAGE_KEY = 'molga_cookie_consent_v1';
  var CONSENT_GRANTED = 'granted';
  var CONSENT_DENIED = 'denied';

  var YM_TAG_URL = 'https://mc.yandex.ru/metrika/tag.js';
  var YM_INIT_OPTIONS = { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: true };
  var GA4_TAG_URL = 'https://www.googletagmanager.com/gtag/js?id=';

  /* Домены мессенджеров для цели messenger_click (сравнение по hostname ссылки) */
  var MESSENGER_HOSTS = ['t.me', 'telegram.me', 'wa.me', 'whatsapp.com', 'max.ru', 'vk.me'];

  var BANNER_TEXT = 'Мы используем cookie и аналитику (Яндекс.Метрика, Google Analytics), чтобы улучшать сайт. Продолжая, вы можете принять или отклонить их. ';
  var POLICY_LINK_TEXT = 'Политика обработки персональных данных';

  /* Состояние: согласие ('granted' | 'denied' | null) и признак инициализации счётчиков */
  var state = { consent: null, analyticsInit: false };
  var bannerEl = null;
  var started = false;

  /* ================= Хранилище согласия ================= */

  function readConsent() {
    try {
      var v = window.localStorage.getItem(STORAGE_KEY);
      if (v === CONSENT_GRANTED || v === CONSENT_DENIED) return v;
    } catch (e) {}
    return null;
  }

  function writeConsent(value) {
    try { window.localStorage.setItem(STORAGE_KEY, value); } catch (e) {}
  }

  /* ================= Базовый путь сайта ================= */
  /* '/' для molga.ru; '/molga-site/' для демо на GitHub Pages.
     На внутренних страницах __MOLGA_BASE__ задаёт PageLayout. На главной его нет —
     берём префикс из ссылки на стили главной (home-v14.css), запасной вариант — путь /molga-site/. */

  function getBase() {
    var b = window.__MOLGA_BASE__;
    if (typeof b === 'string' && b) {
      return b.charAt(b.length - 1) === '/' ? b : b + '/';
    }
    try {
      var links = document.querySelectorAll('link[rel="stylesheet"][href]');
      for (var i = 0; i < links.length; i++) {
        var href = links[i].getAttribute('href') || '';
        var idx = href.indexOf('home-v14.css');
        if (idx > -1) {
          var prefix = href.slice(0, idx);
          if (!prefix) return '/';
          return prefix.charAt(prefix.length - 1) === '/' ? prefix : prefix + '/';
        }
      }
    } catch (e) {}
    try {
      if (window.location.pathname.indexOf('/molga-site/') === 0) return '/molga-site/';
    } catch (e) {}
    return '/';
  }

  /* ================= Конфигурация счётчиков ================= */

  function getAnalytics() {
    var cfg = window.__MOLGA_ANALYTICS__ || {};
    var ymId = cfg.ymId ? String(cfg.ymId) : '';
    var ga4Id = cfg.ga4Id ? String(cfg.ga4Id) : '';
    ymId = ymId.replace(/^\s+|\s+$/g, '');
    ga4Id = ga4Id.replace(/^\s+|\s+$/g, '');
    return { ymId: ymId, ga4Id: ga4Id };
  }

  /* ================= Загрузка счётчиков (только после согласия) ================= */

  function ensureYmStub() {
    if (typeof window.ym === 'function') return;
    /* Очередь вызовов до загрузки tag.js — как в стандартном сниппете Яндекс.Метрики */
    window.ym = function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
  }

  function loadYandexMetrika(ymId) {
    ensureYmStub();
    var existing = document.querySelector('script[src*="mc.yandex.ru/metrika/tag.js"]');

    function initYm() {
      try {
        if (typeof window.ym !== 'function') return;
        window.ym(ymId, 'init', YM_INIT_OPTIONS);
        window.ym(ymId, 'hit', window.location.href);
      } catch (e) {}
    }

    if (existing) { initYm(); return; }

    var s = document.createElement('script');
    s.async = true;
    s.src = YM_TAG_URL;
    s.setAttribute('data-molga-consent', 'ym');
    s.onload = initYm;
    (document.head || document.documentElement).appendChild(s);
  }

  function loadGa4(ga4Id) {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function () { window.dataLayer.push(arguments); };
    }
    window.gtag('js', new Date());
    window.gtag('config', ga4Id);
    if (document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) return;
    var s = document.createElement('script');
    s.async = true;
    s.src = GA4_TAG_URL + encodeURIComponent(ga4Id);
    s.setAttribute('data-molga-consent', 'ga4');
    (document.head || document.documentElement).appendChild(s);
  }

  /* Инициализация счётчиков. Вызывается при загрузке (если согласие уже 'granted')
     или по клику «Принять». Пустые ID — демо-режим: ничего не грузим, запросов в сеть нет. */
  function initCounters() {
    if (state.analyticsInit) return;
    var a = getAnalytics();
    if (!a.ymId && !a.ga4Id) return;
    state.analyticsInit = true;
    if (a.ymId) { try { loadYandexMetrika(a.ymId); } catch (e) {} }
    if (a.ga4Id) { try { loadGa4(a.ga4Id); } catch (e) {} }
  }

  /* ================= Цели: window.__molgaTrack(name, params) ================= */
  /* Все события (при любом согласии) пишутся в журнал window.__molgaEventsLog:
     { name, params, ts }. В счётчики уходят только при согласии 'granted' и непустых ID:
     Метрика — ym(ymId, 'reachGoal', name, params), GA4 — gtag('event', name, params). */

  function track(name, params) {
    if (!name) return;
    var eventName = String(name);
    var eventParams = (params && typeof params === 'object') ? params : {};
    var log = window.__molgaEventsLog = window.__molgaEventsLog || [];
    try { log.push({ name: eventName, params: eventParams, ts: Date.now() }); } catch (e) {}

    if (state.consent !== CONSENT_GRANTED || !state.analyticsInit) return;

    var a = getAnalytics();
    if (a.ymId && typeof window.ym === 'function') {
      try { window.ym(a.ymId, 'reachGoal', eventName, eventParams); } catch (e) {}
    }
    if (a.ga4Id && typeof window.gtag === 'function') {
      try { window.gtag('event', eventName, eventParams); } catch (e) {}
    }
  }

  /* ================= Авто-цели: один делегированный click-слушатель ================= */

  function closestEl(el, selector) {
    while (el && el.nodeType === 1) {
      if (el.matches) {
        if (el.matches(selector)) return el;
      } else if (el.msMatchesSelector) {
        if (el.msMatchesSelector(selector)) return el;
      } else if (el.webkitMatchesSelector) {
        if (el.webkitMatchesSelector(selector)) return el;
      }
      el = el.parentNode;
    }
    return null;
  }

  function trimStr(s) {
    return String(s == null ? '' : s).replace(/^\s+|\s+$/g, '');
  }

  function parseUrl(href) {
    try { return new URL(href, window.location.href); } catch (e) { return null; }
  }

  function isMessengerHost(host) {
    host = String(host || '').toLowerCase();
    for (var i = 0; i < MESSENGER_HOSTS.length; i++) {
      var h = MESSENGER_HOSTS[i];
      if (host === h) return true;
      if (host.length > h.length && host.slice(host.length - h.length - 1) === '.' + h) return true;
    }
    return false;
  }

  /* a[href="#cases"] на главной и ссылки на якорь #cases главной с внутренних страниц (/#cases, /molga-site/#cases) */
  function isCasesLink(href) {
    if (!href) return false;
    if (href === '#cases') return true;
    if (href.length > 6 && href.slice(-6) === '#cases') {
      var u = parseUrl(href);
      return !!(u && u.hash === '#cases');
    }
    return false;
  }

  function transferSource(el) {
    var id = el.id || '';
    if (id === 'cubeToForm') return 'hr-cube';            /* модалка «Собери свой HR-куб» → «Передать контур в заявку» */
    if (id === 'baDiscuss') return 'before-after';        /* cube-game «До / После» → «Обсудить такой переход» */
    if (id === 'toFullForm') return 'hr-cube-fullform';   /* модалка → «Перейти к полной форме» (контур уходит в questionField) */
    var attr = el.getAttribute ? el.getAttribute('data-inquiry-transfer') : '';
    if (attr) return attr;
    return id || 'button';
  }

  function onDocumentClick(e) {
    if (!e) return;
    var target = e.target;
    if (target && target.nodeType !== 1) target = target.parentNode; /* клик по текстовому узлу */
    if (!target || target.nodeType !== 1) return;

    /* 1. Ссылки <a href> */
    var a = closestEl(target, 'a[href]');
    if (a) {
      var href = trimStr(a.getAttribute('href'));
      var lower = href.toLowerCase();

      if (lower.indexOf('tel:') === 0) {
        track('phone_click', { phone: href });
        return;
      }
      if (lower.indexOf('mailto:') === 0) {
        track('email_click', { email: href });
        return;
      }
      if (lower.indexOf('http://') === 0 || lower.indexOf('https://') === 0 || lower.indexOf('//') === 0) {
        var u = parseUrl(href);
        if (u && isMessengerHost(u.hostname)) {
          track('messenger_click', { href: href });
          return;
        }
      }
      if (href === '#builderModal' || a.hasAttribute('data-open-builder')) {
        track('modal_hrcube_open', { trigger: a.id || 'link' });
        return;
      }
      if (isCasesLink(href)) {
        track('cases_click', { href: href });
        return;
      }
    }

    /* 2. Кнопка/элемент «Собрать мой HR-куб» без ссылки (например, <button data-open-builder>) */
    var builder = closestEl(target, '[data-open-builder]');
    if (builder) {
      track('modal_hrcube_open', { trigger: builder.id || 'data-open-builder' });
      return;
    }

    /* 3. Передача контура HR-куба в заявку: #cubeToForm и #toFullForm (модалка), #baDiscuss (cube-game) */
    var transfer = closestEl(target, '#cubeToForm, #toFullForm, #baDiscuss, [data-inquiry-transfer]');
    if (transfer) {
      track('inquiry_transfer', { source: transferSource(transfer) });
      return;
    }

    /* 4. Подстраховка по тексту кнопки — если разметку поменяют и id пропадёт */
    var clickable = closestEl(target, 'button, a, [role="button"]');
    if (clickable) {
      var text = trimStr(clickable.textContent || '').replace(/\s+/g, ' ').toLowerCase();
      if (text === 'передать контур в заявку') {
        track('inquiry_transfer', { source: 'hr-cube' });
      } else if (text === 'обсудить такой переход') {
        track('inquiry_transfer', { source: 'before-after' });
      }
    }
  }

  /* ================= Cookie-баннер ================= */

  function buildBanner() {
    var base = getBase();
    var el = document.createElement('div');
    el.id = 'cookieBanner';
    el.className = 'cookie-banner';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Использование cookie');

    var text = document.createElement('p');
    text.className = 'cookie-banner__text';
    text.appendChild(document.createTextNode(BANNER_TEXT));

    var link = document.createElement('a');
    link.className = 'cookie-banner__link';
    link.id = 'cookiePolicyLink';
    link.href = base + 'privacy/';
    link.textContent = POLICY_LINK_TEXT;
    text.appendChild(link);

    var actions = document.createElement('div');
    actions.className = 'cookie-banner__actions';

    var accept = document.createElement('button');
    accept.type = 'button';
    accept.id = 'cookieAccept';
    accept.className = 'cookie-banner__btn cookie-banner__btn--accept';
    accept.textContent = 'Принять';
    accept.addEventListener('click', onAcceptClick);

    var decline = document.createElement('button');
    decline.type = 'button';
    decline.id = 'cookieDecline';
    decline.className = 'cookie-banner__btn cookie-banner__btn--decline';
    decline.textContent = 'Отклонить';
    decline.addEventListener('click', onDeclineClick);

    actions.appendChild(accept);
    actions.appendChild(decline);
    el.appendChild(text);
    el.appendChild(actions);
    return el;
  }

  function showBanner() {
    if (bannerEl || document.getElementById('cookieBanner')) return;
    if (!document.body) return;
    bannerEl = buildBanner();
    document.body.appendChild(bannerEl);
  }

  function hideBanner() {
    var el = bannerEl || document.getElementById('cookieBanner');
    if (el && el.parentNode) el.parentNode.removeChild(el);
    bannerEl = null;
  }

  function onAcceptClick() {
    state.consent = CONSENT_GRANTED;
    writeConsent(CONSENT_GRANTED);
    hideBanner();
    initCounters();
  }

  function onDeclineClick() {
    state.consent = CONSENT_DENIED;
    writeConsent(CONSENT_DENIED);
    hideBanner();
    /* Счётчики не загружаем: остаются только технически необходимые скрипты сайта */
  }

  /* ================= Запуск ================= */

  function init() {
    if (started) return;
    started = true;

    document.addEventListener('click', onDocumentClick, false);

    state.consent = readConsent();
    if (state.consent === CONSENT_GRANTED) {
      initCounters();
      return;
    }
    if (state.consent === CONSENT_DENIED) {
      return;
    }
    showBanner();
  }

  /* Глобальная функция целей доступна сразу (в т.ч. до DOMContentLoaded) */
  window.__molgaTrack = track;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
