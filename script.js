(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const mqRid = matchMedia('(prefers-reduced-motion: reduce)');
  const mqPin = matchMedia('(min-width: 860px) and (min-height: 600px)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const palco = $('#palco'), quadro = $('.quadro'), lama = $('.lama'), segno = $('.palo__segno');
  const scene = $$('.scena'), N = scene.length;
  const linkScena = $$('[data-scena]').filter(a => a.tagName === 'A');
  const bozza = $('.bozza');
  let pinned = false, primo = true;

  /* ---------- misure ---------- */
  const misuraBozza = () => root.style.setProperty('--bz', bozza.offsetHeight + 'px');
  misuraBozza();
  if ('ResizeObserver' in window) new ResizeObserver(misuraBozza).observe(bozza);

  // larghezza reale di «MICHELINO» in em, così il nome riempie la scena a qualsiasi finestra
  function calibraNome() {
    const nome = $('.s0__titolo .nome');
    if (!nome || !nome.firstChild) return;
    const r = document.createRange();
    r.selectNodeContents(nome);
    const fs = parseFloat(getComputedStyle(nome).fontSize);
    const w = r.getBoundingClientRect().width;
    if (fs > 0 && w > 0) {
      const attuale = parseFloat(getComputedStyle(root).getPropertyValue('--k')) || 4.45;
      // il nome è un blocco: il range misura il testo, non il contenitore
      root.style.setProperty('--k', (w / fs * 1.015).toFixed(3));
      if (Math.abs(attuale - w / fs * 1.015) > 0.01) requestAnimationFrame(() => {});
    }
  }
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(calibraNome);

  /* ---------- scroll: palo che gira + rasatura delle scene ---------- */
  let attiva = 0, tick = false;
  const visteScene = new Set();

  function aggiorna() {
    tick = false;
    const y = window.scrollY;
    root.style.setProperty('--giro', mqRid.matches ? 0 : Math.round(y * 0.45));
    if (!pinned) return;

    const bz = bozza.offsetHeight;
    const alto = quadro.clientHeight || (innerHeight - bz);
    const cima = palco.getBoundingClientRect().top + y;
    const s = clamp((y + bz - cima) / alto, 0, N - 1);

    let inCorso = -1, pInCorso = 0, nuova = 0;
    scene.forEach((sc, i) => {
      if (i === 0) return;
      const p = clamp((s - (i - 1) - 0.3) / 0.45, 0, 1);
      sc.style.setProperty('--p', p.toFixed(4));
      if (p > 0 && p < 1) { inCorso = i; pInCorso = p; }
      if (p > 0.5) nuova = i;
      if (p > 0.2 && !visteScene.has(i)) { visteScene.add(i); rivelaScena(sc); }
    });

    lama.style.setProperty('--p', pInCorso.toFixed(4));
    lama.dataset.vivo = inCorso > 0 ? '1' : '0';
    quadro.style.setProperty('--segno', (s / (N - 1)).toFixed(4));

    if (nuova !== attiva || !quadro.dataset.tono) {
      attiva = nuova;
      quadro.dataset.tono = scene[attiva].dataset.tono;
      linkScena.forEach(a => {
        if (+a.dataset.scena === attiva) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }
  }
  const richiedi = () => { if (!tick) { tick = true; requestAnimationFrame(aggiorna); } };
  addEventListener('scroll', richiedi, { passive: true });
  addEventListener('resize', richiedi);

  function rivelaScena(sc) {
    $$('[data-rivela], [data-rade], .righello', sc).forEach(el => el.classList.add('visto'));
  }

  /* ---------- salto tra scene (quadro fisso) ---------- */
  function vai(i, subito) {
    const bz = bozza.offsetHeight;
    const alto = quadro.clientHeight || (innerHeight - bz);
    const cima = palco.getBoundingClientRect().top + scrollY;
    scrollTo({ top: cima + i * alto - bz, behavior: subito || mqRid.matches ? 'instant' : 'smooth' });
  }
  linkScena.forEach(a => a.addEventListener('click', e => {
    if (!pinned) return;
    e.preventDefault();
    const i = +a.dataset.scena;
    vai(i);
    history.replaceState(null, '', '#' + scene[i].id);
  }));
  // la tastiera entra in una scena nascosta: porta lì lo scroll
  scene.forEach((sc, i) => sc.addEventListener('focusin', () => { if (pinned && i !== attiva) vai(i, true); }));

  /* ---------- modo: quadro fisso o colonna ---------- */
  const els = $$('[data-rivela], [data-rade], .righello');
  $$('.servizi, .modi').forEach(g => $$('[data-rivela], [data-rade]', g).forEach((el, i) => el.style.setProperty('--d', `${Math.min(i, 5) * 0.1}s`)));
  $$('.righello__giorni li').forEach((li, i) => { li.style.setProperty('--r', i); $$('.pista i', li).forEach(b => b.style.setProperty('--r', i)); });

  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(voci => voci.forEach(v => { if (v.isIntersecting) { v.target.classList.add('visto'); io.unobserve(v.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 })
    : null;

  function modo() {
    const on = mqPin.matches && !mqRid.matches;
    const cambia = on !== pinned || primo;
    primo = false;
    pinned = on;
    root.classList.toggle('pinned', on);
    if (cambia) {
      if (io) io.disconnect();
      if (!on) {
        scene.forEach(sc => sc.style.removeProperty('--p'));
        quadro.removeAttribute('data-tono'); lama.dataset.vivo = '0';
        scene.forEach(sc => sc.removeAttribute('data-attiva'));
      }
      if (mqRid.matches || !io) els.forEach(el => el.classList.add('visto'));
      else if (!on) els.forEach(el => { if (!el.classList.contains('visto')) io.observe(el); });
      attiva = 0; visteScene.clear();
    }
    misuraBozza(); calibraNome();
    aggiorna();
    if (cambia && on && location.hash) {
      const i = scene.findIndex(sc => '#' + sc.id === location.hash);
      if (i > 0) vai(i, true);
    }
  }
  mqPin.addEventListener('change', modo);
  mqRid.addEventListener('change', modo);
  modo();

  /* ---------- orari: oggi + aperto/chiuso (ora di Roma) ---------- */
  const fmt = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false });
  const giorni = { dom: 0, lun: 1, mar: 2, mer: 3, gio: 4, ven: 5, sab: 6 };
  const nomi = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

  const adesso = () => {
    const p = Object.fromEntries(fmt.formatToParts(new Date()).map(x => [x.type, x.value]));
    const g = giorni[p.weekday.toLowerCase().replace('.', '').slice(0, 3)];
    return { g, min: (+p.hour % 24) * 60 + +p.minute };
  };
  const fasceDi = (g) => {
    const li = $(`.righello__giorni li[data-giorno="${g}"]`);
    const raw = li ? li.dataset.fasce : '';
    return raw ? raw.split(',').map(f => f.split('-').map(Number).map(h => h * 60)) : [];
  };
  const hh = (m) => { const h = Math.floor(m / 60), r = m % 60; return r ? `${h}:${String(r).padStart(2, '0')}` : `${h}`; };

  function stato() {
    const { g, min } = adesso();
    $$('.righello__giorni li').forEach(li => {
      if (+li.dataset.giorno === g) { li.setAttribute('data-oggi', ''); li.setAttribute('aria-current', 'date'); }
      else { li.removeAttribute('data-oggi'); li.removeAttribute('aria-current'); }
    });
    const oggi = fasceDi(g);
    const dentro = oggi.find(([a, b]) => min >= a && min < b);
    let testo, aperto = 0;
    if (dentro) {
      aperto = 1;
      testo = `<span class="luce" aria-hidden="true"></span><b>Aperto</b> fino alle ${hh(dentro[1])}`;
    } else {
      const dopo = oggi.find(([a]) => a > min);
      let quando;
      if (dopo) quando = `oggi alle ${hh(dopo[0])}`;
      else {
        for (let i = 1; i <= 7; i++) {
          const gg = (g + i) % 7, f = fasceDi(gg);
          if (f.length) { quando = (i === 1 ? 'domani' : nomi[gg]) + ` alle ${hh(f[0][0])}`; break; }
        }
      }
      testo = `<span class="luce" aria-hidden="true"></span><b>Chiuso</b> · riapre ${quando}`;
    }
    $$('[data-stato], [data-stato-lungo]').forEach(el => { el.innerHTML = testo; el.dataset.aperto = aperto; });
  }
  stato();
  setInterval(stato, 60000);
})();
