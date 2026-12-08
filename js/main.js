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
  cake: stub('Nivel 1 · La tarta', 'Pendiente: velas soplables con el micrófono + confeti rojo.'),
  quiz: stub('Nivel 2 · ¿Cuánto nos conocemos?', 'Pendiente: 5-6 preguntas.'),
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
