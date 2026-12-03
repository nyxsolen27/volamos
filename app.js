// «¿Volamos 🚀?» · inicio + consulta. Helity en directo; Iberia y Air Europa del horario AENA guardado.
const TRAMOS = {
  heli:   { nombre: 'Helity',     logo: 'logos/helity-white.png' },
  iberia: { nombre: 'Iberia',     logo: 'logos/iberia-white.png' },
  europa: { nombre: 'Air Europa', logo: 'logos/aireuropa-white.png' },
};
const LEYENDA = [['heli', 'Helity'], ['wait', 'Espera'], ['iberia', 'Iberia'], ['europa', 'Air Europa']];
const CLASES = ['Business', 'Turista'];
const CONDICIONES = ['Con reembolso y cambios', 'Sin reembolso ni cambios'];
const DESTINATARIOS = {
  raquel: { nombre: 'Raquel', canal: 'WhatsApp' },
  nuzha: { nombre: 'Nuzha', canal: 'Teams' },
};
const MIN_IDA = 15;     // espera mínima en Málaga, ida
const MIN_VUELTA = 20;  // Fuad: en la vuelta bastan 20 minutos
const HELITY_URL = 'https://helity.es/admin/index.php?r=booking%2Fflights';

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const estado = {
  destino: null,          // 'madrid' | 'ceuta'  (elección de la portada)
  viaje: 'ida-vuelta',
  tramo: 'ida',           // qué sentido se está mirando
  combo: 0, clase: 0, cond: 0, quien: 'raquel',
  vista: { y: 2026, m: 11 },
  ida: '2026-12-08',
  vuelta: '2026-12-10',
  buscando: false,
  guardado: false,
  resultados: { ida: null, vuelta: null },
};

