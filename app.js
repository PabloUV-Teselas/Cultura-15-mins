// =============================================================================
// Cultura a 15 minutos · versión provincias (València y Barcelona)
// La app descarga solo las teselas de calles y edificios que rodean el punto
// elegido, monta con ellas la red peatonal y calcula los minutos con Dijkstra.
// =============================================================================

// ===== CONFIGURACIÓN =========================================================
let VEL_MS  = 1.4;   // velocidad en metros por segundo
let MINUTOS = 15;    // tiempo elegido

const CIUDADES = {
  valencia:  [-0.3755, 39.4747],   // Plaza de la Reina
  barcelona: [ 2.1771, 41.3826]    // Plaça de Sant Jaume
};
const VACIO = { type: "FeatureCollection", features: [] };

// Rejilla de teselas (la misma fórmula que el script 07_exportar_app.R)
const TAM_LON = 0.03, TAM_LAT = 0.0225;
const CELDA   = 0.0005;            // rejilla interna para buscar el cruce más cercano
const ALTO_PLANTA = 3, HUECO = 0.5;

const metrosPorMinuto = () => VEL_MS * 60;
const limite          = () => metrosPorMinuto() * MINUTOS;

const RAMPA = ["interpolate", ["linear"], ["get", "f"],
               0, "#7a0d1c", 0.27, "#b8312b", 0.53, "#e0642a", 0.8, "#eea04a", 1, "#f4c97a"];

// Datos y red en memoria
let equipamientos = VACIO;
let indiceRed = new Set(), indiceEdif = new Set();
const tilesRed = new Set(), tilesEdif = new Map();
const nodos = [], vecinos = [], claveNodo = new Map(), rejilla = new Map();

let marcador = null, siguiendo = false, primeraPosicion = true;
let origenEsGPS = false;           // el cálculo parte de tu ubicación o de un toque en el mapa
let ultimoOrigen = CIUDADES.valencia, turno = 0;


// ===== MAPA ==================================================================
const mapa = new maplibregl.Map({
  container: "mapa",
  style: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  center: CIUDADES.valencia, zoom: 16, pitch: 55, bearing: -20
});
mapa.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");

// Botón 2D / 3D: el texto indica a qué vista cambias al pulsarlo
class Control3D {
  onAdd(map) {
    const div = document.createElement("div");
    div.className = "maplibregl-ctrl maplibregl-ctrl-group";
    const b = document.createElement("button");
    b.type = "button";
    b.title = t("vista");
    b.dataset.i18nTitle = "vista";
    b.style.fontWeight = "700";
    b.style.fontSize = "12px";
    const etiqueta = () => { b.textContent = map.getPitch() > 10 ? "2D" : "3D"; };
    b.onclick = () => {
      if (map.getPitch() > 10) map.easeTo({ pitch: 0, bearing: 0, duration: 600 });
      else map.easeTo({ pitch: 55, bearing: -20, duration: 600 });
    };
    map.on("pitchend", etiqueta);
    etiqueta();
    div.append(b);
    this.div = div;
    return div;
  }
  onRemove() { this.div.remove(); }
}
mapa.addControl(new Control3D(), "top-right");


// ===== UTILIDADES ============================================================
function aviso(texto) { document.getElementById("aviso").textContent = texto || ""; }

function distM(a, b) {
  const rad = Math.PI / 180;
  const x = (b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad);
  const y = (b[1] - a[1]) * rad;
  return 6371000 * Math.sqrt(x * x + y * y);
}

const celda = (lon, lat) => Math.floor(lon / CELDA) + "," + Math.floor(lat / CELDA);

// Devuelve el número de un cruce a partir de sus coordenadas enteras.
// Si es nuevo, lo crea. Dos tramos que comparten coordenadas comparten cruce.
function nodo(x, y) {
  const k = x + "," + y;
  let i = claveNodo.get(k);
  if (i === undefined) {
    i = nodos.length;
    claveNodo.set(k, i);
    const p = [x / 1e6, y / 1e6];
    nodos.push(p);
    vecinos.push([]);
    const c = celda(p[0], p[1]);
    let l = rejilla.get(c);
    if (!l) { l = []; rejilla.set(c, l); }
    l.push(i);
  }
  return i;
}

