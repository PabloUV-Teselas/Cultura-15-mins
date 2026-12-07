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
    b.title = "Cambiar entre vista 2D y 3D";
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
  if (faltan) aviso("Cargando calles…");
  await Promise.all(ids.flatMap(id => [cargarRed(id), cargarEdif(id)]));
  if (miTurno !== turno) return;           // ya se pidió otro cálculo más reciente
  pintarEdificios();

  // 2. Cruce de salida
  const { nodo: n0, dist: acceso } = nodoMasCercano(p);
  if (n0 < 0 || acceso > 300) {
    aviso("Aquí no hay datos. La app cubre las provincias de València y Barcelona.");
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
    `${visitados.length.toLocaleString("es")} cruces recorridos en ${Math.round(performance.now() - t0)} ms`;

  if (!marcador) marcador = new maplibregl.Marker({ color: "#7a0d1c" }).setLngLat(p).addTo(mapa);
  else marcador.setLngLat(p);
}

function pintarLista(cerca) {
  document.getElementById("titulo").textContent =
    `${cerca.length} equipamientos a ${MINUTOS} minutos o menos`;
  const ul = document.getElementById("lista");
  ul.innerHTML = "";
  for (const f of cerca) {
    const p = f.properties;
    const li = document.createElement("li");
    const nombre = document.createElement("strong");
    nombre.textContent = p.nombre;
    const info = document.createElement("span");
    info.textContent = `${p.min} min · ${(p.tipo || "").toLowerCase()}`;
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
  sub.textContent = [(p.tipo || "").toLowerCase(), p.min != null && p.cerca ? `${p.min} min andando` : null]
    .filter(Boolean).join(" · ");
  const dir = document.createElement("span");
  dir.className = "dir";
  dir.textContent = [p.direccion, p.municipio].filter(Boolean).join(", ");

  const acciones = document.createElement("div");
  acciones.className = "acciones";
  const tel = p.telefono && limpiarTel(p.telefono);
  if (tel) acciones.append(boton("📞 Llamar", "tel:" + tel, "llamar"));
  if (p.web) acciones.append(boton("🌐 Web", limpiarWeb(p.web)));
  if (p.email) acciones.append(boton("✉️ Correo", "mailto:" + limpiarMail(p.email)));
  const ruta = esIOS
    ? `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;
  acciones.append(boton("🚶 Cómo llegar", ruta));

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

document.getElementById("btn-gps").onclick = () => {
  if (!navigator.geolocation) { aviso("Tu navegador no permite la ubicación."); return; }
  if (siguiendo) return;
  siguiendo = true;
  aviso("Buscando tu ubicación…");
  navigator.geolocation.watchPosition(
    pos => {
      const p = [pos.coords.longitude, pos.coords.latitude];
      if (primeraPosicion) { mapa.flyTo({ center: p, zoom: 16 }); primeraPosicion = false; }
      calcular(p);
    },
    err => { aviso("No se pudo obtener tu ubicación: " + err.message); siguiendo = false; },
    { enableHighAccuracy: true, maximumAge: 5000 }
  );
};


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
