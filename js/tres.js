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

  function crear(canvas, grafo, opciones) {
    var ctx = canvas.getContext('2d');
    var puntos = ubicar(grafo.nodos);
    var quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var giroY = 0.6, giroX = -0.35, pausado = quieto, arrastre = null, cuadro = 0, visible = true;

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
      p2.slice().sort(function (a, b) { return b.z - a.z; }).forEach(function (p) {
        var r = (p.dato.nivel === 0 ? 10 : p.dato.nivel === 1 ? 6.5 : 4) * p.f;
        ctx.globalAlpha = Math.max(0.35, Math.min(1, 0.75 - p.z * 0.35));
        ctx.fillStyle = p.dato.color || opciones.linea;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha *= 0.18;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.3, 0, Math.PI * 2); ctx.fill();
        if (p.dato.nombre && p.dato.nivel === 0) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = opciones.texto;
          ctx.font = '13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.dato.nombre.slice(0, 32), p.x, p.y - r - 8);
        }
      });
      ctx.globalAlpha = 1;
    }

    function tic() {
      if (!document.body.contains(canvas)) return; // la vista cambió
      if (!pausado && !arrastre && visible) { giroY += 0.0025; dibujar(); }
      cuadro = requestAnimationFrame(tic);
    }

    canvas.addEventListener('pointerdown', function (e) { arrastre = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointerup', function () { arrastre = null; });
    canvas.addEventListener('pointercancel', function () { arrastre = null; });
    canvas.addEventListener('pointermove', function (e) {
      if (!arrastre) return;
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

  return { crear: crear, demoDecorativa: demoDecorativa };
})();