// Cruce más cercano a un punto, buscando en anillos de la rejilla interna
function nodoMasCercano(p) {
  const cx = Math.floor(p[0] / CELDA), cy = Math.floor(p[1] / CELDA);
  let mejor = -1, dMin = Infinity;
  for (let r = 0; r <= 6; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const l = rejilla.get((cx + dx) + "," + (cy + dy));
        if (!l) continue;
        for (const i of l) {
          const d = distM(p, nodos[i]);
          if (d < dMin) { dMin = d; mejor = i; }
        }
      }
    }
    if (mejor >= 0 && dMin <= r * 40) break;
  }
  return { nodo: mejor, dist: dMin };
}

// Teselas que cubren un círculo de radio R metros alrededor de p
function tilesAlrededor(p, R) {
  const dlon = R / (111320 * Math.cos(p[1] * Math.PI / 180)), dlat = R / 110540;
  const ids = [];
  const x0 = Math.floor((p[0] - dlon + 10) / TAM_LON), x1 = Math.floor((p[0] + dlon + 10) / TAM_LON);
  const y0 = Math.floor((p[1] - dlat - 35) / TAM_LAT), y1 = Math.floor((p[1] + dlat - 35) / TAM_LAT);
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) ids.push(x + "_" + y);
  return ids;
}

async function cargarRed(id) {
  if (tilesRed.has(id) || !indiceRed.has(id)) return;
  tilesRed.add(id);
  const r = await fetch(`data/red/${id}.json`).then(x => x.json());
  for (const [x1, y1, x2, y2, d10] of r.e) {
    const i = nodo(x1, y1), j = nodo(x2, y2), d = d10 / 10;
    vecinos[i].push([j, d]);
    vecinos[j].push([i, d]);
  }
}

async function cargarEdif(id) {
  if (tilesEdif.has(id) || !indiceEdif.has(id)) return;
  tilesEdif.set(id, []);
  const g = await fetch(`data/edif/${id}.geojson`).then(x => x.json());
  tilesEdif.set(id, g.features);
}


// ===== DIJKSTRA ==============================================================
function meter(h, x) {
  h.push(x);
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) break;
    [h[p], h[i]] = [h[i], h[p]]; i = p;
  }
}
function sacarMin(h) {
  const top = h[0], ultimo = h.pop();
  if (h.length) {
    h[0] = ultimo;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i;
      if (l < h.length && h[l][0] < h[m][0]) m = l;
      if (r < h.length && h[r][0] < h[m][0]) m = r;
      if (m === i) break;
      [h[m], h[i]] = [h[i], h[m]]; i = m;
    }
  }
  return top;
}
function dijkstra(origen, lim) {
  const dist = new Float64Array(nodos.length).fill(Infinity);
  dist[origen] = 0;
  const cola = [[0, origen]], visitados = [];
  while (cola.length) {
    const [d, u] = sacarMin(cola);
    if (d > dist[u]) continue;
    visitados.push(u);
    for (const [v, w] of vecinos[u]) {
      const nd = d + w;
      if (nd < dist[v] && nd <= lim) { dist[v] = nd; meter(cola, [nd, v]); }
    }
  }
  return { dist, visitados };
}


// ===== EDIFICIOS POR PLANTAS =================================================
function pintarEdificios() {
  const rebanadas = [];
  for (const feats of tilesEdif.values()) {
    for (const f of feats) {
      const n = f.properties.plantas || 1;
      const niv = f.properties.niveles;
      const set = niv && niv !== "todo" ? new Set(niv.split(",").map(Number)) : null;
      for (let k = 0; k < n; k++) {
        const cultural = niv === "todo" || (set && set.has(k));
        rebanadas.push({
          type: "Feature",
          geometry: f.geometry,
          properties: {
            nombres: f.properties.nombres,
            cultural: cultural ? "si" : "no",
            base_m: k * ALTO_PLANTA,
            altura_m: k * ALTO_PLANTA + ALTO_PLANTA - HUECO
          }
        });
      }
    }
  }
  mapa.getSource("rebanadas").setData({ type: "FeatureCollection", features: rebanadas });
}


