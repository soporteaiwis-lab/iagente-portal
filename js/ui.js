/* Componentes. Todo texto entra con textContent: nunca se interpreta como HTML. */
var UI = (function () {
  'use strict';
  var textos = {}, serie = 0;

  function ponerTextos(m) { textos = m || {}; }
  function t(clave) {
    if (textos[clave] !== undefined && textos[clave] !== '') return textos[clave];
    return NUCLEO.TEXTOS_BASE[clave] !== undefined ? NUCLEO.TEXTOS_BASE[clave] : clave;
  }
  function existe(clave) { return textos[clave] !== undefined || NUCLEO.TEXTOS_BASE[clave] !== undefined; }
  function etiqueta(tabla, campo) {
    return existe('campo.' + tabla + '.' + campo) ? t('campo.' + tabla + '.' + campo) : t('campo.' + campo);
  }
  function opcion(v) { return existe('op.' + v) ? t('op.' + v) : v; }
  // 2027-01-12 se lee "mar 12 ene 2027"; las marcas con hora muestran también la hora
  function fecha(v) {
    var s = String(v || '');
    var soloDia = /^\d{4}-\d{2}-\d{2}$/.test(s);
    if (!soloDia && !/^\d{4}-\d{2}-\d{2}T/.test(s)) return s;
    var d = new Date(soloDia ? s + 'T12:00:00' : s);
    if (isNaN(d.getTime())) return s;
    var o = soloDia ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
      : { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false };
    return d.toLocaleString('es-CL', o).replace(/[.,]/g, '');
  }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === undefined || v === null || v === false) return;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'clase') el.className = v;
      else if (k === 'valor') el.value = v;
      else if (k === 'marcado') el.checked = !!v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) agregar(el, arguments[i]);
    return el;
  }
  function agregar(el, hijo) {
    if (hijo === undefined || hijo === null || hijo === false) return;
    if (Array.isArray(hijo)) hijo.forEach(function (x) { agregar(el, x); });
    else el.appendChild(hijo.nodeType ? hijo : document.createTextNode(String(hijo)));
  }

  // ---------- Iconos SVG ----------
  var TRAZOS = {
    inicio: 'M3 11l9-8 9 8M5 10v10h14V10', aula: 'M3 5h18v11H3zM8 21h8M12 16v5', calendario: 'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4',
    asistencia: 'M9 11l3 3 8-8M20 12v8H4V4h11', comunicacion: 'M4 5h16v11H9l-5 4z', agentes: 'M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM18 16l1 3 2 1-2 1',
    red: 'M6 7a2 2 0 100-.1M18 6a2 2 0 100-.1M12 18a2 2 0 100-.1M7 8l4 9M17 7l-4 10M8 6h8', apariencia: 'M12 3a9 9 0 100 18c2 0 1-3 3-3h3a3 3 0 003-3c0-7-4-12-9-12zM7 12h.1M10 8h.1M15 8h.1',
    permisos: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4', perfil: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
    tabla: 'M3 5h18v14H3zM3 10h18M9 10v9', mas: 'M12 5v14M5 12h14', editar: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', borrar: 'M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13',
    cerrar: 'M6 6l12 12M18 6L6 18', menu: 'M4 6h16M4 12h16M4 18h16', salir: 'M10 4H5v16h5M14 8l4 4-4 4M8 12h10', enlace: 'M14 4h6v6M20 4l-9 9M18 13v7H4V6h7',
    bajar: 'M12 4v11M7 11l5 5 5-5M4 20h16', subir: 'M12 16V5M7 9l5-5 5 5M4 20h16', pausa: 'M8 5v14M16 5v14', jugar: 'M7 5l12 7-12 7z',
    campana: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4', video: 'M3 6h13v12H3zM16 10l5-3v10l-5-3z', check: 'M5 13l4 4L19 7',
    rutas: 'M6 19a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM8 17h7a3 3 0 000-6H9a3 3 0 010-6h7',
    modulos: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', cohortes: 'M12 4L2 9l10 5 10-5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
    clases: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13',
    grupos: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M17 15c2 .5 4 2 4 5',
    grupo_miembros: 'M10 11a3 3 0 100-6 3 3 0 000 6zM4 20c0-3 3-5 6-5M17 13v8M13 17h8', salas: 'M3 5h18v12H3zM9 9l6 3-6 3zM8 21h8',
    tareas: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12l2 2 4-4M8 18h8', entregas: 'M4 13v7h16v-7M12 3v11M8 10l4 4 4-4',
    recursos: 'M3 7h6l2 2h10v11H3z', personas: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-7 8-7s8 3 8 7',
    matriculas: 'M3 5h18v14H3zM8 11a2 2 0 100-4 2 2 0 000 4zM5 16c1-3 5-3 6 0M14 9h5M14 13h4',
    inscripciones: 'M5 3h10l4 4v14H5zM14 3v5h5M9 14h6M12 11v6', eventos: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
    mensajes: 'M4 4h16v12H8l-4 4zM8 9h8M8 12h5', notificaciones: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4', plantillas: 'M4 4h16v5H4zM4 12h7v8H4zM14 12h6M14 16h6M14 20h4',
    productos: 'M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8', empresas: 'M4 21V4h10v17M14 9h6v12M2 21h20M7 8h4M7 12h4M7 16h4',
    pases: 'M3 7h18v3a2 2 0 000 4v3H3v-3a2 2 0 000-4zM14 7v10', config: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
    textos: 'M4 6V4h16v2M12 4v16M9 20h6', bitacora: 'M12 3a9 9 0 109 9 9 9 0 00-9-9zM12 7v5l4 2'
  };
  function icono(nombre) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'icono');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', TRAZOS[nombre] || TRAZOS.tabla);
    svg.appendChild(p);
    return svg;
  }

  function boton(texto, o) {
    o = o || {};
    return h('button', { type: o.tipo || 'button', clase: 'boton ' + (o.estilo || ''), onclick: o.alPulsar,
      'aria-label': o.soloIcono ? texto : null, title: o.soloIcono ? texto : null, disabled: o.deshabilitado },
      o.icono ? icono(o.icono) : null, o.soloIcono ? null : h('span', {}, texto));
  }
  function urlSegura(u) { return /^(https?:\/\/|mailto:)/i.test(String(u || '')) ? String(u) : ''; }
  function enlace(texto, url, o) {
    o = o || {};
    if (!urlSegura(url)) return h('span', { clase: 'boton inactivo', 'aria-disabled': 'true' }, o.icono ? icono(o.icono) : null, h('span', {}, texto));
    return h('a', { clase: 'boton ' + (o.estilo || ''), href: urlSegura(url), target: '_blank', rel: 'noopener noreferrer' },
      o.icono ? icono(o.icono) : null, h('span', {}, texto));
  }
  // Espacio reservado para una imagen que se define en la base de datos
  function imagen(url, alt, clase, marcador) {
    if (urlSegura(url)) return h('img', { clase: clase, src: url, alt: alt, loading: 'lazy' });
    return h('span', { clase: clase + ' hueco' }, marcador);
  }

  function aviso(texto, tipo) {
    var caja = h('div', { clase: 'aviso ' + (tipo || 'bien') }, icono(tipo === 'mal' ? 'cerrar' : 'check'), h('span', {}, texto));
    document.getElementById('avisos').appendChild(caja);
    setTimeout(function () { caja.remove(); }, tipo === 'mal' ? 7000 : 3500);
  }

  // ---------- Diálogos ----------
  function dialogo(titulo, cuerpo) {
    var previo = document.activeElement;
    var id = 'dlg' + (++serie);
    var d = h('dialog', { clase: 'dialogo', 'aria-labelledby': id });
    function cerrar() { d.close(); d.remove(); if (previo && previo.focus) previo.focus(); }
    d.addEventListener('cancel', function (e) { e.preventDefault(); cerrar(); });
    d.appendChild(h('div', { clase: 'dialogo-cabeza' }, h('h2', { id: id }, titulo),
      boton(t('boton.cerrar'), { icono: 'cerrar', soloIcono: true, estilo: 'plano', alPulsar: cerrar })));
    d.appendChild(cuerpo);
    document.body.appendChild(d);
    d.showModal();
    return cerrar;
  }
  function confirmar(titulo, texto, accionTexto) {
    return new Promise(function (resolver) {
      var cuerpo = h('div', { clase: 'dialogo-cuerpo' });
      var cerrar = dialogo(titulo, cuerpo);
      var fin = function (v) { cerrar(); resolver(v); };
      cuerpo.appendChild(h('p', {}, texto));
      cuerpo.appendChild(h('div', { clase: 'acciones' },
        boton(t('boton.cancelar'), { alPulsar: function () { fin(false); } }),
        boton(accionTexto, { estilo: 'peligro', alPulsar: function () { fin(true); } })));
      cuerpo.parentNode.addEventListener('cancel', function () { resolver(false); });
    });
  }

  // ---------- Campos de formulario ----------
  function control(def, valor, opciones) {
    var id = 'c' + (++serie);
    var el;
    if (def.t === 'largo') el = h('textarea', { id: id, name: def.n, rows: 4, valor: valor || '' });
    else if (def.t === 'bool') el = h('input', { id: id, name: def.n, type: 'checkbox', marcado: NUCLEO.esBool(valor) });
    else if (def.t === 'lista' || def.t === 'ref') {
      el = h('select', { id: id, name: def.n }, h('option', { value: '' }, '—'),
        (opciones || []).map(function (o) { return h('option', { value: o.v }, o.l); }));
      el.value = valor || '';
    } else {
      var tipos = { numero: 'number', fecha: 'date', hora: 'time', url: 'url', correo: 'email', color: 'color' };
      el = h('input', { id: id, name: def.n, type: tipos[def.t] || 'text', step: def.t === 'numero' ? 'any' : null,
        autocomplete: def.t === 'correo' ? 'email' : null, valor: valor === undefined ? '' : valor });
    }
    return el;
  }
  function campo(def, valor, o) {
    o = o || {};
    var el = control(def, valor, o.opciones);
    if (def.req) el.required = true;
    if (o.deshabilitado) el.disabled = true;
    var texto = o.etiqueta || def.n;
    var rotulo = h('label', { for: el.id }, texto, def.req ? h('span', { clase: 'obligatorio', 'aria-hidden': 'true' }, ' *') : null);
    var caja = def.t === 'bool'
      ? h('div', { clase: 'campo casilla' }, el, rotulo)
      : h('div', { clase: 'campo' + (def.t === 'largo' ? ' ancho' : '') }, rotulo, el);
    return caja;
  }
  function leerFormulario(form) {
    var r = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.disabled) return;
      r[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return r;
  }

  // ---------- CSV ----------
  function aCSV(filas, columnas) {
    function celda(v) {
      var s = v === undefined || v === null ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // que Excel no lo ejecute como fórmula
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return [columnas.map(celda).join(';')].concat(filas.map(function (f) {
      return columnas.map(function (c) { return celda(f[c]); }).join(';');
    })).join('\r\n');
  }
  function deCSV(texto) {
    texto = String(texto).replace(/^﻿/, '');
    var primera = texto.split(/\r?\n/)[0] || '';
    var sep = (primera.match(/;/g) || []).length >= (primera.match(/,/g) || []).length ? ';' : ',';
    var filas = [], fila = [], valor = '', dentro = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto[i];
      if (dentro) {
        if (c === '"' && texto[i + 1] === '"') { valor += '"'; i++; }
        else if (c === '"') dentro = false;
        else valor += c;
      } else if (c === '"') dentro = true;
      else if (c === sep) { fila.push(valor); valor = ''; }
      else if (c === '\n') { fila.push(valor); filas.push(fila); fila = []; valor = ''; }
      else if (c !== '\r') valor += c;
    }
    if (valor !== '' || fila.length) { fila.push(valor); filas.push(fila); }
    var cabeza = (filas.shift() || []).map(function (s) { return s.trim(); });
    return filas.filter(function (f) { return f.some(function (v) { return v !== ''; }); }).map(function (f) {
      var o = {};
      cabeza.forEach(function (c, j) { o[c] = (f[j] || '').replace(/^'(?=[=+\-@])/, ''); });
      return o;
    });
  }
  function descargar(nombre, contenido) {
    var a = h('a', { href: URL.createObjectURL(new Blob(['﻿' + contenido], { type: 'text/csv;charset=utf-8' })), download: nombre });
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(a.href);
    a.remove();
  }

  // ---------- Enlaces externos ----------
  function whatsapp(numero, texto) {
    var n = String(numero || '').replace(/\D/g, '');
    if (n.length === 9 && n.charAt(0) === '9') n = '56' + n; // celular chileno escrito sin el +56
    return n.length >= 8 ? 'https://wa.me/' + n + (texto ? '?text=' + encodeURIComponent(texto) : '') : '';
  }
  function calendarioGoogle(titulo, fecha, hora, minutos, lugar) {
    if (!fecha) return '';
    var base = fecha.replace(/-/g, ''), fechas;
    if (hora) {
      var ini = new Date(fecha + 'T' + hora + ':00');
      var fin = new Date(ini.getTime() + (Number(minutos) || 60) * 60000);
      var f = function (d) {
        var z = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + 'T' + z(d.getHours()) + z(d.getMinutes()) + '00';
      };
      fechas = f(ini) + '/' + f(fin);
    } else fechas = base + '/' + base;
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(titulo) +
      '&dates=' + fechas + '&location=' + encodeURIComponent(lugar || '') + '&ctz=America/Santiago';
  }

  function vacio(texto, accion) { return h('div', { clase: 'vacio' }, h('p', {}, texto || t('vacio')), accion || null); }
  function chip(texto, tono) { return h('span', { clase: 'chip ' + (tono || '') }, texto); }
  function seccion(titulo, acciones) {
    return h('section', { clase: 'panel' },
      h('div', { clase: 'panel-cabeza' }, h('h2', {}, titulo), acciones ? h('div', { clase: 'acciones' }, acciones) : null));
  }

  return { t: t, ponerTextos: ponerTextos, etiqueta: etiqueta, opcion: opcion, fecha: fecha, h: h, icono: icono, boton: boton, enlace: enlace,
    imagen: imagen, urlSegura: urlSegura, aviso: aviso, dialogo: dialogo, confirmar: confirmar, campo: campo,
    leerFormulario: leerFormulario, aCSV: aCSV, deCSV: deCSV, descargar: descargar, whatsapp: whatsapp,
    calendarioGoogle: calendarioGoogle, vacio: vacio, chip: chip, seccion: seccion };
})();
