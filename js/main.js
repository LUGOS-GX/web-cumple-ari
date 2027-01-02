const $ = (s, r = document) => r.querySelector(s);
const stage = $('#stage'), modal = $('#modal'), mBody = $('#modal-body');
let C;

const fmtFecha = f => new Date(f + 'T12:00').toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
const n = t => t.replaceAll('{nombre}', C.nombre);
const el = html => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };

/* ---------- gestor de escenas ---------- */
const order = ['gate', 'intro', 'cake', 'quiz', 'gallery', 'playlist', 'letter', 'finale'];
let current = 0;

function go(i) {
  const old = stage.firstElementChild;
  const show = () => {
    current = i;
    stage.replaceChildren(scenes[order[i]]());
    window.scrollTo(0, 0);
  };
  if (old) { old.classList.add('out'); setTimeout(show, 420); } else show();
}
const next = () => go(Math.min(current + 1, order.length - 1));

/* ---------- utilidades ---------- */
function typewriter(target, text, speed, done) {
  target.classList.add('cursor'); let k = 0;
  const t = setInterval(() => {
    target.textContent = text.slice(0, ++k);
    if (k >= text.length) { clearInterval(t); target.classList.remove('cursor'); done && done(); }
  }, speed);
}
function openModal(node, fijo = false) { mBody.replaceChildren(node); modal.classList.toggle('fijo', fijo); modal.dataset.tam = node.dataset.tam || ''; modal.hidden = false; }   // fijo: solo se cierra con sus propios botones
$('#modal-close').onclick = () => { if (!modal.classList.contains('fijo')) modal.hidden = true; };
modal.onclick = e => { if (e.target === modal && !modal.classList.contains('fijo')) modal.hidden = true; };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden && !modal.classList.contains('fijo')) modal.hidden = true; });
const stub = (titulo, msg) => () => {
  const s = el(`<section class="scene"><h2></h2><p class="stub"></p><button class="btn">Continuar</button></section>`);
  $('h2', s).textContent = titulo; $('p', s).textContent = msg; $('button', s).onclick = next; return s;
};

/* ---------- foto que reintenta una vez si la red falla ---------- */
const reintentar = (img, src) => { img.onerror = () => { if (!img.dataset.r) { img.dataset.r = '1'; img.src = src + '?r=' + Date.now(); } }; };

/* ---------- confeti (canvas propio, sin librerías) ---------- */
function confetti(n = 170) {
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:20';
  const d = devicePixelRatio || 1, W = cv.width = innerWidth * d, H = cv.height = innerHeight * d;
  document.body.append(cv);
  const ctx = cv.getContext('2d'), col = ['#d90429', '#6b0f1a', '#f5f0eb', '#ff4d6d', '#8b0a1f'];
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) n = 30;
  const ps = Array.from({ length: n }, () => ({
    x: W / 2 + (Math.random() - .5) * W * .3, y: H * .6,
    vx: (Math.random() - .5) * 18 * d, vy: (-Math.random() * 20 - 8) * d,
    w: (6 + Math.random() * 6) * d, h: (10 + Math.random() * 8) * d,
    r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: col[Math.random() * col.length | 0]
  }));
  let t = 0;
  (function tick() {
    ctx.clearRect(0, 0, W, H);
    ps.forEach(p => {
      p.vy += .35 * d; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    });
    if (++t < 260) requestAnimationFrame(tick); else cv.remove();
  })();
}

