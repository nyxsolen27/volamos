// «¿Volamos 🚀?» · tres pantallas aprobadas. Datos: ejemplo inventado del encargo (solo ida, martes 8).
const TRAMOS = {
  heli:   { nombre: 'Helity',     logo: 'logos/helity-white.png' },
  iberia: { nombre: 'Iberia',     logo: 'logos/iberia-white.png' },
  europa: { nombre: 'Air Europa', logo: 'logos/aireuropa-white.png' },
};
// segs: [tramo, minutos]. El primero es Helity, luego espera, luego vuelo. justo = espera corta rayada.
const COMBOS = [
  { sale: '08:45', llega: '11:10', plazas: 5, dot: 'g', vuelo: 'iberia', helity: 35, espera: 40, vueloMin: 70 },
  { sale: '12:30', llega: '15:05', plazas: 2, dot: 'a', vuelo: 'europa', helity: 45, espera: 25, vueloMin: 85, justo: true },
  { sale: '15:15', llega: '17:50', plazas: 4, dot: 'g', vuelo: 'iberia', helity: 35, espera: 50, vueloMin: 70 },
  { sale: '17:30', llega: '19:50', plazas: 3, dot: 'g', vuelo: 'iberia', helity: 35, espera: 35, vueloMin: 70 },
];
const LEYENDA = [['heli', 'Helity'], ['wait', 'Espera'], ['iberia', 'Iberia'], ['europa', 'Air Europa']];
const CLASES = ['Business', 'Turista'];
const CONDICIONES = ['Con reembolso y cambios', 'Sin reembolso ni cambios'];
const PIE = 'Ejemplo simulado · horas y plazas inventadas';
const DESTINATARIOS = {
  raquel: { nombre: 'Raquel', canal: 'WhatsApp' },
  nuzha: { nombre: 'Nuzha', canal: 'Teams' },
};

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const estado = {
  viaje: 'ida-vuelta', combo: 1, clase: 0, cond: 0, quien: 'raquel',
  vista: { y: 2026, m: 11 },
  ida: '2026-12-08',
  vuelta: '2026-12-10',
};

