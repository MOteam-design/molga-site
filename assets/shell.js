/* shell.js — оболочка внутренних страниц (Этап 2): из v13-shell.js; поиск ведёт на главную (/?search=…). */
/* v12: оболочка внутренних страниц — мега-меню «Услуги», дропдаун «О компании»,
   поиск по сайту, мобильное меню. Подключается на всех страницах, кроме главной. */
(function(){
  'use strict';
  var $ = function(s, r){ return (r || document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---- Мега-меню «Услуги» ---- */
  var megaWrap = $('#megaWrap'), megaBtn = $('#megaBtn'), megaMenu = $('#megaMenu'), megaTimer = null;
  function megaOpen(){ if (!megaMenu || !megaBtn) return; megaMenu.hidden = false; megaBtn.setAttribute('aria-expanded', 'true'); }
  function megaClose(){ if (!megaMenu || !megaBtn) return; megaMenu.hidden = true; megaBtn.setAttribute('aria-expanded', 'false'); }
  if (megaWrap && megaBtn && megaMenu){
    megaBtn.addEventListener('click', function(){ if (megaMenu.hidden) megaOpen(); else megaClose(); });
    megaWrap.addEventListener('mouseenter', function(){ clearTimeout(megaTimer); megaOpen(); });
    megaWrap.addEventListener('mouseleave', function(){ clearTimeout(megaTimer); megaTimer = setTimeout(function(){ if (!megaWrap.contains(document.activeElement)) megaClose(); }, 180); });
    megaWrap.addEventListener('focusin', function(){ clearTimeout(megaTimer); });
    megaWrap.addEventListener('focusout', function(){ clearTimeout(megaTimer); megaTimer = setTimeout(function(){ if (!megaWrap.contains(document.activeElement)) megaClose(); }, 180); });
    document.addEventListener('click', function(e){ if (!megaWrap.contains(e.target)) megaClose(); });
  }

  /* ---- Дропдаун «О компании» ---- */
  var aboutWrap = $('#aboutWrap'), aboutBtn = $('#aboutBtn'), aboutMenu = $('#aboutMenu'), aboutTimer = null;
  function aboutOpen(){ if (!aboutMenu || !aboutBtn) return; aboutMenu.hidden = false; aboutBtn.setAttribute('aria-expanded', 'true'); }
  function aboutClose(){ if (!aboutMenu || !aboutBtn) return; aboutMenu.hidden = true; aboutBtn.setAttribute('aria-expanded', 'false'); }
  if (aboutWrap && aboutBtn && aboutMenu){
    aboutBtn.addEventListener('click', function(){ if (aboutMenu.hidden) aboutOpen(); else aboutClose(); });
    aboutWrap.addEventListener('mouseenter', function(){ clearTimeout(aboutTimer); aboutOpen(); });
    aboutWrap.addEventListener('mouseleave', function(){ clearTimeout(aboutTimer); aboutTimer = setTimeout(function(){ if (!aboutWrap.contains(document.activeElement)) aboutClose(); }, 180); });
    aboutWrap.addEventListener('focusin', function(){ clearTimeout(aboutTimer); });
    aboutWrap.addEventListener('focusout', function(){ clearTimeout(aboutTimer); aboutTimer = setTimeout(function(){ if (!aboutWrap.contains(document.activeElement)) aboutClose(); }, 180); });
    document.addEventListener('click', function(e){ if (!aboutWrap.contains(e.target)) aboutClose(); });
  }

  /* ---- Поиск по сайту: переход к поиску на главной (/?search=…), модалка откроется сама ---- */
  (function searchStub(){
    var box = $('#siteSearch'), btn = $('#searchBtn'), form = $('#searchForm'), input = $('#searchInput'), pop = $('#searchPop');
    if (!box || !btn || !form || !input || !pop) return;
    function closeSearch(){ box.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function(){
      var open = box.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      pop.hidden = true;
      if (open) setTimeout(function(){ input.focus(); }, 60);
    });
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var q = input.value.trim();
      if (!q){ pop.hidden = false; pop.textContent = 'Введите запрос — откроем поиск по сайту.'; return; }
      var base = window.__MOLGA_BASE__ || '/';
      window.location.href = base + '?search=' + encodeURIComponent(q);
    });
    document.addEventListener('click', function(e){ if (!box.contains(e.target)){ closeSearch(); pop.hidden = true; } });
  })();

  /* ---- Мобильное меню ---- */
  var burger = $('.burger'), mm = $('#mobileMenu'), mmClose = $('#mmClose');
  if (burger && mm){
    burger.addEventListener('click', function(){
      mm.hidden = false; document.body.style.overflow = 'hidden'; burger.setAttribute('aria-expanded', 'true');
      var f = mm.querySelector('a'); if (f) f.focus({ preventScroll: true });
    });
    mm.addEventListener('click', function(e){
      if (e.target.closest('a') || e.target === mmClose || (mmClose && mmClose.contains(e.target))){
        mm.hidden = true; document.body.style.overflow = ''; burger.setAttribute('aria-expanded', 'false');
        if (burger) try { burger.focus({ preventScroll: true }); } catch (err) {}
      }
    });
  }

  /* ---- Политика ПД: если на странице есть модалка — открываем её, иначе ведём по ссылке ---- */
  var privacyModal = $('#privacyModal'), privacyBack = $('#privacyBack'), privacyClose = $('#privacyClose'), privacyOk = $('#privacyOk');
  function openPrivacy(){ if (!privacyModal) return; privacyModal.classList.add('is-open'); privacyModal.setAttribute('aria-hidden', 'false'); if (privacyBack) privacyBack.classList.add('is-open'); }
  function closePrivacy(){ if (!privacyModal) return; privacyModal.classList.remove('is-open'); privacyModal.setAttribute('aria-hidden', 'true'); if (privacyBack) privacyBack.classList.remove('is-open'); }
  if (privacyModal){
    $$('.js-privacy-link').forEach(function(a){ a.addEventListener('click', function(ev){ ev.preventDefault(); openPrivacy(); }); });
    if (privacyClose) privacyClose.addEventListener('click', closePrivacy);
    if (privacyBack) privacyBack.addEventListener('click', closePrivacy);
    if (privacyOk) privacyOk.addEventListener('click', closePrivacy);
  }

  /* ---- Esc закрывает меню и дропдауны ---- */
  document.addEventListener('keydown', function(e){
    if (e.key !== 'Escape') return;
    if (megaMenu && !megaMenu.hidden) megaClose();
    if (aboutMenu && !aboutMenu.hidden) aboutClose();
    if (mm && !mm.hidden){ mm.hidden = true; document.body.style.overflow = ''; if (burger) burger.setAttribute('aria-expanded', 'false'); }
    if (privacyModal && privacyModal.classList.contains('is-open')) closePrivacy();
  });
})();
