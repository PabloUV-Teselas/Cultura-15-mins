// =============================================================================
// Traducciones: castellano (es), català (ca), valencià (va) e inglés (en)
// =============================================================================
const TEXTOS = {
  es: {
    h1a: "Cultura a ", h1b: " minutos", plegar: "Plegar",
    cargandoDatos: "Cargando datos…", cargandoCalles: "Cargando calles…",
    sinDatos: "Aquí no hay datos. La app cubre las provincias de València y Barcelona.",
    media: "Media", infantil: "Infantil", mayor: "Persona mayor", carga: "Con carga", rapido: "Rápido",
    tiempo: "Tiempo", velocidad: "Velocidad",
    stats: "{n} cruces recorridos en {ms} ms",
    miAvatar: "🧍 Mi avatar", usarUbicacion: "Usar mi ubicación",
    tocaMapa: "Toca el mapa o activa tu ubicación",
    titulo: "{n} equipamientos a {m} minutos o menos",
    andando: "{m} min andando",
    llamar: "📞 Llamar", web: "🌐 Web", correo: "✉️ Correo", llegar: "🚶 Cómo llegar",
    sinGeo: "Tu navegador no permite la ubicación.",
    buscando: "Buscando tu ubicación…",
    errorGeo: "No se pudo obtener tu ubicación: ",
    vista: "Cambiar entre vista 2D y 3D",
    tocaAvatar: "Toca para cambiar tu avatar",
    tuAvatar: "Tu avatar", aleatorio: "🎲 Aleatorio", listo: "Listo",
    piel: "Piel", peinado: "Peinado", pelo: "Pelo", camiseta: "Camiseta", pantalon: "Pantalón",
    corto: "Corto", largo: "Largo", "moño": "Moño", rapado: "Rapado", gorra: "Gorra"
  },
  ca: {
    h1a: "Cultura a ", h1b: " minuts", plegar: "Plegar",
    cargandoDatos: "Carregant dades…", cargandoCalles: "Carregant carrers…",
    sinDatos: "Aquí no hi ha dades. L'app cobreix les províncies de València i Barcelona.",
    media: "Mitjana", infantil: "Infantil", mayor: "Gent gran", carga: "Amb càrrega", rapido: "Ràpid",
    tiempo: "Temps", velocidad: "Velocitat",
    stats: "{n} cruïlles recorregudes en {ms} ms",
    miAvatar: "🧍 El meu avatar", usarUbicacion: "Fes servir la meva ubicació",
    tocaMapa: "Toca el mapa o activa la teva ubicació",
    titulo: "{n} equipaments a {m} minuts o menys",
    andando: "{m} min a peu",
    llamar: "📞 Trucar", web: "🌐 Web", correo: "✉️ Correu", llegar: "🚶 Com arribar-hi",
    sinGeo: "El teu navegador no permet la ubicació.",
    buscando: "Buscant la teva ubicació…",
    errorGeo: "No s'ha pogut obtenir la teva ubicació: ",
    vista: "Canviar entre vista 2D i 3D",
    tocaAvatar: "Toca per canviar el teu avatar",
    tuAvatar: "El teu avatar", aleatorio: "🎲 Aleatori", listo: "Fet",
    piel: "Pell", peinado: "Pentinat", pelo: "Cabell", camiseta: "Samarreta", pantalon: "Pantalons",
    corto: "Curt", largo: "Llarg", "moño": "Monyo", rapado: "Rapat", gorra: "Gorra"
  },
  va: {
    h1a: "Cultura a ", h1b: " minuts", plegar: "Plegar",
    cargandoDatos: "Carregant dades…", cargandoCalles: "Carregant carrers…",
    sinDatos: "Ací no hi ha dades. L'app cobrix les províncies de València i Barcelona.",
    media: "Mitjana", infantil: "Infantil", mayor: "Persona major", carga: "Amb càrrega", rapido: "Ràpid",
    tiempo: "Temps", velocidad: "Velocitat",
    stats: "{n} encreuaments recorreguts en {ms} ms",
    miAvatar: "🧍 El meu avatar", usarUbicacion: "Utilitza la meua ubicació",
    tocaMapa: "Toca el mapa o activa la teua ubicació",
    titulo: "{n} equipaments a {m} minuts o menys",
    andando: "{m} min a peu",
    llamar: "📞 Telefonar", web: "🌐 Web", correo: "✉️ Correu", llegar: "🚶 Com arribar-hi",
    sinGeo: "El teu navegador no permet la ubicació.",
    buscando: "Buscant la teua ubicació…",
    errorGeo: "No s'ha pogut obtindre la teua ubicació: ",
    vista: "Canviar entre vista 2D i 3D",
    tocaAvatar: "Toca per a canviar el teu avatar",
    tuAvatar: "El teu avatar", aleatorio: "🎲 Aleatori", listo: "Fet",
    piel: "Pell", peinado: "Pentinat", pelo: "Cabell", camiseta: "Camiseta", pantalon: "Pantalons",
    corto: "Curt", largo: "Llarg", "moño": "Monyo", rapado: "Rapat", gorra: "Gorra"
  },
  en: {
    h1a: "Culture in ", h1b: " minutes", plegar: "Collapse",
    cargandoDatos: "Loading data…", cargandoCalles: "Loading streets…",
    sinDatos: "No data here. The app covers the provinces of València and Barcelona.",
    media: "Average", infantil: "Child", mayor: "Older adult", carga: "Carrying load", rapido: "Fast",
    tiempo: "Time", velocidad: "Speed",
    stats: "{n} intersections searched in {ms} ms",
    miAvatar: "🧍 My avatar", usarUbicacion: "Use my location",
    tocaMapa: "Tap the map or turn on your location",
    titulo: "{n} venues within {m} minutes",
    andando: "{m} min walk",
    llamar: "📞 Call", web: "🌐 Website", correo: "✉️ Email", llegar: "🚶 Directions",
    sinGeo: "Your browser does not support location.",
    buscando: "Finding your location…",
    errorGeo: "Could not get your location: ",
    vista: "Switch between 2D and 3D view",
    tocaAvatar: "Tap to change your avatar",
    tuAvatar: "Your avatar", aleatorio: "🎲 Random", listo: "Done",
    piel: "Skin", peinado: "Hairstyle", pelo: "Hair", camiseta: "T-shirt", pantalon: "Trousers",
    corto: "Short", largo: "Long", "moño": "Bun", rapado: "Buzz cut", gorra: "Cap"
  }
};