function isoDe(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
function fechaDe(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function etiquetaFecha(iso) {
  const dt = fechaDe(iso);
  return `${DIAS_SEMANA[dt.getDay()]} ${dt.getDate()}`;
}
function elegirFecha(iso) {
  if (estado.viaje === 'ida') {
    estado.ida = iso;
    return;
  }
  if (!estado.vuelta) {
    if (iso > estado.ida) estado.vuelta = iso;
    else if (iso < estado.ida) estado.ida = iso;
    return;
  }
  estado.ida = iso;
  estado.vuelta = null;
}
function moverMes(delta) {
  const dt = new Date(estado.vista.y, estado.vista.m + delta, 1);
  estado.vista = { y: dt.getFullYear(), m: dt.getMonth() };
}

const $ = (id) => document.getElementById(id);
const min = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const pct = (n) => (n * 100).toFixed(2) + '%';
const H0 = 8 * 60, HORAS = 13 * 60; // eje 08:00–21:00

function tramosDe(c) {
  return [['heli', c.helity], ['wait', c.espera], [c.vuelo, c.vueloMin]];
}
function barra(clase, top, alto, contenido) {
  return `<div class="bar ${clase}" style="top:${pct(top)};height:${pct(alto)}">${contenido}</div>`;
}
function logo(k) { return `<img src="${TRAMOS[k].logo}" alt="${TRAMOS[k].nombre}">`; }

/* ---------- Pantalla 1 ---------- */
function dia(n, cls = '', tag = '', iso = '') {
  const fecha = iso ? ` role="button" tabindex="0" data-fecha="${iso}"` : '';
  return `<div class="day ${cls}"${fecha}><span class="n">${n}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</div>`;
}
function calendario() {
  const redondo = estado.viaje === 'ida-vuelta';
  const { y, m } = estado.vista;
  const offset = (new Date(y, m, 1).getDay() + 6) % 7; // lunes = 0
  const diasMes = new Date(y, m + 1, 0).getDate();
  const celdas = [];
  for (let i = 0; i < offset; i++) celdas.push('<div class="day"></div>');
  for (let n = 1; n <= diasMes; n++) {
    const iso = isoDe(y, m, n);
    let cls = '';
    let tag = '';
    const esIda = iso === estado.ida;
    const esVuelta = redondo && !!estado.vuelta && iso === estado.vuelta;
    const enRango = redondo && !!estado.vuelta && iso > estado.ida && iso < estado.vuelta;
    if (esIda) {
      cls = redondo && estado.vuelta ? 'ida' : 'sel';
      tag = 'Ida';
    } else if (esVuelta) {
      cls = 'vuelta';
      tag = 'Vuelta';
    } else if (enRango) {
      cls = 'range';
    }
    celdas.push(dia(n, cls, tag, iso));
  }
  while (celdas.length % 7 !== 0) celdas.push('<div class="day"></div>');
  let semanas = '';
  for (let i = 0; i < celdas.length; i += 7) semanas += `<div class="week">${celdas.slice(i, i + 7).join('')}</div>`;
  const mes = MESES[m];
  const tituloMes = `${mes[0].toUpperCase()}${mes.slice(1)} ${y}`;
  return `<div class="cal">
    <div class="calhead"><span class="chev" role="button" tabindex="0" data-mes="-1">‹</span><span class="month">${tituloMes}</span><span class="chev" role="button" tabindex="0" data-mes="1">›</span></div>
    <div class="dow">${[...'LMXJVSD'].map((d) => `<span>${d}</span>`).join('')}</div>${semanas}</div>`;
}
function grafico() {
  const ejes = Array.from({ length: 14 }, (_, i) => `<div class="tick" style="top:${pct(i / 13)}">${String(8 + i).padStart(2, '0')}:00</div>`).join('');
  const lineas = Array.from({ length: 13 }, (_, i) => `<div class="gridline" style="top:${pct(i / 13)}"></div>`).join('');
  const heads = COMBOS.map((c, i) => `<div class="colhead pick" role="button" tabindex="0" data-i="${i}">
      <div class="dep">${c.sale}</div><div class="arr">llega ${c.llega}</div>
      <div class="dot ${c.dot}"></div><div class="seats">${c.plazas} plazas</div></div>`).join('');
  const lanes = COMBOS.map((c, i) => {
    let t = min(c.sale);
    const barras = tramosDe(c).map(([k, d], j, a) => {
      const pos = j === 0 ? 'start' : j === a.length - 1 ? 'end' : '';
      const cls = k === 'wait' ? `wait${c.justo ? ' striped' : ''}` : `${k} ${pos}`;
      const html = barra(cls, (t - H0) / HORAS, d / HORAS, k === 'wait' ? `${d}′` : logo(k));
      t += d;
      return html;
    }).join('');
    return `<div class="lane pick" role="button" tabindex="0" data-i="${i}" aria-label="Combinación de las ${c.sale}">${lineas}${barras}</div>`;
  }).join('');
  return `<div class="chart"><div class="heads"><div></div>${heads}</div>
    <div class="plot"><div class="axis">${ejes}</div>${lanes}</div></div>`;
}
function pantalla1() {
  const ida = estado.viaje === 'ida-vuelta';
  $('s1').innerHTML = `<div class="content">
    <div class="kicker">Solo consulta</div><h1>¿Volamos 🚀?</h1>
    <div class="seg trip">
      <button data-viaje="ida" class="${ida ? '' : 'on'}">Solo ida</button>
      <button data-viaje="ida-vuelta" class="${ida ? 'on' : ''}">Ida y vuelta</button></div>
    ${calendario()}
    <div class="seg dir"><button class="on">Ida · ${etiquetaFecha(estado.ida)}</button>${ida ? `<button data-vuelta>${estado.vuelta ? `Vuelta · ${etiquetaFecha(estado.vuelta)}` : 'Vuelta'}</button>` : ''}</div>
    <div class="legend">${LEYENDA.map(([k, n]) => `<span><i class="sw ${k}"></i>${n}</span>`).join('')}</div>
    ${grafico()}
    <div class="foot">${PIE}</div></div>`;
}

/* ---------- Pantalla 2 ---------- */
function pantalla2() {
  const c = COMBOS[estado.combo];
  const total = c.helity + c.espera + c.vueloMin;
  const pieza = (cls, d, html) => `<div class="piece ${cls}" style="height:${(d / total * 100).toFixed(1)}%">${html}</div>`;
  const stack = pieza('heli', c.helity, logo('heli'))
    + pieza(`wait${c.justo ? ' striped' : ''}`, c.espera, `<div class="waittxt">${c.espera} min</div>`)
    + pieza(c.vuelo, c.vueloMin, logo(c.vuelo));
  const seg = (opts, sel, attr) => `<div class="seg">${opts.map((o, i) => `<button data-${attr}="${i}" class="${i === sel ? 'on' : ''}">${o}</button>`).join('')}</div>`;
  $('s2').innerHTML = `<div class="content">
    <button class="back" data-ir="1">‹ Volver a las combinaciones</button>
    <div class="kicker">Opción elegida · ida ${etiquetaFecha(estado.ida)}</div>
    <h1>${c.sale} → ${c.llega} Madrid</h1>
    <div class="summary"><div class="stack">${stack}</div>
      <div class="info"><h2>Ida</h2>
        <div class="line">Helity · ${c.plazas} plazas</div>
        <div class="line">Espera ${c.espera} min en Málaga</div>
        <div class="line">${TRAMOS[c.vuelo].nombre} · ${CLASES[estado.clase].toLowerCase()}</div>
        ${c.justo ? '<div class="pill">Enlace justo</div>' : ''}</div></div>
    <div class="fare"><h3>Tarifa</h3>
      <div class="lbl">Clase</div>${seg(CLASES, estado.clase, 'clase')}
      <div class="lbl">Condiciones</div>${seg(CONDICIONES, estado.cond, 'cond')}</div>
    <h3 class="ask">¿Qué hacemos con esta opción?</h3>
    <div class="actions">
      <button class="btn primary" data-quien="raquel"><div><div class="t">Reservar a través de Raquel</div><div class="s">Prepara el WhatsApp. No se envía solo.</div></div><div class="chev">›</div></button>
      <button class="btn" data-quien="nuzha"><div><div class="t">Reservar a través de Nuzha</div><div class="s">Prepara el mensaje de Teams. No se envía solo.</div></div><div class="chev">›</div></button>
      <button class="btn" data-guardar><div><div class="t">Solo guardar esta opción</div><div class="s">Sin pedir billetes.</div></div><div class="chev">›</div></button>
    </div>
    <div class="note">${PIE}</div></div>`;
}

/* ---------- Pantalla 3 ---------- */
function mensaje() {
  const c = COMBOS[estado.combo];
  const q = DESTINATARIOS[estado.quien];
  return [`Hola ${q.nombre},`, '', '¿Me pides este billete, por favor?', '',
    `Ida · ${etiquetaFecha(estado.ida)}`, `Ceuta ${c.sale} · Helity`, `Málaga · espera ${c.espera} min`,
    `Madrid ${c.llega} · ${TRAMOS[c.vuelo].nombre}`, '',
    CLASES[estado.clase], CONDICIONES[estado.cond], '', 'Gracias'].join('\n');
}
function pantalla3() {
  const q = DESTINATARIOS[estado.quien];
  $('s3').innerHTML = `<div class="content">
    <button class="back" data-ir="2">‹ Volver a la opción</button>
    <div class="kicker">Mensaje preparado · no se envía solo</div>
    <h1>Para ${q.nombre}</h1>
    <div class="who"><div>${q.canal}</div></div>
    <div class="msg" id="msg"></div>
    <button class="copy" data-copiar>
      <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8"><rect x="8" y="8" width="11" height="13" rx="2"></rect><path d="M6 16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
      Copiar todo el mensaje</button>
    <div class="hint">Lo copias y lo pegas tú en ${q.canal}.</div>
    <div class="note">${PIE}</div></div>`;
  $('msg').textContent = mensaje();
}

/* ---------- Navegación y acciones ---------- */
const pintar = { 1: pantalla1, 2: pantalla2, 3: pantalla3 };
function ir(n) {
  pintar[n]();
  [1, 2, 3].forEach((i) => { $('s' + i).hidden = i !== n; });
  window.scrollTo(0, 0);
}
function copiar(texto) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto).catch(() => copiarViejo(texto));
  copiarViejo(texto);
}
function copiarViejo(texto) { // Safari por http (sin contexto seguro)
  const t = document.createElement('textarea');
  t.value = texto; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, texto.length);
  try { document.execCommand('copy'); } catch (e) { /* sin acceso al portapapeles */ }
  t.remove();
}