/* ---------- escenas ---------- */
const scenes = {
  gate() {
    const s = el(`<section class="scene gate" tabindex="0"><h1 style="white-space:pre-line"></h1><p class="hint"></p></section>`);
    $('h1', s).textContent = C.puerta.titulo; $('.hint', s).textContent = C.puerta.pista;
    s.onclick = next; s.onkeydown = e => e.target === s && (e.key === 'Enter' || e.key === ' ') && next();
    if (yaCompletado()) {
      const k = el(`<button class="saltar">saltar</button>`);
      k.onclick = e => { e.stopPropagation(); go(order.indexOf('finale')); };
      s.append(k);
    }
    return s;
  },
  intro() {
    const s = el(`<section class="scene"><h1></h1><button class="btn" hidden>Empezar</button></section>`);
    const txt = n(C.intro), h = $('h1', s), b = $('button', s);
    h.setAttribute('aria-label', txt); b.onclick = next;
    setTimeout(() => typewriter(h, txt, 60, () => { b.hidden = false; }), 600);
    return s;
  },
  cake() {
    const T = C.tarta;
    const s = el(`<section class="scene"><h2></h2>
      <div class="tarta"><div class="velas">
        <button class="vela" aria-label="Apagar vela"><b class="llama"></b>2</button>
        <button class="vela" aria-label="Apagar vela"><b class="llama"></b>0</button></div>
        <div class="piso p1"></div><div class="piso p2"></div></div>
      <p class="hint" id="msg"></p>
      <button class="btn" id="mic">🎤 Soplar</button>
      <button class="btn" id="seguir" hidden>Seguir</button></section>`);
    $('h2', s).textContent = T.titulo; $('#msg', s).textContent = T.pista; $('#seguir', s).onclick = next;
    let done = false, stream;
    const apagar = () => {
      if (done) return; done = true;
      stream && stream.getTracks().forEach(t => t.stop());
      s.querySelectorAll('.llama').forEach(l => l.classList.add('off'));
      $('h2', s).textContent = T.apagada; $('#msg', s).textContent = T.mensaje;
      s.querySelector('#mic, .medidor')?.remove(); $('#seguir', s).hidden = false;
      confetti();
    };
    s.querySelectorAll('.vela').forEach(v => v.onclick = apagar);
    $('#mic', s).onclick = async () => {
      const btn = $('#mic', s), msg = $('#msg', s);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        msg.textContent = 'El micrófono solo funciona con HTTPS (o localhost). Toca las velas para apagarlas.'; return;
      }
      btn.disabled = true;
      try {
        // sin filtros: el supresor de ruido del navegador elimina justo el sonido de un soplido
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
        await ac.resume();
        const an = ac.createAnalyser(); an.fftSize = 1024;
        ac.createMediaStreamSource(stream).connect(an);
        const buf = new Float32Array(an.fftSize), medidor = el(`<div class="medidor"><i></i></div>`);
        btn.replaceWith(medidor);
        msg.textContent = 'Un momento, calibrando... no soples todavía';
        const t0 = performance.now(); let base = null, previo = t0, acum = 0, avisado = false; const muestras = [];
        (function loop() {
          if (done) { ac.close(); return; }
          const t = performance.now(), dt = Math.min(100, t - previo); previo = t;
          an.getFloatTimeDomainData(buf);
          let sum = 0; for (const v of buf) sum += v * v;
          const rms = Math.sqrt(sum / buf.length);
          let umbral = 0.05;
          if (base === null && t - t0 < 700) muestras.push(rms);
          else {
            if (base === null) {                                    // ruido de fondo = mediana de lo medido
              muestras.sort((x, y) => x - y); base = Math.min(muestras[muestras.length >> 1] || 0.005, 0.08);
              msg.textContent = '¡Ahora sopla fuerte hacia el micrófono! (o toca las velas)';
            }
            umbral = Math.max(base * 2.5, base + 0.04);
            if (rms > umbral) acum += dt;                            // tiempo acumulado soplando
            else { acum = Math.max(0, acum - dt); base = base * 0.98 + rms * 0.02; }   // se adapta al ambiente
            if (acum > 300) return apagar();
            if (!avisado && t - t0 > 12000) { avisado = true; msg.textContent = '¿No pasa nada? Acércate al micrófono o toca las velas.'; }
          }
          $('i', medidor).style.width = Math.min(100, rms / umbral * 50) + '%';   // la raya blanca (50%) es el umbral
          requestAnimationFrame(loop);
        })();
      } catch (e) {
        btn.disabled = false;
        msg.textContent = e.name === 'NotAllowedError' ? 'Sin permiso de micrófono. Toca las velas para apagarlas.'
          : e.name === 'NotFoundError' ? 'No encontré un micrófono. Toca las velas para apagarlas.'
          : 'No pude usar el micrófono. Toca las velas para apagarlas.';
      }
    };
    return s;
  },
  quiz: () => quizScene(elegir(C.quiz.preguntas.length, []), next, 'Seguir'),
  gallery() {
    const g = C.galeria;
    const s = el(`<section class="scene gallery"><h2></h2><div class="rail" tabindex="0"></div><p class="hint">desliza →</p><button class="btn ghost">Seguir</button></section>`);
    $('h2', s).textContent = g.titulo; $('button', s).onclick = next;
    const rail = $('.rail', s);
    g.fotos.forEach(f => {
      const p = el(`<figure class="polaroid"><div class="photo"></div><p class="fecha"></p><p class="frase"></p></figure>`);
      if (f.foto) { const i = new Image(); reintentar(i, f.foto); i.src = f.foto; i.alt = f.frase; i.loading = 'lazy'; if (f.pos) i.style.objectPosition = f.pos; $('.photo', p).append(i); }
      $('.fecha', p).textContent = fmtFecha(f.fecha); $('.frase', p).textContent = f.frase;
      rail.append(p);
    });
    const fin = el(`<figure class="polaroid vacia"><div class="photo">+</div><p class="frase"></p></figure>`);
    $('.frase', fin).textContent = g.final; rail.append(fin);
    return s;
  },
  playlist() {
    const P = C.playlist;
    const s = el(`<section class="scene"><h2></h2><p class="sub"></p>
      <iframe class="embed" title="Playlist de Spotify" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>
      <a class="btn" target="_blank" rel="noopener">Abrir en Spotify</a>
      <button class="btn ghost">Seguir</button></section>`);
    $('h2', s).textContent = P.titulo; $('.sub', s).textContent = P.descripcion;
    $('iframe', s).src = `https://open.spotify.com/embed/playlist/${P.id}?utm_source=generator&theme=0`;
    $('a.btn', s).href = `https://open.spotify.com/playlist/${P.id}`;
    $('button', s).onclick = next;
    s.append(duo());
    return s;
  },
  letter() {
    const s = el(`<section class="scene"><p class="hint">toca el sobre</p><div class="sobre" role="button" tabindex="0"><span></span></div><button class="btn" hidden>Seguir</button></section>`);
    $('span', s).textContent = `De: ${C.sobre.remitente} para ${C.nombre}`;
    const open = () => {
      const c = el(`<div class="carta"></div>`); c.textContent = n(C.sobre.texto);
      $('.sobre', s).replaceWith(c); $('.hint', s).remove(); $('button', s).hidden = false;
    };
    const sobre = $('.sobre', s); sobre.onclick = open; sobre.onkeydown = e => e.key === 'Enter' && open();
    $('button', s).onclick = next;
    return s;
  },
  finale() {
    const s = el(`<section class="scene"><h2>Tus cupones</h2><div class="cupones"></div>
      <p class="vence"></p>
      <div class="acciones"><button class="btn ghost" id="buzon">Buzón de cartas</button>
      <button class="btn ghost" id="repetir">Repetir quiz</button>
      <button class="btn ghost" id="galeria">Galería</button>
      <button class="btn tqm" id="tqm">TQM</button></div>
      <a class="btn" id="wa" target="_blank" rel="noopener"></a></section>`);
    pintarCupones($('.cupones', s));
    $('.vence', s).textContent = C.cuponesCfg.vigencia || 'Válidos hasta el 20/03/27, después de esa fecha se vencen';
    marcarCompletado();
    $('#buzon', s).onclick = openBuzon; $('#galeria', s).onclick = openGaleria; $('#tqm', s).onclick = tqm;
    $('#repetir', s).onclick = () => {
      stage.replaceChildren(quizScene(elegir(C.quiz.preguntas.length), () => go(order.indexOf('finale')), 'Volver'));
    };
    const W = C.extras.whatsapp;
    $('#wa', s).textContent = W.boton;
    $('#wa', s).href = `https://wa.me/${(W.numero || '').replace(/\D/g, '')}?text=${encodeURIComponent(W.texto)}`;
    return s;
  }
};

