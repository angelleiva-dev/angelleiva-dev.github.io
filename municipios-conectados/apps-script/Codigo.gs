/**
 * API de lectura para el panel "Avance Municipios Conectados 2026".
 *
 * Lee la planilla "Base LTD HAB 2026" (hojas Base y Atenciones) y entrega
 * SOLO datos de avance de la región configurada, sin nombres, correos,
 * teléfonos, enlaces ni observaciones. La planilla sigue siendo privada:
 * el script la lee con tu cuenta y publica únicamente este resumen.
 *
 * Además guarda una "foto" diaria del avance (en las propiedades del script,
 * no en la planilla) para dibujar la evolución en el tiempo.
 */

const SPREADSHEET_ID = '1ouxK1I7u5iNbCJ_snfJbOMZ9rjNkd4k6nG5_rPUY2-U';
const REGION = '4';            // Región de Coquimbo
const CACHE_SECONDS = 300;     // la página ve cambios de la planilla en máx. 5 min
const MAX_FOTOS = 400;         // días de historial que se guardan

const PLAT = [
  { id: 'CU', nombre: 'ClaveÚnica', sgd: 'ClaveÚnica', tx: 'TX ClaveÚnica' },
  { id: 'FG', nombre: 'FirmaGob',   sgd: 'FirmaGob',   tx: 'TX FirmaGob' },
  { id: 'DD', nombre: 'DocDigital', sgd: 'DocDigital', tx: 'TX DocDigital' },
  { id: 'PS', nombre: 'PISEE',      sgd: 'PISEE',      tx: 'TX PISEE' },
  { id: 'SP', nombre: 'SIMPLE',     sgd: 'SIMPLE',     tx: 'TX SIMPLE' }
];

