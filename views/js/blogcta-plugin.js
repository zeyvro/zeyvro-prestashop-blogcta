/**
 * @author    Zeyvro <admin@zeyvro.com>
 * @copyright 2026 Zeyvro
 * @license   https://opensource.org/licenses/MIT  MIT License
 *
 * blogcta-plugin.js v3.1.0 (2026-05-15)
 *
 * Cambios v3.1.0:
 *  - Wrapper marker en los 4 generadores: <div class="bcta-cta bcta-cta--{style}"
 *    data-bcta-type data-bcta-style data-bcta-target-id data-bcta-version="3.1.0">
 *  - Permite inventariar/contabilizar CTAs por SQL LIKE en prestablog_news_lang.content
 *
 * FLUJO (3 pasos secuenciales):
 *   PASO 1 — Elegir estilo de bloque (Single/Grid/Inline/Banner)
 *   PASO 2 — Buscar y seleccionar elemento(s)
 *   PASO 3 — Configurar colores y copy → Insertar
 */
(function () {
  'use strict';

  var BCTA_VERSION = '3.1.0';
  var DEFAULT_COLORS = { border: '#1a1a2e', bg: '#f8f8f8', btn: '#1a1a2e', text: '#1a1a2e' };

  /* ─── Marker wrapper (v3.1.0) ─────────────────────────────
   * Envuelve el HTML del generador con un div con data-attrs
   * inventariables vía SQL en prestablog_news_lang.content.
   * ──────────────────────────────────────────────────────── */
  function wrapMarker(style, items, innerHTML) {
    var types = items.map(function (i) { return i.type || 'product'; }).join(',');
    var ids   = items.map(function (i) { return String(i.id || ''); }).join(',');
    var count = items.length;
    var MARGIN = { single: '2rem 0', grid: '2rem 0', inline: '1.5rem 0', banner: '2rem 0' };
    return '\n<div class="bcta-cta bcta-cta--' + style + '"' +
      ' data-bcta-type="' + types + '"' +
      ' data-bcta-style="' + style + '"' +
      ' data-bcta-target-id="' + ids + '"' +
      ' data-bcta-count="' + count + '"' +
      ' data-bcta-version="' + BCTA_VERSION + '"' +
      ' style="margin:' + (MARGIN[style] || '2rem 0') + '">' +
      innerHTML +
      '</div>\n';
  }

  /* ─── Esperar TinyMCE ─────────────────────────────────── */
  function waitForTinyMCE(cb, n) {
    n = n || 0;
    if (typeof tinymce !== 'undefined' && tinymce.editors && tinymce.editors.length > 0) { cb(); }
    else if (n < 40) { setTimeout(function () { waitForTinyMCE(cb, n + 1); }, 300); }
  }

  function registerPlugin() {
    tinymce.PluginManager.add('zeyvro_blogcta', function (ed) {
      ed.ui.registry.addButton('zeyvro_blogcta', { text: '🛒 CTA', tooltip: 'Insertar CTA', onAction: function () { openModal(ed); } });
    });
    tinymce.editors.forEach(addButtonToEditor);
    tinymce.on('AddEditor', function (e) { addButtonToEditor(e.editor); });
  }

  function addButtonToEditor(ed) {
    if (ed._blogcta_registered) return;
    ed._blogcta_registered = true;
    ed.on('init', function () { injectBtn(ed); });
    if (ed.initialized) injectBtn(ed);
  }

  function injectBtn(ed) {
    var c = ed.getContainer(); if (!c) return;
    var tb = c.querySelector('.tox-toolbar__group:last-child,.tox-toolbar,.mce-toolbar');
    if (!tb || tb.dataset.blogctaAdded) return;
    tb.dataset.blogctaAdded = '1';
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'blogcta-toolbar-btn';
    b.innerHTML = '🛒 <span>Insertar CTA</span>';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openModal(ed); });
    tb.appendChild(b);
  }

  /* ─── Estado global ───────────────────────────────────── */
  var modalEl = null, currentEditor = null;
  var selectedItems = [], currentStyle = null, currentTab = 'product';
  // paso: 1=elegir estilo, 2=buscar items, 3=configurar+insertar
  var currentStep = 1;

  var STYLES = [
    { id: 'single', label: 'Destacado', desc: '1 elemento, imagen grande', min: 1, max: 1 },
    { id: 'grid',   label: 'Grid',      desc: '2-3 elementos en columnas', min: 2, max: 3 },
    { id: 'inline', label: 'Inline',    desc: 'Texto con enlace',           min: 1, max: 3 },
    { id: 'banner', label: 'Banner',    desc: 'Cabecera llamativa',         min: 1, max: 1 },
  ];

  var STYLE_MAP = {};
  STYLES.forEach(function (s) { STYLE_MAP[s.id] = s; });

  /* ─── Abrir modal ─────────────────────────────────────── */
  function openModal(ed) {
    currentEditor = ed;
    if (!modalEl) {
      var stale = document.getElementById('bcta-modal');
      if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
      modalEl = buildModal();
      document.body.appendChild(modalEl);
    }
    var idPost = detectCurrentPostId();
    if (idPost && !(window.BlogCTA && window.BlogCTA.recommended)) {
      fetch(window.BlogCTA.ajaxUrl + '&action=get_cta_colors&id_post=' + idPost)
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.colors) { window.BlogCTA = window.BlogCTA || {}; window.BlogCTA.recommended = d.colors; }
          resetModal(); modalEl.classList.add('bcta-open');
        })
        .catch(function () { resetModal(); modalEl.classList.add('bcta-open'); });
    } else {
      resetModal(); modalEl.classList.add('bcta-open');
    }
  }

  function detectCurrentPostId() {
    if (window.BlogCTA && window.BlogCTA.idPost) return window.BlogCTA.idPost;
    var params = new URLSearchParams(window.location.search);
    return parseInt(params.get('id_prestablog_news') || params.get('updateprestablog_news') || params.get('id') || '0') || 0;
  }

  function closeModal() {
    if (modalEl) modalEl.classList.remove('bcta-open');
    selectedItems = []; currentEditor = null; currentStyle = null; currentStep = 1;
  }

  /* ─── Build modal ─────────────────────────────────────── */
  function cpick(id, label, def) {
    return '<div class="bcta-color-item"><label for="' + id + '">' + label + '</label>' +
      '<input type="color" id="' + id + '" value="' + def + '">' +
      '<span class="bcta-color-hex" id="' + id + '-hex">' + def + '</span></div>';
  }

  function buildModal() {
    var el = document.createElement('div'); el.id = 'bcta-modal';
    el.innerHTML =
      '<div class="bcta-backdrop"></div>' +
      '<div class="bcta-dialog">' +

        /* Header fijo */
        '<div class="bcta-header">' +
          '<div class="bcta-logo">🛒</div>' +
          '<div style="flex:1">' +
            '<h2 class="bcta-title">Insertar CTA</h2>' +
            '<div class="bcta-steps">' +
              '<span class="bcta-step" id="step-ind-1">1. Estilo</span>' +
              '<span class="bcta-step-sep">›</span>' +
              '<span class="bcta-step" id="step-ind-2">2. Contenido</span>' +
              '<span class="bcta-step-sep">›</span>' +
              '<span class="bcta-step" id="step-ind-3">3. Configurar</span>' +
            '</div>' +
          '</div>' +
          '<button class="bcta-close">&#x2715;</button>' +
        '</div>' +

        /* Body scrollable */
        '<div class="bcta-body">' +

          /* ── PASO 1: Elegir estilo ── */
          '<div id="bcta-step1" class="bcta-step-panel">' +
            '<div class="bcta-section-label">¿Qué tipo de bloque quieres insertar?</div>' +
            '<div class="bcta-styles">' +
              buildStyleCards() +
            '</div>' +
          '</div>' +

          /* ── PASO 2 + 3: Buscar y configurar ── */
          '<div id="bcta-step2" class="bcta-step-panel" hidden>' +

            /* Resumen estilo elegido (siempre visible en pasos 2 y 3) */
            '<div id="bcta-style-summary" class="bcta-style-summary"></div>' +

            /* Tabs de tipo de contenido */
            '<div class="bcta-tabs">' +
              '<button class="bcta-tab bcta-tab--active" data-tab="product">🛒 Producto</button>' +
              '<button class="bcta-tab" data-tab="shop_category">📁 Cat. Tienda</button>' +
              '<button class="bcta-tab" data-tab="blog_category">📝 Cat. Blog</button>' +
              '<button class="bcta-tab" data-tab="blog_post">🔗 Post Blog</button>' +
            '</div>' +

            /* Items seleccionados (encima del buscador) */
            '<div id="bcta-selected-wrap" class="bcta-selected-wrap" hidden>' +
              '<div class="bcta-section-label">Seleccionados <span class="bcta-badge" id="bcta-count">0</span> <span id="bcta-max-hint" class="bcta-hint"></span></div>' +
              '<div id="bcta-selected-list" class="bcta-selected-list"></div>' +
            '</div>' +

            /* Buscador */
            '<div class="bcta-search-wrap">' +
              '<span class="bcta-search-icon">🔍</span>' +
              '<input id="bcta-search" type="text" placeholder="Buscar producto..." autocomplete="off">' +
              '<span class="bcta-search-spinner" id="bcta-spinner" hidden>&#8635;</span>' +
            '</div>' +
            '<div id="bcta-error" class="bcta-error" hidden></div>' +
            '<div id="bcta-results" class="bcta-results" hidden></div>' +

            /* ── PASO 3: Configurar (se muestra al tener suficientes items) ── */
            '<div id="bcta-step3" hidden>' +

              /* Propuestas blog_post */
              '<div id="bcta-suggestions" class="bcta-suggestions-wrap" style="display:none">' +
                '<div class="bcta-section-label" style="color:#4361ee">✨ Propuestas de texto</div>' +
                '<div id="bcta-suggestions-btns" style="display:flex;gap:6px;flex-wrap:wrap"></div>' +
              '</div>' +

              /* Colores */
              '<div class="bcta-colors-wrap">' +
                '<div class="bcta-section-label">Colores ' +
                  '<span id="bcta-rec-badge" hidden style="background:#d1fae5;color:#065f46;font-size:10px;padding:2px 7px;border-radius:8px;font-weight:700;margin-left:6px">✨ Recomendados</span>' +
                '</div>' +
                '<div class="bcta-color-pickers">' +
                  cpick('color-border', 'Borde/Acento', '#e8232a') +
                  cpick('color-bg',     'Fondo',         '#ffffff') +
                  cpick('color-btn',    'Botón',          '#e8232a') +
                  cpick('color-text',   'Texto',          '#222222') +
                '</div>' +
              '</div>' +

              /* Copy fields */
              '<div id="bcta-copy-wrap" class="bcta-copy-wrap" hidden>' +
                '<div class="bcta-section-label">Texto del CTA <span class="bcta-hint" id="bcta-copy-hint"></span></div>' +
                '<div class="bcta-copy-field"><label>Línea superior</label>' +
                '<input type="text" id="copy-line1" placeholder="Ej: Ahora que conoces los secretos..." maxlength="120" autocomplete="off"></div>' +
                '<div class="bcta-copy-field"><label>Línea inferior / título</label>' +
                '<input type="text" id="copy-line2" placeholder="Ej: Descubre la calidad que merece tu piel." maxlength="120" autocomplete="off"></div>' +
                '<div class="bcta-copy-field"><label>Texto del botón</label>' +
                '<input type="text" id="copy-btn" placeholder="Vacío = etiqueta automática" maxlength="40" autocomplete="off"></div>' +
              '</div>' +

              /* Preview */
              '<div id="bcta-preview-wrap" class="bcta-preview-wrap" hidden>' +
                '<div class="bcta-section-label">Vista previa <span class="bcta-hint">(aproximada)</span></div>' +
                '<div id="bcta-preview-frame" class="bcta-preview-frame"></div>' +
              '</div>' +

            '</div>' + /* /bcta-step3 */

          '</div>' + /* /bcta-step2 */

        '</div>' + /* /bcta-body */

        /* Footer */
        '<div class="bcta-footer">' +
          '<button class="bcta-btn bcta-btn--ghost" id="bcta-back" hidden>← Volver</button>' +
          '<button class="bcta-btn bcta-btn--ghost" id="bcta-cancel">Cancelar</button>' +
          '<button class="bcta-btn bcta-btn--primary" id="bcta-insert" disabled>Insertar en el post →</button>' +
        '</div>' +

      '</div>'; /* /bcta-dialog */

    /* ── Event listeners ── */
    el.querySelector('.bcta-backdrop').addEventListener('click', closeModal);
    el.querySelector('.bcta-close').addEventListener('click', closeModal);
    el.querySelector('#bcta-cancel').addEventListener('click', closeModal);
    el.querySelector('#bcta-insert').addEventListener('click', insertCTA);
    el.querySelector('#bcta-back').addEventListener('click', goBack);

    /* Tabs */
    el.querySelectorAll('.bcta-tab').forEach(function (t) {
      t.addEventListener('click', function () {
        el.querySelectorAll('.bcta-tab').forEach(function (x) { x.classList.remove('bcta-tab--active'); });
        t.classList.add('bcta-tab--active');
        currentTab = t.dataset.tab;
        var ph = { product: 'Buscar producto...', shop_category: 'Buscar categoría de tienda...', blog_category: 'Buscar categoría de blog...', blog_post: 'Buscar post de blog...' };
        el.querySelector('#bcta-search').value = '';
        el.querySelector('#bcta-search').placeholder = ph[currentTab] || 'Buscar...';
        el.querySelector('#bcta-results').hidden = true;
        el.querySelector('#bcta-results').innerHTML = '';
        el.querySelector('#bcta-error').hidden = true;
      });
    });

    /* Color pickers sync */
    el.querySelectorAll('input[type="color"]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var h = el.querySelector('#' + inp.id + '-hex');
        if (h) h.textContent = inp.value;
        updatePreview();
      });
    });

    /* Copy fields → preview */
    ['copy-line1', 'copy-line2', 'copy-btn'].forEach(function (id) {
      var inp = el.querySelector('#' + id);
      if (inp) inp.addEventListener('input', updatePreview);
    });

    /* Búsqueda */
    var deb;
    el.querySelector('#bcta-search').addEventListener('input', function () {
      clearTimeout(deb);
      var q = this.value.trim();
      el.querySelector('#bcta-error').hidden = true;
      if (q.length < 2) { el.querySelector('#bcta-results').hidden = true; return; }
      deb = setTimeout(function () { doSearch(q); }, 350);
    });

    /* Escape */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modalEl && modalEl.classList.contains('bcta-open')) closeModal();
    });

    return el;
  }

  function buildStyleCards() {
    var ICONS = { single: '⭐', grid: '▦', inline: '↗', banner: '🎯' };
    return STYLES.map(function (s) {
      return '<div class="bcta-style-card" data-style="' + s.id + '">' +
        '<div class="bcta-style-preview bcta-style-preview--' + s.id + '">' + buildPreviewSVG(s.id) + '</div>' +
        '<div class="bcta-style-card-body">' +
          '<strong>' + ICONS[s.id] + ' ' + s.label + '</strong>' +
          '<span>' + s.desc + '</span>' +
          (s.max > 1 ? '<small>hasta ' + s.max + ' elementos</small>' : '') +
        '</div>' +
      '</div>';
    }).join('');
  }

  function buildPreviewSVG(style) {
    var svgs = {
      single: '<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg">' +
        '<rect width="80" height="50" fill="#f8f8f8" rx="4"/>' +
        '<rect x="6" y="8" width="22" height="22" fill="#ddd" rx="3"/>' +
        '<rect x="34" y="10" width="30" height="5" fill="#ccc" rx="2"/>' +
        '<rect x="34" y="19" width="20" height="4" fill="#e8232a" rx="2"/>' +
        '<rect x="34" y="27" width="28" height="4" fill="#ccc" rx="2"/>' +
        '<rect x="34" y="35" width="18" height="7" fill="#e8232a" rx="3"/>' +
        '</svg>',
      grid: '<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg">' +
        '<rect width="80" height="50" fill="#f8f8f8" rx="4"/>' +
        '<rect x="4"  y="6" width="22" height="38" fill="#fff" rx="3" stroke="#ddd" stroke-width="1"/>' +
        '<rect x="30" y="6" width="22" height="38" fill="#fff" rx="3" stroke="#ddd" stroke-width="1"/>' +
        '<rect x="56" y="6" width="20" height="38" fill="#fff" rx="3" stroke="#ddd" stroke-width="1"/>' +
        '<rect x="9"  y="10" width="12" height="12" fill="#eee" rx="2"/>' +
        '<rect x="35" y="10" width="12" height="12" fill="#eee" rx="2"/>' +
        '<rect x="61" y="10" width="10" height="12" fill="#eee" rx="2"/>' +
        '<rect x="7"  y="26" width="16" height="3" fill="#ccc" rx="1"/>' +
        '<rect x="33" y="26" width="16" height="3" fill="#ccc" rx="1"/>' +
        '<rect x="59" y="26" width="13" height="3" fill="#ccc" rx="1"/>' +
        '<rect x="8"  y="34" width="14" height="6" fill="#e8232a" rx="2"/>' +
        '<rect x="34" y="34" width="14" height="6" fill="#e8232a" rx="2"/>' +
        '<rect x="60" y="34" width="12" height="6" fill="#e8232a" rx="2"/>' +
        '</svg>',
      inline: '<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg">' +
        '<rect width="80" height="50" fill="#f0f7ff" rx="4"/>' +
        '<rect x="0" y="0" width="4" height="50" fill="#e8232a" rx="2"/>' +
        '<rect x="10" y="14" width="35" height="5" fill="#aaa" rx="2"/>' +
        '<rect x="10" y="23" width="50" height="5" fill="#e8232a" rx="2"/>' +
        '<rect x="10" y="32" width="25" height="5" fill="#aaa" rx="2"/>' +
        '</svg>',
      banner: '<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1a1a2e"/><stop offset="100%" stop-color="#4361ee"/></linearGradient></defs>' +
        '<rect width="80" height="50" fill="url(#bg)" rx="4"/>' +
        '<rect x="8" y="12" width="38" height="6" fill="rgba(255,255,255,.8)" rx="2"/>' +
        '<rect x="8" y="22" width="28" height="4" fill="rgba(255,255,255,.5)" rx="2"/>' +
        '<rect x="8" y="32" width="20" height="9" fill="#fff" rx="3"/>' +
        '<rect x="56" y="8" width="18" height="18" fill="rgba(255,255,255,.15)" rx="3"/>' +
        '</svg>',
    };
    return svgs[style] || '';
  }

  /* ─── Navegación entre pasos ──────────────────────────── */
  function goToStep(n) {
    currentStep = n;
    var s1 = modalEl.querySelector('#bcta-step1');
    var s2 = modalEl.querySelector('#bcta-step2');
    var back = modalEl.querySelector('#bcta-back');

    /* Indicadores */
    [1, 2, 3].forEach(function (i) {
      var ind = modalEl.querySelector('#step-ind-' + i);
      if (ind) {
        ind.classList.toggle('bcta-step--active', i === n);
        ind.classList.toggle('bcta-step--done', i < n);
      }
    });

    if (n === 1) {
      s1.hidden = false; s2.hidden = true;
      back.hidden = true;
      modalEl.querySelector('#bcta-insert').disabled = true;
    } else {
      s1.hidden = true; s2.hidden = false;
      back.hidden = false;
      renderStyleSummary();
      syncStep3();
      setTimeout(function () { modalEl.querySelector('#bcta-search').focus(); }, 50);
    }
  }

  function goBack() {
    // Volver al paso 1 — limpiar selección
    selectedItems = [];
    currentStyle = null;
    resetStep2();
    goToStep(1);
    // Deseleccionar tarjeta de estilo
    modalEl.querySelectorAll('.bcta-style-card').forEach(function (c) { c.classList.remove('bcta-style-card--active'); });
  }

  function renderStyleSummary() {
    var s = STYLE_MAP[currentStyle];
    if (!s) return;
    var ICONS = { single: '⭐', grid: '▦', inline: '↗', banner: '🎯' };
    var el = modalEl.querySelector('#bcta-style-summary');
    el.innerHTML =
      '<span class="bcta-summary-style">' + ICONS[currentStyle] + ' ' + s.label + '</span>' +
      '<span class="bcta-summary-desc">' + s.desc + '</span>' +
      (s.max > 1 ? '<span class="bcta-summary-hint">Añade hasta ' + s.max + ' elemento' + (s.max > 1 ? 's' : '') + '</span>' : '');
  }

  /* ─── Paso 3: mostrar/ocultar configuración ───────────── */
  function syncStep3() {
    var s3 = modalEl.querySelector('#bcta-step3');
    var ins = modalEl.querySelector('#bcta-insert');
    var sty = STYLE_MAP[currentStyle] || {};
    var ready = selectedItems.length >= (sty.min || 1);

    s3.hidden = !ready;
    ins.disabled = !ready;

    if (ready) {
      syncCopyWrap();
      updatePreview();
      updateStepIndicator3();

      var sug = modalEl.querySelector('#bcta-suggestions');
      var hasBlogPost = selectedItems.length === 1 && selectedItems[0].type === 'blog_post';
      if (hasBlogPost) { renderSuggestions(selectedItems[0]); sug.style.display = 'block'; }
      else { sug.style.display = 'none'; }
    }
  }

  function updateStepIndicator3() {
    var ind3 = modalEl.querySelector('#step-ind-3');
    if (ind3) { ind3.classList.add('bcta-step--active'); ind3.classList.remove('bcta-step--done'); }
  }

  function syncCopyWrap() {
    var cpw  = modalEl.querySelector('#bcta-copy-wrap');
    var hint = modalEl.querySelector('#bcta-copy-hint');
    if (!cpw) return;
    var showStyles = ['single', 'banner', 'inline'];
    cpw.hidden = showStyles.indexOf(currentStyle) === -1;
    if (hint) {
      var labels = { single: '(Destacado)', banner: '(Banner)', inline: '(Inline)' };
      hint.textContent = labels[currentStyle] || '';
    }
  }

  /* ─── Reset ───────────────────────────────────────────── */
  function resetModal() {
    selectedItems = []; currentStyle = null; currentStep = 1; currentTab = 'product';

    modalEl.querySelectorAll('.bcta-style-card').forEach(function (c) { c.classList.remove('bcta-style-card--active'); });

    resetStep2();
    goToStep(1);

    var rec = window.BlogCTA && window.BlogCTA.recommended;
    var cols = rec || DEFAULT_COLORS;
    setC('color-border', cols.border || DEFAULT_COLORS.border);
    setC('color-bg',     cols.bg     || DEFAULT_COLORS.bg);
    setC('color-btn',    cols.btn    || DEFAULT_COLORS.btn);
    setC('color-text',   cols.text   || DEFAULT_COLORS.text);
    var badge = modalEl.querySelector('#bcta-rec-badge');
    if (badge) badge.hidden = !rec;
  }

  function resetStep2() {
    if (!modalEl) return;
    var search = modalEl.querySelector('#bcta-search');
    if (search) { search.value = ''; search.placeholder = 'Buscar producto...'; }
    var res = modalEl.querySelector('#bcta-results');
    if (res) { res.hidden = true; res.innerHTML = ''; }
    var err = modalEl.querySelector('#bcta-error');
    if (err) err.hidden = true;
    var sw = modalEl.querySelector('#bcta-selected-wrap');
    if (sw) sw.hidden = true;
    var sl = modalEl.querySelector('#bcta-selected-list');
    if (sl) sl.innerHTML = '';
    var cnt = modalEl.querySelector('#bcta-count');
    if (cnt) cnt.textContent = '0';
    var s3 = modalEl.querySelector('#bcta-step3');
    if (s3) s3.hidden = true;
    var cpw = modalEl.querySelector('#bcta-copy-wrap');
    if (cpw) {
      cpw.hidden = true;
      ['#copy-line1','#copy-line2','#copy-btn'].forEach(function (sel) {
        var i = modalEl.querySelector(sel); if (i) i.value = '';
      });
    }
    var pw = modalEl.querySelector('#bcta-preview-wrap');
    if (pw) pw.hidden = true;
    var sug = modalEl.querySelector('#bcta-suggestions');
    if (sug) sug.style.display = 'none';
    // Reset tabs
    modalEl.querySelectorAll('.bcta-tab').forEach(function (t) { t.classList.remove('bcta-tab--active'); });
    var defTab = modalEl.querySelector('[data-tab="product"]');
    if (defTab) defTab.classList.add('bcta-tab--active');
    currentTab = 'product';
  }

  function setC(id, val) {
    var inp = modalEl && modalEl.querySelector('#' + id);
    var hex = modalEl && modalEl.querySelector('#' + id + '-hex');
    if (inp) inp.value = val;
    if (hex) hex.textContent = val;
  }

  function getColors() {
    if (!modalEl) return DEFAULT_COLORS;
    return {
      border: modalEl.querySelector('#color-border').value,
      bg:     modalEl.querySelector('#color-bg').value,
      btn:    modalEl.querySelector('#color-btn').value,
      text:   modalEl.querySelector('#color-text').value,
    };
  }

  /* ─── Click en tarjeta de estilo ─────────────────────── */
  function initStyleCards(el) {
    el.querySelectorAll('.bcta-style-card').forEach(function (card) {
      card.addEventListener('click', function () {
        el.querySelectorAll('.bcta-style-card').forEach(function (c) { c.classList.remove('bcta-style-card--active'); });
        card.classList.add('bcta-style-card--active');
        currentStyle = card.dataset.style;
        selectedItems = [];
        goToStep(2);
        // Hint de máximo de items
        var sty = STYLE_MAP[currentStyle] || {};
        var hint = modalEl.querySelector('#bcta-max-hint');
        if (hint) hint.textContent = sty.max > 1 ? '(máx. ' + sty.max + ')' : '';
      });
    });
  }

  /* ─── Búsqueda ────────────────────────────────────────── */
  var ACTION_MAP = { product: 'search_product', shop_category: 'search_category', blog_category: 'search_blog_cat', blog_post: 'search_blog_post' };

  function doSearch(q) {
    var sp    = modalEl.querySelector('#bcta-spinner');
    var errEl = modalEl.querySelector('#bcta-error');
    sp.hidden = false; errEl.hidden = true;
    fetch(window.BlogCTA.ajaxUrl + '&action=' + (ACTION_MAP[currentTab] || 'search_product') + '&q=' + encodeURIComponent(q))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        sp.hidden = true;
        if (d.error) { showError(d.error); return; }
        renderResults(d.items || d.products || []);
      })
      .catch(function () { sp.hidden = true; showError('Error de conexión. Inténtalo de nuevo.'); });
  }

  function showError(msg) {
    var errEl = modalEl.querySelector('#bcta-error');
    errEl.textContent = '⚠ ' + msg; errEl.hidden = false;
  }

  function renderResults(items) {
    var res = modalEl.querySelector('#bcta-results');
    if (!items.length) { res.innerHTML = '<p class="bcta-empty">Sin resultados.</p>'; res.hidden = false; return; }
    var ICON = { product: '🛒', shop_category: '📁', blog_category: '📝', blog_post: '🔗' };
    var BC   = { product: '#e8232a22', shop_category: '#4361ee22', blog_category: '#0d948822', blog_post: '#7c3aed22' };
    var TC   = { product: '#e8232a',   shop_category: '#4361ee',   blog_category: '#0d9488',   blog_post: '#7c3aed'   };
    var sty  = STYLE_MAP[currentStyle] || {};

    res.innerHTML = items.map(function (item) {
      var t = item.type || currentTab;
      var added = isSelected(item.id, t);
      var maxReached = selectedItems.length >= (sty.max || 1);
      var disabled = !added && maxReached;
      return '<div class="bcta-result-item' + (disabled ? ' bcta-result-item--disabled' : '') + '" data-id="' + item.id + '" data-type="' + t + '" data-item=\'' + JSON.stringify(item).replace(/'/g, "&#39;") + '\'>' +
        (item.image ? '<img src="' + item.image + '" alt="">' : '<div class="bcta-result-noimg" style="background:' + BC[t] + ';color:' + TC[t] + '">' + ICON[t] + '</div>') +
        '<div class="bcta-result-info">' +
          '<strong>' + escH(item.name) + '</strong>' +
          '<span class="bcta-result-badge" style="background:' + BC[t] + ';color:' + TC[t] + '">' + escH(item.badge || '') + '</span>' +
          (item.price ? '<span class="bcta-result-price">' + item.price + '</span>' : '') +
          (item.desc  ? '<span class="bcta-result-desc">' + escH(item.desc.substring(0, 60)) + '</span>' : '') +
          (item.funnel_label ? '<span class="bcta-result-badge" style="background:#7c3aed22;color:#7c3aed">' + item.funnel_label + '</span>' : '') +
        '</div>' +
        (disabled
          ? '<span class="bcta-add-btn bcta-add-btn--disabled">Máx.</span>'
          : '<button class="bcta-add-btn' + (added ? ' bcta-add-btn--added' : '') + '">' + (added ? '&#x2713; Añadido' : '+ Añadir') + '</button>') +
      '</div>';
    }).join('');
    res.hidden = false;

    res.querySelectorAll('.bcta-result-item:not(.bcta-result-item--disabled)').forEach(function (row) {
      var btn = row.querySelector('.bcta-add-btn');
      if (!btn || btn.classList.contains('bcta-add-btn--disabled')) return;
      btn.addEventListener('click', function () {
        var item = JSON.parse(row.dataset.item.replace(/&#39;/g, "'"));
        item.type = row.dataset.type;
        if (item.colors && item.type === 'blog_post') applyItemColors(item.colors);
        toggleItem(item);
      });
    });
  }

  function applyItemColors(colors) {
    if (!colors) return;
    setC('color-border', colors.border || DEFAULT_COLORS.border);
    setC('color-bg',     colors.bg     || DEFAULT_COLORS.bg);
    setC('color-btn',    colors.btn    || DEFAULT_COLORS.btn);
    setC('color-text',   colors.text   || DEFAULT_COLORS.text);
  }

  function isSelected(id, type) {
    return selectedItems.some(function (i) { return String(i.id) === String(id) && i.type === type; });
  }

  function toggleItem(item) {
    var sty = STYLE_MAP[currentStyle] || {};
    if (isSelected(item.id, item.type)) {
      selectedItems = selectedItems.filter(function (i) { return !(String(i.id) === String(item.id) && i.type === item.type); });
    } else {
      if (selectedItems.length >= (sty.max || 1)) return; // ya cubierto por UI disabled
      selectedItems.push(item);
    }
    updateSelectedList();
    // Refrescar botones en resultados
    var res = modalEl.querySelector('#bcta-results');
    if (!res.hidden) {
      var maxReached = selectedItems.length >= (sty.max || 1);
      res.querySelectorAll('.bcta-result-item').forEach(function (row) {
        var b = row.querySelector('.bcta-add-btn');
        if (!b) return;
        var sel = isSelected(row.dataset.id, row.dataset.type);
        if (sel) { b.innerHTML = '&#x2713; Añadido'; b.classList.add('bcta-add-btn--added'); b.classList.remove('bcta-add-btn--disabled'); row.classList.remove('bcta-result-item--disabled'); }
        else if (maxReached) { b.outerHTML = '<span class="bcta-add-btn bcta-add-btn--disabled">Máx.</span>'; row.classList.add('bcta-result-item--disabled'); }
        else { b.innerHTML = '+ Añadir'; b.classList.remove('bcta-add-btn--added', 'bcta-add-btn--disabled'); row.classList.remove('bcta-result-item--disabled'); }
      });
    }
  }

  function updateSelectedList() {
    var wrap = modalEl.querySelector('#bcta-selected-wrap');
    var list = modalEl.querySelector('#bcta-selected-list');
    var cnt  = modalEl.querySelector('#bcta-count');
    if (cnt) cnt.textContent = selectedItems.length;
    var ICON = { product: '🛒', shop_category: '📁', blog_category: '📝', blog_post: '🔗' };

    if (!selectedItems.length) {
      wrap.hidden = true;
      syncStep3();
      return;
    }

    wrap.hidden = false;
    list.innerHTML = selectedItems.map(function (item, i) {
      return '<div class="bcta-sel-item">' +
        (item.image ? '<img src="' + item.image + '" alt="">' : '<span>' + ICON[item.type] + '</span>') +
        '<span>' + escH(item.name) + '</span>' +
        (item.price ? '<span class="bcta-sel-price">' + item.price + '</span>' : '') +
        '<button class="bcta-sel-remove" data-idx="' + i + '">&#x2715;</button>' +
      '</div>';
    }).join('');

    list.querySelectorAll('.bcta-sel-remove').forEach(function (b) {
      b.addEventListener('click', function () {
        selectedItems.splice(parseInt(b.dataset.idx), 1);
        updateSelectedList();
        // Refrescar resultados para desbloquear botones
        var res = modalEl.querySelector('#bcta-results');
        if (!res.hidden && res.innerHTML) {
          var q = modalEl.querySelector('#bcta-search').value.trim();
          if (q.length >= 2) doSearch(q);
        }
      });
    });

    syncStep3();
  }

  /* ─── Propuestas blog_post ────────────────────────────── */
  function renderSuggestions(item) {
    var btnsDiv = modalEl.querySelector('#bcta-suggestions-btns');
    if (!btnsDiv) return;
    var name = item.name || '';
    var propuestas = [
      { etiqueta: '📖 Informacional', recomendado: true,  line1: '¿Quieres profundizar en este tema?', line2: name, btn: 'Leer guía →' },
      { etiqueta: '🔗 Neutro',        recomendado: false, line1: 'También te puede interesar', line2: name, btn: 'Ver artículo →' },
      { etiqueta: '⚡ Directo',       recomendado: false, line1: '', line2: name, btn: 'Descubrir →' },
    ];
    btnsDiv.innerHTML = '';
    propuestas.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.style.cssText = 'padding:5px 11px;border-radius:20px;font-size:11px;font-weight:600;cursor:pointer;border:1px solid ' +
        (p.recomendado ? '#4361ee' : '#ccc') + ';background:' + (p.recomendado ? '#4361ee' : '#fff') + ';color:' + (p.recomendado ? '#fff' : '#555');
      b.innerHTML = p.etiqueta + (p.recomendado ? ' <span style="font-size:9px;background:#fff;color:#4361ee;padding:1px 5px;border-radius:8px;margin-left:3px;font-weight:700">REC.</span>' : '');
      b.addEventListener('click', function () {
        ['#copy-line1','#copy-line2','#copy-btn'].forEach(function (sel, i) {
          var el = modalEl.querySelector(sel); if (el) el.value = [p.line1, p.line2, p.btn][i];
        });
        btnsDiv.querySelectorAll('button').forEach(function (x) { x.style.background = '#fff'; x.style.color = '#555'; x.style.borderColor = '#ccc'; });
        b.style.background = p.recomendado ? '#4361ee' : '#1a1a2e'; b.style.color = '#fff'; b.style.borderColor = b.style.background;
        var cpw = modalEl.querySelector('#bcta-copy-wrap'); if (cpw) cpw.hidden = false;
        updatePreview();
      });
      btnsDiv.appendChild(b);
    });
    // Preseleccionar primero
    var p0 = propuestas[0];
    ['#copy-line1','#copy-line2','#copy-btn'].forEach(function (sel, i) {
      var el = modalEl.querySelector(sel); if (el) el.value = [p0.line1, p0.line2, p0.btn][i];
    });
    if (btnsDiv.children[0]) { btnsDiv.children[0].style.background = '#4361ee'; btnsDiv.children[0].style.color = '#fff'; btnsDiv.children[0].style.borderColor = '#4361ee'; }
    var cpw = modalEl.querySelector('#bcta-copy-wrap'); if (cpw) cpw.hidden = false;
    updatePreview();
  }

  /* ─── Preview ─────────────────────────────────────────── */
  function updatePreview() {
    var pw = modalEl && modalEl.querySelector('#bcta-preview-wrap');
    var pf = modalEl && modalEl.querySelector('#bcta-preview-frame');
    if (!pw || !pf || !selectedItems.length || !currentStyle) { if (pw) pw.hidden = true; return; }
    pw.hidden = false;
    var c = getColors();
    var fns = { single: genSingle, grid: genGrid, inline: genInline, banner: genBanner };
    pf.innerHTML = '<div class="bcta-preview-inner">' + (fns[currentStyle] || genSingle)(selectedItems, c) + '</div>';
  }

  /* ─── Insertar ────────────────────────────────────────── */
  function insertCTA() {
    if (!currentEditor || !selectedItems.length || !currentStyle) return;
    var c = getColors();
    var fns = { single: genSingle, grid: genGrid, inline: genInline, banner: genBanner };
    currentEditor.insertContent((fns[currentStyle] || genSingle)(selectedItems, c));
    closeModal();
  }

  function getCopy() {
    if (!modalEl) return { line1: '', line2: '', btn: '' };
    return {
      line1: (modalEl.querySelector('#copy-line1') || {}).value || '',
      line2: (modalEl.querySelector('#copy-line2') || {}).value || '',
      btn:   (modalEl.querySelector('#copy-btn')   || {}).value || '',
    };
  }

  function btnLabel(item, customBtn) {
    if (customBtn && customBtn.trim()) return escH(customBtn.trim());
    if (item.type === 'blog_post')     return 'Leer artículo &rarr;';
    if (item.type === 'blog_category') return 'Ver artículos &rarr;';
    if (item.type === 'shop_category') return 'Ver categoría &rarr;';
    return 'Ver producto &rarr;';
  }

  /* ─── Generadores HTML ────────────────────────────────── */
  function genSingle(items, c) {
    var item = items[0]; var copy = getCopy(); var topBlock = '';
    if (copy.line1 || copy.line2) {
      if (copy.line1) topBlock += '<div style="font-size:.82rem;color:' + c.border + ';margin-bottom:.2rem;font-weight:600;line-height:1.4">' + escH(copy.line1) + '</div>';
      if (copy.line2) topBlock += '<div style="font-size:.82rem;color:' + c.text + ';margin-bottom:.5rem;line-height:1.4">' + escH(copy.line2) + '</div>';
    } else {
      var badge = (item.type === 'blog_post' || item.type === 'blog_category') ? '📖 SIGUE LEYENDO' : '⭐ RECOMENDADO';
      var bc    = (item.type === 'blog_post' || item.type === 'blog_category') ? '#999' : c.border;
      topBlock = '<div style="font-size:.75rem;color:' + bc + ';margin-bottom:.25rem;text-transform:uppercase;letter-spacing:.05em;font-weight:700">' + badge + '</div>';
    }
    var img = item.image ? '<a href="' + item.url + '" style="flex-shrink:0"><img src="' + item.image + '" alt="' + escA(item.name) + '" style="width:90px;height:90px;object-fit:contain;border-radius:6px"></a>' : '';
    var price = item.price ? '<div style="color:' + c.border + ';font-size:1.15rem;font-weight:800;margin-bottom:.75rem">' + item.price + '</div>' : '';
    var showTitle = !(copy.line2 && copy.line2.trim() === item.name.trim());
    var titleBlock = showTitle ? '<div style="font-weight:700;font-size:1rem;line-height:1.3;margin-bottom:.4rem"><a href="' + item.url + '" style="color:' + c.text + ';text-decoration:none">' + escH(item.name) + '</a></div>' : '<div style="margin-bottom:.4rem"></div>';
    var inner = '<div style="background:' + c.bg + ';border:2px solid ' + c.border + ';border-radius:10px;padding:1.2rem 1.5rem;margin:0;display:flex;align-items:center;gap:1.5rem;max-width:600px;box-shadow:0 2px 8px rgba(0,0,0,.08)">' +
      img + '<div style="flex:1;min-width:0">' + topBlock + titleBlock + price +
      '<a href="' + item.url + '" style="display:inline-block;background:' + c.btn + ';color:#ffffff !important;padding:.5rem 1.25rem;border-radius:6px;text-decoration:none !important;font-weight:700;font-size:.875rem">' + btnLabel(item, copy.btn) + '</a>' +
      '</div></div>';
    return wrapMarker('single', items, inner);
  }

  function genGrid(items, c) {
    if (items.length < 2) return genSingle(items, c);
    // Tabla HTML para maxima compatibilidad — evita que el CSS del tema
    // rompa display:grid o sobreescriba display:block en los <a>.
    var n   = items.length;
    var pct = n === 2 ? '50%' : '33.333%';
    var FB  = { product: '🛒', shop_category: '📁', blog_category: '📝', blog_post: '🔗' };

    var cells = items.map(function (item) {
      var imgBlock = item.image
        ? '<img src="' + item.image + '" alt="' + escA(item.name) + '" style="width:88px;height:88px;object-fit:contain;display:block;margin:0 auto 10px;border-radius:6px">'
        : '<div style="width:56px;height:56px;display:block;margin:0 auto 10px;text-align:center;line-height:56px;font-size:1.6rem;background:#f0f0f0;border-radius:8px">' + (FB[item.type] || '📦') + '</div>';
      var price = item.price
        ? '<p style="color:' + c.border + ';font-size:1.05rem;font-weight:800;margin:6px 0 10px;padding:0">' + item.price + '</p>'
        : '<p style="margin:6px 0 10px;padding:0"></p>';
      return '<td style="width:' + pct + ';vertical-align:top;padding:6px">' +
        '<div style="background:' + c.bg + ';border:1.5px solid ' + c.border + '22;border-radius:10px;' +
             'padding:16px 12px 14px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.07)">' +
          imgBlock +
          '<p style="font-size:.83rem;font-weight:700;color:' + c.text + ';line-height:1.4;margin:0 0 4px;padding:0">' + escH(item.name) + '</p>' +
          price +
          '<a href="' + item.url + '" style="display:inline-block !important;background:' + c.btn + ';color:#ffffff !important;' +
             'padding:8px 16px;border-radius:6px;text-decoration:none !important;font-size:.78rem;font-weight:700;' +
             'font-family:Arial,sans-serif;line-height:1">' + btnLabel(item) + '</a>' +
        '</div>' +
      '</td>';
    }).join('');

    var inner =
      '<table width="100%" cellpadding="0" cellspacing="0" border="0" ' +
        'style="border-collapse:collapse;margin:0;background:' + c.bg + ';' +
               'border:2px solid ' + c.border + '22;border-radius:12px;overflow:hidden;' +
               'box-shadow:0 3px 14px rgba(0,0,0,.08)">' +
        '<tr>' +
          '<td colspan="' + n + '" style="padding:12px 16px 10px;border-bottom:1px solid ' + c.border + '18">' +
            '<span style="font-size:.75rem;font-weight:800;color:' + c.border + ';' +
                  'text-transform:uppercase;letter-spacing:.06em;font-family:Arial,sans-serif">' +
              '&#9733; Productos relacionados' +
            '</span>' +
          '</td>' +
        '</tr>' +
        '<tr>' + cells + '</tr>' +
      '</table>';
    return wrapMarker('grid', items, inner);
  }
  function genInline(items, c) {
    var copy = getCopy();
    var links = items.map(function (item) {
      return '<a href="' + item.url + '" style="color:' + c.border + ';font-weight:700;text-decoration:none">' + escH(item.name) + (item.price ? ' &mdash; ' + item.price : '') + '</a>';
    }).join(' &nbsp;|&nbsp; ');
    var prefix  = (copy.line1 && copy.line1.trim()) ? escH(copy.line1.trim()) : '&#x1F449; <strong>Recomendado:</strong>';
    var finalBtn = (copy.btn && copy.btn.trim()) ? escH(copy.btn.trim()) : 'Ver m&aacute;s &rarr;';
    var inner = '<div style="background:' + c.bg + ';border-left:4px solid ' + c.border + ';padding:.85rem 1.2rem;margin:0;border-radius:0 8px 8px 0;font-size:.95rem">' +
      prefix + ' ' + links + ' &nbsp;<span style="color:' + c.border + ';font-weight:600">' + finalBtn + '</span></div>';
    return wrapMarker('inline', items, inner);
  }

  function genBanner(items, c) {
    var item = items[0]; var copy = getCopy();
    var titulo    = (copy.line2 && copy.line2.trim()) ? escH(copy.line2.trim()) : escH(item.name);
    var subtitulo = (copy.line1 && copy.line1.trim()) ? '<div style="font-size:.85rem;font-weight:500;color:rgba(255,255,255,.8);margin-bottom:.6rem;line-height:1.4">' + escH(copy.line1.trim()) + '</div>' : '';
    var precio    = item.price ? '<div style="font-size:1.35rem;font-weight:800;color:#fff;margin-bottom:.9rem;opacity:.95">' + item.price + '</div>' : '';
    var imgHtml   = item.image ? '<img src="' + item.image + '" alt="' + escA(item.name) + '" style="position:absolute;right:1.5rem;top:50%;transform:translateY(-50%);width:110px;height:110px;object-fit:contain;opacity:.9;filter:drop-shadow(0 4px 16px rgba(0,0,0,.25))">' : '';
    var pad       = item.image ? 'padding:1.8rem 9rem 1.8rem 2rem' : 'padding:1.8rem 2.5rem';
    var inner = '<div style="border-radius:12px;' + pad + ';margin:0;position:relative;overflow:hidden;background:linear-gradient(135deg,' + c.border + ' 0%,' + c.btn + ' 100%);box-shadow:0 6px 24px rgba(0,0,0,.18)">' +
      '<div style="position:relative;z-index:1">' + subtitulo +
        '<div style="font-size:1.25rem;font-weight:800;color:#fff;line-height:1.3;margin-bottom:.5rem">' + titulo + '</div>' + precio +
        '<a href="' + item.url + '" style="display:inline-block;background:#fff;color:' + c.border + ' !important;padding:.55rem 1.6rem;border-radius:8px;text-decoration:none !important;font-weight:700;font-size:.9rem;box-shadow:0 2px 10px rgba(0,0,0,.2)">' + btnLabel(item, copy.btn) + '</a>' +
      '</div>' + imgHtml + '</div>';
    return wrapMarker('banner', items, inner);
  }

  function escH(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function escA(s) { return String(s).replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }

  /* ─── Init ────────────────────────────────────────────── */
  // initStyleCards se llama tras buildModal porque el DOM ya existe
  var _buildModal = buildModal;
  buildModal = function () {
    var el = _buildModal();
    initStyleCards(el);
    return el;
  };

  waitForTinyMCE(registerPlugin);
})();