/* ---------- quiz reutilizable ---------- */
const intentos = [];   // un intento = array de booleanos (acierto o no), en el orden en que salieron las preguntas
let ultimas = [];      // índices de las preguntas del intento anterior
const mezclar = a => { for (let k = a.length - 1; k > 0; k--) { const j = Math.random() * (k + 1) | 0; [a[k], a[j]] = [a[j], a[k]]; } return a; };
// elige `cantidad` preguntas al azar del banco, dando prioridad a las que no salieron en el intento anterior
const elegir = (total, prev = ultimas) => {
  const idx = mezclar([...Array(total).keys()]);
  const nuevas = idx.filter(k => !prev.includes(k)), vistas = idx.filter(k => prev.includes(k));
  return mezclar([...nuevas, ...vistas].slice(0, Math.min(C.quiz.cantidad || 5, total)));
};
function quizScene(orden, salir, txtSalir) {
  const Q = C.quiz, tot = orden.length; let i = 0, res = Array(tot).fill(false);
  ultimas = orden;
  const s = el(`<section class="scene"><h2></h2><div class="qbox"></div></section>`);
  $('h2', s).textContent = Q.titulo;
  const box = $('.qbox', s);
  const render = () => {
    const q = Q.preguntas[orden[i]];
    const cab = el(`<p class="hint"></p>`), tit = el(`<h3 class="pq"></h3>`), ops = el(`<div class="ops"></div>`);
    const fb = el(`<p class="fb"></p>`), nota = el(`<p class="nota" hidden></p>`), nxt = el(`<button class="btn" hidden></button>`);
    cab.textContent = `${i + 1} / ${tot}`; tit.textContent = q.pregunta;
    nxt.textContent = i < tot - 1 ? 'Siguiente' : 'Ver resultado';
    q.opciones.forEach((o, k) => {
      const b = el(`<button class="op"></button>`); b.textContent = o;
      b.onclick = () => {
        const bien = q.correctas.includes(k); res[i] = bien;
        ops.querySelectorAll('.op').forEach(x => x.disabled = true);
        b.classList.add(bien ? 'bien' : 'mal');
        fb.textContent = bien ? (q.reaccion || '¡Correcto!') : Q.error;
        const com = bien ? q.nota : q.comentarios && q.comentarios[k];   // comentario especial al acertar o al elegir cierta opción
        if (com) { nota.textContent = com; nota.hidden = false; }
        nxt.hidden = false;
      };
      ops.append(b);
    });
    nxt.onclick = () => { i++; i < tot ? render() : fin(); };
    box.replaceChildren(cab, tit, ops, fb, nota, nxt);
  };
  const fin = () => {
    intentos.push(res.slice());
    const ok = res.filter(Boolean).length;
    const r = el(`<h3 class="pq"></h3>`), m = el(`<p></p>`), t = tablaIntentos(), av = el(`<p class="aviso"></p>`);
    const rep = el(`<button class="btn ghost">Repetir quiz</button>`), seg = el(`<button class="btn"></button>`);
    r.textContent = `${ok} de ${tot}`; m.textContent = ok === tot ? Q.perfecto : Q.mejorable; seg.textContent = txtSalir;
    av.textContent = Q.aviso || '*Las preguntas varían cada vez que repites el quiz.';
    rep.onclick = () => { orden = elegir(Q.preguntas.length, orden); ultimas = orden; i = 0; res = Array(tot).fill(false); render(); };
    seg.onclick = salir;
    box.replaceChildren(r, m, t, rep, seg, av);
    if (ok === tot) confetti(90);
  };
  render();
  return s;
}
function tablaIntentos() {
  const filas = intentos.map((r, k) => `<tr><td>#${k + 1}</td><td>${r.filter(Boolean).length}/${r.length}</td><td>${
    r.map(x => `<span class="${x ? 'si' : 'no'}">${x ? '✓' : '✗'}</span>`).join(' ')}</td></tr>`).join('');
  return el(`<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Intento</th><th>Aciertos</th><th>Detalle</th></tr></thead><tbody>${filas}</tbody></table></div>`);
}

