/* Constelación 3D en canvas (sin librerías): nodos con perspectiva, giro y arrastre.
 * Respeta "reducir movimiento" y permite pausar. */
var TRES = (function () {
  'use strict';

  // Reparte los nodos sobre una esfera (espiral de Fibonacci), por anillos según nivel
  function ubicar(nodos) {
    var n = nodos.length || 1;
    return nodos.map(function (nodo, i) {
      var y = 1 - ((i + 0.5) / n) * 2;
      var radio = Math.sqrt(1 - y * y);
      var ang = i * Math.PI * (3 - Math.sqrt(5));
      var r = nodo.nivel === 0 ? 0.55 : nodo.nivel === 1 ? 0.8 : 1;
      return { x: Math.cos(ang) * radio * r, y: y * r, z: Math.sin(ang) * radio * r, dato: nodo };
    });
  }

  function demoDecorativa(cantidad, colores) {
    var nodos = [], enlaces = [];
    for (var i = 0; i < cantidad; i++) {
      nodos.push({ nivel: i < 3 ? 0 : i % 4 === 0 ? 1 : 2, color: colores[i % colores.length] });
      if (i >= 3) enlaces.push([i, i % 3]);
      if (i > 6 && i % 3 === 0) enlaces.push([i, i - 4]);
    }
    return { nodos: nodos, enlaces: enlaces };
  }

  // Etiquetas sin pisarse: se prueba sobre el punto, debajo y cada vez más lejos.
  // Cada una es { x, y, r (radio del punto), w, h }; devuelve la caja elegida para cada una.
  function acomodar(etiquetas, ancho, alto) {
    var puestas = [];
    var choca = function (c) {
      return puestas.some(function (o) { return c.x < o.x + o.w && o.x < c.x + c.w && c.y < o.y + o.h && o.y < c.y + c.h; });
    };
    return etiquetas.map(function (e) {
      var x = Math.max(2, Math.min(ancho - e.w - 2, e.x - e.w / 2));
      var caja;
      for (var paso = 0; paso < 16; paso++) {
        var salto = Math.floor(paso / 2) * (e.h + 3);
        var y = paso % 2 ? e.y + e.r + 6 + salto : e.y - e.r - 6 - e.h - salto;
        caja = { x: x, y: Math.max(2, Math.min(alto - e.h - 2, y)), w: e.w, h: e.h };
        if (!choca(caja)) break;
      }
      puestas.push(caja);
      return caja;
    });
  }

  function crear(canvas, grafo, opciones) {
    var ctx = canvas.getContext('2d');
    var puntos = ubicar(grafo.nodos);
    var quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var giroY = 0.6, giroX = -0.35, pausado = quieto, arrastre = null, cuadro = 0, visible = true;
    var enPantalla = [], sobre = null; // punto bajo el puntero: muestra su nombre

    function dibujar() {
      var ratio = window.devicePixelRatio || 1;
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      var escala = Math.min(w, h) * 0.42;
      var cy = Math.cos(giroY), sy = Math.sin(giroY), cx = Math.cos(giroX), sx = Math.sin(giroX);
      var p2 = puntos.map(function (p) {
        var x = p.x * cy - p.z * sy, z = p.x * sy + p.z * cy;
        var y = p.y * cx - z * sx; z = p.y * sx + z * cx;
        var f = 3 / (3 + z);
        return { x: w / 2 + x * escala * f, y: h / 2 + y * escala * f, z: z, f: f, dato: p.dato };
      });
      ctx.lineWidth = 1;
      grafo.enlaces.forEach(function (e) {
        var a = p2[e[0]], b = p2[e[1]];
        if (!a || !b) return;
        ctx.globalAlpha = Math.max(0.08, 0.34 - (a.z + b.z) * 0.12);
        ctx.strokeStyle = opciones.linea;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      });
      p2.forEach(function (p) { p.r = (p.dato.nivel === 0 ? 10 : p.dato.nivel === 1 ? 6.5 : 4) * p.f; });
      p2.slice().sort(function (a, b) { return b.z - a.z; }).forEach(function (p) {
        ctx.globalAlpha = Math.max(0.35, Math.min(1, 0.75 - p.z * 0.35));
        ctx.fillStyle = p.dato.color || (p.dato.nivel === 2 ? opciones.texto : opciones.linea);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha *= 0.18;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.3, 0, Math.PI * 2); ctx.fill();
      });
      enPantalla = p2;
      if (opciones.texto) rotular(p2, w, h);
    }

    // Nombres de las rutas (y del punto señalado), cada uno en su propia cajita
    function rotular(p2, w, h) {
      var con = p2.filter(function (p) { return p.dato.nombre && (p.dato.nivel === 0 || p.dato === sobre); });
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var textos = con.map(function (p) { var n = String(p.dato.nombre); return n.length > 34 ? n.slice(0, 33) + '…' : n; });
      var cajas = acomodar(con.map(function (p, i) {
        return { x: p.x, y: p.y, r: p.r, w: Math.ceil(ctx.measureText(textos[i]).width) + 16, h: 22 };
      }), w, h);
      con.forEach(function (p, i) {
        var c = cajas[i], cx = c.x + c.w / 2, cy = c.y + c.h / 2;
        ctx.strokeStyle = p.dato.color || opciones.linea;
        if (Math.abs(cy - p.y) > p.r + c.h + 8) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(cx, cy); ctx.stroke(); }
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = opciones.caja || '#FFFFFF';
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.globalAlpha = 1;
        ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        ctx.fillStyle = opciones.texto;
        ctx.fillText(textos[i], cx, cy + 0.5);
      });
    }

    function senalar(e) {
      var c = canvas.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top, cerca = null, menor = 14;
      enPantalla.forEach(function (p) {
        var d = Math.hypot(p.x - x, p.y - y);
        if (d < menor) { menor = d; cerca = p.dato; }
      });
      if (cerca !== sobre) { sobre = cerca; dibujar(); }
    }

    function tic() {
      if (!document.body.contains(canvas)) return; // la vista cambió
      if (!pausado && !arrastre && visible) { giroY += 0.0025; dibujar(); }
      cuadro = requestAnimationFrame(tic);
    }

    canvas.addEventListener('pointerdown', function (e) { arrastre = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointerup', function () { arrastre = null; });
    canvas.addEventListener('pointercancel', function () { arrastre = null; });
    canvas.addEventListener('pointerleave', function () { if (sobre) { sobre = null; dibujar(); } });
    canvas.addEventListener('pointermove', function (e) {
      if (!arrastre) return senalar(e);
      giroY += (e.clientX - arrastre.x) * 0.006;
      giroX = Math.max(-1.4, Math.min(1.4, giroX + (e.clientY - arrastre.y) * 0.004));
      arrastre = { x: e.clientX, y: e.clientY };
      dibujar();
    });
    canvas.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key];
      if (!d) return;
      e.preventDefault();
      giroY += d[0]; giroX += d[1];
      dibujar();
    });
    if (window.ResizeObserver) new ResizeObserver(dibujar).observe(canvas);
    if (window.IntersectionObserver) new IntersectionObserver(function (v) { visible = v[0].isIntersecting; }).observe(canvas);

    requestAnimationFrame(function () { dibujar(); cuadro = requestAnimationFrame(tic); });
    return {
      pausar: function () { pausado = !pausado; return pausado; },
      pausado: function () { return pausado; },
      detener: function () { cancelAnimationFrame(cuadro); }
    };
  }

  return { crear: crear, demoDecorativa: demoDecorativa, acomodar: acomodar };
})();
if (typeof module !== 'undefined') module.exports = TRES;
