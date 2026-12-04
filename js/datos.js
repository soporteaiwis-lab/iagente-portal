/* Acceso a datos. Misma interfaz para la demo (este navegador) y el backend real. */
var DATOS = (function () {
  'use strict';
  var url = (window.CONFIG_APP && window.CONFIG_APP.API_URL) || '';
  var demo = !url;
  var CLAVE = 'iagente_demo_v1';

  // La sesión vive solo mientras la pestaña esté abierta
  var sesion = {
    leer: function () { try { return sessionStorage.getItem('iagente_sesion') || ''; } catch (e) { return ''; } },
    poner: function (v) { try { v ? sessionStorage.setItem('iagente_sesion', v) : sessionStorage.removeItem('iagente_sesion'); } catch (e) {} }
  };

  // ---------- Demo: solo casillas "[Aquí va…]" ----------
  function semilla() {
    var d = {};
    NUCLEO.TABLAS.forEach(function (t) { d[t] = []; });
    function pon(tabla, id, v) { v.id = id; d[tabla].push(NUCLEO.normalizar(tabla, v)); }

    NUCLEO.CONFIG_BASE.forEach(function (c, i) { pon('config', 'cfg_' + i, { clave: c[0], valor: c[1], publico: c[2] }); });
    Object.keys(NUCLEO.TEXTOS_BASE).forEach(function (k, i) { pon('textos', 'txt_' + i, { clave: k, valor: NUCLEO.TEXTOS_BASE[k] }); });

    NUCLEO.ROLES.forEach(function (rol) {
      pon('personas', 'p_' + rol, { nombre: '[Aquí va el nombre · ' + rol + ']', correo: rol + '@ejemplo.test', rol: rol, estado: 'activa', notif_correo: true });
    });
    pon('personas', 'p_alumno2', { nombre: '[Aquí va el nombre · alumno 2]', correo: 'alumno2@ejemplo.test', rol: 'alumno', estado: 'activa' });

    var colores = ['#9C4A20', '#2F6F6A', '#6B4E9B'];
    [1, 2, 3].forEach(function (n) {
      pon('rutas', 'r' + n, { nombre: '[Aquí va la ruta ' + n + ']', descripcion: '[Aquí va la descripción de la ruta]',
        color: colores[n - 1], publica: true, orden: n, coordinador_id: n === 1 ? 'p_coordinador' : '' });
    });
    pon('modulos', 'm1', { ruta_id: 'r1', titulo: '[Aquí va el módulo]', descripcion: '[Aquí va el contenido del módulo]', orden: 1 });
    pon('cohortes', 'co1', { nombre: '[Aquí va el curso 1]', ruta_id: 'r1', modulo_id: 'm1', profesor_id: 'p_profesor',
      dia: '[Aquí va el día]', estado: 'abierta', publica: true, cupo: '' });
    pon('cohortes', 'co2', { nombre: '[Aquí va el curso 2]', ruta_id: 'r2', dia: '[Aquí va el día]', estado: 'borrador', publica: true });
    [1, 2, 3, 4].forEach(function (n) {
      pon('clases', 'cl' + n, { cohorte_id: 'co1', numero: n, titulo: '[Aquí va la clase ' + n + ']',
        contenido: '[Aquí va el contenido de la clase]', plataforma: n % 2 ? 'meet' : 'zoom', publicada: n < 4 });
    });
    pon('matriculas', 'ma1', { persona_id: 'p_alumno', cohorte_id: 'co1', estado: 'activa' });
    pon('matriculas', 'ma2', { persona_id: 'p_alumno2', cohorte_id: 'co1', estado: 'activa' });
    pon('grupos', 'g1', { cohorte_id: 'co1', nombre: '[Aquí va el grupo]' });
    pon('grupo_miembros', 'gm1', { grupo_id: 'g1', persona_id: 'p_alumno' });
    pon('salas', 's1', { cohorte_id: 'co1', grupo_id: 'g1', nombre: '[Aquí va la sala]', plataforma: 'teams' });
    pon('tareas', 't1', { cohorte_id: 'co1', clase_id: 'cl1', tipo: 'tarea', titulo: '[Aquí va la tarea]', instrucciones: '[Aquí van las instrucciones]' });
    pon('tareas', 't2', { cohorte_id: 'co1', tipo: 'miniproyecto', titulo: '[Aquí va el mini proyecto]', instrucciones: '[Aquí van las instrucciones]' });
    pon('tareas', 't3', { cohorte_id: 'co1', tipo: 'grupal', titulo: '[Aquí va el trabajo en grupo]', instrucciones: '[Aquí van las instrucciones]' });
    pon('recursos', 're1', { titulo: '[Aquí va el recurso]', cohorte_id: 'co1', tipo: 'drive' });
    pon('eventos', 'ev1', { titulo: '[Aquí va el evento]', tipo: 'webinar', publico: true });
    pon('productos', 'pr1', { nombre: '[Aquí va el producto]', descripcion: '[Aquí va la descripción]', publico: true });
    pon('empresas', 'em1', { nombre: '[Aquí va la empresa]', rubro: '[Aquí va el rubro]', estado: 'prospecto', coordinador_id: 'p_coordinador' });
    pon('pases', 'pa1', { codigo: '[CODIGO]', empresa_id: 'em1', estado: 'disponible' });
    pon('agentes', 'ag1', { nombre: '[Aquí va el asistente]', descripcion: '[Aquí va la descripción]', tipo: 'api', proveedor: 'claude', activo: true });
    pon('agentes', 'ag2', { nombre: '[Aquí va la gema]', descripcion: '[Aquí va la descripción]', tipo: 'gem', activo: true });
    pon('plantillas', 'pl1', { nombre: 'recordatorio_clase', canal: 'correo', asunto: '[Aquí va el asunto]', cuerpo: '{{nombre}}: [Aquí va el mensaje]' });
    pon('mensajes', 'me1', { cohorte_id: 'co1', autor_id: 'p_profesor', texto: '[Aquí va el mensaje]' });
    pon('notificaciones', 'no1', { persona_id: 'p_alumno', titulo: '[Aquí va la notificación]', estado: 'nueva' });
    pon('inscripciones', 'in1', { nombre: '[Aquí va el nombre]', correo: 'inscripcion@ejemplo.test', ruta_id: 'r1', consent_datos: true, estado: 'nueva' });
    return d;
  }

  // Parámetros y textos nuevos del portal: se agregan sin tocar lo ya escrito
  function completar(d) {
    var falta = function (tabla, clave) { return !d[tabla].some(function (x) { return x.clave === clave; }); };
    var sumar = function (tabla, v) { d[tabla].push(NUCLEO.normalizar(tabla, v)); };
    d.textos = d.textos || [];
    NUCLEO.CONFIG_BASE.forEach(function (c) { if (falta('config', c[0])) sumar('config', { id: 'cfg_n_' + c[0], clave: c[0], valor: c[1], publico: c[2] }); });
    Object.keys(NUCLEO.TEXTOS_BASE).forEach(function (k) { if (falta('textos', k)) sumar('textos', { id: 'txt_n_' + k, clave: k, valor: NUCLEO.TEXTOS_BASE[k] }); });
  }

  var memoria = null;
  function cargar() {
    if (memoria) return memoria;
    try { memoria = JSON.parse(localStorage.getItem(CLAVE)); } catch (e) {}
    if (!memoria || !memoria.config) memoria = semilla();
    else completar(memoria);
    return memoria;
  }
  function persistir() { try { localStorage.setItem(CLAVE, JSON.stringify(memoria)); } catch (e) {} }
  function copiaDe(v) { return JSON.parse(JSON.stringify(v)); }

  var bd = {
    all: function (t) { return cargar()[t] || (cargar()[t] = []); },
    insert: function (t, fila) { bd.all(t).push(fila); },
    update: function (t, id, fila) {
      var f = bd.all(t);
      for (var i = 0; i < f.length; i++) if (f[i].id === id) f[i] = fila;
    },
    remove: function (t, id) { cargar()[t] = bd.all(t).filter(function (r) { return r.id !== id; }); }
  };

  function yoDemo() {
    var p = NUCLEO.buscar(bd, 'personas', sesion.leer());
    if (!p) NUCLEO.falla('sesion', 'Tu sesión terminó. Vuelve a ingresar.');
    return p;
  }

  function local(accion, d) {
    if (accion === 'publico') return NUCLEO.publico(bd);
    if (accion === 'inscribir') return NUCLEO.inscribir(bd, d);
    if (accion === 'login') {
      var p = bd.all('personas').filter(function (x) { return x.rol === d.rol; })[0];
      if (!p) NUCLEO.falla('sin_cuenta', 'No hay cuenta de demostración para ese rol');
      return { sesion: p.id };
    }
    if (accion === 'salir') return true;
    var yo = yoDemo();
    switch (accion) {
      case 'inicio': return NUCLEO.inicio(bd, yo);
      case 'guardar': return NUCLEO.guardar(bd, yo, d.tabla, d.fila);
      case 'eliminar': return NUCLEO.eliminar(bd, yo, d.tabla, d.id);
      case 'importar': return NUCLEO.importar(bd, yo, d.tabla, d.filas);
      case 'aceptar': return NUCLEO.aceptar(bd, yo, d.inscripcionId, d.cohorteId);
      case 'enviar': {
        var personas = NUCLEO.destinatarios(bd, yo, d.personas);
        if (d.canal === 'app') {
          personas.forEach(function (p2) {
            bd.insert('notificaciones', NUCLEO.normalizar('notificaciones', { id: NUCLEO.nuevoId('notificaciones'), persona_id: p2.id,
              titulo: d.asunto || '[Aquí va el título]', texto: NUCLEO.rellenar(d.cuerpo, { nombre: p2.nombre }), estado: 'nueva' }));
          });
          return { enviados: personas.length, omitidos: 0 };
        }
        return { enviados: 0, omitidos: personas.length, demo: true };
      }
      case 'ia': return { respuesta: '', demo: true };
      default: NUCLEO.falla('accion', 'Acción desconocida');
    }
  }

  function pedir(accion, datos) {
    if (demo) {
      return new Promise(function (ok, mal) {
        try {
          var r = local(accion, copiaDe(datos || {}));
          persistir();
          ok(r === undefined ? r : copiaDe(r));
        } catch (e) { memoria = null; mal(e); }
      });
    }
    var control = new AbortController();
    var larga = accion === 'importar' || accion === 'enviar'; // muchas filas o correos toman más
    var reloj = setTimeout(function () { control.abort(); }, larga ? 180000 : 45000);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // evita la consulta previa CORS
      body: JSON.stringify({ accion: accion, sesion: sesion.leer(), datos: datos || {} }),
      signal: control.signal
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (r.ok) return r.datos;
      var e = new Error(r.mensaje || 'Error');
      e.codigo = r.error;
      throw e;
    }, function () {
      throw new Error('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.');
    }).finally(function () { clearTimeout(reloj); });
  }

  return {
    demo: demo, sesion: sesion, pedir: pedir,
    reiniciarDemo: function () { try { localStorage.removeItem(CLAVE); } catch (e) {} memoria = null; sesion.poner(''); }
  };
})();