// Tipos de equipamiento de Econcult: [castellano, català/valencià, inglés]
const TIPOS = {
  "BIBLIOTECAS": ["Bibliotecas", "Biblioteques", "Libraries"],
  "LIBRERÍAS, TIENDAS DE VENTA DE ALQUILER DE DISCOS Y VÍDEOS": ["Librerías y tiendas de discos y vídeos", "Llibreries i botigues de discos i vídeos", "Bookshops, music and video stores"],
  "SOCIEDADES MUSICALES": ["Sociedades musicales", "Societats musicals", "Music societies"],
  "GALERIAS DE ARTE": ["Galerías de arte", "Galeries d'art", "Art galleries"],
  "ESCUELAS DE MÚSICA Y CONSERVATORIOS": ["Escuelas de música y conservatorios", "Escoles de música i conservatoris", "Music schools and conservatories"],
  "MUSEOS": ["Museos", "Museus", "Museums"],
  "TEATROS": ["Teatros", "Teatres", "Theatres"],
  "CINES": ["Cines", "Cinemes", "Cinemas"],
  "CENTRO CULTURAL": ["Centro cultural", "Centre cultural", "Cultural centre"],
  "AUDITORIOS": ["Auditorios", "Auditoris", "Auditoriums"],
  "BARES, CLUBS, MÚSICA Y ARTES ESCÉNICAS EN DIRECTO": ["Bares y clubs con música y artes escénicas en directo", "Bars i clubs amb música i arts escèniques en directe", "Bars and clubs with live music and performance"],
  "CENTRO CÍVICO": ["Centro cívico", "Centre cívic", "Civic centre"],
  "COLECCIONES MUSEOGRÁFICAS": ["Colecciones museográficas", "Col·leccions museogràfiques", "Museum collections"],
  "SEDES DE FUNDACIONES CULTURALES": ["Sedes de fundaciones culturales", "Seus de fundacions culturals", "Cultural foundations"],
  "SALAS DE CONFERENCIA, SALONES DE GRADOS, SALONES DE ACTOS": ["Salas de conferencias y salones de actos", "Sales de conferències i d'actes", "Conference and assembly halls"],
  "CENTROS DE INTERPRETACIÓN": ["Centros de interpretación", "Centres d'interpretació", "Interpretation centres"],
  "CASAS DE CULTURA": ["Casas de cultura", "Cases de cultura", "Community arts centres"],
  "SEDES DE ASOCIACIONES CULTURALES": ["Sedes de asociaciones culturales", "Seus d'associacions culturals", "Cultural associations"],
  "SEDES EMPRESAS CON ACTIVIDAD CULTURAL": ["Empresas con actividad cultural", "Empreses amb activitat cultural", "Companies with cultural activity"],
  "CENTROS DE DOCUMENTACIÓN": ["Centros de documentación", "Centres de documentació", "Documentation centres"],
  "OTROS CENTROS DE FORMACIÓN ARTÍSTICAS Y CREATIVA": ["Otros centros de formación artística y creativa", "Altres centres de formació artística i creativa", "Other arts and creative training centres"],
  "SALAS DE CONCIERTOS": ["Salas de conciertos", "Sales de concerts", "Concert halls"],
  "ATENEOS Y CASINOS": ["Ateneos y casinos", "Ateneus i casinos", "Athenaeums and social clubs"],
  "FÁBRICAS DE CREACIÓN": ["Fábricas de creación", "Fàbriques de creació", "Creative factories"],
  "SEDES DE COMPAÑÍAS DE ARTES ESCÉNICAS": ["Compañías de artes escénicas", "Companyies d'arts escèniques", "Performing arts companies"],
  "SALAS DE ENSAYO Y PRODUCCIÓN MUSICAL": ["Salas de ensayo y producción musical", "Sales d'assaig i producció musical", "Rehearsal and music production rooms"],
  "PALACIOS DE ÓPERA": ["Palacios de ópera", "Palaus de l'òpera", "Opera houses"],
  "CENTROS DE ARTE": ["Centros de arte", "Centres d'art", "Art centres"],
  "SALA POLIVALENTE": ["Sala polivalente", "Sala polivalent", "Multipurpose hall"],
  "PALACIOS DE CONGRESOS": ["Palacios de congresos", "Palaus de congressos", "Conference centres"],
  "ESPACIOS AL AIRE LIBRE CON ACTIVIDAD CULTURAL": ["Espacios al aire libre con actividad cultural", "Espais a l'aire lliure amb activitat cultural", "Open-air cultural spaces"],
  "SEDES DE ORGANISMOS PÚBLICOS CON ACTIVIDAD CULTURAL": ["Organismos públicos con actividad cultural", "Organismes públics amb activitat cultural", "Public bodies with cultural activity"],
  "ESCUELAS DE ARTES ESCÉNICAS": ["Escuelas de artes escénicas", "Escoles d'arts escèniques", "Performing arts schools"],
  "ESPACIOS Y LUGARES PATRIMONIALES": ["Espacios y lugares patrimoniales", "Espais i llocs patrimonials", "Heritage sites"],
  "ESPACIOS PÚBLICOS": ["Espacios públicos", "Espais públics", "Public spaces"]
};

