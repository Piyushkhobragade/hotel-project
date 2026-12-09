// Turaskar Hotel — Single-Place Contact Config + Zero-Dependency WebGL 3D Depth Relief
(function () {
  "use strict";

  var SITE_CONFIG = {
    phoneDisplay: "+91 70300 36181",
    phoneHref: "tel:+917030036181",
    mapsPlaceUrl: "https://maps.google.com/?cid=16953317176999055284",
    directionsUrl: "https://www.google.com/maps/dir/?api=1&destination=21.3900477,79.5506823"
  };

  document.querySelectorAll("[data-phone-link]").forEach(function (el) {
    el.setAttribute("href", SITE_CONFIG.phoneHref);
  });
  document.querySelectorAll("[data-phone-text]").forEach(function (el) {
    el.textContent = SITE_CONFIG.phoneDisplay;
  });
  document.querySelectorAll("[data-maps-place]").forEach(function (el) {
    el.setAttribute("href", SITE_CONFIG.mapsPlaceUrl);
  });
  document.querySelectorAll("[data-directions]").forEach(function (el) {
    el.setAttribute("href", SITE_CONFIG.directionsUrl);
  });

  // Zero-dependency WebGL 3D depth-displaced mesh built directly from hero-chai-nasta.webp
  var stage = document.getElementById("hero-3d-stage");
  var canvas = document.getElementById("hero-webgl-canvas");
  var img = document.getElementById("hero-fallback-img");
  var resetBtn = document.getElementById("reset-3d-btn");

  if (!stage || !canvas || !img) return;

  var gl = canvas.getContext("webgl", { antialias: true, alpha: false });
  if (!gl) return; // Gracefully keeps crisp <img> fallback

  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var vsSource = [
    "attribute vec2 a_uv;",
    "uniform float u_rotX;",
    "uniform float u_rotY;",
    "uniform float u_zoom;",
    "uniform float u_depth;",
    "uniform sampler2D u_tex;",
    "varying vec2 v_uv;",
    "varying float v_shade;",
    "void main() {",
    "  v_uv = a_uv;",
    "  vec4 c = texture2D(u_tex, a_uv);",
    "  float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));",
    "  // Center radial dome + luminance relief so chai glass, poha and samosa pop forward in 3D",
    "  vec2 p = a_uv * 2.0 - 1.0;",
    "  float dome = max(0.0, 1.0 - dot(p * vec2(0.75, 0.85), p * vec2(0.75, 0.85)));",
    "  float z = (lum * 0.65 + dome * 0.35) * u_depth;",
    "  vec3 pos = vec3(p.x * 1.15, -p.y * 0.86, z);",
    "  float cy = cos(u_rotY), sy = sin(u_rotY);",
    "  float cx = cos(u_rotX), sx = sin(u_rotX);",
    "  // Rotate Y then X",
    "  vec3 r1 = vec3(pos.x * cy + pos.z * sy, pos.y, -pos.x * sy + pos.z * cy);",
    "  vec3 r2 = vec3(r1.x, r1.y * cx - r1.z * sx, r1.y * sx + r1.z * cx);",
    "  float persp = 2.4 / (2.4 - r2.z);",
    "  v_shade = 0.88 + 0.16 * lum;",
    "  gl_Position = vec4(r2.x * persp * u_zoom * 0.86, r2.y * persp * u_zoom * 1.14, -r2.z * 0.2, 1.0);",
    "}"
  ].join("\n");

  var fsSource = [
    "precision mediump float;",
    "uniform sampler2D u_tex;",
    "varying vec2 v_uv;",
    "varying float v_shade;",
    "void main() {",
    "  vec4 texel = texture2D(u_tex, v_uv);",
    "  gl_FragColor = vec4(texel.rgb * v_shade, 1.0);",
    "}"
  ].join("\n");

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  var vs = compile(gl.VERTEX_SHADER, vsSource);
  var fs = compile(gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return;

  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

  // Build high-density 96x72 grid mesh for smooth 3D relief
  var cols = 96;
  var rows = 72;
  var verts = new Float32Array((cols + 1) * (rows + 1) * 2);
  var vi = 0;
  for (var r = 0; r <= rows; r++) {
    for (var c = 0; c <= cols; c++) {
      verts[vi++] = c / cols;
      verts[vi++] = r / rows;
    }
  }

  var indices = new Uint16Array(cols * rows * 6);
  var ii = 0;
  for (var r2 = 0; r2 < rows; r2++) {
    for (var c2 = 0; c2 < cols; c2++) {
      var a = r2 * (cols + 1) + c2;
      var b = a + 1;
      var d = a + (cols + 1);
      var e = d + 1;
      indices[ii++] = a; indices[ii++] = d; indices[ii++] = b;
      indices[ii++] = b; indices[ii++] = d; indices[ii++] = e;
    }
  }

  var vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

  var ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  var aUv = gl.getAttribLocation(prog, "a_uv");
  var uRotX = gl.getUniformLocation(prog, "u_rotX");
  var uRotY = gl.getUniformLocation(prog, "u_rotY");
  var uZoom = gl.getUniformLocation(prog, "u_zoom");
  var uDepth = gl.getUniformLocation(prog, "u_depth");

  var rotX = 0.06;
  var rotY = -0.10;
  var targetX = 0.06;
  var targetY = -0.10;
  var zoom = 1.03;
  var targetZoom = 1.03;
  var dragging = false;
  var userInteracted = false;
  var lastX = 0;
  var lastY = 0;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.floor(stage.clientWidth * dpr));
    var h = Math.max(1, Math.floor(stage.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function startWebGL() {
    var tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    stage.classList.add("is-webgl");
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.031, 0.094, 0.067, 1.0);

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    stage.addEventListener("pointerdown", function (e) {
      if (e.target === resetBtn) return;
      dragging = true;
      userInteracted = true;
      lastX = e.clientX;
      lastY = e.clientY;
      stage.setPointerCapture(e.pointerId);
    });

    stage.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetY = clamp(targetY + dx * 0.007, -0.52, 0.52);
      targetX = clamp(targetX + dy * 0.007, -0.42, 0.42);
    });

    stage.addEventListener("pointerup", function () {
      dragging = false;
    });

    stage.addEventListener("wheel", function (e) {
      e.preventDefault();
      userInteracted = true;
      targetZoom = clamp(targetZoom + (e.deltaY < 0 ? 0.05 : -0.05), 0.96, 1.32);
    }, { passive: false });

    function resetView() {
      userInteracted = false;
      targetX = 0.05;
      targetY = -0.08;
      targetZoom = 1.03;
    }

    stage.addEventListener("dblclick", resetView);
    if (resetBtn) resetBtn.addEventListener("click", resetView);

    function frame(now) {
      resize();
      if (!dragging && !userInteracted && !prefersReducedMotion) {
        var t = now * 0.0011;
        targetY = Math.sin(t) * 0.16;
        targetX = 0.05 + Math.cos(t * 0.7) * 0.07;
      }

      rotX += (targetX - rotX) * 0.12;
      rotY += (targetY - rotY) * 0.12;
      zoom += (targetZoom - zoom) * 0.12;

      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.enableVertexAttribArray(aUv);
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);

      gl.uniform1f(uRotX, rotX);
      gl.uniform1f(uRotY, rotY);
      gl.uniform1f(uZoom, zoom);
      gl.uniform1f(uDepth, 0.24);

      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  if (img.complete && img.naturalWidth > 0) {
    startWebGL();
  } else {
    img.addEventListener("load", startWebGL, { once: true });
  }
})();