/* ---------- galería completa ---------- */
function openGaleria(yPrev) {   // yPrev: posición del scroll a recuperar al volver de una foto
  const fotos = [
    ...C.galeria.fotos.map(f => ({ foto: f.foto, fecha: f.fecha, desc: f.descripcion || f.frase, pos: f.pos })),
    ...C.extras.galeria.fotos.map(f => ({ foto: f.foto, fecha: f.fecha, desc: f.descripcion, pos: f.pos }))
  ];
  const ver = f => {
    const y = mBody.scrollTop;   // dónde estaba la cuadrícula
    const v = el(`<div class="grande"><div class="foto"></div><p class="fecha"></p><p class="desc"></p><button class="btn ghost">Volver</button></div>`);
    if (f.foto) { const i = new Image(); reintentar(i, f.foto); i.src = f.foto; i.alt = f.desc; $('.foto', v).append(i); }
    $('.fecha', v).textContent = f.fecha ? fmtFecha(f.fecha) : ''; $('.desc', v).textContent = f.desc;
    v.dataset.tam = 'galeria'; $('button', v).onclick = () => openGaleria(y); openModal(v);
  };
  const box = el(`<div style="display:grid;gap:1rem"><h2></h2><div class="grid"></div></div>`);
  box.dataset.tam = 'galeria'; $('h2', box).textContent = C.extras.galeria.titulo;
  fotos.forEach(f => {
    const b = el(`<button class="mini"></button>`); b.setAttribute('aria-label', f.desc);
    if (f.foto) {   // la cuadrícula usa miniaturas livianas (assets/img/t/); si faltara una, cae a la foto completa
      const i = new Image(); i.onerror = () => { i.onerror = null; i.src = f.foto; };
      i.src = f.foto.replace('assets/img/', 'assets/img/t/'); i.alt = f.desc; i.loading = 'lazy';
      if (f.pos) i.style.objectPosition = f.pos; b.append(i);
    }
    b.onclick = () => ver(f); $('.grid', box).append(b);
  });
  openModal(box);
  mBody.scrollTop = typeof yPrev === 'number' ? yPrev : 0;
}