// ===== CÁLCULO ===============================================================
async function calcular(p) {
  const miTurno = ++turno;
  ultimoOrigen = p;
  const lim = limite();

  // 1. Descargar las teselas que hagan falta alrededor del punto
  const ids = tilesAlrededor(p, lim + 300);
  const faltan = ids.some(id => (indiceRed.has(id) && !tilesRed.has(id)) ||
                                (indiceEdif.has(id) && !tilesEdif.has(id)));
  if (faltan) aviso(t("cargandoCalles"));
  await Promise.all(ids.flatMap(id => [cargarRed(id), cargarEdif(id)]));
  if (miTurno !== turno) return;           // ya se pidió otro cálculo más reciente
  pintarEdificios();

  // 2. Cruce de salida
  const { nodo: n0, dist: acceso } = nodoMasCercano(p);
  if (n0 < 0 || acceso > 300) {
    aviso(t("sinDatos"));
    return;
  }
  aviso(null);

  // 3. Distancias andando
  const t0 = performance.now();
  const { dist, visitados } = dijkstra(n0, lim);

  // 4. Calles alcanzadas, coloreadas por la proporción del tiempo elegido
  const lineas = [];
  for (const u of visitados) {
    for (const [v] of vecinos[u]) {
      if (u < v && dist[v] <= lim) {
        const metros = acceso + (dist[u] + dist[v]) / 2;
        lineas.push({
          type: "Feature",
          properties: { f: Math.min(metros / lim, 1) },
          geometry: { type: "LineString", coordinates: [nodos[u], nodos[v]] }
        });
      }
    }
  }
  mapa.getSource("isocrona").setData({ type: "FeatureCollection", features: lineas });

  // 5. Equipamientos alcanzables
  const cerca = [];
  for (const f of equipamientos.features) {
    f.properties.cerca = false;
    const c = f.geometry.coordinates;
    if (distM(p, c) > lim + 300) continue;
    const { nodo: ne, dist: dEq } = nodoMasCercano(c);
    if (ne < 0) continue;
    const min = (acceso + dist[ne] + dEq) / metrosPorMinuto();
    if (isFinite(min) && min <= MINUTOS) {
      f.properties.min = Math.round(min);
      f.properties.cerca = true;
      cerca.push(f);
    }
  }
  mapa.getSource("equip").setData(equipamientos);
  cerca.sort((a, b) => a.properties.min - b.properties.min);
  pintarLista(cerca);

  document.getElementById("stats").textContent =
    t("stats", { n: visitados.length.toLocaleString(IDIOMA === "en" ? "en" : "es"), ms: Math.round(performance.now() - t0) });

  if (!marcador) marcador = new maplibregl.Marker({ color: "#7a0d1c" }).setLngLat(p).addTo(mapa);
  else marcador.setLngLat(p);
  marcador.getElement().style.display = origenEsGPS ? "none" : "";   // con GPS manda el avatar
}

function pintarLista(cerca) {
  document.getElementById("titulo").textContent =
    t("titulo", { n: cerca.length, m: MINUTOS });
  const ul = document.getElementById("lista");
  ul.innerHTML = "";
  for (const f of cerca) {
    const p = f.properties;
    const li = document.createElement("li");
    const nombre = document.createElement("strong");
    nombre.textContent = p.nombre;
    const info = document.createElement("span");
    info.textContent = `${p.min} min · ${tipoTraducido(p.tipo)}`;
    li.append(nombre, info);
    li.onclick = () => {
      plegarLista(true);
      mapa.flyTo({ center: f.geometry.coordinates, zoom: 18, pitch: 60 });
      abrirFicha([f], f.geometry.coordinates);
    };
    ul.append(li);
  }
}


// ===== PANEL DE CONTROL ======================================================
const sliderT = document.getElementById("t");
const sliderV = document.getElementById("v");
const perfiles = document.querySelectorAll(".perfiles button");
const ciudades = document.querySelectorAll(".ciudades button");

