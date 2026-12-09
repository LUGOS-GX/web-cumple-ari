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
function openModal(node) { mBody.replaceChildren(node); modal.hidden = false; }
$('#modal-close').onclick = () => modal.hidden = true;
modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
const stub = (titulo, msg) => () => {
  const s = el(`<section class="scene"><h2></h2><p class="stub"></p><button class="btn">Continuar</button></section>`);
  $('h2', s).textContent = titulo; $('p', s).textContent = msg; $('button', s).onclick = next; return s;
};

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
    s.onclick = next; s.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && next();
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
      $('#mic', s).hidden = true; $('#seguir', s).hidden = false;
      confetti();
    };
    s.querySelectorAll('.vela').forEach(v => v.onclick = apagar);
    $('#mic', s).onclick = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 512;
        ac.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize); let fuerte = 0;
        $('#msg', s).textContent = 'Te escucho... sopla fuerte';
        (function loop() {
          if (done) { ac.close(); return; }
          an.getByteTimeDomainData(buf);
          let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2;
          fuerte = Math.sqrt(sum / buf.length) > .15 ? fuerte + 1 : 0;   // umbral y duración ajustables
          fuerte > 15 ? apagar() : requestAnimationFrame(loop);
        })();
      } catch (e) { $('#msg', s).textContent = 'No pude usar el micrófono. Toca las velas para apagarlas.'; }
    };
    return s;
  },
  quiz() {
    const Q = C.quiz, tot = Q.preguntas.length; let i = 0, ok = 0;
    const s = el(`<section class="scene"><h2></h2><div class="qbox"></div></section>`);
    $('h2', s).textContent = Q.titulo;
    const box = $('.qbox', s);
    const render = () => {
      const q = Q.preguntas[i];
      const cab = el(`<p class="hint"></p>`), tit = el(`<h3 class="pq"></h3>`), ops = el(`<div class="ops"></div>`);
      const fb = el(`<p class="fb"></p>`), nota = el(`<p class="nota" hidden></p>`), nxt = el(`<button class="btn" hidden></button>`);
      cab.textContent = `${i + 1} / ${tot}`; tit.textContent = q.pregunta;
      nxt.textContent = i < tot - 1 ? 'Siguiente' : 'Ver resultado';
      q.opciones.forEach((o, k) => {
        const b = el(`<button class="op"></button>`); b.textContent = o;
        b.onclick = () => {
          const bien = q.correctas.includes(k); if (bien) ok++;
          ops.querySelectorAll('.op').forEach(x => x.disabled = true);
          b.classList.add(bien ? 'bien' : 'mal');
          fb.textContent = bien ? (q.reaccion || '¡Correcto!') : Q.error;
          if (bien && q.nota) { nota.textContent = q.nota; nota.hidden = false; }
          nxt.hidden = false;
        };
        ops.append(b);
      });
      nxt.onclick = () => { i++; i < tot ? render() : fin(); };
      box.replaceChildren(cab, tit, ops, fb, nota, nxt);
    };
    const fin = () => {
      const r = el(`<h3 class="pq"></h3>`), m = el(`<p></p>`);
      const rep = el(`<button class="btn ghost">Repetir quiz</button>`), seg = el(`<button class="btn">Seguir</button>`);
      r.textContent = `${ok} de ${tot}`; m.textContent = ok === tot ? Q.perfecto : Q.mejorable;
      rep.onclick = () => { i = 0; ok = 0; render(); }; seg.onclick = next;
      box.replaceChildren(r, m, rep, seg);
      if (ok === tot) confetti(90);
    };
    render();
    return s;
  },
  gallery() {
    const g = C.galeria;
    const s = el(`<section class="scene gallery"><h2></h2><div class="rail" tabindex="0"></div><p class="hint">desliza →</p><button class="btn ghost">Seguir</button></section>`);
    $('h2', s).textContent = g.titulo; $('button', s).onclick = next;
    const rail = $('.rail', s);
    g.fotos.forEach(f => {
      const p = el(`<figure class="polaroid"><div class="photo"></div><p class="fecha"></p><p class="frase"></p></figure>`);
      if (f.foto) { const i = new Image(); i.src = f.foto; i.alt = f.frase; i.loading = 'lazy'; $('.photo', p).append(i); }
      $('.fecha', p).textContent = fmtFecha(f.fecha); $('.frase', p).textContent = f.frase;
      rail.append(p);
    });
    const fin = el(`<figure class="polaroid vacia"><div class="photo">+</div><p class="frase"></p></figure>`);
    $('.frase', fin).textContent = g.final; rail.append(fin);
    return s;
  },
  playlist: stub('Nivel 4 · La playlist', 'Pendiente: Mist y Chase Atlantic con una frase por canción.'),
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
    const s = el(`<section class="scene"><h2>Tus cupones</h2><div class="cupones"></div><button class="btn ghost" id="buzon">Buzón de cartas</button></section>`);
    C.cupones.forEach(c => {
      const b = el(`<button class="cupon"><b></b><small></small></button>`);
      $('b', b).textContent = c.titulo; $('small', b).textContent = c.descripcion;
      b.onclick = () => b.classList.toggle('canjeado');
      $('.cupones', s).append(b);
    });
    $('#buzon', s).onclick = openBuzon; return s;
  }
};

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
fetch('data/content.json').then(r => r.json()).then(d => { C = d; go(0); })
  .catch(() => stage.textContent = 'No se pudo cargar content.json (abre con un servidor local, no con doble clic).');
