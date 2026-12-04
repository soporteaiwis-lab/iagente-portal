/* Gráfica de impacto, sin librerías (funciona también al abrir el archivo directo):
 *   aurora    fondo fluido tornasol (WebGL; si no hay, queda el degradado CSS)
 *   orbe      esfera de puntos que cambia de forma según lo que "hace" el asistente
 *   recorrido camino 3D con una ampolleta por clase
 *   holo      tarjetas tornasol que se inclinan con el puntero
 *   capas     láminas apiladas en perspectiva
 * Todo respeta "reducir movimiento", se detiene fuera de pantalla y los colores vienen de Apariencia. */
var EFECTOS = (function () {
  'use strict';
  var TAU = Math.PI * 2;
  var calma = window.matchMedia('(prefers-reduced-motion: reduce)');
  var pausa = false;
  var activos = [];

  function quieto() { return pausa || calma.matches; }
  function rgb(hex, otro) {
    var m = /^#([0-9a-f]{6})$/i.exec(hex || '') || /^#([0-9a-f]{6})$/i.exec(otro);
    var n = parseInt(m[1], 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  // Un solo reloj para todos los efectos; los que salieron de la página se descartan solos
  var cuadro = 0, antes = 0, reloj = 0;
  function tic(ahora) {
    cuadro = 0;
    var paso = Math.min(0.05, antes ? (ahora - antes) / 1000 : 0.016);
    antes = ahora;
    if (!quieto()) reloj += paso;
    activos = activos.filter(function (a) {
      var sigue = a.nodo.isConnected || !a.montado;
      if (!sigue && a.soltar) a.soltar();
      return sigue;
    });
    activos.forEach(function (a) {
      if (a.nodo.isConnected) a.montado = true;
      if (a.visible && a.montado && (!quieto() || a.sucio)) { a.dibujar(reloj, quieto() ? 0 : paso); a.sucio = false; }
    });
    if (activos.length && !quieto() && !document.hidden) cuadro = requestAnimationFrame(tic);
    else antes = 0;
  }
  function despertar() { if (!cuadro && !document.hidden) cuadro = requestAnimationFrame(tic); }
  function animar(nodo, dibujar, soltar) {
    var a = { nodo: nodo, dibujar: dibujar, soltar: soltar, visible: true, sucio: true, montado: false };
    activos.push(a);
    if (window.IntersectionObserver) new IntersectionObserver(function (v) {
      a.visible = v[v.length - 1].isIntersecting; a.sucio = true; despertar();
    }).observe(nodo);
    if (window.ResizeObserver) new ResizeObserver(function () { a.sucio = true; despertar(); }).observe(nodo);
    despertar();
    return function () { a.sucio = true; despertar(); };
  }
  document.addEventListener('visibilitychange', despertar);
  if (calma.addEventListener) calma.addEventListener('change', despertar);

  // Ajusta el lienzo 2D al tamaño en pantalla; devuelve null si aún no tiene tamaño
  function preparar(canvas) {
    var ratio = Math.min(2, window.devicePixelRatio || 1);
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    var W = Math.round(w * ratio), H = Math.round(h * ratio);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }

  // ---------- Fondo fluido tornasol ----------
  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision mediump float;',
    'uniform vec2 r;uniform float t;uniform vec2 m;uniform vec3 c1,c2,c3,base;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+17.1;a*=.5;}return v;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/r.y;vec2 d=uv-m*vec2(r.x/r.y,1.);',
    ' uv+=d*.12*exp(-dot(d,d)*7.);', // el puntero "revuelve" el fluido
    ' vec2 q=vec2(fbm(uv*1.6+t*.05),fbm(uv*1.6-t*.04+5.2));',
    ' vec2 s=vec2(fbm(uv*1.9+q*2.4+t*.07),fbm(uv*1.9+q*2.4+9.7));',
    ' float f=fbm(uv*1.4+s*2.2);',
    ' vec3 col=mix(base,c1,smoothstep(.28,.72,f));',
    ' col=mix(col,c2,smoothstep(.42,.85,s.x)*.85);',
    ' col=mix(col,c3,smoothstep(.5,.9,q.y*s.y*2.1)*.8);',
    ' col+=pow(max(0.,1.-abs(f-.55)*9.),3.)*.16;', // filamentos de luz
    ' float x=gl_FragCoord.x/r.x;col=mix(col,base,smoothstep(.62,.05,x)*.62);', // zona tranquila bajo el texto
    ' col+=(h(gl_FragCoord.xy+t)-.5)*.045;',
    ' gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  function aurora(canvas, colores) {
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return;
    var sombreador = function (tipo, fuente) {
      var s = gl.createShader(tipo);
      gl.shaderSource(s, fuente); gl.compileShader(s);
      return s;
    };
    var prog = gl.createProgram();
    gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    var u = {};
    ['r', 't', 'm', 'c1', 'c2', 'c3', 'base'].forEach(function (k) { u[k] = gl.getUniformLocation(prog, k); });
    var vec = function (c) { return [c[0] / 255, c[1] / 255, c[2] / 255]; };
    gl.uniform3fv(u.c1, vec(colores[0])); gl.uniform3fv(u.c2, vec(colores[1]));
    gl.uniform3fv(u.c3, vec(colores[2])); gl.uniform3fv(u.base, vec(colores[3]));
    var raton = [0.72, 0.55], meta = [0.72, 0.55];
    canvas.parentNode.addEventListener('pointermove', function (e) {
      var caja = canvas.getBoundingClientRect();
      meta = [(e.clientX - caja.left) / caja.width, 1 - (e.clientY - caja.top) / caja.height];
    });
    animar(canvas, function (t) {
      // media resolución: el fluido es suave y así no calienta el teléfono
      var w = Math.max(1, Math.round(canvas.clientWidth * 0.55)), h = Math.max(1, Math.round(canvas.clientHeight * 0.55));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      raton[0] += (meta[0] - raton[0]) * 0.05; raton[1] += (meta[1] - raton[1]) * 0.05;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u.r, w, h); gl.uniform1f(u.t, t + 12); gl.uniform2f(u.m, raton[0], raton[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }, function () {
      var perder = gl.getExtension('WEBGL_lose_context');
      if (perder) perder.loseContext();
    });
  }

  // ---------- Esfera de puntos con estados ----------
  var AUREO = Math.PI * (3 - Math.sqrt(5));
  function esfera(i, n) {
    var y = 1 - ((i + 0.5) / n) * 2, r = Math.sqrt(1 - y * y), a = i * AUREO;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  }
  var FORMAS = {
    reposo: function (i, n, t) { var p = esfera(i, n), k = 1 + Math.sin(t * 1.2) * 0.04; return [p[0] * k, p[1] * k, p[2] * k]; },
    escuchando: function (i, n, t) { var p = esfera(i, n), k = 1 + Math.sin(p[1] * 7 - t * 4) * 0.13; return [p[0] * k, p[1], p[2] * k]; },
    buscando: function (i, n) {
      var meridianos = 14, m = i % meridianos, f = Math.floor(i / meridianos) / Math.ceil(n / meridianos);
      var lat = (f - 0.5) * Math.PI, lon = m / meridianos * TAU;
      return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
    },
    pensando: function (i, n, t) { var p = esfera(i, n), k = 0.78 + Math.sin(i * 12.9 + t * 2.4) * 0.22; return [p[0] * k, p[1] * k, p[2] * k]; },
    resolviendo: function (i, n, t) {
      var p = esfera(i, n), banda = Math.floor((p[1] + 1) * 3.999), g = Math.sin(t * 1.1 + banda * 1.7) * 1.6;
      return [p[0] * Math.cos(g) - p[2] * Math.sin(g), p[1], p[0] * Math.sin(g) + p[2] * Math.cos(g)];
    },
    tejiendo: function (i, n, t) {
      var hebra = i % 3, f = (i / n) * TAU, y = Math.sin(f * 3 + hebra * TAU / 3 + t) * 0.42;
      var r = Math.sqrt(1 - y * y);
      return [Math.cos(f) * r, y, Math.sin(f) * r];
    },
    componiendo: function (i, n, t) {
      var u = (i / n) * TAU, v = ((i * 0.618034) % 1) * TAU - Math.PI;
      var w = v / Math.PI * 0.34, giro = u / 2 + t * 0.8;
      var r = 0.86 + w * Math.cos(giro);
      return [r * Math.cos(u), w * Math.sin(giro), r * Math.sin(u)];
    },
    respirando: function (i, n, t) {
      var a = (i / n) * TAU, k = 0.8 + Math.sin(t * 1.6) * 0.16 + Math.sin(a * 5 + t * 2) * 0.05;
      return [Math.cos(a) * k, Math.sin(a) * k, 0];
    },
    formando: function (i, n, t) {
      var f = ((i / n) * 3 + t * 0.12) % 3, lado = Math.floor(f), s = f - lado;
      var v = [[0, -1], [0.87, 0.5], [-0.87, 0.5]], a = v[lado], b = v[(lado + 1) % 3];
      return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, 0];
    }
  };
  var ESTADOS = Object.keys(FORMAS);

  function orbe(canvas, opciones) {
    var n = opciones.puntos || 520;
    var color = rgb(opciones.color, '#FFFFFF');
    var estado = FORMAS[opciones.estado] ? opciones.estado : 'reposo';
    var actual = [], giro = 0, tamano = opciones.grano || 1.7;
    for (var i = 0; i < n; i++) actual.push(FORMAS[estado](i, n, 0));
    var repintar = animar(canvas, function (t, paso) {
      var v = preparar(canvas);
      if (!v) return;
      var forma = FORMAS[estado], plana = estado === 'respirando' || estado === 'formando';
      var suavidad = paso ? Math.min(1, paso * 5) : 1;
      giro += paso * (estado === 'buscando' ? 1.1 : 0.35);
      var g = plana ? 0 : giro, cy = Math.cos(g), sy = Math.sin(g), cx = Math.cos(-0.32), sx = Math.sin(-0.32);
      var escala = Math.min(v.w, v.h) * 0.4;
      var salto = plana ? Math.max(1, Math.round(n / 54)) : 1;
      for (var i = 0; i < n; i++) {
        var meta = forma(i, n, t), p = actual[i];
        p[0] += (meta[0] - p[0]) * suavidad; p[1] += (meta[1] - p[1]) * suavidad; p[2] += (meta[2] - p[2]) * suavidad;
        var x = p[0] * cy - p[2] * sy, z = p[0] * sy + p[2] * cy;
        var y = plana ? p[1] : p[1] * cx - z * sx;
        z = plana ? z : p[1] * sx + z * cx;
        if (i % salto) continue;
        var f = 3 / (3 + z), luz = Math.max(0.16, Math.min(1, 0.62 - z * 0.45));
        if (estado === 'buscando') luz *= 0.35 + 0.65 * Math.pow(Math.max(0, Math.cos(Math.atan2(z, x) - t * 2.2)), 3) + 0.2;
        v.ctx.fillStyle = rgba(color, Math.min(1, luz));
        v.ctx.beginPath();
        v.ctx.arc(v.w / 2 + x * escala * f, v.h / 2 + y * escala * f, tamano * f * (i % 17 === 0 ? 1.9 : 1), 0, TAU);
        v.ctx.fill();
      }
    });
    return {
      estado: function (nuevo) {
        if (nuevo && FORMAS[nuevo]) { estado = nuevo; repintar(); }
        return estado;
      }
    };
  }

  // ---------- Camino de ampolletas: una por clase ----------
  function recorrido(canvas, estaciones, opciones) {
    var luz = rgb(opciones.luz, '#FFC83D'), fondo = rgb(opciones.fondo, '#07060D');
    var camara = 0, meta = 0, max = Math.max(0, estaciones.length - 1), elegida = 0;
    var SEP = 3.2;

    function proyectar(v, x, y, z) {
      var d = z - camara * SEP + 4.2;
      if (d < 0.6) return null;
      var f = Math.min(v.w, v.h * 1.5) * 0.72 / d;
      var curva = 0.4 * (Math.sin(z * 0.11) - Math.sin(camara * SEP * 0.11));
      return { x: v.w * (v.w < 700 ? 0.5 : 0.54) + (x + curva) * f, y: v.h * 0.3 + y * f, f: f, d: d };
    }
    function halo(ctx, x, y, r, a) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgba(luz, a)); g.addColorStop(0.35, rgba(luz, a * 0.35)); g.addColorStop(1, rgba(luz, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    var repintar = animar(canvas, function (t, paso) {
      var v = preparar(canvas);
      if (!v) return;
      var ctx = v.ctx;
      camara = paso ? camara + (meta - camara) * Math.min(1, paso * 3.2) : meta;
      ctx.fillStyle = rgba(fondo, 1); ctx.fillRect(0, 0, v.w, v.h);
      var cielo = ctx.createRadialGradient(v.w * 0.54, v.h * 0.34, 0, v.w * 0.54, v.h * 0.34, v.w * 0.6);
      cielo.addColorStop(0, rgba(luz, 0.42)); cielo.addColorStop(0.35, rgba(luz, 0.14)); cielo.addColorStop(1, rgba(luz, 0));
      ctx.fillStyle = cielo; ctx.fillRect(0, 0, v.w, v.h);
      var piso = ctx.createLinearGradient(0, v.h * 0.42, 0, v.h);
      piso.addColorStop(0, rgba(fondo, 0)); piso.addColorStop(0.25, rgba(fondo, 0.7)); piso.addColorStop(1, rgba(fondo, 0.95));
      ctx.fillStyle = piso; ctx.fillRect(0, v.h * 0.42, v.w, v.h * 0.58);
      // rieles y durmientes
      var desde = camara * SEP - 3, hasta = desde + 36;
      [-0.55, 0.55].forEach(function (lado) {
        ctx.beginPath();
        var empezo = false;
        for (var z = desde; z < hasta; z += 0.6) {
          var p = proyectar(v, lado, 1.5, z);
          if (!p) continue;
          if (empezo) ctx.lineTo(p.x, p.y); else { ctx.moveTo(p.x, p.y); empezo = true; }
        }
        ctx.strokeStyle = rgba(luz, 0.75); ctx.lineWidth = 2; ctx.shadowColor = rgba(luz, 1); ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0;
      });
      for (var z = Math.ceil(desde); z < hasta; z += 1) {
        var a = proyectar(v, -0.75, 1.52, z), b = proyectar(v, 0.75, 1.52, z);
        if (!a || !b) continue;
        ctx.strokeStyle = rgba(luz, Math.max(0, 0.34 - a.d * 0.012)); ctx.lineWidth = Math.max(1, a.f * 0.04);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      // pantallas luminosas a los lados del camino
      for (var j = estaciones.length; j >= 0; j--) {
        var zp = j * SEP - SEP * 0.45, x0 = j % 2 ? -1.75 : 1.2;
        var arriba = proyectar(v, x0, 0.25, zp), abajo = proyectar(v, x0 + 0.55, 1.45, zp);
        if (!arriba || !abajo || arriba.d < 1.8 || arriba.d > 30) continue;
        var aw = abajo.x - arriba.x, ah = abajo.y - arriba.y;
        ctx.globalAlpha = Math.max(0.15, Math.min(1, 1.2 - arriba.d / 24));
        ctx.fillStyle = rgba(fondo, 0.92); ctx.fillRect(arriba.x, arriba.y, aw, ah);
        ctx.strokeStyle = rgba(luz, 0.95); ctx.lineWidth = Math.max(1, arriba.f * 0.018);
        ctx.shadowColor = rgba(luz, 1); ctx.shadowBlur = 16; ctx.strokeRect(arriba.x, arriba.y, aw, ah); ctx.shadowBlur = 0;
        ctx.fillStyle = rgba(luz, 0.8);
        for (var b = 0; b < 4; b++) {
          var alto = ah * (0.14 + 0.1 * ((b + j) % 4) + 0.03 * Math.sin(t * 2 + b + j));
          ctx.fillRect(arriba.x + aw * (0.14 + b * 0.2), arriba.y + ah * 0.82 - alto, aw * 0.12, alto);
        }
        ctx.fillRect(arriba.x + aw * 0.14, arriba.y + ah * 0.12, aw * 0.5, Math.max(1, ah * 0.045));
        ctx.globalAlpha = 1;
      }
      // estaciones, de la más lejana a la más cercana
      for (var i = estaciones.length - 1; i >= 0; i--) {
        var e = estaciones[i], lado = i % 2 ? 1.55 : -1.55;
        var pie = proyectar(v, lado, 1.5, i * SEP), foco = proyectar(v, lado, -0.15, i * SEP);
        if (!pie || !foco || pie.d > 34) continue;
        var niebla = Math.max(0.12, Math.min(1, 1.25 - pie.d / 22)) * Math.min(1, (pie.d - 0.6) / 1.6);
        var encendida = e.lista || i === elegida;
        var r = foco.f * 0.33 * (i === elegida ? 1 + Math.sin(t * 3) * 0.05 : 1);
        ctx.globalAlpha = niebla;
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1, foco.f * 0.035);
        ctx.beginPath(); ctx.moveTo(pie.x, pie.y); ctx.lineTo(foco.x, foco.y + r); ctx.stroke();
        if (encendida) halo(ctx, foco.x, foco.y, r * 3.6, 0.75);
        var bulbo = ctx.createRadialGradient(foco.x - r * 0.3, foco.y - r * 0.35, r * 0.1, foco.x, foco.y, r);
        bulbo.addColorStop(0, encendida ? '#FFFFFF' : 'rgba(255,255,255,.55)');
        bulbo.addColorStop(0.6, encendida ? rgba(luz, 1) : 'rgba(150,150,170,.35)');
        bulbo.addColorStop(1, encendida ? rgba(luz, 0.75) : 'rgba(80,80,100,.45)');
        ctx.fillStyle = bulbo; ctx.beginPath(); ctx.arc(foco.x, foco.y, r, 0, TAU); ctx.fill();
        ctx.fillStyle = encendida ? '#2A1B00' : '#FFFFFF';
        ctx.font = '700 ' + Math.max(8, r * 0.8) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), foco.x, foco.y);
        // reflejo en el piso
        if (encendida) halo(ctx, pie.x, pie.y, r * 2.4, 0.22);
        ctx.globalAlpha = 1;
      }
      // polvo de luz
      for (var k = 0; k < 60; k++) {
        var px = ((k * 97.3 + t * (4 + k % 5)) % 100) / 100 * v.w, py = ((k * 53.7) % 100) / 100 * v.h * 0.6;
        ctx.fillStyle = rgba(luz, 0.12 + (k % 4) * 0.08);
        ctx.fillRect(px, py, 1.6, 1.6);
      }
    });
    function ir(i) {
      elegida = meta = Math.max(0, Math.min(max, i));
      repintar();
      if (opciones.alCambiar) opciones.alCambiar(elegida);
    }
    var arrastre = null;
    canvas.addEventListener('pointerdown', function (e) { arrastre = e.clientX; });
    canvas.addEventListener('pointerup', function (e) {
      if (arrastre === null) return;
      var d = e.clientX - arrastre; arrastre = null;
      if (Math.abs(d) > 30) ir(elegida + (d < 0 ? 1 : -1));
    });
    canvas.addEventListener('pointercancel', function () { arrastre = null; });
    canvas.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d) { e.preventDefault(); ir(elegida + d); }
    });
    return { ir: ir, mover: function (d) { ir(elegida + d); }, actual: function () { return elegida; } };
  }

  // ---------- Tarjetas tornasol ----------
  function holo(tarjeta) {
    tarjeta.classList.add('holo');
    tarjeta.addEventListener('pointermove', function (e) {
      if (calma.matches || pausa || e.pointerType === 'touch') return;
      var c = tarjeta.getBoundingClientRect(), x = (e.clientX - c.left) / c.width, y = (e.clientY - c.top) / c.height;
      tarjeta.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      tarjeta.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      tarjeta.style.setProperty('--gx', ((0.5 - y) * 10).toFixed(2) + 'deg');
      tarjeta.style.setProperty('--gy', ((x - 0.5) * 12).toFixed(2) + 'deg');
    });
    tarjeta.addEventListener('pointerleave', function () {
      ['--mx', '--my', '--gx', '--gy'].forEach(function (v) { tarjeta.style.removeProperty(v); });
    });
    return tarjeta;
  }

  // ---------- Láminas apiladas que se separan al entrar en pantalla ----------
  function capas(contenedor) {
    if (!window.IntersectionObserver) { contenedor.classList.add('abiertas'); return contenedor; }
    new IntersectionObserver(function (v, obs) {
      if (v[v.length - 1].isIntersecting) { contenedor.classList.add('abiertas'); obs.disconnect(); }
    }, { threshold: 0.35 }).observe(contenedor);
    return contenedor;
  }

  function alternarPausa() {
    pausa = !pausa;
    document.documentElement.classList.toggle('sin-movimiento', pausa);
    activos.forEach(function (a) { a.sucio = true; });
    despertar();
    return pausa;
  }

  return {
    aurora: aurora, orbe: orbe, recorrido: recorrido, holo: holo, capas: capas,
    ESTADOS: ESTADOS, rgb: rgb, alternarPausa: alternarPausa, pausado: quieto
  };
})();