function actualizarEtiquetas() {
  document.getElementById("t-titulo").textContent = MINUTOS;
  document.getElementById("t-val").textContent = `${MINUTOS} min`;
  document.getElementById("v-val").textContent =
    `${VEL_MS.toFixed(1)} m/s (${(VEL_MS * 3.6).toFixed(1)} km/h)`;
  document.getElementById("l-mid").textContent = `${MINUTOS / 2} min`;
  document.getElementById("l-max").textContent = `${MINUTOS} min`;
  perfiles.forEach(b => b.classList.toggle("activo", Number(b.dataset.v) === VEL_MS));
}
function recalcular() { actualizarEtiquetas(); calcular(ultimoOrigen); }

sliderT.oninput = () => { MINUTOS = Number(sliderT.value); recalcular(); };
sliderV.oninput = () => { VEL_MS  = Number(sliderV.value); recalcular(); };
perfiles.forEach(b => b.onclick = () => {
  VEL_MS = Number(b.dataset.v); sliderV.value = VEL_MS; recalcular();
});
ciudades.forEach(b => b.onclick = () => {
  ciudades.forEach(x => x.classList.toggle("activo", x === b));
  const c = CIUDADES[b.dataset.ciudad];
  origenEsGPS = false;
  mapa.flyTo({ center: c, zoom: 16, pitch: 55 });
  calcular(c);
});
document.getElementById("plegar").onclick = () => {
  const panel = document.getElementById("controles");
  panel.classList.toggle("plegado");
  document.getElementById("plegar").textContent = panel.classList.contains("plegado") ? "+" : "–";
};


// ===== CARGA INICIAL Y CAPAS =================================================
mapa.on("load", async () => {
  const [ir, ie, eq] = await Promise.all([
    fetch("data/red/indice.json").then(x => x.json()),
    fetch("data/edif/indice.json").then(x => x.json()),
    fetch("data/equipamientos.geojson").then(x => x.json())
  ]);
  indiceRed = new Set(ir);
  indiceEdif = new Set(ie);
  equipamientos = eq;

  mapa.addSource("isocrona", { type: "geojson", data: VACIO });
  mapa.addLayer({
    id: "isocrona-halo", type: "line", source: "isocrona",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": RAMPA,
      "line-width": ["interpolate", ["linear"], ["zoom"], 12, 3, 17, 14, 19, 26],
      "line-blur":  ["interpolate", ["linear"], ["zoom"], 12, 2, 19, 10],
      "line-opacity": 0.35
    }
  });
  mapa.addLayer({
    id: "isocrona", type: "line", source: "isocrona",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": RAMPA,
      "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1, 17, 4, 19, 8],
      "line-opacity": 0.95
    }
  });

  mapa.addSource("rebanadas", { type: "geojson", data: VACIO });
  mapa.addLayer({
    id: "rebanadas", type: "fill-extrusion", source: "rebanadas",
    paint: {
      "fill-extrusion-color": ["match", ["get", "cultural"], "si", "#d6297a", "#f6f2ea"],
      "fill-extrusion-base": ["get", "base_m"],
      "fill-extrusion-height": ["get", "altura_m"],
      "fill-extrusion-opacity": 0.95
    }
  });

  mapa.addSource("equip", { type: "geojson", data: equipamientos });
  mapa.addLayer({
    id: "equip", type: "circle", source: "equip",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 5],
      "circle-color": ["case", ["==", ["get", "cerca"], true], "#d6297a", "#999999"],
      "circle-stroke-color": "#ffffff", "circle-stroke-width": 1
    }
  });

  actualizarEtiquetas();
  calcular(CIUDADES.valencia);
});


// ===== INTERACCIÓN ===========================================================
mapa.on("click", e => {
  const f = mapa.queryRenderedFeatures(e.point, { layers: ["rebanadas", "equip"] })[0];
  if (f) {
    const lista = f.layer.id === "equip"
      ? equipamientos.features.filter(g => g.properties.id === f.properties.id)
      : equipPorNombres(f.properties.nombres, [e.lngLat.lng, e.lngLat.lat]);
    if (lista.length) abrirFicha(lista, [e.lngLat.lng, e.lngLat.lat]);
    else new maplibregl.Popup().setLngLat(e.lngLat).setText(f.properties.nombres || "").addTo(mapa);
  } else {
    origenEsGPS = false;
    calcular([e.lngLat.lng, e.lngLat.lat]);
  }
});