/* ---------- progreso: ¿ya completó el recorrido? ---------- */
const CLAVE_FIN = 'viaje-completo';
const yaCompletado = () => { try { return localStorage.getItem(CLAVE_FIN) === '1'; } catch (e) { return false; } };
const marcarCompletado = () => { try { localStorage.setItem(CLAVE_FIN, '1'); } catch (e) {} };

/* ---------- vencimiento: los cupones dejan de funcionar al terminar este día (AAAA-MM-DD) ---------- */
const cuponesVencidos = () => {
  const [y, m, d] = (C.cuponesCfg.vence || '2027-03-20').split('-').map(Number);
  return Date.now() > new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
};

/* ---------- cupones (se canjean por WhatsApp y se agotan) ---------- */
const CLAVE_CUPONES = 'cupones-usados';
let usados = {};   // { idCupon: veces que ya se usó }
try { usados = JSON.parse(localStorage.getItem(CLAVE_CUPONES) || '{}'); } catch (e) {}
try { if (location.hash === '#reset') { localStorage.removeItem(CLAVE_CUPONES); usados = {}; } } catch (e) {}
const guardarUsados = () => { try { localStorage.setItem(CLAVE_CUPONES, JSON.stringify(usados)); } catch (e) {} };
const restantes = c => Math.max(0, c.usos - (usados[c.id] || 0));

function pintarCupones(cont) {
  cont.replaceChildren();
  C.cuponesCfg.cupones.forEach(c => {
    const venc = cuponesVencidos(), quedan = venc ? 0 : restantes(c);
    const b = el(`<button class="cupon"><b></b><em></em><small></small></button>`);
    $('b', b).textContent = c.titulo; $('em', b).textContent = c.nota || '';
    $('small', b).textContent = quedan === 0 ? (venc ? 'Vencido' : 'Ya usado') : quedan === 1 ? '1 uso disponible' : `${quedan} usos disponibles`;
    if (!c.nota) $('em', b).remove();
    if (quedan === 0) { b.classList.add('canjeado'); b.disabled = true; }
    else b.onclick = () => abrirCanje(c, cont);
    cont.append(b);
  });
}

function abrirCanje(c, cont) {
  const f = el(`<form class="form" novalidate><h2></h2><p class="desc-c"></p><p class="nota-c"></p><div class="campos"></div>
    <button class="btn" type="submit" disabled>Enviar por WhatsApp</button></form>`);
  $('h2', f).textContent = c.titulo; $('.desc-c', f).textContent = c.descripcion || ''; $('.nota-c', f).textContent = c.nota || '';
  const campos = [...(c.campos || []), { id: 'hora', etiqueta: 'Hora' }, { id: 'dia', etiqueta: 'Día' }];
  const inputs = {};
  campos.forEach(k => {
    const l = el(`<label><span></span><input type="text" autocomplete="off"></label>`);
    $('span', l).textContent = k.etiqueta; inputs[k.id] = $('input', l); $('.campos', f).append(l);
  });
  const btn = $('button', f), listo = () => campos.every(k => inputs[k.id].value.trim());
  f.oninput = () => btn.disabled = !listo();
  f.onsubmit = e => {
    e.preventDefault();
    if (cuponesVencidos()) { modal.hidden = true; pintarCupones(cont); return; }
    if (!listo()) return;
    const v = k => inputs[k].value.trim();
    const extra = c.linea ? c.linea.replace(/\{(\w+)\}/g, (_, k) => v(k)) : '';
    const texto = [`${C.cuponesCfg.encabezado} ${c.titulo}`, `HORA: ${v('hora')}`, `DÍA: ${v('dia')}`, extra].filter(Boolean).join('\n');
    usados[c.id] = (usados[c.id] || 0) + 1; guardarUsados();
    const url = `https://wa.me/${(C.extras.whatsapp.numero || '').replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`;
    modal.hidden = true; pintarCupones(cont);
    if (!window.open(url, '_blank', 'noopener')) location.href = url;
  };
  openModal(f);
}

