/* Navegación, sesión y armazón. */
(function () {
  'use strict';
  var h = UI.h, t = UI.t;
  var E = VISTAS.estado;
  var raiz = document.getElementById('app');
  var datosPublicos = null, rutaAnterior = '';

  function ponerTextos(textos) {
    UI.ponerTextos(textos);
    document.getElementById('saltar').textContent = t('saltar');
  }
  function tema(config) {
    var s = document.documentElement.style;
    var color = function (clave, variable) {
      if (/^#[0-9a-f]{6}$/i.test(config[clave] || '')) s.setProperty(variable, config[clave]);
    };
    color('color_primario', '--primario');
    color('color_acento', '--acento');
    color('color_fondo', '--fondo');
    color('color_texto', '--texto');
    color('color_noche', '--noche');
    color('color_brillo_1', '--brillo-1');
    color('color_brillo_2', '--brillo-2');
    color('color_brillo_3', '--brillo-3');
    var sobre = function (hex) { // texto claro u oscuro según el fondo
      var n = parseInt(String(hex || '#9C4A20').slice(1), 16);
      var l = [n >> 16, (n >> 8) & 255, n & 255].map(function (c) {
        c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      var lum = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
      return (lum + 0.05) / 0.05 > 1.05 / (lum + 0.05) ? '#111111' : '#FFFFFF';
    };
    s.setProperty('--sobre-primario', sobre(config.color_primario));
    s.setProperty('--sobre-acento', sobre(config.color_acento || '#D9A441'));
    document.title = config.nombre_portal || 'Portal';
  }

  // Copia local de la portada (solo datos públicos): se muestra al instante y se actualiza por detrás
  var COPIA = 'iagente_publico';
  function leerCopia() {
    if (DATOS.demo) return null;
    try { return JSON.parse(localStorage.getItem(COPIA)); } catch (e) { return null; }
  }
  function usarPublico(p) {
    datosPublicos = p;
    if (!E.yo) { ponerTextos(p.textos); tema(p.config); }
    return p;
  }
  function escribiendo() {
    return Array.prototype.some.call(document.querySelectorAll('form input, form textarea'), function (c) {
      return c.type === 'checkbox' ? c.checked : c.value;
    });
  }
  function cargarPublico() {
    var copia = leerCopia();
    var fresco = DATOS.pedir('publico').then(function (p) {
      var cambio = JSON.stringify(p) !== JSON.stringify(copia);
      if (!DATOS.demo) { try { localStorage.setItem(COPIA, JSON.stringify(p)); } catch (e) {} }
      usarPublico(p);
      var publica = /^(#\/?)?(privacidad)?$/.test(location.hash);
      if (copia && cambio && publica && !escribiendo()) pintar(true);
      return p;
    });
    if (!copia || !copia.config || !copia.textos) return fresco;
    fresco.catch(function () {}); // sin conexión se sigue mostrando la copia
    return Promise.resolve(usarPublico(copia));
  }
  function recargar() {
    return DATOS.pedir('inicio').then(function (r) {
      E.yo = r.yo; E.permisos = r.permisos; E.datos = r.datos; E.config = r.config; E.textos = r.textos; E.directorio = r.directorio;
      ponerTextos(r.textos);
      tema(r.config);
      datosPublicos = null;
      pintar(true);
    });
  }
  function fallo(e) {
    if (e.codigo === 'sesion' || e.codigo === 'sin_cuenta') {
      cerrarLocal();
      UI.aviso(e.message, 'mal');
      location.hash = '#/ingresar';
      return;
    }
    UI.aviso(e.message || t('error.generico'), 'mal');
    if (!e.codigo) console.error(e);
  }
  function cerrarLocal() { DATOS.sesion.poner(''); E.yo = null; E.datos = null; datosPublicos = null; }
  function salir() {
    DATOS.pedir('salir').catch(function () {}).then(function () {
      cerrarLocal();
      if (location.hash === '#/') pintar(); else location.hash = '#/';
    });
  }
  E.recargar = recargar;
  E.fallo = fallo;
  E.pintar = function () { pintar(true); };

  // ---------- Menú ----------
  function menu() {
    var r = NUCLEO.RANGO[E.yo.rol];
    var puede = VISTAS.puede;
    var trabajo = [
      ['panel', 'inicio', true], ['aula', 'aula', puede('clases', 'V')], ['calendario', 'calendario', true],
      ['asistencia', 'asistencia', puede('asistencia', 'C')], ['comunicacion', 'comunicacion', r >= NUCLEO.RANGO.profesor],
      ['agentes', 'agentes', puede('agentes', 'V')], ['red', 'red', r >= NUCLEO.RANGO.coordinador], ['perfil', 'perfil', true]
    ].filter(function (x) { return x[2]; }).map(function (x) {
      return { ruta: x[0], icono: x[1], texto: t(x[0] === 'panel' ? 'menu.inicio' : 'menu.' + x[0]) };
    });
    var grupos = [{ titulo: t('grupo.trabajo'), items: trabajo }];
    if (r >= NUCLEO.RANGO.profesor) {
      ['academia', 'personas', 'comunicacion', 'negocio', 'sistema'].forEach(function (g) {
        var items = NUCLEO.TABLAS.filter(function (x) { return NUCLEO.ESQUEMA[x].grupo === g && x !== 'permisos' && puede(x, 'V'); })
          .map(function (x) { return { ruta: 'datos/' + x, icono: x, texto: t('tabla.' + x) }; });
        if (g === 'sistema') {
          if (puede('config', 'E')) items.unshift({ ruta: 'apariencia', icono: 'apariencia', texto: t('menu.apariencia') });
          if (puede('permisos', 'V')) items.push({ ruta: 'permisos', icono: 'permisos', texto: t('menu.permisos') });
        }
        if (items.length) grupos.push({ titulo: t('grupo.' + g), items: items });
      });
    }
    return grupos;
  }

  function armazon(actual, parametro) {
    var grupos = menu();
    var todas = [].concat.apply([], grupos.map(function (g) { return g.items; }));
    var clave = actual === 'datos' ? 'datos/' + parametro : actual;
    var item = todas.filter(function (x) { return x.ruta === clave; })[0];
    if (!item) { item = todas[0]; actual = 'panel'; clave = 'panel'; }

    var lateral = h('nav', { clase: 'lateral', id: 'lateral', 'aria-label': t('menu.principal') },
      h('a', { clase: 'marca-portal', href: '#/' }, UI.imagen(E.config.logo_url, '', 'logo', t('hueco.logo')), h('span', {}, E.config.nombre_portal)),
      grupos.map(function (g) {
        var abierto = g.items.some(function (x) { return x.ruta === clave; });
        return h('details', { clase: 'grupo-menu', name: 'menu', open: abierto }, h('summary', {}, g.titulo), h('ul', {}, g.items.map(function (x) {
          return h('li', {}, h('a', { href: '#/' + x.ruta, 'aria-current': x.ruta === clave ? 'page' : null }, UI.icono(x.icono), h('span', {}, x.texto)));
        })));
      }));
    var velo = h('div', { clase: 'velo', onclick: function () { abrir(false); } });
    var boton = UI.boton(t('menu.principal'), { icono: 'menu', soloIcono: true, estilo: 'solo-movil', alPulsar: function () { abrir(!lateral.classList.contains('abierto')); } });
    boton.setAttribute('aria-controls', 'lateral');
    boton.setAttribute('aria-expanded', 'false');
    function abrir(si) {
      lateral.classList.toggle('abierto', si);
      velo.classList.toggle('abierto', si);
      boton.setAttribute('aria-expanded', String(si));
      if (si) { (lateral.querySelector('[aria-current="page"]') || lateral.querySelector('a')).focus(); mostrarElegido(lateral); }
      else boton.focus();
    }
    lateral.addEventListener('keydown', function (e) { if (e.key === 'Escape') abrir(false); });

    var nuevas = VISTAS.filas('notificaciones').filter(function (n) { return n.persona_id === E.yo.id && n.estado === 'nueva'; }).length;
    var impacto = VISTAS.inmersivo(E.config);
    var grupo = grupos.filter(function (g) { return g.items.indexOf(item) >= 0; })[0];
    var cabecera = h('header', { clase: 'barra-superior' }, boton,
      impacto ? h('p', { clase: 'miga' }, h('span', {}, grupo.titulo), h('strong', {}, item.texto)) : h('h1', {}, item.texto),
      h('div', { clase: 'usuario' },
        h('a', { clase: 'boton plano campana', href: '#/panel', 'aria-label': nuevas + ' ' + t('panel.notificaciones') }, UI.icono('campana'), nuevas ? h('span', { clase: 'globo' }, nuevas) : null),
        h('span', { clase: 'quien' }, h('strong', {}, E.yo.nombre), UI.chip(t('rol.' + E.yo.rol), 'acento')),
        UI.boton(t('boton.salir'), { icono: 'salir', soloIcono: true, alPulsar: salir })));

    var vistas = {
      panel: VISTAS.panel, aula: function () { return VISTAS.aula(parametro); }, calendario: VISTAS.calendario,
      asistencia: function () { return VISTAS.asistencia(parametro); }, comunicacion: VISTAS.comunicacion, agentes: VISTAS.agentes,
      red: VISTAS.red, apariencia: VISTAS.apariencia, permisos: VISTAS.permisos, perfil: VISTAS.perfil,
      datos: function () { return VISTAS.grilla(parametro); }
    };
    return h('div', { clase: 'armazon' }, lateral, velo, h('div', { clase: 'principal' },
      DATOS.demo ? h('p', { clase: 'cinta' }, t('demo.aviso')) : null,
      cabecera, h('main', { id: 'contenido', tabindex: -1 },
        impacto ? VISTAS.cabeceraVista(actual, parametro, item.texto, grupo.titulo) : null, vistas[actual]())));
  }

  // El menú se vuelve a dibujar en cada cambio: lo elegido siempre debe quedar a la vista
  function mostrarElegido(lateral) {
    var a = lateral.querySelector('[aria-current="page"]');
    if (!a) return;
    var item = a.getBoundingClientRect(), caja = lateral.getBoundingClientRect(), margen = 48;
    if (item.top < caja.top + margen) lateral.scrollTop -= caja.top + margen - item.top;
    else if (item.bottom > caja.bottom - margen) lateral.scrollTop += item.bottom - caja.bottom + margen;
  }

  // ---------- Ingreso ----------
  function ingresar() {
    var caja = h('main', { clase: 'ingreso', id: 'contenido', tabindex: -1 });
    var config = (datosPublicos && datosPublicos.config) || {};
    var tarjeta = h('div', { clase: 'panel' },
      UI.imagen(config.logo_url, '', 'logo grande', t('hueco.logo')), h('h1', {}, config.nombre_portal), h('p', {}, t('ingreso.texto')));
    if (DATOS.demo) {
      tarjeta.appendChild(h('p', { clase: 'ayuda' }, t('demo.elegir')));
      tarjeta.appendChild(h('div', { clase: 'roles' }, NUCLEO.ROLES.slice().reverse().map(function (rol) {
        return UI.boton(t('rol.' + rol), { icono: 'perfil', alPulsar: function () { entrar({ rol: rol }); } });
      })));
      tarjeta.appendChild(UI.boton(t('demo.reiniciar'), { estilo: 'plano', alPulsar: function () { DATOS.reiniciarDemo(); location.reload(); } }));
    } else {
      var google = h('div', { clase: 'google' });
      tarjeta.appendChild(google);
      botonGoogle(google, config.google_client_id);
    }
    tarjeta.appendChild(h('a', { href: '#/' }, t('boton.volver')));
    if (VISTAS.inmersivo(config)) { caja.classList.add('noche'); VISTAS.fondoVivo(caja, config); }
    caja.appendChild(tarjeta);
    return caja;
  }
  function botonGoogle(destino, clientId) {
    if (!clientId) { destino.appendChild(h('p', { clase: 'error', role: 'alert' }, t('ingreso.sin_google'))); return; }
    var listo = function () {
      window.google.accounts.id.initialize({ client_id: clientId, callback: function (r) { entrar({ idToken: r.credential }); } });
      window.google.accounts.id.renderButton(destino, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'es', width: 280 });
    };
    if (window.google && window.google.accounts) return setTimeout(listo, 0);
    var s = h('script', { src: 'https://accounts.google.com/gsi/client', async: true });
    s.onload = listo;
    s.onerror = function () { destino.appendChild(h('p', { clase: 'error', role: 'alert' }, t('error.generico'))); };
    document.head.appendChild(s);
  }
  function entrar(datos) {
    DATOS.pedir('login', datos).then(function (r) {
      DATOS.sesion.poner(r.sesion);
      E.yo = null;
      location.hash = '#/panel'; // la ruta carga los datos
    }).catch(fallo);
  }

  // ---------- Rutas ----------
  function pintar(conservar) {
    var partes = location.hash.replace(/^#\/?/, '').split('/');
    var vista = partes[0] || '', parametro = partes[1] || '';
    var misma = rutaAnterior === location.hash;
    var scroll = window.scrollY;
    rutaAnterior = location.hash;
    document.querySelectorAll('dialog').forEach(function (d) { if (!misma) d.remove(); });
    // el interior toma el estilo de impacto; la portada y el ingreso ya traen el suyo
    var interior = !!E.yo && ['', 'ingresar', 'privacidad'].indexOf(vista) < 0 && VISTAS.inmersivo(E.config);
    ['interior', 'noche', 'inmersivo'].forEach(function (c) { document.body.classList.toggle(c, interior); });

    var poner = function (nodo) {
      var previo = raiz.querySelector('.lateral');
      var posicionMenu = previo ? previo.scrollTop : 0;
      raiz.textContent = '';
      raiz.appendChild(nodo);
      raiz.setAttribute('aria-busy', 'false');
      if (conservar && misma) window.scrollTo({ top: scroll, behavior: 'instant' });
      else {
        window.scrollTo({ top: 0, behavior: 'instant' });
        var c = document.getElementById('contenido');
        if (c) c.focus({ preventScroll: true });
      }
      var lateral = raiz.querySelector('.lateral');
      if (lateral) { lateral.scrollTop = posicionMenu; mostrarElegido(lateral); }
    };

    if (vista === '' || vista === 'ingresar' || vista === 'privacidad') {
      var pedida = location.hash;
      var seguir = function () {
        if (location.hash !== pedida) return; // la persona ya cambió de vista
        poner(vista === 'privacidad' ? VISTAS.privacidad(datosPublicos) : vista === '' ? VISTAS.publico(datosPublicos) : ingresar());
      };
      if (datosPublicos) return seguir();
      return cargarPublico().then(seguir).catch(errorFatal);
    }
    if (!DATOS.sesion.leer()) { location.hash = '#/ingresar'; return; }
    if (!E.yo) return recargar().catch(function (e) { return e.codigo ? fallo(e) : errorFatal(e); });
    poner(armazon(vista, parametro));
  }
  function errorFatal(e) {
    raiz.textContent = '';
    raiz.setAttribute('aria-busy', 'false');
    raiz.appendChild(h('main', { clase: 'ingreso', id: 'contenido' }, h('div', { clase: 'panel' },
      h('p', { clase: 'error', role: 'alert' }, e.message),
      UI.boton(t('boton.reintentar'), { estilo: 'primario', alPulsar: function () { location.reload(); } }))));
  }

  document.getElementById('saltar').addEventListener('click', function (e) {
    e.preventDefault();
    var c = document.getElementById('contenido');
    if (c) c.focus();
  });
  window.addEventListener('hashchange', function () {
    // al volver a la portada se piden los datos públicos de nuevo
    if (location.hash === '#/' || location.hash === '') datosPublicos = null;
    pintar();
  });

  raiz.appendChild(h('p', { clase: 'cargando' }, t('cargando')));
  cargarPublico().then(function () { pintar(); }).catch(errorFatal);
})();