function doGet() {
  const cache = CacheService.getScriptCache();
  let json = cache.get('panel_' + REGION);
  if (!json) {
    try {
      const data = construir_();
      guardarFoto_(data.municipios);
      data.historial = leerFotos_();
      json = JSON.stringify(data);
      try { cache.put('panel_' + REGION, json, CACHE_SECONDS); } catch (e) { /* respuesta muy grande para caché */ }
    } catch (err) {
      json = JSON.stringify({ error: String(err && err.message || err) });
    }
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function construir_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return {
    actualizado: new Date().toISOString(),
    region: REGION,
    plataformas: PLAT.map(function (p) { return { id: p.id, nombre: p.nombre }; }),
    municipios: leerBase_(ss.getSheetByName('Base')),
    atenciones: leerAtenciones_(ss.getSheetByName('Atenciones'))
  };
}

function leerBase_(sh) {
  const v = sh.getDataRange().getDisplayValues();
  const head = v[1];                       // la fila 2 tiene los encabezados
  const col = indice_(head);
  const out = [];
  for (let i = 2; i < v.length; i++) {
    const r = v[i];
    if (String(r[col('Región')]).trim() !== REGION || !r[col('Comuna')]) continue;
    const plat = {};
    PLAT.forEach(function (p) {
      plat[p.id] = {
        etapa: texto_(r, col('Avance Etapa ' + p.id)),
        avance: pct_(r[col('Avance ' + p.id)]),
        sgd: texto_(r, col(p.sgd)),
        tx: num_(r[col(p.tx)])
      };
    });
    out.push({
      municipio: r[col('Comuna')],
      provincia: texto_(r, col('Provincia')),
      avance: pct_(r[col('Avance Municipio HAB')]),
      categoria: texto_(r, col('Categoría Municipio')),
      actividades_mes: num_(r[col('Actividades Mensuales HAB')]),
      atenciones_agendadas: num_(r[col('Atenciones Agendadas')]),
      atenciones_realizadas: num_(r[col('Atenciones Realizadas')]),
      gestor: texto_(r, col('Gestor Documental')),
      diagnostico: texto_(r, col('Estado Diagnóstico')),
      oficio: String(r[col('Oficio')] || '').trim() !== '',
      ctd_titular: texto_(r, col('Vigencia CTD Titular')),
      ctd_subrogante: texto_(r, col('Vigencia CTD Sub')),
      cpat: texto_(r, col('CPAT')),
      reunion_inicio: { estado: texto_(r, col('Estado Reunión de Inicio')), fecha: texto_(r, col('Fecha Reunión de Inicio')) },
      jornada1: { estado: texto_(r, col('Estado Jornada 1')), fecha: texto_(r, col('Fecha Jornada 1')) },
      jornada2: { estado: texto_(r, col('Estado Jornada 2')), fecha: texto_(r, col('Fecha Jornada 2')) },
      plataformas: plat
    });
  }
  return out;
}

function leerAtenciones_(sh) {
  const rng = sh.getDataRange();
  const raw = rng.getValues();
  const disp = rng.getDisplayValues();
  const col = indice_(disp[0]);
  const cF = col('Fecha Atención');
  const out = [];
  for (let i = 1; i < disp.length; i++) {
    const r = disp[i];
    if (String(r[col('Región')]).trim() !== REGION || !r[col('Municipio')]) continue;
    out.push({
      municipio: r[col('Municipio')],
      fecha: fechaISO_(raw[i][cF], r[cF]),
      hora: texto_(r, col('Hora Atención')),
      modalidad: texto_(r, col('Modalidad Atención')),
      estado: texto_(r, col('Estado Atención'))
    });
  }
  return out;
}

/* ---------- historial diario (propiedades del script) ---------- */

function guardarFoto_(municipios) {
  const props = PropertiesService.getScriptProperties();
  const hoy = Utilities.formatDate(new Date(), 'America/Santiago', 'yyyy-MM-dd');
  try {
    const foto = {};
    municipios.forEach(function (m) {
      foto[m.municipio] = [m.avance].concat(PLAT.map(function (p) { return m.plataformas[p.id].avance; }));
    });
    // Una propiedad por día (cada una < 9 KB); la última lectura del día queda guardada.
    props.setProperty('f_' + hoy, JSON.stringify(foto));
    const dias = Object.keys(props.getProperties()).filter(function (k) { return k.indexOf('f_') === 0; }).sort();
    while (dias.length > MAX_FOTOS) props.deleteProperty(dias.shift());
  } catch (e) {
    console.warn('No se pudo guardar la foto diaria: ' + e);
  }
}

function leerFotos_() {
  const all = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(all).filter(function (k) { return k.indexOf('f_') === 0; }).sort()
    .map(function (k) { return { fecha: k.slice(2), valores: JSON.parse(all[k]) }; });
}

/* ---------- utilidades ---------- */

function indice_(head) {
  const map = {};
  head.forEach(function (h, i) { const k = String(h).trim(); if (k && !(k in map)) map[k] = i; });
  return function (name) {
    if (!(name in map)) throw new Error('No encuentro la columna "' + name + '". ¿Cambió el encabezado en la planilla?');
    return map[name];
  };
}

function texto_(r, i) { return String(r[i] == null ? '' : r[i]).trim(); }

function num_(s) {
  const n = Number(String(s).replace(/\./g, '').replace(',', '.').trim());
  return isFinite(n) ? n : null;
}

function pct_(s) {
  const t = String(s).replace('%', '').replace(',', '.').trim();
  if (t === '') return null;
  const n = Number(t);
  return isFinite(n) ? Math.round(n * 10) / 10 : null;
}

function fechaISO_(raw, disp) {
  if (Object.prototype.toString.call(raw) === '[object Date]' && !isNaN(raw)) {
    return Utilities.formatDate(raw, 'America/Santiago', 'yyyy-MM-dd');
  }
  const M = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, sept: 9, oct: 10, nov: 11, dic: 12 };
  const m = String(disp).toLowerCase().match(/(\d{1,2})\s+([a-zé]+)\.?\s+(\d{2,4})/);
  if (m && M[m[2]]) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return y + '-' + ('0' + M[m[2]]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  const d = String(disp).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (d) return d[3] + '-' + ('0' + d[2]).slice(-2) + '-' + ('0' + d[1]).slice(-2);
  return String(disp);
}

/** Ejecuta esta función una vez desde el editor para autorizar y probar. */
function probar() {
  const d = construir_();
  console.log(d.municipios.length + ' municipios, ' + d.atenciones.length + ' atenciones');
  console.log(JSON.stringify(d.municipios[0]));
}