function isoDe(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
function fechaDe(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function etiquetaFecha(iso) {
  if (!iso) return '';
  const dt = fechaDe(iso);
  return `${DIAS_SEMANA[dt.getDay()]} ${dt.getDate()}`;
}
function ddmmyyyy(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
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

function logo(k) { return `<img src="${TRAMOS[k].logo}" alt="${TRAMOS[k].nombre}">`; }
function barra(clase, top, alto, contenido) {
  return `<div class="bar ${clase}" style="top:${pct(top)};height:${pct(alto)}">${contenido}</div>`;
}

function fechaActiva() {
  if (estado.tramo === 'vuelta') {
    if (estado.viaje === 'ida-vuelta') return estado.vuelta;
    return estado.ida;
  }
  return estado.ida;
}
function resultadoActivo() {
  const r = estado.resultados[estado.tramo];
  const f = fechaActiva();
  if (!r || !f || r.fecha !== f) return null;
  return r;
}
function combosActivos() {
  const r = resultadoActivo();
  return r && r.combos ? r.combos : [];
}
function comboActual() {
  return combosActivos()[estado.combo] || null;
}

/* ---------- Datos ---------- */
let horariosCache = null;
async function cargarHorarios() {
  if (horariosCache) return horariosCache;
  const res = await fetch('./horarios-aena.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('horarios');
  horariosCache = await res.json();
  return horariosCache;
}
async function buscarHelity(iso, sentido) {
  const origin = sentido === 'ida' ? '2' : '1';
  const destination = sentido === 'ida' ? '1' : '2';
  const res = await fetch(HELITY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: new URLSearchParams({ type: '0', date: ddmmyyyy(iso), origin, destination }),
  });
  if (!res.ok) throw new Error('helity');
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error('helity');
  return data.map((m) => ({
    nombre: m.name,
    sale: String(m.departure || '').slice(0, 5),
    llega: String(m.arrival || '').slice(0, 5),
    plazas: Number(m.available_seats),
  })).filter((h) => h.sale && h.llega);
}
function plazasTexto(n) {
  if (!(n > 0)) return 'sin plazas';
  if (n === 1) return '1 plaza';
  return `${n} plazas`;
}
function armar(sentido, h, v, espera) {
  const heliMin = min(h.llega) - min(h.sale);
  const vueloMin = min(v.llega) - min(v.sale);
  const segmentos = sentido === 'ida'
    ? [
        { k: 'heli', desde: h.sale, dur: heliMin },
        { k: 'wait', desde: h.llega, dur: espera },
        { k: v.cia, desde: v.sale, dur: vueloMin },
      ]
    : [
        { k: v.cia, desde: v.sale, dur: vueloMin },
        { k: 'wait', desde: v.llega, dur: espera },
        { k: 'heli', desde: h.sale, dur: heliMin },
      ];
  return {
    sentido,
    sale: sentido === 'ida' ? h.sale : v.sale,
    llega: sentido === 'ida' ? v.llega : h.llega,
    plazas: h.plazas,
    dot: h.plazas > 0 && h.plazas <= 2 ? 'a' : 'g',
    justo: espera <= 25,
    espera,
    heliMin,
    vueloMin,
    vuelo: v.cia,
    helity: h,
    avion: v,
    segmentos,
  };
}
function combinarIda(helis, vuelos) {
  const combos = [];
  const conPlazas = helis.filter((h) => h.plazas > 0).sort((a, b) => min(a.sale) - min(b.sale));
  for (const h of conPlazas) {
    const enlaces = vuelos
      .filter((v) => min(v.sale) >= min(h.llega) + MIN_IDA)
      .sort((a, b) => min(a.sale) - min(b.sale))
      .slice(0, 2);
    for (const v of enlaces) combos.push(armar('ida', h, v, min(v.sale) - min(h.llega)));
  }
  combos.sort((a, b) => min(a.sale) - min(b.sale) || min(a.avion.sale) - min(b.avion.sale));
  return combos;
}
function combinarVuelta(helis, vuelos) {
  const combos = [];
  const vuelosOrd = [...vuelos].sort((a, b) => min(a.sale) - min(b.sale));
  const helisConPlaza = helis.filter((h) => h.plazas > 0).sort((a, b) => min(a.sale) - min(b.sale));
  for (const h of helisConPlaza) {
    const enlaces = vuelosOrd
      .filter((v) => min(v.llega) <= min(h.sale) - MIN_VUELTA)
      .sort((a, b) => min(b.llega) - min(a.llega))
      .slice(0, 2);
    for (const v of enlaces) {
      const yaEnlazaAntes = helisConPlaza.some((antes) =>
        min(antes.sale) < min(h.sale) && min(v.llega) <= min(antes.sale) - MIN_VUELTA
      );
      if (yaEnlazaAntes) continue;
      combos.push(armar('vuelta', h, v, min(h.sale) - min(v.llega)));
    }
  }
  combos.sort((a, b) => min(a.helity.sale) - min(b.helity.sale) || min(a.avion.sale) - min(b.avion.sale));
  return combos;
}

async function buscar() {
  const sentido = estado.tramo;
  const fecha = fechaActiva();
  if (!fecha) {
    estado.resultados[sentido] = { fecha: null, combos: [], mensaje: 'Elige el día de vuelta en el calendario.' };
    ir(1);
    return;
  }
  estado.buscando = true;
  ir(1);
  try {
    const [helis, horarios] = await Promise.all([buscarHelity(fecha, sentido), cargarHorarios()]);
    const tabla = sentido === 'ida' ? horarios.agp_mad : horarios.mad_agp;
    const vuelos = (tabla && tabla[fecha]) || null;
    let combos = [];
    let mensaje = '';
    const helisConPlaza = helis.filter((h) => h.plazas > 0);
    if (!vuelos) {
      mensaje = `No tengo el horario de Iberia y Air Europa del ${etiquetaFecha(fecha)}. El horario guardado llega hasta el ${etiquetaFecha(horarios.hasta)}.`;
    } else if (!helis.length) {
      mensaje = 'Helity no ha devuelto vuelos para ese día.';
    } else if (!helisConPlaza.length) {
      mensaje = 'Ese día no quedan plazas en Helity. Si hace falta, mira ferry o tren.';
    } else {
      combos = sentido === 'ida' ? combinarIda(helis, vuelos) : combinarVuelta(helis, vuelos);
      if (!combos.length) mensaje = 'No hay una combinación que enlace a tiempo ese día.';
    }
    estado.resultados[sentido] = { fecha, combos, mensaje, helity: helis.length };
  } catch (err) {
    estado.resultados[sentido] = { fecha, combos: [], mensaje: 'No he podido buscar ahora. Prueba otra vez.' };
  }
  estado.buscando = false;
  estado.combo = 0;
  ir(1);
}

/* ---------- Portada ---------- */
function pantalla0() {
  $('s0').innerHTML = `<div class="content home">
    <img class="home-logo" src="logos/robot-fuad-studio.svg" alt="Robot Fuad Studio">
    <h1>¿A dónde vuelas?</h1>
    <div class="choices">
      <button class="btn primary" data-destino="ceuta"><div><div class="t">Ceuta</div></div><div class="chev">›</div></button>
      <button class="btn" data-destino="madrid"><div><div class="t">Madrid</div></div><div class="chev">›</div></button>
    </div>
  </div>`;
}

/* ---------- Pantalla 1 ---------- */
function dia(n, cls = '', tag = '', iso = '') {
  const fecha = iso ? ` role="button" tabindex="0" data-fecha="${iso}"` : '';
  return `<div class="day ${cls}"${fecha}><span class="n">${n}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</div>`;
}
function calendario() {
  const redondo = estado.viaje === 'ida-vuelta';
  const { y, m } = estado.vista;
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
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
      tag = (!redondo && estado.destino === 'ceuta') ? 'Vuelta' : 'Ida';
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
function pillsDireccion() {
  const redondo = estado.viaje === 'ida-vuelta';
  const idaOn = estado.tramo === 'ida' ? 'on' : '';
  const vueltaOn = estado.tramo === 'vuelta' ? 'on' : '';
  const idaBtn = `<button data-tramo="ida" class="${idaOn}">Ida · ${etiquetaFecha(estado.ida)}</button>`;
  const vueltaFecha = redondo ? estado.vuelta : estado.ida;
  const vueltaTxt = vueltaFecha ? `Vuelta · ${etiquetaFecha(vueltaFecha)}` : 'Vuelta';
  const vueltaBtn = `<button data-tramo="vuelta" class="${vueltaOn}">${vueltaTxt}</button>`;
  if (!redondo) return estado.destino === 'ceuta' ? vueltaBtn : idaBtn;
  return idaBtn + vueltaBtn;
}
function grafico() {
  const ejes = Array.from({ length: 14 }, (_, i) => `<div class="tick" style="top:${pct(i / 13)}">${String(8 + i).padStart(2, '0')}:00</div>`).join('');
  const lineas = Array.from({ length: 13 }, (_, i) => `<div class="gridline" style="top:${pct(i / 13)}"></div>`).join('');
  const combos = combosActivos();
  const heads = combos.map((c, i) => `<div class="colhead pick" role="button" tabindex="0" data-i="${i}">
      <div class="dep">${c.sale}</div><div class="arr">llega ${c.llega}</div>
      <div class="dot ${c.dot}"></div><div class="seats">${plazasTexto(c.plazas)}</div></div>`).join('');
  const lanes = combos.map((c, i) => {
    const barras = c.segmentos.map((s, j, a) => {
      const pos = j === 0 ? 'start' : j === a.length - 1 ? 'end' : '';
      const cls = s.k === 'wait' ? `wait${c.justo ? ' striped' : ''}` : `${s.k} ${pos}`;
      const html = s.k === 'wait' ? `${s.dur}′` : logo(s.k);
      return barra(cls, (min(s.desde) - H0) / HORAS, s.dur / HORAS, html);
    }).join('');
    return `<div class="lane pick" role="button" tabindex="0" data-i="${i}" aria-label="Combinación de las ${c.sale}">${lineas}${barras}</div>`;
  }).join('');

  let aviso = '';
  if (estado.buscando) aviso = 'Buscando vuelos de ese día…';
  else {
    const r = resultadoActivo();
    if (!r) aviso = 'Pulsa «Buscar vuelos de ese día».';
    else if (!combos.length) aviso = r.mensaje || 'No hay combinaciones ese día.';
  }
  const vacio = aviso ? `<div class="chart-empty">${aviso}</div>` : '';
  return `<div class="chart">
    <div class="axis-fixed">
      <div class="corner"></div>
      <div class="axis">${ejes}</div>
    </div>
    <div class="chart-scroll">
      <div class="cols">
        <div class="heads">${heads}</div>
        <div class="plot">${lanes}${vacio}</div>
      </div>
    </div>
  </div>`;
}
function pantalla1() {
  const ida = estado.viaje === 'ida-vuelta';
  $('s1').innerHTML = `<div class="content">
    <div class="kicker">Solo consulta</div><h1>¿Volamos 🚀?</h1>
    <div class="seg trip">
      <button data-viaje="ida" class="${ida ? '' : 'on'}">Solo ida</button>
      <button data-viaje="ida-vuelta" class="${ida ? 'on' : ''}">Ida y vuelta</button></div>
    ${calendario()}
    <div class="seg dir">${pillsDireccion()}</div>
    <button class="buscar" data-buscar>Buscar vuelos de ese día</button>
    <div class="legend">${LEYENDA.map(([k, n]) => `<span><i class="sw ${k}"></i>${n}</span>`).join('')}</div>
    ${grafico()}
    </div>`;
}

/* ---------- Pantalla 2 ---------- */
function pantalla2() {
  const c = comboActual();
  if (!c) { ir(1); return; }
  const total = c.heliMin + c.espera + c.vueloMin;
  const pieza = (cls, d, html) => `<div class="piece ${cls}" style="height:${(d / Math.max(total, 1) * 100).toFixed(1)}%">${html}</div>`;
  const stack = c.sentido === 'ida'
    ? pieza('heli', c.heliMin, logo('heli'))
      + pieza(`wait${c.justo ? ' striped' : ''}`, c.espera, `<div class="waittxt">${c.espera} min</div>`)
      + pieza(c.vuelo, c.vueloMin, logo(c.vuelo))
    : pieza(c.vuelo, c.vueloMin, logo(c.vuelo))
      + pieza(`wait${c.justo ? ' striped' : ''}`, c.espera, `<div class="waittxt">${c.espera} min</div>`)
      + pieza('heli', c.heliMin, logo('heli'));
  const seg = (opts, sel, attr) => `<div class="seg">${opts.map((o, i) => `<button data-${attr}="${i}" class="${i === sel ? 'on' : ''}">${o}</button>`).join('')}</div>`;
  const sentidoTxt = c.sentido === 'ida' ? 'ida' : 'vuelta';
  const ciudad = c.sentido === 'ida' ? 'Madrid' : 'Ceuta';
  const fecha = fechaActiva();
  const info = c.sentido === 'ida'
    ? `<div class="line">Helity · ${plazasTexto(c.plazas)}</div>
       <div class="line">Espera ${c.espera} min en Málaga</div>
       <div class="line">${TRAMOS[c.vuelo].nombre} · ${CLASES[estado.clase].toLowerCase()}</div>`
    : `<div class="line">${TRAMOS[c.vuelo].nombre} · ${CLASES[estado.clase].toLowerCase()}</div>
       <div class="line">Espera ${c.espera} min en Málaga</div>
       <div class="line">Helity · ${plazasTexto(c.plazas)}</div>`;
  $('s2').innerHTML = `<div class="content">
    <button class="back" data-ir="1">‹ Volver a las combinaciones</button>
    <div class="kicker">Opción elegida · ${sentidoTxt} ${etiquetaFecha(fecha)}</div>
    <h1>${c.sale} → ${c.llega} ${ciudad}</h1>
    <div class="summary"><div class="stack">${stack}</div>
      <div class="info"><h2>${c.sentido === 'ida' ? 'Ida' : 'Vuelta'}</h2>
        ${info}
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
    ${estado.guardado ? '<div class="note">Opción guardada.</div>' : ''}</div>`;
}

/* ---------- Pantalla 3 ---------- */
function mensaje() {
  const c = comboActual();
  const q = DESTINATARIOS[estado.quien];
  if (!c) return '';
  const fecha = fechaActiva();
  const cuerpo = c.sentido === 'ida'
    ? [`Ida · ${etiquetaFecha(fecha)}`, `Ceuta ${c.helity.sale} · Helity`, `Málaga · espera ${c.espera} min`, `Madrid ${c.avion.llega} · ${TRAMOS[c.vuelo].nombre}`]
    : [`Vuelta · ${etiquetaFecha(fecha)}`, `Madrid ${c.avion.sale} · ${TRAMOS[c.vuelo].nombre}`, `Málaga · espera ${c.espera} min`, `Ceuta ${c.helity.llega} · Helity`];
  return [`Hola ${q.nombre},`, '', '¿Me pides este billete, por favor?', '',
    ...cuerpo, '',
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
    <div class="hint">Lo copias y lo pegas tú en ${q.canal}.</div></div>`;
  $('msg').textContent = mensaje();
}

/* ---------- Navegación y acciones ---------- */
const pintar = { 0: pantalla0, 1: pantalla1, 2: pantalla2, 3: pantalla3 };
function ir(n) {
  estado.pantalla = n;
  pintar[n]();
  [0, 1, 2, 3].forEach((i) => { $('s' + i).hidden = i !== n; });
  if (n !== 1) window.scrollTo(0, 0);
}
function copiar(texto) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto).catch(() => copiarViejo(texto));
  copiarViejo(texto);
}
function copiarViejo(texto) {
  const t = document.createElement('textarea');
  t.value = texto; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, texto.length);
  try { document.execCommand('copy'); } catch (e) { /* sin acceso al portapapeles */ }
  t.remove();
}
function guardarOpcion() {
  const c = comboActual();
  if (!c) return;
  const item = {
    sentido: c.sentido,
    fecha: fechaActiva(),
    sale: c.sale,
    llega: c.llega,
    plazas: c.plazas,
    espera: c.espera,
    vuelo: c.vuelo,
    clase: CLASES[estado.clase],
    condiciones: CONDICIONES[estado.cond],
  };
  let prev = [];
  try { prev = JSON.parse(localStorage.getItem('volamos-guardadas') || '[]'); } catch (e) { prev = []; }
  prev.push(item);
  localStorage.setItem('volamos-guardadas', JSON.stringify(prev));
  estado.guardado = true;
  ir(2);
}
let despegueEnCurso = false;
function mostrarDespegue(luego) {
  const capa = document.getElementById('despegue');
  const cohete = document.getElementById('cohete');
  if (!capa || !cohete) { luego(); return; }
  despegueEnCurso = true;
  capa.hidden = false;
  const src = 'animacion/cohete-despegue.svg';
  cohete.data = src + '?t=' + Date.now();
  window.setTimeout(() => {
    capa.hidden = true;
    despegueEnCurso = false;
    luego();
  }, 1100);
}
function elegirDestino(destino) {
  if (despegueEnCurso) return;
  estado.destino = destino;
  estado.tramo = destino === 'ceuta' ? 'vuelta' : 'ida';
  estado.guardado = false;
  mostrarDespegue(() => ir(1));
}
function cambiarViaje(viaje) {
  estado.viaje = viaje;
  if (viaje === 'ida') estado.tramo = estado.destino === 'ceuta' ? 'vuelta' : 'ida';
  ir(1);
}

document.addEventListener('click', (e) => {
  const el = (s) => e.target.closest(s);
  let x;
  if ((x = el('[data-destino]'))) { elegirDestino(x.dataset.destino); }
  else if ((x = el('.pick'))) { estado.combo = +x.dataset.i; estado.guardado = false; ir(2); }
  else if ((x = el('[data-fecha]'))) { elegirFecha(x.dataset.fecha); ir(1); }
  else if ((x = el('[data-mes]'))) { moverMes(+x.dataset.mes); ir(1); }
  else if ((x = el('[data-viaje]'))) { cambiarViaje(x.dataset.viaje); }
  else if ((x = el('[data-tramo]'))) { estado.tramo = x.dataset.tramo; ir(1); }
  else if (el('[data-buscar]')) { if (!estado.buscando) buscar(); }
  else if ((x = el('[data-ir]'))) ir(+x.dataset.ir);
  else if ((x = el('[data-clase]'))) { estado.clase = +x.dataset.clase; ir(2); }
  else if ((x = el('[data-cond]'))) { estado.cond = +x.dataset.cond; ir(2); }
  else if ((x = el('[data-quien]'))) { estado.quien = x.dataset.quien; ir(3); }
  else if (el('[data-guardar]')) guardarOpcion();
  else if (el('[data-copiar]')) copiar(mensaje());
});
document.addEventListener('keydown', (e) => {
  const x = e.target.closest && e.target.closest('.pick, [data-fecha], [data-mes], [data-destino], [data-tramo], [data-buscar], [data-guardar]');
  if (x && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); x.click(); }
});

ir(0);