/* ---------- Loki y Nightwing en 8 bits (pantalla de la playlist) ---------- */
// Calcados píxel a píxel de los diseños de referencia. Cada letra es un color de la paleta y "." es transparente.
// "rows" es el personaje en reposo y "hf" el fotograma con el brazo levantado para chocar la mano.
const PX = 2;   // tamaño de cada píxel en pantalla (2 = pequeños; pon 3 para hacerlos más grandes)
const SPR = {
  loki: {
    pal: { K: "#000000", G: "#d7b801", Y: "#fefefe", S: "#19191a", W: "#ffd802", D: "#fedebf", C: "#126e14", R: "#e8dea6", L: "#42ae42", Z: "#767777" },
    rows: [
      "..........KK...KK.......",
      ".........KGGK.KGGK......",
      "..........KGGKYKGGK.....",
      "..........KGGKKKGGK.....",
      ".......KKKKGGKGKGGK.....",
      "......KSSGGGSSSGGK......",
      ".....KSGGGGGGSGGK.......",
      ".....KGGGGGGGWGGK.......",
      "....KSGGGDDDGGGDK.......",
      "....KSGGDDSSDDDSK.......",
      "....KSGGDDYKKDKYK.......",
      "...KSSGGDDYKKDKYK.......",
      "...KSSKGGKDYYDYDK.......",
      "....KKKKGDKKKDDKK.......",
      "...KCRRRKDDDDDKRCK......",
      "..KCCCRRRKKKKKRCCCK.....",
      ".KCCCCKRRGDGRRKCCCCK....",
      ".KCCCKKCRLGLRCKKCCCK....",
      ".KCCCKKCRLLLRCKKCCCK....",
      ".KGSDKKCCLLLCCKKDSGK....",
      ".KSDDKKCGLLLGCKKDDSK....",
      "..KKKYKCGZZZGCKYKKK.....",
      ".....KGGZSSSZGGK........",
      "....KGSSSSKSSSSGK.......",
      "...KSGGSSKCKSSGGSK......",
      ".KKGGGGGKKKKKGGGGGKK....",
      "KSSSSGGGKYYYKGGGSSSSK...",
      "KKKKKKKKKYYYKKKKKKKKK..."
    ],
    hf: [
      "..........KK...KK.......",
      ".........KGGK.KGGK......",
      "..........KGGKYKGGK.....",
      "..........KGGKKKGGK.....",
      ".......KKKKGGKGKGGK.....",
      "......KSSGGGSSSGGK......",
      ".....KSGGGGGGSGGK.......",
      ".....KGGGGGGGWGGK.......",
      "....KSGGGDDDGGGDK.......",
      "....KSGGDDSSDDDSK.......",
      "....KSGGDDYKKDKYK.......",
      "...KSSGGDDYKKDKYK.......",
      "...KSSKGGKDYYDYDK.......",
      "....KKKKGDKKKDDKKKKKKKKK",
      "...KCRRRKDDDDDKCCCCCGDDK",
      "..KCCCRRRKKKKKRCCCCCGDDK",
      ".KCCCCKRRGDGRRKCCCCCGDDK",
      ".KCCCKKCRLGLRCKKKKKKKKKK",
      ".KCCCKKCRLLLRCK.........",
      ".KGSDKKCCLLLCCK.........",
      ".KSDDKKCGLLLGCK.........",
      "..KKKYKCGZZZGCK.........",
      ".....KGGZSSSZGGK........",
      "....KGSSSSKSSSSGK.......",
      "...KSGGSSKCKSSGGSK......",
      ".KKGGGGGKKKKKGGGGGKK....",
      "KSSSSGGGKYYYKGGGSSSSK...",
      "KKKKKKKKKYYYKKKKKKKKK..."
    ]
  },
  nw: {
    pal: { K: "#000000", G: "#161615", Y: "#feb784", S: "#252626", W: "#ffffff", D: "#0139c8" },
    rows: [
      "........KKKKKKK.........",
      ".......KGGGGGGGK........",
      "......KGGGGGGGGGK.......",
      ".....KGGGGGGGGGGGK......",
      ".....KGGGGGYGYGGGK......",
      ".....KGGGGSYYYYGGK......",
      ".....KGYGSSSYYYSK.......",
      ".....KGYGSWWSYSWK.......",
      ".....KGYYSWWWSWWK.......",
      ".....KKYYYSSSYSSK.......",
      "...KKDDKYKKYYYYKDK......",
      "..KDDDDDKYYYYYKDDDK.....",
      "..KDSSSDDKKKKKDDSDK.....",
      ".KDSSSKSDDSSSDDSSSDK....",
      ".KDSKKKSSDDSDDKKKSDK....",
      ".KDSSKKSSSDDDSKKSSDK....",
      ".KDSSKKSSSSDSSKKSSDK....",
      "..KKK.KSSSSSSSK.KKK.....",
      ".....KSSSSSSSSSK........",
      "....KSSSSSKSSSSSK.......",
      "...KKSSSSK.KSSSSKK......",
      ".KKSSSSSK...KSSSSSKK....",
      "KSSSSSSSK...KSSSSSSSK...",
      "KKKKKKKKK...KKKKKKKKK..."
    ],
    hf: [
      "........KKKKKKK.........",
      ".......KGGGGGGGK........",
      "......KGGGGGGGGGK.......",
      ".....KGGGGGGGGGGGK......",
      ".....KGGGGGYGYGGGK......",
      ".....KGGGGSYYYYGGK......",
      ".....KGYGSSSYYYSK.......",
      ".....KGYGSWWSYSWK.......",
      ".....KGYYSWWWSWWK.......",
      ".....KKYYYSSSYSKKKKKKKKK",
      "...KKDDKYKKYYYYDDDDDDSSK",
      "..KDDDDDKYYYYYKSSSSSDSSK",
      "..KDSSSDDKKKKKDSSSSSDSSK",
      ".KDSSSKSDDSSSDKKKKKKKKKK",
      ".KDSKKKSSDDSDDK.........",
      ".KDSSKKSSSDDDSK.........",
      ".KDSSKKSSSSDSSK.........",
      "..KKK.KSSSSSSSK.........",
      ".....KSSSSSSSSSK........",
      "....KSSSSSKSSSSSK.......",
      "...KKSSSSK.KSSSSKK......",
      ".KKSSSSSK...KSSSSSKK....",
      "KSSSSSSSK...KSSSSSSSK...",
      "KKKKKKKKK...KKKKKKKKK..."
    ]
  }
};
const CHISPA = { pal: { Y: '#ffd60a', W: '#fff' }, rows: ["...Y...", ".Y.Y.Y.", "..YWY..", "YYWWWYY", "..YWY..", ".Y.Y.Y.", "...Y..."] };
function pixelRects(rows, pal) {   // une los píxeles iguales de cada fila para no crear cientos de rectángulos
  let r = '';
  rows.forEach((fila, y) => {
    for (let x = 0; x < fila.length;) {
      const c = fila[x]; if (c === '.') { x++; continue; }
      let n = 1; while (fila[x + n] === c) n++;
      r += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${pal[c]}"/>`; x += n;
    }
  });
  return r;
}
function sprite(d, volteado) {
  const w = d.rows[0].length, h = d.rows.length;
  return `<svg class="spr${volteado ? ' flip' : ''}" viewBox="0 0 ${w} ${h}" width="${w * PX}" height="${h * PX}" shape-rendering="crispEdges"><g class="rp">${pixelRects(d.rows, d.pal)}</g><g class="hf">${pixelRects(d.hf, d.pal)}</g></svg>`;
}
function duo() {
  const w = SPR.loki.rows[0].length;   // ancho de cada personaje en píxeles
  const ch = `<svg viewBox="0 0 7 7" width="${7 * PX}" height="${7 * PX}" shape-rendering="crispEdges">${pixelRects(CHISPA.rows, CHISPA.pal)}</svg>`;
  return el(`<div class="duo" aria-hidden="true" style="--px:${PX}px"><div class="hero lk"><div class="b">${sprite(SPR.loki)}</div></div><div class="hero nw"><div class="b">${sprite(SPR.nw, true)}</div></div><div class="chispa" style="left:${8 + w * PX - 3.5 * PX}px;top:${6 + 6 * PX}px">${ch}</div></div>`);
}