// ===== FICHA DEL EQUIPAMIENTO: web, llamar, correo y cómo llegar =============
let popupFicha = null;
const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
              (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// Los equipamientos de un edificio, buscados por nombre cerca del punto tocado
function equipPorNombres(nombres, p) {
  const lista = (nombres || "").split(" · ");
  return equipamientos.features.filter(g =>
    lista.includes(g.properties.nombre) && distM(p, g.geometry.coordinates) < 200);
}

// Arreglos de los datos de origen
function limpiarTel(t) {
  const m = String(t).match(/\+?[\d\s.]{9,}/);           // primer número si hay varios
  return m ? m[0].replace(/[\s.]/g, "") : null;
}
function limpiarWeb(w) {
  w = String(w).trim().split(/\s+/)[0].replace(/València/g, "valencia");
  return /^https?:\/\//i.test(w) ? w : "https://" + w;
}
const limpiarMail = m => String(m).trim().split(/[\s;,]+/)[0].replace(/València/g, "valencia");

function boton(texto, href, clase) {
  const a = document.createElement("a");
  a.textContent = texto; a.href = href; a.className = "accion " + (clase || "");
  if (href.startsWith("http")) { a.target = "_blank"; a.rel = "noopener"; }
  return a;
}

function bloqueFicha(f) {
  const p = f.properties;
  const [lon, lat] = f.geometry.coordinates;
  const div = document.createElement("div");
  div.className = "ficha";

  const h = document.createElement("strong");
  h.textContent = p.nombre;
  const sub = document.createElement("span");
  sub.className = "sub";
  sub.textContent = [tipoTraducido(p.tipo), p.min != null && p.cerca ? t("andando", { m: p.min }) : null]
    .filter(Boolean).join(" · ");
  const dir = document.createElement("span");
  dir.className = "dir";
  dir.textContent = [p.direccion, p.municipio].filter(Boolean).join(", ");

  const acciones = document.createElement("div");
  acciones.className = "acciones";
  const tel = p.telefono && limpiarTel(p.telefono);
  if (tel) acciones.append(boton(t("llamar"), "tel:" + tel, "llamar"));
  if (p.web) acciones.append(boton(t("web"), limpiarWeb(p.web)));
  if (p.email) acciones.append(boton(t("correo"), "mailto:" + limpiarMail(p.email)));
  const ruta = esIOS
    ? `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;
  acciones.append(boton(t("llegar"), ruta));

  div.append(h, sub, dir, acciones);
  return div;
}

function abrirFicha(lista, lngLat) {
  if (popupFicha) popupFicha.remove();
  const cont = document.createElement("div");
  lista.forEach(f => cont.append(bloqueFicha(f)));
  popupFicha = new maplibregl.Popup({ maxWidth: "300px", offset: 12, className: "popup-ficha" })
    .setLngLat(lngLat).setDOMContent(cont).addTo(mapa);
}

// ===== TU UBICACIÓN: avatar, brújula y botón para volver ======================
let yo = null, conoYo = null, posYo = null;
let tieneBrujula = false, rumboSuave = null;

document.getElementById("btn-gps").onclick = () => {
  if (!navigator.geolocation) { aviso(t("sinGeo")); return; }
  activarBrujula();                       // el iPhone solo pide permiso dentro de un toque
  iniciarUbicacion(false);
};

function iniciarUbicacion(automatico) {
  if (posYo) {                            // ya te tenemos: volver a donde estás
    origenEsGPS = true;
    mapa.flyTo({ center: posYo, zoom: Math.max(mapa.getZoom(), 16) });
    calcular(posYo);
  }
  if (siguiendo || !navigator.geolocation) return;
  siguiendo = true;
  if (!automatico) aviso(t("buscando"));
  navigator.geolocation.watchPosition(
    pos => {
      const p = [pos.coords.longitude, pos.coords.latitude];
      const antes = posYo;
      posYo = p;
      ponerYo(p);
      // Sin brújula (por ejemplo en ordenador), el rumbo sale del propio movimiento
      const h = pos.coords.heading;
      if (!tieneBrujula && h != null && !isNaN(h) && (pos.coords.speed || 0) > 0.5) girarCono(h);
      if (primeraPosicion) {
        primeraPosicion = false;
        origenEsGPS = true;
        mapa.flyTo({ center: p, zoom: 16 });
        calcular(p);
      } else if (origenEsGPS && (!antes || distM(antes, p) > 15)) {
        calcular(p);                      // solo recalcula si te has movido algo
      }
    },
    err => {
      siguiendo = false;
      if (automatico) aviso(null);        // al entrar, si no hay permiso, se queda en València sin molestar
      else aviso(t("errorGeo") + err.message);
    },
    { enableHighAccuracy: true, maximumAge: 5000 }
  );
}

// Al entrar: buscar tu ubicación sin pulsar nada
mapa.once("idle", () => iniciarUbicacion(true));
// La brújula necesita un toque: se activa con el primero que hagas en la pantalla
document.addEventListener("click", () => activarBrujula(), { once: true });

// El botón de ubicación se coloca siempre justo encima de la lista, mida lo que mida
const panelEl = document.getElementById("panel"), gpsEl = document.getElementById("btn-gps");
function colocarGPS() { gpsEl.style.bottom = (panelEl.getBoundingClientRect().height + 16) + "px"; }
if (window.ResizeObserver) new ResizeObserver(colocarGPS).observe(panelEl);
window.addEventListener("resize", colocarGPS);
colocarGPS();

function ponerYo(p) {
  if (!yo) {
    const cono = document.createElement("div");
    cono.className = "cono-yo";
    cono.style.visibility = "hidden";
    cono.innerHTML = `<svg viewBox="0 0 120 120" width="120" height="120">
      <defs><radialGradient id="gcono" cx="60" cy="60" r="59" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#7a0d1c" stop-opacity=".55"/>
        <stop offset="1" stop-color="#7a0d1c" stop-opacity="0"/></radialGradient></defs>
      <path d="M60 60 L32 8 A59 59 0 0 1 88 8 Z" fill="url(#gcono)"/></svg>`;
    conoYo = new maplibregl.Marker({ element: cono, rotationAlignment: "map", pitchAlignment: "map" })
      .setLngLat(p).addTo(mapa);

    const el = document.createElement("div");
    el.className = "avatar-yo";
    el.title = t("tocaAvatar");
    el.dataset.i18nTitle = "tocaAvatar";
    el.addEventListener("click", ev => { ev.stopPropagation(); abrirEditor(); });
    yo = new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat(p).addTo(mapa);
    pintarAvatar();
  }
  yo.setLngLat(p);
  conoYo.setLngLat(p);
}

// El cono gira con el norte del mapa, así que al rotar el mapa sigue apuntando bien
function girarCono(h) {
  if (!conoYo) return;
  if (rumboSuave == null) rumboSuave = h;
  else {
    const d = ((h - rumboSuave + 540) % 360) - 180;   // camino más corto entre ángulos
    rumboSuave = (rumboSuave + d * 0.3 + 360) % 360;  // suavizado para que no tiemble
  }
  conoYo.getElement().style.visibility = "visible";
  conoYo.setRotation(rumboSuave);
}

function activarBrujula() {
  if (activarBrujula.hecho || typeof DeviceOrientationEvent === "undefined") return;
  activarBrujula.hecho = true;
  const escuchar = () => {
    const tipo = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.addEventListener(tipo, e => {
      let h = e.webkitCompassHeading;                       // iPhone
      if (h == null && e.absolute && e.alpha != null) h = 360 - e.alpha;   // Android
      if (h == null || isNaN(h)) return;
      tieneBrujula = true;
      girarCono(h + ((screen.orientation && screen.orientation.angle) || 0));
    });
  };
  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    DeviceOrientationEvent.requestPermission()
      .then(r => { if (r === "granted") escuchar(); }).catch(() => {});
  } else escuchar();
}


// ===== AVATAR PERSONALIZABLE (pixel art propio) ==============================
const OPC = {
  piel:     ["#f6d2b8", "#e0a982", "#b5774f", "#7a4a2e"],
  peinado:  ["corto", "largo", "moño", "rapado", "gorra"],
  pelo:     ["#2b1d14", "#6b3e1f", "#c98b3c", "#e8d27a", "#b8312b", "#8a8a8a"],
  camiseta: ["#b8312b", "#d6297a", "#2f6db5", "#3c8d4f", "#eea04a", "#333333", "#f2f2f2"],
  pantalon: ["#2a3d66", "#3b3b3b", "#7a5c3a", "#5a6e3a", "#d9d2c3"]
};
let avatar = { piel: 0, peinado: "corto", pelo: 0, camiseta: 0, pantalon: 0 };
try { const g = JSON.parse(localStorage.getItem("avatar")); if (g) avatar = { ...avatar, ...g }; } catch (e) {}
const guardarAvatar = () => { try { localStorage.setItem("avatar", JSON.stringify(avatar)); } catch (e) {} };

// Cuerpo base en una rejilla de 12 x 16. H pelo, S piel, E ojos, M boca,
// T camiseta, P pantalón, Z zapatos, G gorra
const BASE = [
  "............",
  "....HHHH....",
  "...HHHHHH...",
  "..HHHHHHHH..",
  "..HSSSSSSH..",
  "..SSESSESS..",
  "..SSSSSSSS..",
  "...SSMMSS...",
  "...TTTTTT...",
  "..TTTTTTTT..",
  ".STTTTTTTTS.",
  ".STTTTTTTTS.",
  ".S.PPPPPP.S.",
  "...PP..PP...",
  "...PP..PP...",
  "..ZZZ..ZZZ.."
];

function rejillaAvatar(a) {
  const g = BASE.map(f => f.split(""));
  const pon = (y, fila) => { g[y] = fila.split(""); };
  if (a.peinado === "moño") pon(0, ".....HH.....");
  if (a.peinado === "rapado") { pon(1, "............"); pon(2, "...HHHHHH..."); pon(4, "..SSSSSSSS.."); }
  if (a.peinado === "gorra") { pon(1, "....GGGG...."); pon(2, "...GGGGGG..."); pon(3, "..GGGGGGGGGG"); }
  if (a.peinado === "largo") {
    for (let y = 4; y <= 9; y++) for (const x of [1, 10]) if (g[y][x] === ".") g[y][x] = "H";
    for (let y = 6; y <= 8; y++) for (const x of [2, 9]) if (g[y][x] === ".") g[y][x] = "H";
  }
  return g;
}

function oscurecer(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * k));
  return "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
}

function avatarSVG(a, s) {
  const g = rejillaAvatar(a), H = g.length, W = g[0].length;
  const piel = OPC.piel[a.piel];
  const color = { H: OPC.pelo[a.pelo], S: piel, E: "#1d1d1d", M: oscurecer(piel, 0.7),
                  T: OPC.camiseta[a.camiseta], P: OPC.pantalon[a.pantalon], Z: "#2a2a2a",
                  G: oscurecer(OPC.camiseta[a.camiseta], 0.8) };
  const lleno = (x, y) => y >= 0 && y < H && x >= 0 && x < W && g[y][x] !== ".";
  let r = "";
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    let c = null;
    if (lleno(x, y)) c = color[g[y][x]];
    else if (lleno(x - 1, y) || lleno(x + 1, y) || lleno(x, y - 1) || lleno(x, y + 1)) c = "#2b1a1a";
    if (c) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${W + 2} ${H + 3}"
    width="${(W + 2) * s}" height="${(H + 3) * s}">
    <ellipse cx="${W / 2}" cy="${H + 1}" rx="5" ry="1.1" fill="rgba(0,0,0,.25)"/>
    <g shape-rendering="crispEdges">${r}</g></svg>`;
}

function pintarAvatar() {
  if (yo) yo.getElement().innerHTML = avatarSVG(avatar, 2.6);
}

function abrirEditor() {
  let m = document.getElementById("editor");
  if (!m) {
    m = document.createElement("div");
    m.id = "editor";
    m.addEventListener("click", e => { if (e.target === m) m.classList.remove("abierto"); });
    document.body.append(m);
  }
  const dibujar = () => {
    m.innerHTML = "";
    const caja = document.createElement("div");
    caja.className = "editor-caja";
    const h = document.createElement("h3");
    h.textContent = t("tuAvatar");
    const vista = document.createElement("div");
    vista.className = "editor-vista";
    vista.innerHTML = avatarSVG(avatar, 8);
    caja.append(h, vista);

    for (const k of Object.keys(OPC)) {
      const fila = document.createElement("div");
      fila.className = "editor-fila";
      const etq = document.createElement("b");
      etq.textContent = t(k);
      const muestras = document.createElement("div");
      muestras.className = "muestras";
      OPC[k].forEach((v, i) => {
        const b = document.createElement("button");
        const valor = k === "peinado" ? v : i;
        if (k === "peinado") {
          b.className = "peinado";
          b.innerHTML = avatarSVG({ ...avatar, peinado: v }, 2.2);
          b.title = t(v);
        } else {
          b.className = "muestra";
          b.style.background = v;
        }
        if (avatar[k] === valor) b.classList.add("activo");
        b.onclick = () => { avatar[k] = valor; guardarAvatar(); pintarAvatar(); dibujar(); };
        muestras.append(b);
      });
      fila.append(etq, muestras);
      caja.append(fila);
    }

    const botones = document.createElement("div");
    botones.className = "editor-botones";
    const azar = document.createElement("button");
    azar.textContent = t("aleatorio");
    azar.onclick = () => {
      for (const k of Object.keys(OPC)) {
        const i = Math.floor(Math.random() * OPC[k].length);
        avatar[k] = k === "peinado" ? OPC[k][i] : i;
      }
      guardarAvatar(); pintarAvatar(); dibujar();
    };
    const listo = document.createElement("button");
    listo.textContent = t("listo");
    listo.className = "principal";
    listo.onclick = () => m.classList.remove("abierto");
    botones.append(azar, listo);
    caja.append(botones);
    m.append(caja);
  };
  dibujar();
  m.classList.add("abierto");
}
document.getElementById("btn-avatar").onclick = abrirEditor;


// ===== AJUSTES PARA MÓVIL ====================================================
// Lista inferior plegable: se abre y se cierra tocando el título o el asa.
function plegarLista(plegar) {
  const panel = document.getElementById("panel");
  panel.classList.toggle("plegado", plegar);
  document.body.classList.toggle("lista-abierta", !plegar);
}
const alternarLista = () => plegarLista(!document.getElementById("panel").classList.contains("plegado"));
document.getElementById("titulo").onclick = alternarLista;
document.getElementById("asa").onclick = alternarLista;

// En pantallas estrechas, el panel de control empieza plegado
if (window.innerWidth < 600) {
  document.getElementById("controles").classList.add("plegado");
  document.getElementById("plegar").textContent = "+";
}


// ===== MODO APP ==============================================================
// Registra el service worker (sw.js), que guarda la app en el móvil.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}


// ===== IDIOMA ================================================================
function cambiarIdioma(id) {
  IDIOMA = id;
  try { localStorage.setItem("idioma", id); } catch (e) {}
  traducirPagina();
  if (popupFicha) popupFicha.remove();
  const ed = document.getElementById("editor");
  if (ed && ed.classList.contains("abierto")) abrirEditor();
  if (document.getElementById("lista").children.length) recalcular();
  else document.getElementById("titulo").textContent = t("tocaMapa");
}
document.querySelectorAll(".idiomas button").forEach(b => b.onclick = () => cambiarIdioma(b.dataset.idioma));
traducirPagina();
document.getElementById("titulo").textContent = t("tocaMapa");
if (document.getElementById("aviso").textContent) aviso(t("cargandoDatos"));