// Idioma inicial: el guardado, o el del móvil
let IDIOMA = (() => {
  try { const g = localStorage.getItem("idioma"); if (g && TEXTOS[g]) return g; } catch (e) {}
  const n = (navigator.language || "es").toLowerCase();
  if (n.startsWith("ca")) return n.includes("valencia") ? "va" : "ca";
  if (n.startsWith("en")) return "en";
  return "es";
})();

// t("clave", {n: 3}) devuelve el texto en el idioma activo con los huecos rellenos
function t(clave, vars) {
  let s = (TEXTOS[IDIOMA] && TEXTOS[IDIOMA][clave]) ?? TEXTOS.es[clave] ?? clave;
  if (vars) for (const k in vars) s = s.replace(`{${k}}`, vars[k]);
  return s;
}

function tipoTraducido(tipo) {
  const fila = TIPOS[String(tipo || "").replace(/\s+/g, " ").trim()];
  if (!fila) return String(tipo || "").toLowerCase();
  return fila[{ es: 0, ca: 1, va: 1, en: 2 }[IDIOMA]];
}

// Textos fijos del HTML: data-i18n pone el texto, data-i18n-title el título
function traducirPagina() {
  document.documentElement.lang = IDIOMA === "va" ? "ca-ES-valencia" : IDIOMA;
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll(".idiomas button").forEach(b => b.classList.toggle("activo", b.dataset.idioma === IDIOMA));
}