/* ---------- TQM: cada toque suelta una rosa ---------- */
const ROJOS = ['#d90429', '#b5122b', '#e5384f', '#8d0222', '#ff5a6e', '#c1121f'];
const CLAVE_TQM = 'tqm-total';
let tqmTotal = 0; try { tqmTotal = +localStorage.getItem(CLAVE_TQM) || 0; } catch (e) {}
const tqmTiempos = [];   // momentos de los toques de los últimos 2 minutos
const tono = (h, p) => {
  const n = parseInt(h.slice(1), 16), t = p < 0 ? 0 : 255, q = Math.abs(p), c = sh => Math.round((n >> sh & 255) * (1 - q) + t * q);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
};
function rosa(h) {
  const osc = tono(h, -.45), med = tono(h, -.2), cla = tono(h, .22); let pet = '';
  [[5, 11, 8.2, med, 0], [5, 7, 6, h, 36], [4, 3.6, 4, cla, 10]].forEach(([n, rad, r, fill, off]) => {
    for (let k = 0; k < n; k++) {
      const a = (off + k * 360 / n - 90) * Math.PI / 180;
      pet += `<circle cx="${(20 + rad * Math.cos(a)).toFixed(1)}" cy="${(20 + rad * Math.sin(a)).toFixed(1)}" r="${r}" fill="${fill}" stroke="${osc}" stroke-width=".9"/>`;
    }
  });
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="${osc}"/>${pet}<path d="M20 20.2c.9-1.1 2.6-.5 2.4.9-.3 1.7-2.9 2-4 .5-1.4-2 0-4.7 2.5-5" fill="none" stroke="${osc}" stroke-width="1" stroke-linecap="round"/></svg>`;
}
function tqm() {
  tqmTotal++; try { localStorage.setItem(CLAVE_TQM, tqmTotal); } catch (e) {}
  const ahora = Date.now(); tqmTiempos.push(ahora);
  while (tqmTiempos[0] < ahora - 120000) tqmTiempos.shift();
  const f = el(`<span class="flor"><b></b><i>tqm</i></span>`);
  $('b', f).innerHTML = rosa(ROJOS[Math.random() * ROJOS.length | 0]);
  f.style.left = (6 + Math.random() * 74) + 'vw'; f.style.top = (12 + Math.random() * 68) + 'vh';
  f.style.setProperty('--g', ((Math.random() - .5) * 50) + 'deg');
  document.body.append(f); setTimeout(() => f.remove(), 2000);
  const flores = document.querySelectorAll('.flor'); for (let k = 0; k < flores.length - 60; k++) flores[k].remove();   // tope de rosas a la vez
  if (tqmTotal === 10001) {                                   // más de 10.000 toques en total
    openModal(el(`<div class="amo"><h2>Te amo</h2></div>`));
  } else if (tqmTiempos.length > 200) {                       // más de 200 toques en 2 minutos
    tqmTiempos.length = 0;
    const num = (C.extras.whatsapp.numero || '').replace(/\D/g, '');
    const v = el(`<div style="display:grid;gap:1rem"><h2>¿Estás bien?</h2><a class="btn" hidden>Llamar a Luis</a><button class="btn ghost">Sí, estoy bien</button></div>`);
    if (num) { $('a', v).href = 'tel:+' + num; $('a', v).hidden = false; }
    $('button', v).onclick = $('a', v).onclick = () => { modal.hidden = true; };
    openModal(v, true);
  }
}

function openBuzon() {
  const box = el(`<div style="display:grid;gap:1rem"><h2></h2><div class="lista"></div></div>`);
  $('h2', box).textContent = C.buzon.titulo;
  C.buzon.cartas.forEach(c => {
    const locked = c.desbloqueo && Date.now() < new Date(c.desbloqueo + 'T00:00').getTime();
    const b = el(`<button class="btn"></button>`);
    b.textContent = (locked ? '🔒 ' : '✉ ') + c.titulo; b.disabled = !!locked;
    if (!locked) b.onclick = () => {
      const v = el(`<div style="display:grid;gap:1rem"><h2></h2><div class="carta"></div><button class="btn ghost">Volver</button></div>`);
      $('h2', v).textContent = c.titulo; $('.carta', v).textContent = n(c.texto); $('button', v).onclick = openBuzon;
      openModal(v);
    };
    $('.lista', box).append(b);
    if (locked) $('.lista', box).append(el(`<p class="hint">Se abrirá el ${fmtFecha(c.desbloqueo)}</p>`));
  });
  openModal(box);
}

/* ---------- arranque ---------- */
const cargar = async (f, intentos = 3) => {       // reintenta si la red falla un momento y evita datos viejos en caché
  for (let k = 1; ; k++) {
    try { const r = await fetch(`data/${f}.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    catch (e) { if (k >= intentos) throw e; await new Promise(ok => setTimeout(ok, 700 * k)); }
  }
};
Promise.all(['content', 'playlist', 'extras', 'cupones'].map(f => cargar(f)))
  .then(([d, p, x, q]) => { C = d; C.playlist = p; C.extras = x; C.cuponesCfg = q; go(0); })
  .catch(() => {
    const e = el(`<section class="scene"><p></p><button class="btn">Reintentar</button></section>`);
    $('p', e).textContent = location.protocol === 'file:' ? 'Abre la web con un servidor local, no con doble clic.' : 'No se pudo cargar la página. Revisa tu conexión.';
    $('button', e).onclick = () => location.reload(); stage.replaceChildren(e);
  });
