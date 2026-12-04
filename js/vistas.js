/* Vistas. Ningún título ni dato está fijo: todo sale de TEXTOS, CONFIG y las tablas. */
var VISTAS = (function () {
  'use strict';
  var h = UI.h, t = UI.t, boton = UI.boton, enlace = UI.enlace, chip = UI.chip;
  var E = {}; // estado: lo llena app.js
  var rejillas = {}; // recuerda búsqueda, orden y página de cada grilla

  var ES = NUCLEO.ESQUEMA;
  function rango() { return NUCLEO.RANGO[E.yo.rol] || 0; }
  function puede(tabla, letra) { return (E.permisos[tabla] || '').indexOf(letra) >= 0; }
  function filas(tabla) { return (E.datos && E.datos[tabla]) || []; }
  function buscar(tabla, id) { return filas(tabla).filter(function (f) { return f.id === id; })[0]; }

  function nombreDe(tabla, id) {
    if (!id) return '';
    var f = buscar(tabla, id);
    if (!f && tabla === 'personas') f = (E.directorio || []).filter(function (p) { return p.id === id; })[0];
    return f ? titulo(tabla, f) : '—';
  }
  function titulo(tabla, f) {
    var c = ES[tabla].titulo;
    if (c !== 'id') return f[c] || '—';
    return ES[tabla].campos.filter(function (x) { return x.t === 'ref' && f[x.n]; }).slice(0, 2)
      .map(function (x) { return nombreDe(x.ref, f[x.n]); }).join(' · ') || f.id;
  }
  function esFecha(def) { return def.t === 'fecha' || def.n === 'fecha'; }
  function mostrar(def, v) {
    if (esFecha(def)) return UI.fecha(v);
    if (def.t === 'ref') return nombreDe(def.ref, v);
    if (def.t === 'bool') return v ? t('op.si') : t('op.no');
    if (def.t === 'lista') return v ? UI.opcion(v) : '';
    return v === undefined ? '' : String(v);
  }
  function opcionesDe(def) {
    if (def.t === 'lista') {
      var ops = def.op;
      if (def.n === 'rol' && rango() < NUCLEO.RANGO.root) ops = ops.filter(function (r) { return NUCLEO.RANGO[r] < rango(); });
      return ops.map(function (v) { return { v: v, l: UI.opcion(v) }; });
    }
    if (def.t === 'ref') {
      var base = filas(def.ref);
      // en docencia y coordinación solo se ofrecen personas del equipo
      var minimo = { profesor_id: NUCLEO.RANGO.profesor, coordinador_id: NUCLEO.RANGO.coordinador }[def.n];
      if (minimo) base = base.filter(function (p) { return NUCLEO.RANGO[p.rol] >= minimo; });
      return base.map(function (f) { return { v: f.id, l: titulo(def.ref, f) }; })
        .sort(function (a, b) { return a.l.localeCompare(b.l, 'es'); });
    }
    return null;
  }

  // Ejecuta una acción, recarga y avisa
  function hacer(accion, datos, mensaje) {
    return DATOS.pedir(accion, datos).then(function (r) {
      return E.recargar().then(function () { if (mensaje !== false) UI.aviso(mensaje || t('aviso.guardado')); return r; });
    }).catch(function (e) { E.fallo(e); throw e; });
  }
  function silencio() {}

  // ---------- Formulario genérico ----------
  function formulario(tabla, fila, o) {
    o = o || {};
    var nuevo = !fila || !fila.id;
    var valores = fila || {};
    var form = h('form', { clase: 'formulario', novalidate: false });
    var rejilla = h('div', { clase: 'campos' });
    var mio = tabla === 'personas' && valores.id === E.yo.id;
    ES[tabla].campos.forEach(function (def) {
      if (def.auto) return;
      if (def.oculto && def.oculto.indexOf(E.yo.rol) >= 0) return;
      if (mio && !def.propio && rango() < NUCLEO.RANGO.root) return;
      if (!mio && def.escribe && rango() < NUCLEO.RANGO[def.escribe]) return;
      if (o.solo && o.solo.indexOf(def.n) < 0) return;
      if (o.fijos && o.fijos[def.n] !== undefined) return;
      var opciones = opcionesDe(def), actual = valores[def.n];
      if (opciones && actual && !opciones.some(function (x) { return x.v === actual; })) {
        opciones.push({ v: actual, l: def.t === 'ref' ? nombreDe(def.ref, actual) : UI.opcion(actual) });
      }
      rejilla.appendChild(UI.campo(def, actual, { etiqueta: UI.etiqueta(tabla, def.n), opciones: opciones }));
    });
    var error = h('p', { clase: 'error', role: 'alert' });
    var guardarBtn = boton(t('boton.guardar'), { tipo: 'submit', estilo: 'primario' });
    form.appendChild(rejilla);
    form.appendChild(error);
    form.appendChild(h('div', { clase: 'acciones' }, guardarBtn));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var datos = UI.leerFormulario(form);
      Object.keys(o.fijos || {}).forEach(function (k) { datos[k] = o.fijos[k]; });
      if (!nuevo) datos.id = valores.id;
      guardarBtn.disabled = true;
      error.textContent = '';
      DATOS.pedir('guardar', { tabla: tabla, fila: datos }).then(function () {
        if (o.alGuardar) o.alGuardar();
        return E.recargar().then(function () { UI.aviso(t('aviso.guardado')); });
      }).catch(function (e) {
        guardarBtn.disabled = false;
        if (e.codigo === 'sesion') return E.fallo(e);
        error.textContent = e.message;
        error.scrollIntoView({ block: 'nearest' });
      });
    });
    return form;
  }
  function abrirFormulario(tabla, fila, o) {
    o = o || {};
    var cerrar;
    var form = formulario(tabla, fila, { fijos: o.fijos, solo: o.solo, alGuardar: function () { cerrar(); } });
    cerrar = UI.dialogo((fila && fila.id ? t('boton.editar') : t('boton.nuevo')) + ' · ' + t('tabla.' + tabla), form);
  }
  function eliminarFila(tabla, f) {
    UI.confirmar(t('confirmar.titulo'), t('confirmar.eliminar') + ' ' + titulo(tabla, f), t('boton.eliminar')).then(function (si) {
      if (si) hacer('eliminar', { tabla: tabla, id: f.id }, t('aviso.eliminado')).catch(silencio);
    });
  }

  // ---------- Grilla genérica ----------
  function tono(valor) {
    if (/^(si|activa|abierta|en_curso|aceptada|presente|revisada|cliente|disponible|completada)$/.test(valor)) return 'bien';
    return /^(no|borrador|cerrada|inactiva|descartada|vencido|retirada|ausente)$/.test(valor) ? 'neutro' : 'acento';
  }
  function columnas(tabla) {
    var todas = ES[tabla].campos.filter(function (c) {
      if (c.oculto && c.oculto.indexOf(E.yo.rol) >= 0) return false;
      return c.t !== 'largo' || tabla === 'textos' || tabla === 'config' || tabla === 'mensajes';
    });
    var r = todas.slice(0, 6);
    var estado = todas.filter(function (c) { return c.n === 'estado' || c.n === 'rol'; });
    estado.forEach(function (c) { if (r.indexOf(c) < 0) r.splice(r.length - 1, 1, c); });
    return r;
  }
  function grilla(tabla) {
    var s = rejillas[tabla] || (rejillas[tabla] = { buscar: '', orden: null, sentido: 1, pagina: 0, filtros: {} });
    var cols = columnas(tabla);
    var POR_PAGINA = 20;
    var raiz = h('div', { clase: 'vista' });
    var cabeza = h('div', { clase: 'herramientas' });
    var cuerpo = h('div', {});
    var letras = function (l) { return tabla !== 'bitacora' && tabla !== 'permisos' && puede(tabla, l); };

    var busca = h('input', { type: 'search', clase: 'busca', 'aria-label': t('buscar'), placeholder: t('buscar'), valor: s.buscar,
      oninput: function () { s.buscar = busca.value; s.pagina = 0; pintar(); } });
    cabeza.appendChild(busca);
    cols.filter(function (c) { return c.t === 'lista' || c.t === 'ref'; }).slice(0, 2).forEach(function (c) {
      var sel = h('select', { 'aria-label': UI.etiqueta(tabla, c.n), onchange: function () { s.filtros[c.n] = sel.value; s.pagina = 0; pintar(); } },
        h('option', { value: '' }, UI.etiqueta(tabla, c.n) + ': ' + t('filtro.todos')),
        (opcionesDe(c) || []).map(function (o) { return h('option', { value: o.v }, o.l); }));
      sel.value = s.filtros[c.n] || '';
      cabeza.appendChild(sel);
    });
    var acciones = h('div', { clase: 'acciones' });
    acciones.appendChild(boton(t('boton.exportar'), { icono: 'bajar', alPulsar: function () {
      var nombres = ['id'].concat(ES[tabla].campos.filter(function (c) { return !c.oculto || c.oculto.indexOf(E.yo.rol) < 0; })
        .map(function (c) { return c.n; }));
      UI.descargar(tabla + '.csv', UI.aCSV(filtradas(), nombres));
    } }));
    if (letras('C')) {
      acciones.appendChild(boton(t('boton.importar'), { icono: 'subir', alPulsar: function () { importar(tabla); } }));
      acciones.appendChild(boton(t('boton.nuevo'), { icono: 'mas', estilo: 'primario', alPulsar: function () { abrirFormulario(tabla); } }));
    }
    cabeza.appendChild(acciones);

    function texto(f) { return cols.map(function (c) { return mostrar(c, f[c.n]) + (esFecha(c) ? ' ' + f[c.n] : ''); }).join(' ').toLowerCase(); }
    function filtradas() {
      var q = s.buscar.trim().toLowerCase();
      var r = filas(tabla).filter(function (f) {
        if (q && texto(f).indexOf(q) < 0) return false;
        return Object.keys(s.filtros).every(function (k) { return !s.filtros[k] || f[k] === s.filtros[k]; });
      });
      if (s.orden) {
        var def = NUCLEO.campo(tabla, s.orden);
        var orden = function (f) { return esFecha(def) ? String(f[s.orden] || '') : mostrar(def, f[s.orden]); };
        r.sort(function (a, b) { return s.sentido * orden(a).localeCompare(orden(b), 'es', { numeric: true }); });
      } else if (tabla === 'bitacora') r.reverse();
      return r;
    }
    function accionesFila(f) {
      var r = [];
      if (tabla === 'inscripciones' && puede('matriculas', 'C') && f.estado !== 'aceptada') {
        r.push(boton(t('boton.aceptar_inscripcion'), { icono: 'check', estilo: 'primario', alPulsar: function () { aceptar(f); } }));
      }
      if ((tabla === 'personas' || tabla === 'inscripciones') && UI.whatsapp(f.whatsapp)) r.push(enlace('WhatsApp', UI.whatsapp(f.whatsapp)));
      if (f.enlace || f.url) r.push(enlace(t('boton.abrir'), f.enlace || f.url, { icono: 'enlace' }));
      if (letras('E')) r.push(boton(t('boton.editar') + ' ' + titulo(tabla, f), { icono: 'editar', soloIcono: true, alPulsar: function () { abrirFormulario(tabla, f); } }));
      if (letras('X')) r.push(boton(t('boton.eliminar') + ' ' + titulo(tabla, f), { icono: 'borrar', soloIcono: true, estilo: 'peligro-suave', alPulsar: function () { eliminarFila(tabla, f); } }));
      return r;
    }
    function pintar() {
      cuerpo.textContent = '';
      var todas = filtradas();
      if (!todas.length) { cuerpo.appendChild(UI.vacio(s.buscar ? t('vacio.busqueda') : t('vacio'))); return; }
      var paginas = Math.ceil(todas.length / POR_PAGINA);
      s.pagina = Math.min(s.pagina, paginas - 1);
      var thead = h('tr', {}, cols.map(function (c) {
        var activo = s.orden === c.n;
        return h('th', { scope: 'col', 'aria-sort': activo ? (s.sentido > 0 ? 'ascending' : 'descending') : 'none' },
          h('button', { type: 'button', clase: 'orden', onclick: function () {
            if (s.orden === c.n) s.sentido *= -1; else { s.orden = c.n; s.sentido = 1; }
            pintar();
          } }, UI.etiqueta(tabla, c.n), activo ? h('span', { 'aria-hidden': 'true' }, s.sentido > 0 ? ' ↑' : ' ↓') : null));
      }), h('th', { scope: 'col' }, h('span', { clase: 'solo-lector' }, t('col.acciones'))));
      var tbody = todas.slice(s.pagina * POR_PAGINA, (s.pagina + 1) * POR_PAGINA).map(function (f) {
        return h('tr', {}, cols.map(function (c) {
          var v = mostrar(c, f[c.n]);
          return h('td', { 'data-etiqueta': UI.etiqueta(tabla, c.n), clase: 'c-' + c.t },
            c.t === 'color' && v ? h('span', { clase: 'muestra', style: 'background:' + v }) : null,
            (c.t === 'lista' && v) || c.t === 'bool' ? chip(v, tono(c.t === 'bool' ? (f[c.n] ? 'si' : 'no') : f[c.n]))
              : h('span', { clase: 'celda' }, v.length > 90 ? v.slice(0, 88) + '…' : v || '—'));
        }), h('td', { clase: 'col-acciones' }, accionesFila(f)));
      });
      cuerpo.appendChild(h('div', { clase: 'tabla-caja' }, h('table', {}, h('thead', {}, thead), h('tbody', {}, tbody))));
      cuerpo.appendChild(h('div', { clase: 'paginas' },
        h('span', { role: 'status' }, todas.length + ' ' + t('registros') + ' · ' + (s.pagina + 1) + '/' + paginas),
        boton(t('boton.anterior'), { deshabilitado: s.pagina === 0, alPulsar: function () { s.pagina--; pintar(); } }),
        boton(t('boton.siguiente'), { deshabilitado: s.pagina >= paginas - 1, alPulsar: function () { s.pagina++; pintar(); } })));
    }
    raiz.appendChild(cabeza);
    raiz.appendChild(cuerpo);
    pintar();
    return raiz;
  }

  function importar(tabla) {
    var cuerpo = h('div', { clase: 'dialogo-cuerpo' });
    var cerrar = UI.dialogo(t('boton.importar') + ' · ' + t('tabla.' + tabla), cuerpo);
    var defs = ES[tabla].campos.filter(function (c) { return !c.auto; });
    var archivo = h('input', { type: 'file', accept: '.csv,text/csv', id: 'archivo-csv' });
    var estado = h('div', { role: 'status' });
    cuerpo.appendChild(h('p', {}, t('importar.ayuda')));
    cuerpo.appendChild(h('p', { clase: 'codigo' }, defs.map(function (c) { return c.n; }).join(';')));
    cuerpo.appendChild(h('div', { clase: 'campo' }, h('label', { for: 'archivo-csv' }, t('importar.archivo')), archivo));
    cuerpo.appendChild(estado);
    archivo.addEventListener('change', function () {
      var f = archivo.files[0];
      if (!f) return;
      f.text().then(function (txt) {
        var datos = UI.deCSV(txt).map(function (fila) {
          defs.forEach(function (c) { // las referencias se pueden escribir por nombre
            if (c.t !== 'ref' || !fila[c.n] || buscar(c.ref, fila[c.n])) return;
            var m = filas(c.ref).filter(function (r) { return titulo(c.ref, r).toLowerCase() === fila[c.n].toLowerCase(); })[0];
            if (m) fila[c.n] = m.id;
          });
          return fila;
        });
        return DATOS.pedir('importar', { tabla: tabla, filas: datos }).then(function (r) {
          return E.recargar().then(function () {
            estado.textContent = '';
            estado.appendChild(h('p', {}, r.guardadas.length + ' ' + t('importar.ok') + ' · ' + r.errores.length + ' ' + t('importar.errores')));
            estado.appendChild(h('ul', {}, r.errores.slice(0, 20).map(function (er) { return h('li', {}, '#' + er.fila + ': ' + er.mensaje); })));
            if (!r.errores.length) { cerrar(); UI.aviso(t('aviso.guardado')); }
          });
        });
      }).catch(E.fallo);
    });
  }

  function aceptar(inscripcion) {
    var cohortes = filas('cohortes').filter(function (c) { return (!inscripcion.ruta_id || c.ruta_id === inscripcion.ruta_id) && c.estado !== 'cerrada'; })
      .sort(function (a, b) { return (a.inicio || '9999').localeCompare(b.inicio || '9999') || String(a.nombre).localeCompare(String(b.nombre), 'es'); });
    if (!cohortes.length) return UI.aviso(t('aceptar.sin_cursos'), 'mal');
    var abiertos = cohortes.filter(enMarcha);
    var form = h('form', { clase: 'formulario' },
      UI.campo({ n: 'cohorte', t: 'ref', req: true }, abiertos.length === 1 ? abiertos[0].id : '', { etiqueta: t('campo.cohorte_id'),
        opciones: cohortes.map(function (c) {
          var van = filas('matriculas').filter(function (m) { return m.cohorte_id === c.id && m.estado === 'activa'; }).length;
          return { v: c.id, l: c.nombre + (c.cupo ? ' (' + van + '/' + c.cupo + ')' : '') };
        }) }),
      h('div', { clase: 'acciones' }, boton(t('boton.aceptar_inscripcion'), { tipo: 'submit', estilo: 'primario' })));
    var cerrar = UI.dialogo(inscripcion.nombre, form);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      hacer('aceptar', { inscripcionId: inscripcion.id, cohorteId: UI.leerFormulario(form).cohorte }).then(cerrar, silencio);
    });
  }

  // ---------- Piezas comunes ----------
  function hoyIso() { return new Date().toLocaleDateString('sv-SE'); }
  function rutasOrdenadas() { return filas('rutas').slice().sort(function (a, b) { return (a.orden || 0) - (b.orden || 0); }); }
  function cursosDe(rutaId) {
    return filas('cohortes').filter(function (c) { return c.ruta_id === rutaId; })
      .sort(function (a, b) { return String(a.nombre).localeCompare(String(b.nombre), 'es', { numeric: true }); });
  }
  function enMarcha(c) { return c.estado === 'abierta' || c.estado === 'en_curso'; }
  function todosLosCursos() { return [].concat.apply([], rutasOrdenadas().map(function (x) { return cursosDe(x.id); })); }
  // Sin elegir nada se abre el curso con la clase más próxima; si no hay, uno abierto
  function cursoPreferido(lista) {
    var ids = {};
    lista.forEach(function (c) { ids[c.id] = true; });
    var proxima = proximas(Infinity).filter(function (c) { return ids[c.cohorte_id]; })[0];
    return (proxima && buscar('cohortes', proxima.cohorte_id)) || lista.filter(enMarcha)[0] || lista[0];
  }
  function cursoElegido(id) {
    return buscar('cohortes', id) || cursoPreferido(todosLosCursos()) || filas('cohortes')[0];
  }
  function rutaDe(curso) { return (curso && buscar('rutas', curso.ruta_id)) || {}; }
  function colorEstilo(color) { return /^#[0-9a-f]{6}$/i.test(color || '') ? '--ruta:' + color : null; }
  function bloqueFecha(iso, numero) {
    if (!iso) return h('span', { clase: 'fecha-caja sin', 'aria-hidden': 'true' }, h('strong', {}, numero || '·'));
    var d = new Date(iso + 'T12:00:00');
    return h('span', { clase: 'fecha-caja', 'aria-hidden': 'true' }, h('strong', {}, d.getDate()),
      h('small', {}, d.toLocaleDateString('es-CL', { month: 'short' }).replace('.', '')));
  }
  // "Qué verás: … Práctica: … Para después: …" se muestra por partes
  function contenidoClase(texto) {
    var partes = String(texto).split(/(Qué verás:|Práctica:|Para después:)/);
    if (partes.length < 3) return h('p', {}, texto);
    var lista = h('dl', { clase: 'partes' });
    for (var i = 1; i < partes.length; i += 2) {
      lista.appendChild(h('dt', {}, partes[i].replace(':', '')));
      lista.appendChild(h('dd', {}, (partes[i + 1] || '').trim()));
    }
    return lista;
  }
  function tarjetaClase(c) {
    var curso = buscar('cohortes', c.cohorte_id);
    return h('article', { clase: 'tarjeta clase-tarjeta', style: colorEstilo(rutaDe(curso).color) },
      h('div', { clase: 'tarjeta-cabeza' }, bloqueFecha(c.fecha, c.numero), h('div', {},
        h('h3', {}, (c.numero ? c.numero + '. ' : '') + c.titulo),
        h('p', { clase: 'meta' }, [UI.fecha(c.fecha) || t('sin.fecha'), c.hora || t('sin.hora'), UI.opcion(c.plataforma)].filter(Boolean).join(' · ')))),
      c.contenido ? contenidoClase(c.contenido) : null,
      !c.publicada ? chip(t('estado.borrador'), 'neutro') : null,
      h('div', { clase: 'acciones' },
        enlace(t('boton.entrar_clase'), c.enlace, { icono: 'video', estilo: 'primario' }),
        c.video_url ? enlace(t('boton.video'), c.video_url, { icono: 'jugar' }) : null,
        c.material_url ? enlace(t('boton.material'), c.material_url, { icono: 'enlace' }) : null,
        c.fecha ? enlace(t('boton.calendario'), UI.calendarioGoogle(c.titulo, c.fecha, c.hora, c.duracion_min, c.enlace), { icono: 'calendario' }) : null,
        puede('clases', 'E') && rango() >= 2 ? boton(t('boton.editar'), { icono: 'editar', alPulsar: function () { abrirFormulario('clases', c); } }) : null));
  }
  function listaSimple(elementos) {
    return elementos.length ? h('ul', { clase: 'lista' }, elementos) : UI.vacio();
  }
  function item(principal, secundario, lateral) {
    return h('li', {}, h('div', {}, h('strong', {}, principal), secundario ? h('span', { clase: 'meta' }, secundario) : null),
      lateral ? h('div', { clase: 'acciones' }, lateral) : null);
  }
  // Los números suben desde cero la primera vez que se muestran
  function contar(nodo, valor) {
    if (!inmersivo(E.config) || EFECTOS.pausado() || !(valor > 0)) { nodo.textContent = valor; return; }
    var inicio = null;
    nodo.textContent = 0;
    requestAnimationFrame(function paso(ahora) {
      if (inicio === null) inicio = ahora;
      var p = Math.min(1, (ahora - inicio) / 700);
      nodo.textContent = Math.round(valor * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(paso);
    });
  }
  function dato(valor, rotulo, destino, icono) {
    var cifra = h('span', { clase: 'cifra' });
    contar(cifra, valor);
    var tarjeta = h(destino ? 'a' : 'div', { clase: 'dato', href: destino || null },
      icono ? h('span', { clase: 'dato-icono' }, UI.icono(icono)) : null, cifra, h('span', {}, rotulo));
    return inmersivo(E.config) ? EFECTOS.holo(tarjeta) : tarjeta;
  }
  function proximas(n) {
    var hoy = hoyIso();
    return filas('clases').filter(function (c) { return c.fecha && c.fecha >= hoy; })
      .sort(function (a, b) { return (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')); }).slice(0, n);
  }
  function cuantoFalta(iso) {
    var n = Math.round((new Date(iso + 'T12:00:00') - new Date(hoyIso() + 'T12:00:00')) / 86400000);
    return n <= 0 ? t('inicio.hoy') : n === 1 ? t('inicio.manana') : NUCLEO.rellenar(t('inicio.faltan'), { n: n });
  }

  // ---------- Cabecera de cada vista (estilo de impacto) ----------
  function cabeceraVista(actual, parametro, titulo, grupo) {
    var cfg = E.config;
    var caja = h('section', { clase: 'portada-vista' + (actual === 'panel' ? ' grande' : '') });
    var texto = h('div', { clase: 'portada-texto' });
    var acciones = h('div', { clase: 'acciones' });
    var estado = null, curso = actual === 'aula' ? cursoElegido(parametro) : null;
    fondoVivo(caja, cfg);
    if (actual === 'panel') {
      var c = proximas(1)[0];
      texto.appendChild(h('p', { clase: 'sobre' }, c ? t('inicio.proxima') + ' · ' + cuantoFalta(c.fecha) : cfg.nombre_portal));
      texto.appendChild(h('h1', {}, t('inicio.saludo') + ', ' + String(E.yo.nombre).split(' ')[0]));
      texto.appendChild(h('p', { clase: 'bajada' }, c ? c.titulo + ' — ' + [nombreDe('cohortes', c.cohorte_id), UI.fecha(c.fecha), c.hora].filter(Boolean).join(' · ') : t('inicio.sin_proxima')));
      if (c) acciones.appendChild(enlace(t('boton.entrar_clase'), c.enlace, { icono: 'video', estilo: 'primario grande' }));
      acciones.appendChild(h('a', { clase: 'boton grande', href: '#/aula' + (c ? '/' + c.cohorte_id : '') }, UI.icono('aula'), h('span', {}, t('inicio.ver_aula'))));
      estado = 'tejiendo';
    } else if (curso) {
      var ruta = rutaDe(curso);
      caja.setAttribute('style', colorEstilo(ruta.color) || '');
      if (UI.urlSegura(ruta.imagen_url)) caja.appendChild(h('img', { clase: 'portada-foto', src: ruta.imagen_url, alt: '' }));
      texto.appendChild(h('p', { clase: 'sobre' }, ruta.nombre || grupo));
      texto.appendChild(h('h1', {}, curso.nombre));
      texto.appendChild(h('p', { clase: 'bajada' }, [UI.fecha(curso.inicio) || t('sin.fecha'), curso.dia, curso.hora, UI.opcion(curso.estado)].filter(Boolean).join(' · ')));
    } else {
      var tabla = actual === 'datos' ? parametro : '';
      texto.appendChild(h('p', { clase: 'sobre' }, grupo));
      texto.appendChild(h('h1', {}, titulo));
      texto.appendChild(h('p', { clase: 'bajada' }, tabla ? filas(tabla).length + ' ' + t('registros') + ' · ' + t('vista.datos') : t('vista.' + actual)));
      estado = { agentes: 'pensando', red: 'formando', comunicacion: 'componiendo', calendario: 'buscando' }[actual] || null;
    }
    acciones.appendChild(botonPausa());
    texto.appendChild(acciones);
    caja.appendChild(texto);
    if (estado) {
      var esfera = orbeCon(estado, 'orbe-vista', actual === 'panel' ? 420 : 240, actual === 'panel' ? 1.7 : 1.4);
      caja.appendChild(h('div', { clase: 'orbe-caja', 'aria-hidden': 'true' }, esfera.canvas));
    }
    return caja;
  }

  // ---------- Panel por rol ----------
  function panel() {
    var r = h('div', { clase: 'vista' });
    var impacto = inmersivo(E.config);
    var cuenta = function (tabla, filtro) { return filas(tabla).filter(filtro || function () { return true; }).length; };
    var activas = function (m) { return m.estado === 'activa'; };
    var cifras = h('div', { clase: 'datos' });
    if (rango() >= NUCLEO.RANGO.coordinador) {
      cifras.appendChild(dato(cuenta('inscripciones', function (i) { return i.estado === 'nueva'; }), t('panel.inscripciones'), '#/datos/inscripciones', 'inscripciones'));
      cifras.appendChild(dato(cuenta('matriculas', activas), t('panel.matriculas'), '#/datos/matriculas', 'matriculas'));
      cifras.appendChild(dato(cuenta('cohortes'), t('tabla.cohortes'), '#/datos/cohortes', 'cohortes'));
      cifras.appendChild(dato(cuenta('clases'), t('tabla.clases'), '#/datos/clases', 'clases'));
    } else if (E.yo.rol === 'profesor') {
      cifras.appendChild(dato(cuenta('cohortes'), t('tabla.cohortes'), '#/aula', 'cohortes'));
      cifras.appendChild(dato(cuenta('matriculas', activas), t('panel.matriculas'), '#/datos/matriculas', 'matriculas'));
      cifras.appendChild(dato(cuenta('entregas', function (e) { return e.estado === 'entregada'; }), t('panel.por_revisar'), '#/datos/entregas', 'entregas'));
    } else {
      var presentes = cuenta('asistencia', function (a) { return a.estado === 'presente'; });
      var pendientes = filas('tareas').filter(function (ta) {
        return !filas('entregas').some(function (e) { return e.tarea_id === ta.id; });
      }).length;
      cifras.appendChild(dato(cuenta('cohortes'), t('tabla.cohortes'), '#/aula', 'cohortes'));
      cifras.appendChild(dato(pendientes, t('panel.pendientes'), '#/aula', 'tareas'));
      cifras.appendChild(dato(presentes, t('panel.asistencias'), null, 'asistencia'));
    }
    r.appendChild(cifras);

    var dos = h('div', { clase: 'dos' });
    var p1 = UI.seccion(t('panel.proximas'));
    var lista = proximas(5);
    p1.appendChild(lista.length ? h('ol', { clase: 'linea-tiempo' }, lista.map(function (c) {
      return h('li', { style: colorEstilo(rutaDe(buscar('cohortes', c.cohorte_id)).color) }, bloqueFecha(c.fecha),
        h('div', {}, h('strong', {}, c.titulo), h('span', { clase: 'meta' }, [nombreDe('cohortes', c.cohorte_id), UI.fecha(c.fecha), c.hora].filter(Boolean).join(' · '))),
        enlace(t('boton.entrar_clase'), c.enlace, { icono: 'video' }));
    })) : UI.vacio(t('inicio.sin_proxima')));
    dos.appendChild(p1);

    var lado = h('div', { clase: 'vista' });
    var abiertos = filas('cohortes').filter(enMarcha);
    if (abiertos.length && rango() >= NUCLEO.RANGO.profesor) {
      var p3 = UI.seccion(t('inicio.abiertos'));
      p3.appendChild(h('ul', { clase: 'anillos' }, abiertos.map(function (c) {
        var n = cuenta('matriculas', function (m) { return m.cohorte_id === c.id && activas(m); });
        var parte = c.cupo ? Math.min(100, Math.round(n / Number(c.cupo) * 100)) : 0;
        return h('li', { style: colorEstilo(rutaDe(c).color) },
          h('span', { clase: 'anillo', style: '--parte:' + parte }, h('b', {}, n + (c.cupo ? '/' + c.cupo : ''))),
          h('a', { href: '#/aula/' + c.id }, c.nombre));
      })));
      lado.appendChild(p3);
    }
    var p2 = UI.seccion(t('panel.notificaciones'));
    var mias = filas('notificaciones').filter(function (n) { return n.persona_id === E.yo.id; }).slice(-8).reverse();
    p2.appendChild(listaSimple(mias.map(function (n) {
      return item(n.titulo, n.texto, [
        UI.urlSegura(n.enlace) ? enlace(t('boton.abrir'), n.enlace) : null,
        n.estado === 'nueva' ? boton(t('boton.leida'), { icono: 'check', alPulsar: function () {
          hacer('guardar', { tabla: 'notificaciones', fila: { id: n.id, estado: 'leida' } }, false).catch(silencio);
        } }) : chip(t('op.leida'), 'neutro')]);
    })));
    lado.appendChild(p2);
    dos.appendChild(lado);
    r.appendChild(dos);

    var rutas = rutasOrdenadas().filter(function (x) { return cursosDe(x.id).length; });
    if (rutas.length) {
      var sr = UI.seccion(t('inicio.rutas'));
      sr.appendChild(h('div', { clase: 'tarjetas' }, rutas.map(function (x) {
        var cursos = cursosDe(x.id);
        var inscritos = filas('matriculas').filter(function (m) { return activas(m) && cursos.some(function (c) { return c.id === m.cohorte_id; }); }).length;
        var tarjeta = h('article', { clase: 'tarjeta ruta', style: colorEstilo(x.color) },
          UI.urlSegura(x.imagen_url) ? h('img', { clase: 'portada', src: x.imagen_url, alt: '', loading: 'lazy' }) : h('span', { clase: 'portada sin-imagen', 'aria-hidden': 'true' }),
          h('h3', {}, x.nombre),
          h('p', { clase: 'meta' }, t('tabla.cohortes') + ': ' + cursos.length + (rango() >= NUCLEO.RANGO.profesor ? ' · ' + t('inicio.matriculados') + ': ' + inscritos : '')),
          h('div', { clase: 'acciones' }, h('a', { clase: 'boton', href: '#/aula/' + cursoPreferido(cursos).id }, UI.icono('aula'), h('span', {}, t('inicio.ver_aula')))));
        return impacto ? EFECTOS.holo(tarjeta) : tarjeta;
      })));
      r.appendChild(sr);
    }
    return r;
  }

  // ---------- Aula ----------
  function aula(cohorteId) {
    var r = h('div', { clase: 'vista' });
    if (!filas('cohortes').length) { r.appendChild(UI.vacio(t('aula.sin_cohorte'))); return r; }
    var c = cursoElegido(cohorteId);
    var conCursos = rutasOrdenadas().filter(function (x) { return cursosDe(x.id).length; });
    if (conCursos.length > 1) {
      r.appendChild(h('nav', { clase: 'pestanas rutas-nav', 'aria-label': t('tabla.rutas') }, conCursos.map(function (x) {
        return h('a', { href: '#/aula/' + cursoPreferido(cursosDe(x.id)).id, 'aria-current': x.id === c.ruta_id ? 'true' : null, style: colorEstilo(x.color) }, x.nombre);
      })));
    }
    var hermanos = cursosDe(c.ruta_id).length ? cursosDe(c.ruta_id) : filas('cohortes');
    // tarjetas cortas: el módulo arriba y, debajo, cuándo parte y su estado
    r.appendChild(h('nav', { clase: 'cursos-nav', 'aria-label': t('tabla.cohortes') }, hermanos.map(function (x) {
      var modulo = buscar('modulos', x.modulo_id);
      var corto = modulo && String(x.nombre).indexOf(modulo.titulo) === 0 ? modulo.titulo : x.nombre;
      return h('a', { href: '#/aula/' + x.id, 'aria-current': x.id === c.id ? 'page' : null, title: x.nombre },
        h('strong', {}, corto), h('span', {}, [UI.fecha(x.inicio) || t('sin.fecha'), UI.opcion(x.estado)].filter(Boolean).join(' · ')));
    })));
    var de = function (tabla) { return filas(tabla).filter(function (f) { return f.cohorte_id === c.id; }); };
    var docente = rango() >= NUCLEO.RANGO.profesor;
    var nuevo = function (tabla) {
      return puede(tabla, 'C') && docente ? boton(t('boton.nuevo'), { icono: 'mas', alPulsar: function () { abrirFormulario(tabla, null, { fijos: { cohorte_id: c.id } }); } }) : null;
    };

    var sc = UI.seccion(t('tabla.clases'), nuevo('clases'));
    var clases = de('clases').sort(function (a, b) { return (a.numero || 0) - (b.numero || 0); });
    sc.appendChild(clases.length ? h('div', { clase: 'tarjetas' }, clases.map(tarjetaClase)) : UI.vacio());
    r.appendChild(sc);
    if (clases.length && conEfectos(E.config)) {
      var hoy = new Date().toLocaleDateString('sv-SE');
      var estaciones = clases.map(function (x) { return { titulo: x.titulo, detalle: UI.fecha(x.fecha) || t('sin.fecha'), lista: !!x.fecha && String(x.fecha) <= hoy }; });
      var pendiente = estaciones.map(function (x) { return x.lista; }).indexOf(false);
      var sp = UI.seccion(t('aula.recorrido'), inmersivo(E.config) ? null : botonPausa());
      sp.appendChild(camino(E.config, estaciones, t('aula.recorrido'), pendiente < 0 ? estaciones.length - 1 : pendiente));
      r.appendChild(sp);
    }

    var st = UI.seccion(t('tabla.tareas'), nuevo('tareas'));
    st.appendChild(listaSimple(de('tareas').map(function (ta) {
      var entregas = filas('entregas').filter(function (e) { return e.tarea_id === ta.id; });
      var mia = entregas.filter(function (e) { return e.persona_id === E.yo.id; })[0] || (E.yo.rol === 'alumno' ? entregas[0] : null);
      var lateral = [chip(UI.opcion(ta.tipo), 'acento')];
      if (E.yo.rol === 'alumno') {
        if (mia) lateral.push(chip(UI.opcion(mia.estado), mia.estado === 'revisada' ? 'bien' : 'neutro'));
        lateral.push(boton(mia ? t('boton.editar') : t('boton.entregar'), { icono: 'subir', estilo: mia ? '' : 'primario', alPulsar: function () {
          var misGrupos = filas('grupo_miembros').filter(function (g) { return g.persona_id === E.yo.id; }).map(function (g) { return g.grupo_id; });
          var grupo = ta.tipo === 'grupal' ? (de('grupos').filter(function (g) { return misGrupos.indexOf(g.id) >= 0; })[0] || {}).id : '';
          abrirFormulario('entregas', mia || null, { solo: ['url', 'texto'], fijos: { tarea_id: ta.id, grupo_id: grupo || '' } });
        } }));
      } else lateral.push(h('a', { clase: 'boton', href: '#/datos/entregas', onclick: function () { // se abre filtrada por esta tarea
        rejillas.entregas = { buscar: '', orden: null, sentido: 1, pagina: 0, filtros: { tarea_id: ta.id } };
      } }, entregas.length + ' ' + t('tabla.entregas')));
      return item(ta.titulo, [ta.instrucciones, ta.vence ? t('campo.vence') + ': ' + UI.fecha(ta.vence) : '', mia && mia.comentario, mia && mia.nota].filter(Boolean).join(' · '), lateral);
    })));
    r.appendChild(st);

    var dos = h('div', { clase: 'dos' });
    var sg = UI.seccion(t('aula.grupos_salas'), [nuevo('grupos'), nuevo('salas')]);
    var grupos = de('grupos').map(function (g) {
      var miembros = filas('grupo_miembros').filter(function (m) { return m.grupo_id === g.id; }).map(function (m) { return nombreDe('personas', m.persona_id); });
      return item(g.nombre, miembros.join(', '), puede('grupo_miembros', 'C') && docente ? boton(t('boton.sumar'), { icono: 'mas', alPulsar: function () {
        abrirFormulario('grupo_miembros', null, { fijos: { grupo_id: g.id } });
      } }) : null);
    });
    var salas = de('salas').map(function (s) {
      return item(s.nombre, [UI.opcion(s.plataforma), nombreDe('grupos', s.grupo_id)].filter(Boolean).join(' · '), [
        enlace(t('boton.entrar_clase'), s.enlace, { icono: 'video', estilo: 'primario' }),
        puede('salas', 'E') && docente ? boton(t('boton.editar'), { icono: 'editar', soloIcono: true, alPulsar: function () { abrirFormulario('salas', s); } }) : null]);
    });
    sg.appendChild(listaSimple(grupos.concat(salas)));
    dos.appendChild(sg);

    var sr = UI.seccion(t('tabla.recursos'), nuevo('recursos'));
    sr.appendChild(listaSimple(filas('recursos').filter(function (x) { return x.cohorte_id === c.id || (!x.cohorte_id && (!x.ruta_id || x.ruta_id === c.ruta_id)); })
      .map(function (x) { return item(x.titulo, UI.opcion(x.tipo), enlace(t('boton.abrir'), x.url, { icono: 'enlace' })); })));
    dos.appendChild(sr);
    r.appendChild(dos);

    var sm = UI.seccion(t('tabla.mensajes'));
    sm.appendChild(listaSimple(de('mensajes').slice(-30).map(function (m) {
      return item([nombreDe('personas', m.autor_id), UI.fecha(m.fecha)].filter(Boolean).join(' · '), m.texto, puede('mensajes', 'X') ?
        boton(t('boton.eliminar'), { icono: 'borrar', soloIcono: true, estilo: 'peligro-suave', alPulsar: function () { eliminarFila('mensajes', m); } }) : null);
    })));
    if (puede('mensajes', 'C')) {
      var form = formulario('mensajes', null, { solo: ['texto'], fijos: { cohorte_id: c.id } });
      sm.appendChild(form);
    }
    r.appendChild(sm);
    return r;
  }

  // ---------- Calendario ----------
  var mesVisto = null;
  function calendario() {
    if (!mesVisto) { var n = new Date(); mesVisto = new Date(n.getFullYear(), n.getMonth(), 1); }
    var r = h('div', { clase: 'vista calendario-vista' });
    var items = filas('clases').map(function (c) { return { fecha: c.fecha, hora: c.hora, titulo: c.titulo, enlace: c.enlace, min: c.duracion_min, tipo: 'clase', clase: c }; })
      .concat(filas('eventos').map(function (e) { return { fecha: e.fecha, hora: e.hora, titulo: e.titulo, enlace: e.enlace, tipo: 'evento' }; }))
      .concat(filas('tareas').filter(function (x) { return x.vence; }).map(function (x) { return { fecha: x.vence, titulo: x.titulo, tipo: 'tarea' }; }));
    var a = mesVisto.getFullYear(), m = mesVisto.getMonth();
    var mover = function (d) { mesVisto = new Date(a, m + d, 1); E.pintar(); };
    var nombreMes = mesVisto.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
    var irA = function (iso) { var f = iso ? new Date(iso + 'T12:00:00') : new Date(); mesVisto = new Date(f.getFullYear(), f.getMonth(), 1); E.pintar(); };
    var s = UI.seccion(nombreMes, [boton(t('boton.anterior'), { alPulsar: function () { mover(-1); } }), boton(t('boton.hoy'), { alPulsar: function () { irA(); } }),
      boton(t('boton.siguiente'), { alPulsar: function () { mover(1); } })]);
    var rejilla = h('div', { clase: 'mes' });
    t('calendario.dias').split(',').forEach(function (d) { rejilla.appendChild(h('div', { clase: 'mes-dia-nombre' }, d)); });
    var hueco = (new Date(a, m, 1).getDay() + 6) % 7;
    for (var i = 0; i < hueco; i++) rejilla.appendChild(h('div', { clase: 'mes-celda fuera' }));
    var dias = new Date(a, m + 1, 0).getDate();
    var hoy = new Date().toLocaleDateString('sv-SE');
    for (var d = 1; d <= dias; d++) {
      var iso = a + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
      var delDia = items.filter(function (x) { return x.fecha === iso; });
      rejilla.appendChild(h('div', { clase: 'mes-celda' + (iso === hoy ? ' hoy' : '') + (delDia.length ? ' con' : '') },
        h('span', { clase: 'mes-num' }, d), delDia.map(function (x) {
          return h('span', { clase: 'mes-item ' + x.tipo, title: x.titulo }, (x.hora ? x.hora + ' ' : '') + x.titulo);
        })));
    }
    s.appendChild(rejilla);
    r.appendChild(s);
    var prefijo = a + '-' + String(m + 1).padStart(2, '0');
    var lado = h('div', { clase: 'vista' });
    r.appendChild(lado);
    var fila = function (x) {
      return item(x.titulo, [UI.fecha(x.fecha) || t('sin.fecha'), x.hora, t('calendario.' + x.tipo)].filter(Boolean).join(' · '), [
        x.fecha ? enlace(t('boton.calendario'), UI.calendarioGoogle(x.titulo, x.fecha, x.hora, x.min, x.enlace), { icono: 'calendario' }) : null,
        x.enlace ? enlace(t('boton.abrir'), x.enlace, { icono: 'enlace' }) : null]);
    };
    var sa = UI.seccion(t('calendario.agenda'), puede('eventos', 'C') ? boton(t('boton.nuevo'), { icono: 'mas', alPulsar: function () { abrirFormulario('eventos'); } }) : null);
    var delMes = items.filter(function (x) { return String(x.fecha).indexOf(prefijo) === 0; })
      .sort(function (x, y) { return (x.fecha + x.hora).localeCompare(y.fecha + y.hora); });
    sa.appendChild(listaSimple(delMes.map(fila)));
    if (!delMes.length) { // mes vacío: un botón lleva a lo próximo que sí tiene fecha
      var siguiente = items.map(function (x) { return x.fecha; }).filter(function (f) { return f && f > prefijo + '-31'; }).sort()[0];
      if (siguiente) sa.appendChild(h('div', { clase: 'acciones' }, boton(t('boton.ir_proxima'), { icono: 'calendario', estilo: 'primario', alPulsar: function () { irA(siguiente); } })));
    }
    lado.appendChild(sa);
    var sinFecha = items.filter(function (x) { return !x.fecha; });
    if (sinFecha.length) lado.appendChild(pendientes(sinFecha, fila));
    return r;
  }

  // Lo que no tiene fecha, plegado por curso para que la lista no se haga eterna
  var plegados = {}; // recuerda cuáles quedaron abiertos
  function plegable(clave, rotulo, cantidad, estilo) {
    var d = h('details', { clase: 'pendiente', open: plegados[clave], style: estilo, ontoggle: function () { plegados[clave] = d.open; } },
      h('summary', {}, h('span', {}, rotulo), chip(String(cantidad), 'neutro')));
    return d;
  }
  function pendientes(sinFecha, fila) {
    var s = UI.seccion(t('calendario.sin_fecha') + ' · ' + sinFecha.length);
    var porCurso = {}, sueltos = [];
    sinFecha.forEach(function (x) {
      if (!x.clase) return sueltos.push(x);
      (porCurso[x.clase.cohorte_id] = porCurso[x.clase.cohorte_id] || []).push(x.clase);
    });
    var cursos = todosLosCursos().filter(function (c) { return porCurso[c.id]; });
    var editar = puede('clases', 'E') && rango() >= NUCLEO.RANGO.profesor;
    var grupo = function (c) {
      var clases = porCurso[c.id].sort(function (a, b) { return (a.numero || 0) - (b.numero || 0); });
      var d = plegable(c.id, c.nombre, clases.length, colorEstilo(rutaDe(c).color));
      if (editar) d.appendChild(h('div', { clase: 'acciones' }, boton(t('boton.programar'), { icono: 'calendario', estilo: 'primario', alPulsar: function () { programar(c, clases); } })));
      d.appendChild(listaSimple(clases.map(function (x) {
        return item((x.numero ? x.numero + '. ' : '') + x.titulo, '', editar ? boton(t('boton.poner_fecha'), { icono: 'editar', alPulsar: function () {
          abrirFormulario('clases', x, { solo: ['fecha', 'hora', 'duracion_min', 'plataforma', 'enlace'] });
        } }) : null);
      })));
      return d;
    };
    cursos.filter(enMarcha).forEach(function (c) { s.appendChild(grupo(c)); });
    var otros = cursos.filter(function (c) { return !enMarcha(c); });
    if (otros.length) {
      var caja = plegable('otros', t('calendario.otros'), otros.reduce(function (n, c) { return n + porCurso[c.id].length; }, 0));
      otros.forEach(function (c) { caja.appendChild(grupo(c)); });
      s.appendChild(caja);
    }
    if (sueltos.length) s.appendChild(listaSimple(sueltos.map(fila)));
    return s;
  }

  // Pone fecha a todas las pendientes de un curso, una cada tantos días
  function programar(curso, clases) {
    var conFecha = filas('clases').filter(function (c) { return c.cohorte_id === curso.id && c.fecha; }).map(function (c) { return c.fecha; }).sort();
    var sumar = function (iso, dias) { var f = new Date(iso + 'T12:00:00'); f.setDate(f.getDate() + dias); return f.toLocaleDateString('sv-SE'); };
    var partida = conFecha.length ? sumar(conFecha[conFecha.length - 1], 7) : curso.inicio;
    var enviar = boton(t('boton.programar'), { tipo: 'submit', estilo: 'primario' });
    var form = h('form', { clase: 'formulario' }, h('p', {}, t('programar.ayuda')),
      h('div', { clase: 'campos' },
        UI.campo({ n: 'desde', t: 'fecha', req: true }, partida, { etiqueta: t('programar.primera') }),
        UI.campo({ n: 'hora', t: 'hora' }, curso.hora, { etiqueta: t('campo.hora') }),
        UI.campo({ n: 'cada', t: 'numero', req: true }, 7, { etiqueta: t('programar.cada') })),
      h('div', { clase: 'acciones' }, enviar));
    var cerrar = UI.dialogo(curso.nombre, form);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var d = UI.leerFormulario(form), cada = Math.max(1, parseInt(d.cada, 10) || 7);
      var cambios = clases.map(function (c, i) {
        var cambio = { id: c.id, fecha: sumar(d.desde, i * cada) };
        if (d.hora) cambio.hora = d.hora;
        return cambio;
      });
      enviar.disabled = true;
      hacer('importar', { tabla: 'clases', filas: cambios }, false).then(function (res) {
        cerrar();
        UI.aviso(res.errores.length ? res.errores[0].mensaje : t('aviso.guardado'), res.errores.length ? 'mal' : 'bien');
      }, function () { enviar.disabled = false; });
    });
  }

  // ---------- Asistencia ----------
  function asistencia(claseId) {
    var r = h('div', { clase: 'vista' });
    var clases = filas('clases').slice().sort(function (a, b) { return nombreDe('cohortes', a.cohorte_id).localeCompare(nombreDe('cohortes', b.cohorte_id)) || (a.numero || 0) - (b.numero || 0); });
    if (!clases.length) { r.appendChild(UI.vacio()); return r; }
    // sin elegir: la última clase que ya se hizo y, si no hay, la que viene
    var hoy = hoyIso();
    var hechas = clases.filter(function (c) { return c.fecha && c.fecha <= hoy; }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
    var clase = buscar('clases', claseId) || hechas[0] || proximas(1)[0] || clases[0];
    var grupos = [];
    clases.forEach(function (c) {
      var ultimo = grupos[grupos.length - 1];
      if (!ultimo || ultimo.curso !== c.cohorte_id) grupos.push(ultimo = { curso: c.cohorte_id, clases: [] });
      ultimo.clases.push(c);
    });
    var sel = h('select', { id: 'clase-asistencia', onchange: function () { location.hash = '#/asistencia/' + sel.value; } },
      grupos.map(function (g) {
        return h('optgroup', { label: nombreDe('cohortes', g.curso) }, g.clases.map(function (c) {
          return h('option', { value: c.id }, [(c.numero ? c.numero + '. ' : '') + c.titulo, UI.fecha(c.fecha)].filter(Boolean).join(' · '));
        }));
      }));
    sel.value = clase.id;
    r.appendChild(h('div', { clase: 'campo' }, h('label', { for: 'clase-asistencia' }, t('campo.clase_id') + ' · ' + nombreDe('cohortes', clase.cohorte_id)), sel));
    var inscritos = filas('matriculas').filter(function (m) { return m.cohorte_id === clase.cohorte_id && m.estado === 'activa'; });
    if (!inscritos.length) { r.appendChild(UI.vacio(t('asistencia.sin_matriculados'))); return r; }
    var estados = NUCLEO.campo('asistencia', 'estado').op;
    var form = h('form', { clase: 'formulario panel' });
    inscritos.forEach(function (m) {
      var previo = filas('asistencia').filter(function (a) { return a.clase_id === clase.id && a.persona_id === m.persona_id; })[0];
      form.appendChild(h('fieldset', { clase: 'asistente', 'data-persona': m.persona_id, 'data-id': previo ? previo.id : '' },
        h('legend', {}, nombreDe('personas', m.persona_id)),
        h('div', { clase: 'segmentos' }, estados.map(function (op) {
          return h('label', {}, h('input', { type: 'radio', name: 'a_' + m.persona_id, value: op, marcado: previo && previo.estado === op }), h('span', {}, UI.opcion(op)));
        }))));
    });
    form.appendChild(h('div', { clase: 'acciones' }, boton(t('boton.todos_presentes'), { alPulsar: function () {
      form.querySelectorAll('input[value="presente"]').forEach(function (x) { x.checked = true; });
    } }), boton(t('boton.guardar'), { tipo: 'submit', estilo: 'primario' })));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var cambios = [];
      form.querySelectorAll('fieldset').forEach(function (fs) {
        var m = fs.querySelector('input:checked');
        if (!m) return;
        cambios.push({ id: fs.dataset.id || undefined, clase_id: clase.id, persona_id: fs.dataset.persona, estado: m.value });
      });
      if (!cambios.length) return UI.aviso(t('asistencia.sin_marcas'), 'mal');
      hacer('importar', { tabla: 'asistencia', filas: cambios }, false).then(function (res) {
        UI.aviso(res.errores.length ? res.errores[0].mensaje : t('aviso.guardado'), res.errores.length ? 'mal' : 'bien');
      }, silencio);
    });
    r.appendChild(form);
    return r;
  }

  // ---------- Comunicación ----------
  function comunicacion() {
    var r = h('div', { clase: 'vista' });
    var form = h('form', { clase: 'formulario panel' });
    var canales = NUCLEO.campo('plantillas', 'canal').op;
    var canal = h('select', { id: 'canal', name: 'canal' }, canales.map(function (c) { return h('option', { value: c }, UI.opcion(c)); }));
    var cohorte = h('select', { id: 'destino', name: 'destino' }, h('option', { value: '' }, t('filtro.todos')),
      filas('cohortes').map(function (c) { return h('option', { value: c.id }, c.nombre); }));
    var plantilla = h('select', { id: 'plantilla', name: 'plantilla' }, h('option', { value: '' }, '—'),
      filas('plantillas').map(function (p) { return h('option', { value: p.id }, p.nombre); }));
    var asunto = h('input', { id: 'asunto', name: 'asunto', type: 'text', maxlength: 200 });
    var cuerpo = h('textarea', { id: 'cuerpo', name: 'cuerpo', rows: 6, maxlength: 4000 });
    var personas = h('fieldset', { clase: 'destinatarios' }, h('legend', {}, t('comunicacion.destinatarios')));
    var caja = h('div', { clase: 'marcas' });
    personas.appendChild(h('div', { clase: 'acciones' }, boton(t('boton.marcar_todos'), { alPulsar: function () {
      var v = caja.querySelectorAll('input'), todos = Array.prototype.every.call(v, function (x) { return x.checked; });
      v.forEach(function (x) { x.checked = !todos; });
    } })));
    personas.appendChild(caja);
    var nota = h('p', { clase: 'ayuda', role: 'status' });
    var enviar = boton(t('boton.enviar'), { tipo: 'submit', estilo: 'primario', icono: 'comunicacion' });
    var salida = h('div', {});

    function pintarPersonas() {
      var ids = cohorte.value ? filas('matriculas').filter(function (m) { return m.cohorte_id === cohorte.value && m.estado !== 'retirada'; })
        .map(function (m) { return m.persona_id; }) : null;
      caja.textContent = '';
      var lista = filas('personas').filter(function (p) { return p.id !== E.yo.id && p.estado !== 'inactiva' && (!ids || ids.indexOf(p.id) >= 0); });
      if (!lista.length) caja.appendChild(UI.vacio());
      lista.forEach(function (p) {
        caja.appendChild(h('label', { clase: 'marca' }, h('input', { type: 'checkbox', value: p.id }), h('span', {}, p.nombre)));
      });
    }
    function revisarCanal() {
      nota.textContent = existeNota(canal.value) ? t('comunicacion.nota.' + canal.value) : '';
      enviar.disabled = canal.value === 'sms';
      salida.textContent = '';
    }
    function existeNota(c) { return ['correo', 'whatsapp', 'telegram', 'sms'].indexOf(c) >= 0; }
    canal.addEventListener('change', revisarCanal);
    cohorte.addEventListener('change', pintarPersonas);
    plantilla.addEventListener('change', function () {
      var p = buscar('plantillas', plantilla.value);
      if (!p) return;
      asunto.value = p.asunto; cuerpo.value = p.cuerpo;
      if (p.canal) { canal.value = p.canal; revisarCanal(); }
    });
    var campoDe = function (rotulo, el) { return h('div', { clase: 'campo' + (el.tagName === 'TEXTAREA' ? ' ancho' : '') }, h('label', { for: el.id }, rotulo), el); };
    form.appendChild(h('div', { clase: 'campos' }, campoDe(t('campo.canal'), canal), campoDe(t('campo.cohorte_id'), cohorte),
      campoDe(t('tabla.plantillas'), plantilla), campoDe(t('campo.asunto'), asunto), campoDe(t('campo.cuerpo'), cuerpo)));
    form.appendChild(h('p', { clase: 'ayuda' }, t('comunicacion.variables') + ' {{nombre}}'));
    form.appendChild(personas);
    form.appendChild(nota);
    form.appendChild(h('div', { clase: 'acciones' }, enviar));
    form.appendChild(salida);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ids = Array.prototype.map.call(caja.querySelectorAll('input:checked'), function (x) { return x.value; });
      if (!ids.length || !cuerpo.value.trim()) return UI.aviso(t('comunicacion.falta'), 'mal');
      salida.textContent = '';
      if (canal.value === 'whatsapp') {
        salida.appendChild(listaSimple(ids.map(function (id) {
          var p = buscar('personas', id);
          var url = UI.whatsapp(p.whatsapp, NUCLEO.rellenar(cuerpo.value, { nombre: p.nombre }));
          return item(p.nombre, url ? p.whatsapp : t('comunicacion.sin_numero'), enlace(t('boton.abrir') + ' WhatsApp', url, { icono: 'enlace' }));
        })));
        return;
      }
      enviar.disabled = true;
      DATOS.pedir('enviar', { canal: canal.value, personas: ids, asunto: asunto.value, cuerpo: cuerpo.value }).then(function (res) {
        enviar.disabled = false;
        if (res.demo) return UI.aviso(t('aviso.demo_envio'), 'mal');
        UI.aviso(res.enviados + ' ' + t('comunicacion.enviados') + ' · ' + res.omitidos + ' ' + t('comunicacion.omitidos'));
      }).catch(function (e) { enviar.disabled = false; E.fallo(e); });
    });
    pintarPersonas();
    revisarCanal();
    r.appendChild(form);
    return r;
  }

  // ---------- Asistentes IA ----------
  function agentes() {
    var r = h('div', { clase: 'vista' });
    var activos = filas('agentes').filter(function (a) { return a.activo; });
    if (puede('agentes', 'C')) r.appendChild(h('div', { clase: 'acciones' }, h('a', { clase: 'boton', href: '#/datos/agentes' }, t('boton.administrar'))));
    if (!activos.length) { r.appendChild(UI.vacio()); return r; }
    r.appendChild(h('div', { clase: 'tarjetas' }, activos.map(function (a) {
      var tarjeta = h('article', { clase: 'tarjeta' },
        h('div', { clase: 'tarjeta-cabeza' }, UI.icono('agentes'), h('h2', {}, a.nombre)),
        h('p', {}, a.descripcion), h('p', { clase: 'meta' }, [UI.opcion(a.tipo), a.tipo === 'api' ? UI.opcion(a.proveedor) : ''].filter(Boolean).join(' · ')));
      var esfera = conEfectos(E.config) ? orbeCon(a.tipo === 'api' ? 'reposo' : 'respirando', 'orbe-mini', 220, 1.5) : null;
      if (esfera) tarjeta.insertBefore(h('div', { clase: 'escenario noche' }, esfera.canvas, esfera.rotulo), tarjeta.firstChild);
      var estadoIa = function (nuevo) { if (esfera) esfera.poner(nuevo); };
      if (a.tipo !== 'api') {
        tarjeta.appendChild(h('div', { clase: 'acciones' }, enlace(t('boton.abrir'), a.url, { icono: 'enlace', estilo: 'primario' })));
        return tarjeta;
      }
      var id = 'ia_' + a.id;
      var pregunta = h('textarea', { id: id, rows: 3, maxlength: 4000 });
      var respuesta = h('div', { clase: 'respuesta', role: 'status' });
      var enviar = boton(t('boton.preguntar'), { tipo: 'submit', estilo: 'primario' });
      var form = h('form', {}, h('div', { clase: 'campo' }, h('label', { for: id }, t('agentes.consulta')), pregunta), h('div', { clase: 'acciones' }, enviar), respuesta);
      pregunta.addEventListener('input', function () { estadoIa(pregunta.value.trim() ? 'escuchando' : 'reposo'); });
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        if (!pregunta.value.trim()) return;
        enviar.disabled = true;
        estadoIa('pensando');
        respuesta.textContent = t('cargando');
        DATOS.pedir('ia', { agente_id: a.id, mensaje: pregunta.value }).then(function (x) {
          respuesta.textContent = x.demo ? t('agentes.demo') : x.respuesta;
          estadoIa('componiendo');
          setTimeout(function () { estadoIa('reposo'); }, 4000);
        }).catch(function (e) {
          estadoIa('reposo');
          respuesta.textContent = e.message;
          if (e.codigo === 'sesion') E.fallo(e);
        }).finally(function () { enviar.disabled = false; });
      });
      tarjeta.appendChild(form);
      return tarjeta;
    })));
    return r;
  }

  // ---------- Gráfica de impacto ----------
  function conEfectos(cfg) { return (cfg || {}).mostrar_universo !== 'no'; }
  function inmersivo(cfg) { return conEfectos(cfg) && (cfg || {}).visual_estilo !== 'clasico'; }
  function fondoVivo(destino, cfg) {
    var canvas = h('canvas', { clase: 'aurora', 'aria-hidden': 'true' });
    destino.appendChild(canvas);
    EFECTOS.aurora(canvas, [EFECTOS.rgb(cfg.color_brillo_1, '#6D28D9'), EFECTOS.rgb(cfg.color_brillo_2, '#DB2777'),
      EFECTOS.rgb(cfg.color_brillo_3, '#0E9AA7'), EFECTOS.rgb(cfg.color_noche, '#07060D')]);
  }
  function orbeCon(estado, clase, puntos, grano) {
    var canvas = h('canvas', { clase: clase, 'aria-hidden': 'true' });
    var rotulo = h('span', { clase: 'estado-ia' }, t('estado_ia.' + estado));
    var control = EFECTOS.orbe(canvas, { estado: estado, puntos: puntos, grano: grano });
    return { canvas: canvas, rotulo: rotulo, poner: function (nuevo) { control.estado(nuevo); rotulo.textContent = t('estado_ia.' + nuevo); } };
  }
  // Camino de ampolletas con su texto debajo, para que se lea sin depender del dibujo
  function camino(cfg, estaciones, descripcion, inicio) {
    var canvas = h('canvas', { clase: 'camino', role: 'img', tabindex: 0, 'aria-label': descripcion + '. ' + t('recorrido.ayuda') });
    var cuenta = h('span', { clase: 'meta' }), titulo = h('strong', {}), detalle = h('span', { clase: 'meta' });
    var mostrar = function (i) {
      cuenta.textContent = (i + 1) + ' / ' + estaciones.length;
      titulo.textContent = estaciones[i].titulo;
      detalle.textContent = estaciones[i].detalle || '';
    };
    var control = EFECTOS.recorrido(canvas, estaciones, { luz: cfg.color_luz, fondo: cfg.color_noche, alCambiar: mostrar });
    mostrar(0);
    if (inicio > 0) control.ir(inicio);
    return h('div', { clase: 'camino-caja noche' }, canvas, h('div', { clase: 'camino-pie' },
      boton(t('boton.anterior'), { alPulsar: function () { control.mover(-1); } }),
      h('div', { clase: 'camino-texto', 'aria-live': 'polite' }, cuenta, titulo, detalle),
      boton(t('boton.siguiente'), { alPulsar: function () { control.mover(1); } })));
  }
  function botonPausa() {
    var b = boton(EFECTOS.pausado() ? t('boton.animar') : t('boton.pausar'), { icono: 'pausa', estilo: 'pausa-fx', alPulsar: function () {
      b.querySelector('span').textContent = EFECTOS.alternarPausa() ? t('boton.animar') : t('boton.pausar');
    } });
    return b;
  }
  function capas() {
    var n = [1, 2, 3, 4];
    return h('div', { clase: 'capas-caja' },
      EFECTOS.capas(h('div', { clase: 'capas', 'aria-hidden': 'true' }, n.map(function (i) { return h('div', { clase: 'capa', style: '--i:' + (i - 1) }, h('span', {}, '0' + i)); }))),
      h('ol', { clase: 'capas-lista' }, n.map(function (i) { return h('li', {}, h('span', { clase: 'numero' }, i), h('strong', {}, t('capas.' + i))); })));
  }

  // ---------- Red 3D ----------
  function lienzo(grafo, descripcion, alto) {
    var canvas = h('canvas', { clase: 'lienzo ' + (alto || ''), role: 'img', tabindex: 0, 'aria-label': descripcion });
    var control;
    var pausa = boton(t('boton.pausar'), { icono: 'pausa', estilo: 'plano', alPulsar: function () {
      var p = control.pausar();
      pausa.querySelector('span').textContent = p ? t('boton.animar') : t('boton.pausar');
    } });
    var estilo = getComputedStyle(document.body);
    var color = function (variable, otro) { return estilo.getPropertyValue(variable).trim() || otro; };
    control = TRES.crear(canvas, grafo, { linea: color('--primario', '#9C4A20'), texto: color('--texto', '#241C14'),
      caja: color('--superficie-solida', color('--superficie', '#FFFFFF')) });
    if (control.pausado()) pausa.querySelector('span').textContent = t('boton.animar');
    return h('div', { clase: 'escena' }, canvas, pausa);
  }
  function red() {
    var r = h('div', { clase: 'vista' });
    var nodos = [], enlaces = [], indice = {};
    var cfg = E.config;
    var poner = function (id, nivel, color, nombre) { indice[id] = nodos.length; nodos.push({ nivel: nivel, color: color, nombre: nombre }); };
    var unir = function (a, b) { if (indice[a] !== undefined && indice[b] !== undefined) enlaces.push([indice[a], indice[b]]); };
    filas('rutas').forEach(function (x) { poner(x.id, 0, x.color || cfg.color_primario, x.nombre); });
    filas('cohortes').forEach(function (x) { poner(x.id, 1, cfg.color_acento, x.nombre); unir(x.id, x.ruta_id); });
    filas('empresas').forEach(function (x) { poner(x.id, 1, '#2F6F6A', x.nombre); });
    // las personas toman el color del texto, que cambia con el fondo claro u oscuro
    filas('personas').slice(0, 300).forEach(function (x) { poner(x.id, 2, null, x.nombre); });
    filas('matriculas').forEach(function (m) { unir(m.persona_id, m.cohorte_id); });
    filas('cohortes').forEach(function (c) { unir(c.profesor_id, c.id); });
    filas('rutas').forEach(function (x) { unir(x.coordinador_id, x.id); });
    filas('empresas').forEach(function (x) { unir(x.id, x.coordinador_id); });
    var resumen = ['rutas', 'cohortes', 'personas', 'empresas'].map(function (k) { return t('tabla.' + k) + ': ' + filas(k).length; }).join(' · ');
    var s = UI.seccion(t('red.titulo'));
    s.appendChild(lienzo({ nodos: nodos, enlaces: enlaces }, t('red.titulo') + ': ' + resumen, 'alto'));
    s.appendChild(h('ul', { clase: 'leyenda' }, rutasOrdenadas().map(function (x) {
      var cursos = cursosDe(x.id);
      return h('li', { style: colorEstilo(x.color) },
        cursos.length ? h('a', { href: '#/aula/' + cursoPreferido(cursos).id }, x.nombre) : h('span', {}, x.nombre),
        h('small', {}, t('tabla.cohortes') + ': ' + cursos.length));
    })));
    s.appendChild(h('p', { clase: 'ayuda' }, t('red.ayuda')));
    s.appendChild(h('p', {}, resumen));
    r.appendChild(s);
    return r;
  }

  // ---------- Apariencia ----------
  var filtroTextos = '';
  function apariencia() {
    var r = h('div', { clase: 'vista' });
    var form = h('form', { clase: 'formulario panel' });
    var campos = h('div', { clase: 'campos' });
    var cfg = filas('config');
    var elegir = { visual_estilo: ['inmersivo', 'clasico'], mostrar_universo: ['si', 'no'] };
    cfg.forEach(function (c) {
      var tipo = elegir[c.clave] ? 'lista' : c.clave.indexOf('color_') === 0 ? 'color' : c.clave === 'logo_url' ? 'url' : 'texto';
      var opciones = (elegir[c.clave] || []).map(function (v) { return { v: v, l: UI.opcion(v) }; });
      var caja = UI.campo({ n: c.id, t: tipo }, c.valor, { etiqueta: t('config.' + c.clave), opciones: opciones });
      var entrada = caja.querySelector('input, select');
      entrada.dataset.original = entrada.value;
      campos.appendChild(caja);
    });
    form.appendChild(h('h2', {}, t('tabla.config')));
    form.appendChild(h('div', { clase: 'marca-vista' }, UI.imagen(E.config.logo_url, E.config.nombre_portal, 'logo', t('hueco.logo')), h('strong', {}, E.config.nombre_portal)));
    form.appendChild(campos);
    form.appendChild(h('div', { clase: 'acciones' }, boton(t('boton.guardar'), { tipo: 'submit', estilo: 'primario' })));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var cambios = [];
      Array.prototype.forEach.call(form.elements, function (el) {
        if (el.name && el.value !== el.dataset.original) cambios.push({ id: el.name, valor: el.value });
      });
      guardarVarios('config', cambios);
    });
    r.appendChild(form);

    var st = UI.seccion(t('tabla.textos'));
    var busca = h('input', { type: 'search', clase: 'busca', 'aria-label': t('buscar'), placeholder: t('buscar'), valor: filtroTextos });
    var formT = h('form', { clase: 'formulario' });
    var lista = h('div', { clase: 'campos textos' });
    function pintar() {
      lista.textContent = '';
      var q = filtroTextos.toLowerCase();
      filas('textos').filter(function (x) { return !q || (x.clave + ' ' + x.valor).toLowerCase().indexOf(q) >= 0; }).slice(0, 40).forEach(function (x) {
        // los textos largos van en un cuadro grande: en una sola línea se perderían los saltos
        var largo = x.clave.indexOf('legal.') === 0 || String(x.valor).length > 70 || String(x.valor).indexOf('\n') >= 0;
        var caja = UI.campo({ n: x.id, t: largo ? 'largo' : 'texto' }, x.valor, { etiqueta: x.clave });
        var entrada = caja.querySelector('input, textarea');
        entrada.dataset.original = entrada.value;
        lista.appendChild(caja);
      });
    }
    busca.addEventListener('input', function () { filtroTextos = busca.value; pintar(); });
    formT.appendChild(lista);
    formT.appendChild(h('div', { clase: 'acciones' }, boton(t('boton.guardar'), { tipo: 'submit', estilo: 'primario' }),
      h('a', { clase: 'boton', href: '#/datos/textos' }, t('boton.administrar'))));
    formT.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var cambios = [];
      Array.prototype.forEach.call(formT.elements, function (el) {
        if (el.name && el.value !== el.dataset.original) cambios.push({ id: el.name, valor: el.value });
      });
      guardarVarios('textos', cambios);
    });
    st.appendChild(h('p', { clase: 'ayuda' }, t('apariencia.ayuda')));
    st.appendChild(busca);
    st.appendChild(formT);
    pintar();
    r.appendChild(st);
    return r;
  }
  function guardarVarios(tabla, cambios) {
    if (!cambios.length) return UI.aviso(t('aviso.sin_cambios'));
    hacer('importar', { tabla: tabla, filas: cambios.slice(0, 200) }, false).then(function (res) {
      UI.aviso(res.errores.length ? res.errores[0].mensaje : t('aviso.guardado'), res.errores.length ? 'mal' : 'bien');
    }, silencio);
  }

  // ---------- Permisos ----------
  var rolVisto = 'admin';
  function permisos() {
    var r = h('div', { clase: 'vista' });
    var editable = E.yo.rol === 'root';
    var roles = NUCLEO.ROLES.filter(function (x) { return x !== 'root'; });
    var sel = h('select', { id: 'rol-permisos', onchange: function () { rolVisto = sel.value; E.pintar(); } },
      roles.map(function (x) { return h('option', { value: x }, t('rol.' + x)); }));
    sel.value = rolVisto;
    r.appendChild(h('div', { clase: 'campo' }, h('label', { for: 'rol-permisos' }, t('campo.rol')), sel));
    r.appendChild(h('p', { clase: 'ayuda' }, editable ? t('permisos.ayuda') : t('permisos.solo_root')));
    var letras = [['V', 'ver'], ['C', 'crear'], ['E', 'editar'], ['X', 'eliminar']];
    var actual = function (tabla) {
      var fila = filas('permisos').filter(function (p) { return p.rol === rolVisto && p.tabla === tabla; })[0];
      var base = NUCLEO.permisoBase(rolVisto, tabla);
      var v = {};
      letras.forEach(function (l) { v[l[1]] = fila ? !!fila[l[1]] : base.indexOf(l[0]) >= 0; });
      return { fila: fila, v: v };
    };
    var form = h('form', { clase: 'formulario' });
    var cuerpo = NUCLEO.TABLAS.filter(function (x) { return x !== 'bitacora' && x !== 'permisos'; }).map(function (tabla) {
      var a = actual(tabla);
      return h('tr', { 'data-tabla': tabla }, h('th', { scope: 'row' }, t('tabla.' + tabla)), letras.map(function (l) {
        return h('td', {}, h('label', { clase: 'marca sola' }, h('input', { type: 'checkbox', 'data-letra': l[1], marcado: a.v[l[1]], disabled: !editable,
          'aria-label': t('tabla.' + tabla) + ': ' + t('campo.' + l[1]) })));
      }));
    });
    form.appendChild(h('div', { clase: 'tabla-caja' }, h('table', { clase: 'matriz' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('col.tabla')), letras.map(function (l) { return h('th', { scope: 'col' }, t('campo.' + l[1])); }))),
      h('tbody', {}, cuerpo))));
    if (editable) form.appendChild(h('div', { clase: 'acciones' }, boton(t('boton.guardar'), { tipo: 'submit', estilo: 'primario' })));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var cambios = [];
      form.querySelectorAll('tr[data-tabla]').forEach(function (tr) {
        var tabla = tr.dataset.tabla, a = actual(tabla), nuevo = { rol: rolVisto, tabla: tabla }, distinto = false;
        tr.querySelectorAll('input').forEach(function (i) {
          nuevo[i.dataset.letra] = i.checked;
          if (i.checked !== a.v[i.dataset.letra]) distinto = true;
        });
        if (!distinto) return;
        if (a.fila) nuevo.id = a.fila.id;
        cambios.push(nuevo);
      });
      guardarVarios('permisos', cambios);
    });
    r.appendChild(form);
    return r;
  }

  // ---------- Perfil ----------
  function perfil() {
    var r = h('div', { clase: 'vista' });
    var s = UI.seccion(E.yo.nombre);
    s.appendChild(h('p', { clase: 'meta' }, E.yo.correo + ' · ' + t('rol.' + E.yo.rol)));
    s.appendChild(formulario('personas', E.yo, { solo: ES.personas.campos.filter(function (c) { return c.propio; }).map(function (c) { return c.n; }) }));
    r.appendChild(s);
    return r;
  }

  // ---------- Público ----------
  function publico(p) {
    var cfg = p.config;
    var efectos = conEfectos(cfg), noche = inmersivo(cfg);
    var raiz = h('div', { clase: 'publico' + (noche ? ' noche inmersivo' : '') });
    raiz.appendChild(h('header', { clase: 'cabecera' },
      h('a', { clase: 'marca-portal', href: '#/' }, UI.imagen(cfg.logo_url, '', 'logo', t('hueco.logo')), h('span', {}, cfg.nombre_portal)),
      h('a', { clase: 'boton primario', href: DATOS.sesion.leer() ? '#/panel' : '#/ingresar' }, t('boton.ingresar'))));
    var main = h('main', { id: 'contenido', tabindex: -1 });
    var colores = p.rutas.map(function (x) { return x.color; }).filter(Boolean);
    if (!colores.length) colores = [cfg.color_primario, cfg.color_acento];
    var hero = h('section', { clase: 'hero' },
      h('div', {}, h('p', { clase: 'sobre' }, t('publico.etiqueta')), h('h1', {}, t('publico.titulo')), h('p', { clase: 'bajada' }, t('publico.subtitulo')),
        h('div', { clase: 'acciones' }, boton(t('boton.inscribirme'), { estilo: 'primario grande', alPulsar: function () {
          document.getElementById('inscripcion').scrollIntoView(); document.querySelector('#inscripcion input').focus();
        } }))));
    if (noche) {
      fondoVivo(hero, cfg);
      var esfera = orbeCon('reposo', 'orbe-hero', 620, 1.9);
      hero.appendChild(h('div', { clase: 'orbe-caja', role: 'img', 'aria-label': t('publico.orbe') }, esfera.canvas, esfera.rotulo));
      var turno = 0, montado = false;
      var rueda = setInterval(function () {
        if (esfera.canvas.isConnected) montado = true;
        else if (montado) return clearInterval(rueda);
        if (!EFECTOS.pausado() && !document.hidden) esfera.poner(EFECTOS.ESTADOS[++turno % EFECTOS.ESTADOS.length]);
      }, 3600);
    } else if (efectos) hero.appendChild(lienzo(TRES.demoDecorativa(60, colores.concat([cfg.color_acento])), t('publico.universo')));
    main.appendChild(hero);
    var pasos = Math.max(0, Math.min(8, parseInt(cfg.recorrido_pasos === undefined ? '4' : cfg.recorrido_pasos, 10) || 0));
    if (efectos && pasos) {
      var estaciones = [];
      for (var i = 1; i <= pasos; i++) estaciones.push({ titulo: t('recorrido.paso' + i), lista: true });
      main.appendChild(h('section', { clase: 'bloque' }, h('h2', {}, t('publico.recorrido')), camino(cfg, estaciones, t('publico.recorrido'), 0)));
    }

    var bloque = function (clave, hijos) {
      return h('section', { clase: 'bloque' }, h('h2', {}, t(clave)), hijos.length ? h('div', { clase: 'tarjetas' }, hijos) : UI.vacio());
    };
    main.appendChild(bloque('publico.rutas', p.rutas.slice().sort(function (a, b) { return (a.orden || 0) - (b.orden || 0); }).map(function (x) {
      var tarjeta = h('article', { clase: 'tarjeta ruta', style: x.color ? '--ruta:' + x.color : null },
        UI.imagen(x.imagen_url, '', 'portada', t('hueco.imagen')), h('h3', {}, x.nombre), h('p', {}, x.descripcion),
        h('ul', { clase: 'lista' }, p.cohortes.filter(function (c) { return c.ruta_id === x.id; })
          .sort(function (a, b) { return (a.inicio || '9999').localeCompare(b.inicio || '9999'); }).map(function (c) {
            return item(c.nombre, [UI.fecha(c.inicio) || t('sin.fecha'), c.dia, c.hora].filter(Boolean).join(' · '));
          })));
      return noche ? EFECTOS.holo(tarjeta) : tarjeta;
    })));
    if (efectos) main.appendChild(h('section', { clase: 'bloque' }, h('h2', {}, t('publico.capas')), capas()));
    if (p.eventos.length) main.appendChild(bloque('publico.eventos', p.eventos.slice().sort(function (a, b) {
      return (a.fecha || '9999').localeCompare(b.fecha || '9999');
    }).map(function (e) {
      return h('article', { clase: 'tarjeta' }, h('h3', {}, e.titulo),
        h('p', { clase: 'meta' }, [UI.opcion(e.tipo), UI.fecha(e.fecha) || t('sin.fecha'), e.hora].filter(Boolean).join(' · ')),
        e.enlace ? h('div', { clase: 'acciones' }, enlace(t('boton.abrir'), e.enlace, { icono: 'enlace' })) : null);
    })));
    if (p.productos.length) main.appendChild(bloque('publico.productos', p.productos.map(function (x) {
      return h('article', { clase: 'tarjeta' }, UI.imagen(x.imagen_url, '', 'portada', t('hueco.imagen')), h('h3', {}, x.nombre), h('p', {}, x.descripcion),
        h('p', { clase: 'precio' }, x.precio !== '' ? [x.moneda || cfg.moneda, Number(x.precio).toLocaleString('es-CL')].join(' ') : t('hueco.precio')),
        x.url ? h('div', { clase: 'acciones' }, enlace(t('boton.abrir'), x.url, { icono: 'enlace' })) : null);
    })));
    main.appendChild(inscripcion(p));
    raiz.appendChild(main);
    if (efectos) raiz.appendChild(botonPausa());
    raiz.appendChild(h('footer', { clase: 'pie' }, h('p', {}, t('publico.pie')), h('div', { clase: 'acciones' }, enlacePrivacidad(),
      cfg.correo_contacto ? enlace(cfg.correo_contacto, 'mailto:' + cfg.correo_contacto) : h('span', { clase: 'hueco' }, t('hueco.correo')),
      UI.whatsapp(cfg.whatsapp_contacto) ? enlace('WhatsApp', UI.whatsapp(cfg.whatsapp_contacto)) : h('span', { clase: 'hueco' }, t('hueco.whatsapp')))));
    return raiz;
  }

  function enlacePrivacidad() {
    return h('a', { href: '#/privacidad', target: '_blank', rel: 'noopener' }, t('legal.privacidad_titulo'));
  }
  // Texto legal guardado en la base: líneas "## " son subtítulos y "- " viñetas
  function privacidad(p) {
    var cfg = p.config;
    var main = h('main', { id: 'contenido', tabindex: -1, clase: 'legal' }, h('h1', {}, t('legal.privacidad_titulo')));
    var lista = null;
    String(t('legal.privacidad')).split('\n').forEach(function (linea) {
      var l = linea.trim();
      if (!l) { lista = null; return; }
      if (l.indexOf('- ') === 0) {
        if (!lista) { lista = h('ul', {}); main.appendChild(lista); }
        lista.appendChild(h('li', {}, l.slice(2)));
        return;
      }
      lista = null;
      main.appendChild(l.indexOf('## ') === 0 ? h('h2', {}, l.slice(3)) : h('p', {}, l));
    });
    main.appendChild(h('p', {}, h('a', { href: '#/' }, t('boton.volver'))));
    return h('div', {},
      h('header', { clase: 'cabecera' },
        h('a', { clase: 'marca-portal', href: '#/' }, UI.imagen(cfg.logo_url, '', 'logo', t('hueco.logo')), h('span', {}, cfg.nombre_portal))),
      main);
  }

  function inscripcion(p) {
    var s = h('section', { clase: 'bloque inscripcion', id: 'inscripcion' }, h('h2', {}, t('publico.inscripcion')));
    var form = h('form', { clase: 'formulario panel' });
    var campos = h('div', { clase: 'campos' });
    ['nombre', 'correo', 'whatsapp', 'comuna', 'oficio', 'ruta_id', 'mensaje'].forEach(function (n) {
      var def = NUCLEO.campo('inscripciones', n);
      campos.appendChild(UI.campo(def, '', { etiqueta: UI.etiqueta('inscripciones', n),
        opciones: n === 'ruta_id' ? p.rutas.slice().sort(function (a, b) { return (a.orden || 0) - (b.orden || 0); })
          .map(function (r) { return { v: r.id, l: r.nombre }; }) : null }));
    });
    form.appendChild(campos);
    ['datos', 'grabacion', 'red'].forEach(function (k) {
      var def = { n: 'consent_' + k, t: 'bool', req: k === 'datos' };
      form.appendChild(UI.campo(def, false, { etiqueta: t('consent.' + k) }));
    });
    form.appendChild(h('p', { clase: 'ayuda' }, enlacePrivacidad()));
    var error = h('p', { clase: 'error', role: 'alert' });
    var enviar = boton(t('boton.inscribirme'), { tipo: 'submit', estilo: 'primario grande' });
    form.appendChild(error);
    form.appendChild(h('div', { clase: 'acciones' }, enviar));
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      enviar.disabled = true;
      error.textContent = '';
      DATOS.pedir('inscribir', UI.leerFormulario(form)).then(function () {
        form.textContent = '';
        form.appendChild(h('p', { clase: 'gracias', role: 'status' }, UI.icono('check'), t('inscripcion.gracias')));
      }).catch(function (e) { enviar.disabled = false; error.textContent = e.message; });
    });
    s.appendChild(form);
    return s;
  }

  return {
    estado: E, puede: puede, filas: filas,
    panel: panel, aula: aula, calendario: calendario, asistencia: asistencia, comunicacion: comunicacion, agentes: agentes,
    inmersivo: inmersivo, fondoVivo: fondoVivo, cabeceraVista: cabeceraVista, red: red, apariencia: apariencia, permisos: permisos, perfil: perfil, grilla: grilla, publico: publico, privacidad: privacidad
  };
})();
