/* Coletânia – leitor de PDF + sumário
 * Usa PDF.js (carregado via CDN no index.html). */
(function () {
  'use strict';

  /* ---------- Arquivos disponíveis ---------- */
  const DOCS = {
    livro: {
      url: 'assets/pdf/livro-coletania.pdf',
      downloadName: 'Coletania-Historias-e-Memorias-5-Ano.pdf',
      tab: 'tab-livro'
    },
    capa: {
      url: 'assets/pdf/capa-coletania.pdf',
      downloadName: 'Coletania-Capa.pdf',
      tab: 'tab-capa'
    }
  };

  /* ---------- Sumário (edite aqui se precisar) ---------- */
  const STORIES = [
    { title: 'Uma Turma de A a Z',                       author: 'Pro Bia',                           page: 4 },
    { title: 'A Culpa É das Estrelas',                   author: 'Maria Eduarda Felix Gonsalves',     page: 6 },
    { title: 'A Dupla Entediada e a Onça Traiçoeira',    author: 'Pedro de França Calábria',          page: 8 },
    { title: 'Amores e Dores',                           author: 'Samuel Santos Oliveira',            page: 10 },
    { title: 'Como a Dedicação Influencia os Resultados',author: 'Henrique Alves Xavier',             page: 12 },
    { title: 'Dramiclê e o Senhor Pombo',                author: 'Heitor Nascimento Rodrigues',       page: 14 },
    { title: 'Memórias',                                 author: 'Victor Alves Borges',               page: 16 },
    { title: 'Minha Rotina na Escola',                   author: 'Kennedy Rodrigues de Souza Santos', page: 18 },
    { title: 'Os Amigos',                                author: 'Mariana Gomes Silva',               page: 20 },
    { title: 'O Dia Chuvoso',                            author: 'Laura Brizola Brito Ubeda',         page: 22 },
    { title: 'O Parque Crônica',                         author: 'Maristher Sicsu de Moraes',         page: 24 },
    { title: 'O Relógio Melancólico',                    author: 'Alice Rios de Souza Bragato',       page: 27 },
    { title: 'O Tempo Passa com Pressa',                 author: 'Isabella Gregorio Tomaz da Silva',  page: 29 },
    { title: 'O Aviso que Chegou tarde demais',          author: 'Ana Luiza Alvez Flores Rios',       page: 31 },
    { title: 'Pequena Flor',                             author: 'Sarah Maria Grecu Santos',          page: 35 },
    { title: '7 Vidas',                                  author: 'Miguel Chiasso Freitas',            page: 37 }
  ];

  /* ---------- Elementos ---------- */
  const $ = (id) => document.getElementById(id);
  const viewer = $('viewer'), stage = $('stage'), canvas = $('canvas'), statusEl = $('status');
  const pageNumInput = $('pageNum'), pageCountEl = $('pageCount');
  const prevBtn = $('prev'), nextBtn = $('next');
  const zoomInBtn = $('zoomIn'), zoomOutBtn = $('zoomOut'), zoomResetBtn = $('zoomReset');
  const fsBtn = $('fullscreen'), dlLink = $('downloadCurrent');
  const tabs = document.querySelectorAll('.tabs [data-doc]');

  /* ---------- Estado ---------- */
  let pdfjs = null;
  let pdf = null;
  let currentDoc = 'livro';
  let pageNum = 1;
  let zoom = 1;
  let rendering = false;
  let rerender = false;
  let activeTask = null;
  const ZOOM_MIN = 0.5, ZOOM_MAX = 4, ZOOM_STEP = 0.25;

  /* ---------- Mensagens de status ---------- */
  function showStatus(html) { statusEl.innerHTML = html; statusEl.hidden = false; }
  function hideStatus() { statusEl.hidden = true; }

  function fallbackMessage(doc) {
    const d = DOCS[doc];
    return 'Não foi possível exibir o PDF aqui.<br>' +
      '<a href="' + d.url + '" target="_blank" rel="noopener">Abrir o PDF em outra aba</a> ou ' +
      '<a href="' + d.url + '" download="' + d.downloadName + '">baixar o arquivo</a>.';
  }

  /* ---------- PDF.js ---------- */
  function getPdfjs() {
    if (pdfjs) return pdfjs;
    pdfjs = window.pdfjsLib || null;
    if (pdfjs) {
      pdfjs.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
    return pdfjs;
  }

  async function loadDoc(name, startPage) {
    const d = DOCS[name];
    currentDoc = name;
    dlLink.href = d.url;
    dlLink.setAttribute('download', d.downloadName);
    tabs.forEach((t) => {
      const on = t.dataset.doc === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    viewer.setAttribute('aria-labelledby', d.tab);

    const lib = getPdfjs();
    if (!lib) { showStatus(fallbackMessage(name)); return; }

    showStatus('Carregando…');
    zoom = 1;
    try {
      if (pdf) { pdf.destroy(); pdf = null; }
      pdf = await lib.getDocument({ url: d.url }).promise;
      pageNum = Math.min(Math.max(startPage || 1, 1), pdf.numPages);
      pageCountEl.textContent = pdf.numPages;
      pageNumInput.max = pdf.numPages;
      hideStatus();
      queueRender();
    } catch (err) {
      console.error(err);
      showStatus(fallbackMessage(name));
    }
  }

  /* ---------- Renderização ---------- */
  function queueRender() {
    if (rendering) {
      rerender = true;
      if (activeTask) { try { activeTask.cancel(); } catch (e) { /* noop */ } }
      return;
    }
    runRender();
  }

  async function runRender() {
    rendering = true;
    try {
      do {
        rerender = false;
        await renderCurrent();
      } while (rerender);
    } finally {
      rendering = false;
    }
  }

  async function renderCurrent() {
    if (!pdf) return;
    const num = pageNum;
    const page = await pdf.getPage(num);

    const base = page.getViewport({ scale: 1 });
    const cs = getComputedStyle(stage);
    const availW = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const availH = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const fit = Math.min(availW / base.width, availH / base.height);
    const scale = Math.max(fit, 0.1) * zoom;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const vp = page.getViewport({ scale: scale * dpr });

    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    canvas.style.width = Math.floor(vp.width / dpr) + 'px';
    canvas.style.height = Math.floor(vp.height / dpr) + 'px';

    activeTask = page.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
    try {
      await activeTask.promise;
    } catch (err) {
      if (!err || err.name !== 'RenderingCancelledException') throw err;
    } finally {
      activeTask = null;
    }
    updateUI();
  }

  function updateUI() {
    if (!pdf) return;
    pageNumInput.value = pageNum;
    prevBtn.disabled = pageNum <= 1;
    nextBtn.disabled = pageNum >= pdf.numPages;
    zoomOutBtn.disabled = zoom <= ZOOM_MIN;
    zoomInBtn.disabled = zoom >= ZOOM_MAX;
    zoomResetBtn.textContent = Math.round(zoom * 100) + '%';
  }

  /* ---------- Navegação ---------- */
  function goTo(n, resetScroll) {
    if (!pdf) return;
    const target = Math.min(Math.max(parseInt(n, 10) || 1, 1), pdf.numPages);
    pageNum = target;
    if (resetScroll !== false) { stage.scrollTop = 0; stage.scrollLeft = 0; }
    updateUI();
    queueRender();
  }
  function setZoom(z) {
    zoom = Math.min(Math.max(Math.round(z * 100) / 100, ZOOM_MIN), ZOOM_MAX);
    updateUI();
    queueRender();
  }

  prevBtn.addEventListener('click', () => goTo(pageNum - 1));
  nextBtn.addEventListener('click', () => goTo(pageNum + 1));
  zoomInBtn.addEventListener('click', () => setZoom(zoom + ZOOM_STEP));
  zoomOutBtn.addEventListener('click', () => setZoom(zoom - ZOOM_STEP));
  zoomResetBtn.addEventListener('click', () => setZoom(1));
  pageNumInput.addEventListener('change', () => goTo(pageNumInput.value));
  pageNumInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') goTo(pageNumInput.value); });

  /* Tela cheia */
  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (viewer.requestFullscreen) viewer.requestFullscreen();
    else if (viewer.webkitRequestFullscreen) viewer.webkitRequestFullscreen();
    else showStatus('Seu navegador não permite tela cheia aqui.');
  });
  document.addEventListener('fullscreenchange', queueRender);

  /* Teclado */
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.ctrlKey || e.metaKey || e.altKey) return;
    const inViewer = viewer.contains(document.activeElement) || document.fullscreenElement;
    if (!inViewer) return;
    switch (e.key) {
      case 'ArrowLeft': case 'PageUp':   e.preventDefault(); goTo(pageNum - 1); break;
      case 'ArrowRight': case 'PageDown': e.preventDefault(); goTo(pageNum + 1); break;
      case 'Home': e.preventDefault(); goTo(1); break;
      case 'End':  e.preventDefault(); goTo(pdf ? pdf.numPages : 1); break;
      case '+': case '=': setZoom(zoom + ZOOM_STEP); break;
      case '-': setZoom(zoom - ZOOM_STEP); break;
      case '0': setZoom(1); break;
      case 'f': case 'F': fsBtn.click(); break;
      default: break;
    }
  });

  /* Deslizar no celular (só com zoom 100%) */
  let touchX = null, touchY = null;
  stage.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || zoom > 1) { touchX = null; return; }
    touchX = e.touches[0].clientX; touchY = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goTo(pageNum + (dx < 0 ? 1 : -1));
  }, { passive: true });

  /* Redimensionar */
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(queueRender, 150);
  });

  /* ---------- Abas ---------- */
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      if (tab.dataset.doc !== currentDoc) loadDoc(tab.dataset.doc, 1);
    });
  });

  /* ---------- Sumário ---------- */
  function buildToc() {
    const ol = $('toc');
    const frag = document.createDocumentFragment();
    STORIES.forEach((s, i) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML =
        '<span class="n">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span><span class="t"></span><span class="a"></span></span>' +
        '<span class="p"></span>';
      btn.querySelector('.t').textContent = s.title;
      btn.querySelector('.a').textContent = s.author;
      btn.querySelector('.p').textContent = 'pág. ' + s.page;
      btn.setAttribute('aria-label', 'Abrir "' + s.title + '" na página ' + s.page);
      btn.addEventListener('click', () => openBookAt(s.page));
      li.appendChild(btn);
      frag.appendChild(li);
    });
    ol.appendChild(frag);
  }

  async function openBookAt(page) {
    $('leitor').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (currentDoc !== 'livro' || !pdf) await loadDoc('livro', page);
    else goTo(page);
    stage.focus({ preventScroll: true });
  }

  document.querySelectorAll('[data-open="livro"]').forEach((a) => {
    a.addEventListener('click', () => { if (currentDoc !== 'livro') loadDoc('livro', 1); });
  });

  /* ---------- Início ---------- */
  buildToc();
  window.addEventListener('load', () => loadDoc('livro', 1));
})();