document.addEventListener('click', (e) => {
  const el = (s) => e.target.closest(s);
  let x;
  if ((x = el('.pick'))) { estado.combo = +x.dataset.i; ir(2); }
  else if ((x = el('[data-fecha]'))) { elegirFecha(x.dataset.fecha); ir(1); }
  else if ((x = el('[data-mes]'))) { moverMes(+x.dataset.mes); ir(1); }
  else if ((x = el('[data-viaje]'))) { estado.viaje = x.dataset.viaje; ir(1); }
  else if ((x = el('[data-ir]'))) ir(+x.dataset.ir);
  else if ((x = el('[data-clase]'))) { estado.clase = +x.dataset.clase; ir(2); }
  else if ((x = el('[data-cond]'))) { estado.cond = +x.dataset.cond; ir(2); }
  else if ((x = el('[data-quien]'))) { estado.quien = x.dataset.quien; ir(3); }
  else if (el('[data-copiar]')) copiar(mensaje());
  // «Vuelta · jueves 10» y «Solo guardar esta opción»: sin contenido aprobado, no hacen nada.
});
document.addEventListener('keydown', (e) => {
  const x = e.target.closest && e.target.closest('.pick, [data-fecha], [data-mes]');
  if (x && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); x.click(); }
});

ir(1);
