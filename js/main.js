import * as THREE from './vendor/three.module.min.js';

// Turaskar Hotel — Contact Config, 3D Card Tilt & True Three.js 3D Interactive Stage
(function () {
  'use strict';

  var SITE_CONFIG = {
    phoneDisplay: '+91 70300 36181',
    phoneHref: 'tel:+917030036181',
    mapsPlaceUrl: 'https://maps.google.com/?cid=16953317176999055284',
    directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=21.3900477,79.5506823'
  };

  document.querySelectorAll('[data-phone-link]').forEach(function (el) {
    el.setAttribute('href', SITE_CONFIG.phoneHref);
  });
  document.querySelectorAll('[data-phone-text]').forEach(function (el) {
    el.textContent = SITE_CONFIG.phoneDisplay;
  });
  document.querySelectorAll('[data-maps-place]').forEach(function (el) {
    el.setAttribute('href', SITE_CONFIG.mapsPlaceUrl);
  });
  document.querySelectorAll('[data-directions]').forEach(function (el) {
    el.setAttribute('href', SITE_CONFIG.directionsUrl);
  });

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Scroll-reveal 3D entrance & subtle pointer tilt for menu/gallery cards
  var revealTargets = document.querySelectorAll('.route-stop, .menu-column, .food-figure, .bulk-box, .visit-card');
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    revealTargets.forEach(function (el) {
      el.classList.add('reveal-3d');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealTargets.forEach(function (el) {
      io.observe(el);
    });
  }

  if (!prefersReducedMotion && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.food-figure, .menu-column').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5;
        var ny = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = 'perspective(900px) rotateX(' + (-ny * 6).toFixed(2) + 'deg) rotateY(' + (nx * 7).toFixed(2) + 'deg) translateY(-3px)';
      });
      card.addEventListener('pointerleave', function () {
        card.style.transform = '';
      });
    });
  }

  // Three.js 3D Stage Setup
  var stage = document.getElementById('hero-3d-stage');
  var canvas = document.getElementById('hero-webgl-canvas');
  var resetBtn = document.getElementById('reset-3d-btn');
  var mixReadout = document.getElementById('hero-mix-readout');
  var statusLabel = document.getElementById('stage-status-label');
  var modeButtons = document.querySelectorAll('[data-3d-mode]');
  var dropButtons = document.querySelectorAll('[data-3d-drop]');
  var zoomButtons = document.querySelectorAll('[data-3d-zoom]');
  var jumpButtons = document.querySelectorAll('[data-3d-jump]');

  if (!stage || !canvas) return;

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (_err) {
    return; // Gracefully preserves static fallback <img>
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(32, 4 / 3, 0.1, 60);

  // Studio 4-light rig matching warm dhaba lighting + cool fill
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2b1d12, 1.05));

  var keyLight = new THREE.DirectionalLight(0xffe2b8, 2.55);
  keyLight.position.set(3.5, 5.5, 4.2);
  scene.add(keyLight);

  var rimLight = new THREE.DirectionalLight(0xffa450, 2.1);
  rimLight.position.set(-4.2, 3.2, -3.5);
  scene.add(rimLight);

  var fillLight = new THREE.DirectionalLight(0xcfe0ff, 0.45);
  fillLight.position.set(-3.0, 1.4, 4.8);
  scene.add(fillLight);

  var warmGlow = new THREE.PointLight(0xffd7a3, 0.55, 14);
  warmGlow.position.set(1.2, 3.0, 2.5);
  scene.add(warmGlow);

  function makeStudioEnvTex() {
    var c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    var ctx = c.getContext('2d');
    var bg = ctx.createLinearGradient(0, 0, 0, 64);
    bg.addColorStop(0, '#fff4df');
    bg.addColorStop(0.45, '#d5e0d9');
    bg.addColorStop(0.65, '#3b5244');
    bg.addColorStop(1, '#102119');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 64);
    // Warm softbox highlights for brushed stainless steel sheen
    var g1 = ctx.createRadialGradient(34, 16, 2, 34, 16, 26);
    g1.addColorStop(0, 'rgba(255,244,218,0.95)');
    g1.addColorStop(1, 'rgba(255,244,218,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, 128, 64);

    var g2 = ctx.createRadialGradient(98, 22, 2, 98, 22, 22);
    g2.addColorStop(0, 'rgba(255,196,120,0.8)');
    g2.addColorStop(1, 'rgba(255,196,120,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, 128, 64);

    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  scene.environment = makeStudioEnvTex();
  scene.environmentIntensity = 0.85;

  // Deterministic PRNG for procedural textures
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Procedural textures
  function makeKulhadTex() {
    var c = makeCanvas(512, 256);
    var ctx = c.getContext('2d');
    var rand = makeRng(4207);
    ctx.fillStyle = '#b4502b';
    ctx.fillRect(0, 0, 512, 256);

    for (var i = 0; i < 14000; i++) {
      var x = rand() * 512;
      var y = rand() * 256;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(65,24,10,0.18)' : 'rgba(235,158,108,0.16)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    // Cream ceramic stripes & diamond band on outer cup band
    ctx.fillStyle = '#f2e8d5';
    ctx.fillRect(0, 74, 512, 8);
    ctx.fillRect(0, 146, 512, 8);

    var count = 20;
    var step = 512 / count;
    for (var d = 0; d < count; d++) {
      var cx = (d + 0.5) * step;
      var cy = 114;
      ctx.fillStyle = '#f2e8d5';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 22);
      ctx.lineTo(cx + step * 0.36, cy);
      ctx.lineTo(cx, cy + 22);
      ctx.lineTo(cx - step * 0.36, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#133627';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + step * 0.16, cy);
      ctx.lineTo(cx, cy + 10);
      ctx.lineTo(cx - step * 0.16, cy);
      ctx.closePath();
      ctx.fill();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function makeBumpTex(seed, strength) {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    var rand = makeRng(seed);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 6500; i++) {
      var v = Math.floor(128 + (rand() - 0.5) * strength);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      var sz = 1 + rand() * 2.2;
      ctx.fillRect(rand() * 256, rand() * 256, sz, sz);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeSteelTex() {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
    g.addColorStop(0, '#eef3f5');
    g.addColorStop(0.55, '#cfd8dc');
    g.addColorStop(0.85, '#e2e8ea');
    g.addColorStop(1, '#aebac0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    var rand = makeRng(91);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    for (var r = 12; r < 126; r += 3) {
      ctx.lineWidth = rand() * 1.2 + 0.4;
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeFriedTex(baseHex, blisterHex, seed) {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    var rand = makeRng(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 3200; i++) {
      ctx.fillStyle = rand() > 0.35 ? blisterHex : 'rgba(255,222,150,0.28)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 0.8 + rand() * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makePohaTex() {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    var rand = makeRng(777);
    ctx.fillStyle = '#eab83a';
    ctx.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 4000; i++) {
      var r = rand();
      ctx.fillStyle = r < 0.7 ? 'rgba(255,228,118,0.5)' : (r < 0.88 ? 'rgba(196,120,24,0.45)' : 'rgba(34,26,20,0.65)');
      ctx.beginPath();
      ctx.ellipse(rand() * 256, rand() * 256, 2.2, 1.1, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (var j = 0; j < 260; j++) {
      ctx.fillStyle = rand() > 0.5 ? '#2c7e35' : '#8b421f';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeChapatiTex() {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    var rand = makeRng(314);
    ctx.fillStyle = '#e0bf86';
    ctx.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 420; i++) {
      ctx.fillStyle = rand() > 0.35 ? 'rgba(130,68,24,0.34)' : 'rgba(65,30,10,0.42)';
      ctx.beginPath();
      ctx.arc(rand() * 256, rand() * 256, 1.5 + rand() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeRadialShadowTex() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
    g.addColorStop(0, 'rgba(6,16,11,0.62)');
    g.addColorStop(0.55, 'rgba(6,16,11,0.28)');
    g.addColorStop(1, 'rgba(6,16,11,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function makeSteamTex() {
    var c = makeCanvas(64, 64);
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,248,238,0.48)');
    g.addColorStop(0.5, 'rgba(255,248,238,0.16)');
    g.addColorStop(1, 'rgba(255,248,238,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  var shadowTex = makeRadialShadowTex();
  var steamTex = makeSteamTex();
  var steelTex = makeSteelTex();
  var clayBump = makeBumpTex(55, 110);
  var friedBump = makeBumpTex(88, 130);

  var steelMat = new THREE.MeshStandardMaterial({
    map: steelTex,
    color: 0xe6edf0,
    metalness: 0.62,
    roughness: 0.24,
    side: THREE.DoubleSide
  });

  // Rotating Background Depth Layer — Rangoli Dots & Orbital Rings (z = -2.8)
  var rangoliGroup = new THREE.Group();
  rangoliGroup.position.set(0, 0.15, -2.8);
  scene.add(rangoliGroup);

  function addDotRing(radius, count, size, opacity) {
    var pts = new Float32Array(count * 3);
    for (var i = 0; i < count; i++) {
      var a = (i / count) * Math.PI * 2;
      pts[i * 3] = Math.cos(a) * radius;
      pts[i * 3 + 1] = Math.sin(a) * radius;
      pts[i * 3 + 2] = 0;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    var mat = new THREE.PointsMaterial({
      color: 0xe9a23b,
      size: size,
      transparent: true,
      opacity: opacity,
      depthWrite: false
    });
    rangoliGroup.add(new THREE.Points(geo, mat));
  }

  [1.15, 1.55, 2.0, 2.48, 3.0, 3.55].forEach(function (r, idx) {
    addDotRing(r, 16 + idx * 8, 0.065, 0.56 - idx * 0.05);
  });
  [1.78, 2.75, 3.85].forEach(function (r) {
    addDotRing(r, 96, 0.028, 0.34);
  });

  // Shared steel thali builder
  function createThali(radius) {
    var pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(radius * 0.84, 0),
      new THREE.Vector2(radius * 0.94, 0.08),
      new THREE.Vector2(radius, 0.14),
      new THREE.Vector2(radius + 0.03, 0.13),
      new THREE.Vector2(radius * 0.93, 0.06),
      new THREE.Vector2(radius * 0.83, -0.02),
      new THREE.Vector2(0.001, -0.02)
    ];
    return new THREE.Mesh(new THREE.LatheGeometry(pts, 72), steelMat);
  }

  function createKatori(radius, height) {
    var pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(radius * 0.68, 0),
      new THREE.Vector2(radius * 0.92, height * 0.45),
      new THREE.Vector2(radius, height),
      new THREE.Vector2(radius + 0.022, height),
      new THREE.Vector2(radius * 0.96, height - 0.025),
      new THREE.Vector2(radius * 0.66, 0.025),
      new THREE.Vector2(0.001, 0.025)
    ];
    return new THREE.Mesh(new THREE.LatheGeometry(pts, 48), steelMat);
  }

  // Main scene pivot that user drags/orbits
  var pivot = new THREE.Group();
  scene.add(pivot);

  // =========================================================================
  // PRESET 1 & 2: NASTA & CHAI PLATTER + ANIMATED KULHAD CHAI
  // =========================================================================
  var nastaGroup = new THREE.Group();
  pivot.add(nastaGroup);

  var nastaShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 4.8),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  nastaShadow.rotation.x = -Math.PI / 2;
  nastaShadow.position.y = -0.35;
  nastaGroup.add(nastaShadow);

  var nastaPlate = createThali(1.78);
  nastaPlate.position.y = -0.27;
  nastaGroup.add(nastaPlate);

  // Kulhad + Enamel Saucer assembly
  var chaiAssembly = new THREE.Group();
  var KULHAD_POS = new THREE.Vector3(-0.56, -0.24, -0.24);
  chaiAssembly.position.copy(KULHAD_POS);
  nastaGroup.add(chaiAssembly);

  var saucerMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2e8,
    roughness: 0.24,
    metalness: 0.06,
    side: THREE.DoubleSide
  });
  var saucerPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.32, 0.01),
    new THREE.Vector2(0.58, 0.09),
    new THREE.Vector2(0.64, 0.13),
    new THREE.Vector2(0.61, 0.145),
    new THREE.Vector2(0.54, 0.10),
    new THREE.Vector2(0.30, 0.028),
    new THREE.Vector2(0.001, 0.025)
  ];
  var saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerPts, 56), saucerMat);
  chaiAssembly.add(saucer);

  var saucerRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.625, 0.014, 12, 56),
    new THREE.MeshStandardMaterial({ color: 0x133627, roughness: 0.35 })
  );
  saucerRim.rotation.x = Math.PI / 2;
  saucerRim.position.y = 0.136;
  chaiAssembly.add(saucerRim);

  // Terracotta Kulhad
  var kulhadPts = [
    new THREE.Vector2(0.001, 0.025),
    new THREE.Vector2(0.24, 0.025),
    new THREE.Vector2(0.32, 0.26),
    new THREE.Vector2(0.39, 0.56),
    new THREE.Vector2(0.43, 0.78),
    new THREE.Vector2(0.41, 0.805),
    new THREE.Vector2(0.38, 0.78),
    new THREE.Vector2(0.34, 0.54),
    new THREE.Vector2(0.27, 0.22),
    new THREE.Vector2(0.20, 0.07),
    new THREE.Vector2(0.001, 0.07)
  ];
  var kulhadMat = new THREE.MeshStandardMaterial({
    map: makeKulhadTex(),
    bumpMap: clayBump,
    bumpScale: 0.022,
    roughness: 0.84,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  var kulhad = new THREE.Mesh(new THREE.LatheGeometry(kulhadPts, 72), kulhadMat);
  chaiAssembly.add(kulhad);

  // Dynamic Chai Liquid Surface with Simmer & Ripples
  var CHAI_SURF_Y = 0.66;
  var CHAI_RADIUS = 0.365;
  var chaiGeo = new THREE.RingGeometry(0.0001, CHAI_RADIUS, 56, 18);
  chaiGeo.rotateX(-Math.PI / 2);

  var chaiPosAttr = chaiGeo.attributes.position;
  var chaiBaseX = new Float32Array(chaiPosAttr.count);
  var chaiBaseZ = new Float32Array(chaiPosAttr.count);
  for (var vi = 0; vi < chaiPosAttr.count; vi++) {
    chaiBaseX[vi] = chaiPosAttr.getX(vi);
    chaiBaseZ[vi] = chaiPosAttr.getZ(vi);
  }

  var BASE_CHAI_COLOR = new THREE.Color(0xc48a54);
  var chaiCol = BASE_CHAI_COLOR.clone();
  var chaiTargetCol = BASE_CHAI_COLOR.clone();
  var chaiMat = new THREE.MeshStandardMaterial({
    color: chaiCol,
    roughness: 0.20,
    metalness: 0.06
  });
  var chaiSurf = new THREE.Mesh(chaiGeo, chaiMat);
  chaiSurf.position.y = CHAI_SURF_Y;
  chaiAssembly.add(chaiSurf);

  var ripples = [];
  function addRipple(x, z, amp) {
    if (ripples.length >= 8) ripples.shift();
    ripples.push({ x: x, z: z, amp: amp, birth: elapsed });
  }

  // Rising 3D Steam Sprites
  var steamSprites = [];
  for (var si = 0; si < 16; si++) {
    var sm = new THREE.SpriteMaterial({
      map: steamTex,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    var sp = new THREE.Sprite(sm);
    sp.userData = {
      phase: si / 16,
      ox: (Math.sin(si * 2.1) * 0.14),
      oz: (Math.cos(si * 1.7) * 0.14)
    };
    chaiAssembly.add(sp);
    steamSprites.push(sp);
  }

  // Poha Katori Bowl
  var pohaGroup = new THREE.Group();
  pohaGroup.position.set(0.58, -0.24, -0.30);
  nastaGroup.add(pohaGroup);

  pohaGroup.add(createKatori(0.49, 0.28));

  var pohaMoundGeo = new THREE.SphereGeometry(0.45, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.52);
  var pohaMat = new THREE.MeshStandardMaterial({
    map: makePohaTex(),
    bumpMap: makeBumpTex(303, 140),
    bumpScale: 0.025,
    roughness: 0.88
  });
  var pohaMound = new THREE.Mesh(pohaMoundGeo, pohaMat);
  pohaMound.scale.set(1, 0.45, 1);
  pohaMound.position.y = 0.18;
  pohaGroup.add(pohaMound);

  // Crispy Sev strands, roasted peanuts & coriander garnish on Poha
  var sevMat = new THREE.MeshStandardMaterial({ color: 0xf4c236, roughness: 0.65 });
  var peanutMat = new THREE.MeshStandardMaterial({ color: 0x7b3b18, roughness: 0.48 });
  var herbMat = new THREE.MeshStandardMaterial({ color: 0x2a7d34, roughness: 0.72 });
  var pRng = makeRng(2026);

  for (var sv = 0; sv < 14; sv++) {
    var sev = new THREE.Mesh(new THREE.TorusGeometry(0.055 + pRng() * 0.03, 0.009, 6, 12, Math.PI * 1.15), sevMat);
    var sa = pRng() * Math.PI * 2;
    var sr = pRng() * 0.26;
    sev.position.set(Math.cos(sa) * sr, 0.36 + (1 - sr / 0.4) * 0.04, Math.sin(sa) * sr);
    sev.rotation.set(pRng() * Math.PI, pRng() * Math.PI, pRng() * Math.PI);
    pohaGroup.add(sev);
  }
  for (var pn = 0; pn < 7; pn++) {
    var nut = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), peanutMat);
    var na = pn * 0.9 + 0.3;
    var nr = 0.08 + pRng() * 0.22;
    nut.scale.set(1.25, 0.85, 0.9);
    nut.position.set(Math.cos(na) * nr, 0.365, Math.sin(na) * nr);
    nut.rotation.y = pRng() * Math.PI;
    pohaGroup.add(nut);
  }
  for (var hb = 0; hb < 5; hb++) {
    var leaf = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), herbMat);
    leaf.scale.set(1.3, 0.22, 0.9);
    leaf.position.set((pRng() - 0.5) * 0.24, 0.39, (pRng() - 0.5) * 0.24);
    leaf.rotation.set(pRng() * 0.4, pRng() * Math.PI, pRng() * 0.4);
    pohaGroup.add(leaf);
  }

  // Fresh Lemon Wedge perched on Poha edge
  var lemonGroup = new THREE.Group();
  var lemonRind = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16, 1, false, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xf4cf2a, roughness: 0.45 })
  );
  var lemonPulp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.084, 14, 1, false, 0.06, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: 0xfbe87b, roughness: 0.32 })
  );
  lemonGroup.add(lemonRind, lemonPulp);
  lemonGroup.position.set(0.28, 0.33, 0.24);
  lemonGroup.rotation.set(0.35, -0.6, 0.7);
  pohaGroup.add(lemonGroup);

  // Two Crispy Golden 3D Samosas
  var samosaMat = new THREE.MeshStandardMaterial({
    map: makeFriedTex('#cf832a', '#9c5214', 101),
    bumpMap: friedBump,
    bumpScale: 0.025,
    roughness: 0.76
  });

  function createSamosa() {
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.44, 3, 2), samosaMat);
    body.scale.set(1.06, 0.95, 0.84);
    body.position.y = 0.22;
    g.add(body);

    // Folded pastry crimp flange aligned directly with the triangular base
    var crimp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.335, 0.045, 3),
      new THREE.MeshStandardMaterial({ color: 0xb66b1c, bumpMap: friedBump, bumpScale: 0.02, roughness: 0.82 })
    );
    crimp.scale.set(1.06, 1, 0.84);
    crimp.position.y = 0.025;
    g.add(crimp);
    return g;
  }

  var samosa1 = createSamosa();
  samosa1.position.set(-0.16, -0.22, 0.58);
  samosa1.rotation.set(0.14, 0.55, -0.18);
  nastaGroup.add(samosa1);

  var samosa2 = createSamosa();
  samosa2.position.set(0.36, -0.22, 0.66);
  samosa2.rotation.set(-0.12, 2.2, 0.16);
  nastaGroup.add(samosa2);

  // Batata Vada (default one on plate + space for extra dropped vadas)
  var vadaMat = new THREE.MeshStandardMaterial({
    map: makeFriedTex('#dc952f', '#a65e14', 404),
    bumpMap: friedBump,
    bumpScale: 0.03,
    roughness: 0.8
  });
  function createVadaMesh() {
    var v = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 16), vadaMat);
    v.scale.set(1.05, 0.76, 1.05);
    return v;
  }
  var baseVada = createVadaMesh();
  baseVada.position.set(-0.86, -0.12, 0.54);
  nastaGroup.add(baseVada);

  // Green Mint-Coriander Chutney Katori
  var chutneyGroup = new THREE.Group();
  chutneyGroup.position.set(0.88, -0.24, 0.34);
  nastaGroup.add(chutneyGroup);
  chutneyGroup.add(createKatori(0.29, 0.19));

  var chutneyTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.275, 32),
    new THREE.MeshStandardMaterial({
      map: makeFriedTex('#2d8c3c', '#1b5f27', 505),
      roughness: 0.25,
      metalness: 0.05
    })
  );
  chutneyTop.rotation.x = -Math.PI / 2;
  chutneyTop.position.y = 0.155;
  chutneyGroup.add(chutneyTop);

  // =========================================================================
  // PRESET 3: DHABA MEALS THALI
  // =========================================================================
  var thaliGroup = new THREE.Group();
  thaliGroup.visible = false;
  thaliGroup.scale.setScalar(0.001);
  pivot.add(thaliGroup);

  var thaliShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 5.0),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  thaliShadow.rotation.x = -Math.PI / 2;
  thaliShadow.position.y = -0.35;
  thaliGroup.add(thaliShadow);

  var mainThali = createThali(1.86);
  mainThali.position.y = -0.27;
  thaliGroup.add(mainThali);

  // Stack of 3 Tawa Rotis / Chapatis
  var rotiMat = new THREE.MeshStandardMaterial({
    map: makeChapatiTex(),
    bumpMap: makeBumpTex(612, 95),
    bumpScale: 0.015,
    roughness: 0.85
  });
  for (var ri = 0; ri < 3; ri++) {
    var roti = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.47, 0.025, 32), rotiMat);
    roti.position.set(-0.60 + ri * 0.035, -0.22 + ri * 0.032, 0.38 - ri * 0.02);
    roti.rotation.set(0.03 * (ri - 1), ri * 0.8, 0.04);
    thaliGroup.add(roti);
  }

  // Bowl of Golden Tadka Dal
  var dalBowl = new THREE.Group();
  dalBowl.position.set(-0.68, -0.24, -0.48);
  thaliGroup.add(dalBowl);
  dalBowl.add(createKatori(0.38, 0.24));
  var dalFill = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 32),
    new THREE.MeshStandardMaterial({
      map: makeFriedTex('#dfa224', '#b64d12', 701),
      roughness: 0.22,
      metalness: 0.04
    })
  );
  dalFill.rotation.x = -Math.PI / 2;
  dalFill.position.y = 0.19;
  dalBowl.add(dalFill);

  // Bowl of Masala Curry
  var curryBowl = new THREE.Group();
  curryBowl.position.set(0.10, -0.24, -0.78);
  thaliGroup.add(curryBowl);
  curryBowl.add(createKatori(0.39, 0.24));
  var curryFill = new THREE.Mesh(
    new THREE.CircleGeometry(0.37, 32),
    new THREE.MeshStandardMaterial({
      map: makeFriedTex('#b64316', '#6b1f09', 702),
      roughness: 0.2,
      metalness: 0.06
    })
  );
  curryFill.rotation.x = -Math.PI / 2;
  curryFill.position.y = 0.19;
  curryBowl.add(curryFill);

  // Small Katori of Curd / Raita
  var raitaBowl = new THREE.Group();
  raitaBowl.position.set(0.84, -0.24, -0.44);
  thaliGroup.add(raitaBowl);
  raitaBowl.add(createKatori(0.28, 0.20));
  var raitaFill = new THREE.Mesh(
    new THREE.CircleGeometry(0.265, 28),
    new THREE.MeshStandardMaterial({
      map: makeFriedTex('#f7f3eb', '#9b2e1d', 703),
      roughness: 0.25
    })
  );
  raitaFill.rotation.x = -Math.PI / 2;
  raitaFill.position.y = 0.16;
  raitaBowl.add(raitaFill);

  // Mound of Steamed Basmati Rice
  var riceMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({
      map: makeFriedTex('#f7f5ee', '#dfd8c8', 808),
      bumpMap: makeBumpTex(809, 120),
      bumpScale: 0.02,
      roughness: 0.72
    })
  );
  riceMound.scale.set(1, 0.55, 1);
  riceMound.position.set(0.56, -0.24, 0.34);
  thaliGroup.add(riceMound);

  // Fresh Salad Slices (Onion & Cucumber)
  var cucMat = new THREE.MeshStandardMaterial({ color: 0x67a846, roughness: 0.45 });
  var oniMat = new THREE.MeshStandardMaterial({ color: 0xd9a8c4, roughness: 0.4 });
  for (var sl = 0; sl < 4; sl++) {
    var slice = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20),
      sl % 2 === 0 ? cucMat : oniMat
    );
    slice.position.set(-0.08 + sl * 0.12, -0.22 + (sl % 2) * 0.02, 0.88 - (sl % 2) * 0.06);
    slice.rotation.x = 0.12;
    thaliGroup.add(slice);
  }

  // Steel Tumbler Glass next to Thali
  var glassPts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.19, 0),
    new THREE.Vector2(0.24, 0.62),
    new THREE.Vector2(0.26, 0.64),
    new THREE.Vector2(0.23, 0.64),
    new THREE.Vector2(0.18, 0.03),
    new THREE.Vector2(0.001, 0.03)
  ];
  var tumbler = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 40), steelMat);
  tumbler.position.set(1.52, -0.27, -0.82);
  thaliGroup.add(tumbler);

  // =========================================================================
  // 3D INGREDIENT FACTORIES & DROP PHYSICS
  // =========================================================================
  var TINT = {
    elaichi: new THREE.Color(0xb8c488),
    adrak: new THREE.Color(0xd6a65a),
    kesar: new THREE.Color(0xdf8228),
    sugar: new THREE.Color(0xdcc29e),
    milk: new THREE.Color(0xe6cfb2)
  };

  function makeIngredientMesh(id) {
    var g = new THREE.Group();
    if (id === 'elaichi') {
      var m1 = new THREE.MeshStandardMaterial({ color: 0x7fa35a, roughness: 0.65 });
      for (var i = 0; i < 2; i++) {
        var pod = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), m1);
        pod.scale.set(1.5, 0.85, 0.85);
        pod.position.set((i - 0.5) * 0.08, 0, (i - 0.5) * 0.05);
        pod.rotation.set(0.3 * i, 0.8 * i, 0.4);
        g.add(pod);
      }
    } else if (id === 'adrak') {
      var m2 = new THREE.MeshStandardMaterial({ color: 0xd8b27a, roughness: 0.88 });
      [[-0.04, 0, 0, 0.07], [0.05, 0.02, 0.02, 0.055], [0, -0.02, -0.04, 0.05]].forEach(function (spec) {
        var lobe = new THREE.Mesh(new THREE.SphereGeometry(spec[3], 12, 10), m2);
        lobe.scale.set(1.25, 0.85, 0.9);
        lobe.position.set(spec[0], spec[1], spec[2]);
        g.add(lobe);
      });
    } else if (id === 'kesar') {
      var m3 = new THREE.MeshStandardMaterial({ color: 0xd93218, roughness: 0.5 });
      for (var k = 0; k < 7; k++) {
        var strand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.14, 6), m3);
        strand.position.set((Math.sin(k * 2.3)) * 0.06, (Math.cos(k * 1.9)) * 0.03, (Math.cos(k * 2.7)) * 0.06);
        strand.rotation.set(k * 0.7, k * 1.1, k * 0.5);
        g.add(strand);
      }
    } else if (id === 'sugar') {
      var cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.13, 0.13),
        new THREE.MeshStandardMaterial({ color: 0xfbf8f0, roughness: 0.42 })
      );
      cube.rotation.set(0.4, 0.6, 0.3);
      g.add(cube);
    } else if (id === 'milk') {
      var m5 = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.05 });
      var mainDrop = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), m5);
      mainDrop.scale.set(0.88, 1.32, 0.88);
      g.add(mainDrop);
      var smallDrop = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), m5);
      smallDrop.position.set(0.08, 0.09, 0.04);
      g.add(smallDrop);
    } else if (id === 'vada') {
      g.add(createVadaMesh());
    }
    return g;
  }

  var falling = [];
  var splashes = [];
  var extraVadas = [];
  var mixCounts = {};

  function updateMixReadout() {
    if (!mixReadout) return;
    var parts = Object.keys(mixCounts).filter(function (k) { return mixCounts[k] > 0; }).map(function (k) {
      var label = k.charAt(0).toUpperCase() + k.slice(1);
      return label + ' ×' + mixCounts[k];
    });
    if (parts.length === 0) {
      mixReadout.textContent = 'Interactive 3D · Drag anywhere to orbit';
    } else {
      mixReadout.textContent = '3D Mix: ' + parts.join(', ');
    }
  }

  function recomputeChaiColor() {
    var col = BASE_CHAI_COLOR.clone();
    Object.keys(TINT).forEach(function (k) {
      var n = mixCounts[k] || 0;
      if (n > 0) {
        col.lerp(TINT[k], Math.min(0.62, n * 0.22));
      }
    });
    chaiTargetCol.copy(col);
  }

  function spawnSplashes(ox, oy, oz) {
    var mat = new THREE.MeshStandardMaterial({ color: chaiCol.clone(), roughness: 0.2 });
    for (var i = 0; i < 9; i++) {
      var drop = new THREE.Mesh(new THREE.SphereGeometry(0.022 + (i % 3) * 0.008, 8, 6), mat);
      var a = (i / 9) * Math.PI * 2 + 0.2;
      var spd = 0.65 + (i % 4) * 0.25;
      drop.position.set(ox, oy, oz);
      chaiAssembly.add(drop);
      splashes.push({
        mesh: drop,
        vx: Math.cos(a) * spd,
        vy: 1.55 + (i % 3) * 0.45,
        vz: Math.sin(a) * spd
      });
    }
  }

  // Camera & Orbit State
  var PRESETS = {
    platter: { yaw: 0.34, pitch: 0.56, dist: 5.35, target: new THREE.Vector3(0, 0.14, 0), label: 'Nasta & Chai 3D · Drag to orbit 360°' },
    chai: { yaw: 0.42, pitch: 0.44, dist: 2.75, target: new THREE.Vector3(-0.56, 0.32, -0.24), label: 'Kulhad Chai Close-Up · Drop spices in 3D' },
    thali: { yaw: -0.28, pitch: 0.60, dist: 5.55, target: new THREE.Vector3(0, 0.12, 0), label: 'Dhaba Meals Thali 3D · Drag to orbit 360°' }
  };

  var currentMode = 'platter';
  var targetYaw = PRESETS.platter.yaw;
  var targetPitch = PRESETS.platter.pitch;
  var targetDist = PRESETS.platter.dist;
  var camTarget = PRESETS.platter.target.clone();
  var desiredCamTarget = PRESETS.platter.target.clone();

  var yaw = targetYaw;
  var pitch = targetPitch;
  var dist = targetDist;
  var mx = 0;
  var my = 0;
  var dragging = false;
  var userOrbited = false;
  var lastPX = 0;
  var lastPY = 0;
  var nastaWeight = 1;
  var thaliWeight = 0;

  function scheduleStaticRender() {
    if (prefersReducedMotion) {
      requestAnimationFrame(animate);
    }
  }

  function setMode(mode) {
    if (!PRESETS[mode]) return;
    currentMode = mode;
    var p = PRESETS[mode];
    targetYaw = p.yaw;
    targetPitch = p.pitch;
    targetDist = p.dist;
    desiredCamTarget.copy(p.target);
    userOrbited = false;
    if (statusLabel) statusLabel.textContent = p.label;
    modeButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-3d-mode') === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    scheduleStaticRender();
  }

  function dropIngredient(id) {
    if (id === 'vada') {
      if (currentMode === 'thali') setMode('platter');
      if (extraVadas.length >= 4) {
        var oldest = extraVadas.shift();
        nastaGroup.remove(oldest);
      }
      var vadaMesh = makeIngredientMesh('vada');
      var angle = extraVadas.length * 1.15 - 0.5;
      var rx = -0.82 + Math.cos(angle) * 0.22;
      var rz = 0.20 + Math.sin(angle) * 0.24;
      var floorY = -0.11 + extraVadas.length * 0.04;
      if (prefersReducedMotion) {
        vadaMesh.position.set(rx, floorY, rz);
        nastaGroup.add(vadaMesh);
      } else {
        vadaMesh.position.set(rx, 2.35, rz);
        nastaGroup.add(vadaMesh);
        falling.push({
          type: 'vada',
          mesh: vadaMesh,
          vy: -0.6,
          bounces: 0,
          floorY: floorY,
          spin: new THREE.Vector3(3.5, 4.2, -2.8)
        });
      }
      extraVadas.push(vadaMesh);
      mixCounts.vada = (mixCounts.vada || 0) + 1;
      updateMixReadout();
      scheduleStaticRender();
      return;
    }

    if (currentMode === 'thali') {
      setMode('chai');
    }

    mixCounts[id] = (mixCounts[id] || 0) + 1;
    updateMixReadout();

    if (prefersReducedMotion) {
      recomputeChaiColor();
      chaiCol.copy(chaiTargetCol);
      scheduleStaticRender();
      return;
    }

    var mesh = makeIngredientMesh(id);
    var ox = (Math.random() - 0.5) * 0.14;
    var oz = (Math.random() - 0.5) * 0.14;
    mesh.position.set(ox, 2.4, oz);
    chaiAssembly.add(mesh);

    falling.push({
      type: 'chai',
      id: id,
      mesh: mesh,
      vy: -0.5,
      hit: false,
      ox: ox,
      oz: oz,
      spin: new THREE.Vector3(4.2, 5.1, -3.4)
    });
  }

  function resetScene() {
    falling.forEach(function (f) {
      if (f.mesh.parent) f.mesh.parent.remove(f.mesh);
    });
    falling.length = 0;
    splashes.forEach(function (s) {
      if (s.mesh.parent) s.mesh.parent.remove(s.mesh);
    });
    splashes.length = 0;
    extraVadas.forEach(function (v) {
      if (v.parent) v.parent.remove(v);
    });
    extraVadas.length = 0;
    mixCounts = {};
    chaiTargetCol.copy(BASE_CHAI_COLOR);
    updateMixReadout();
    setMode(currentMode);
  }

  // Event bindings
  modeButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setMode(btn.getAttribute('data-3d-mode'));
    });
  });

  dropButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      dropIngredient(btn.getAttribute('data-3d-drop'));
    });
  });

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  zoomButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var dir = btn.getAttribute('data-3d-zoom');
      targetDist = clamp(targetDist + (dir === 'in' ? -0.55 : 0.55), 2.1, 7.6);
      scheduleStaticRender();
    });
  });

  jumpButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.getAttribute('data-3d-jump');
      setMode(mode);
      stage.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
    });
  });

  if (resetBtn) resetBtn.addEventListener('click', resetScene);
  stage.addEventListener('dblclick', resetScene);

  stage.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;
    dragging = true;
    userOrbited = true;
    lastPX = e.clientX;
    lastPY = e.clientY;
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener('pointermove', function (e) {
    var rect = stage.getBoundingClientRect();
    mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) - 0.5;
    my = ((e.clientY - rect.top) / Math.max(1, rect.height)) - 0.5;

    if (!dragging) return;
    var dx = e.clientX - lastPX;
    var dy = e.clientY - lastPY;
    lastPX = e.clientX;
    lastPY = e.clientY;
    targetYaw -= dx * 0.0085;
    targetPitch = clamp(targetPitch + dy * 0.0065, 0.16, 1.24);
    scheduleStaticRender();
  });

  stage.addEventListener('pointerup', function () {
    dragging = false;
  });
  stage.addEventListener('pointercancel', function () {
    dragging = false;
  });
  stage.addEventListener('pointerleave', function () {
    mx = 0;
    my = 0;
  });

  stage.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') {
      userOrbited = true;
      targetYaw += 0.18;
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      userOrbited = true;
      targetYaw -= 0.18;
      e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      userOrbited = true;
      targetPitch = clamp(targetPitch - 0.12, 0.16, 1.24);
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      userOrbited = true;
      targetPitch = clamp(targetPitch + 0.12, 0.16, 1.24);
      e.preventDefault();
    } else if (e.key === '+' || e.key === '=') {
      targetDist = clamp(targetDist - 0.45, 2.1, 7.6);
    } else if (e.key === '-') {
      targetDist = clamp(targetDist + 0.45, 2.1, 7.6);
    } else if (e.key === 'r' || e.key === 'R') {
      resetScene();
    }
    scheduleStaticRender();
  });

  function resize() {
    var w = Math.max(1, stage.clientWidth);
    var h = Math.max(1, stage.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    scheduleStaticRender();
  }

  stage.classList.add('is-webgl');
  resize();
  if ('ResizeObserver' in window) {
    new ResizeObserver(resize).observe(stage);
  } else {
    window.addEventListener('resize', resize);
  }

  var prevTime = performance.now();
  var elapsed = 0;

  function animate(now) {
    var dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    elapsed += dt;

    // Cross-scale between Nasta & Thali presets cleanly
    var targetNasta = currentMode === 'thali' ? 0 : 1;
    var targetThali = currentMode === 'thali' ? 1 : 0;
    var blendSpeed = prefersReducedMotion ? 1 : (1 - Math.pow(0.0008, dt));
    nastaWeight += (targetNasta - nastaWeight) * blendSpeed;
    thaliWeight += (targetThali - thaliWeight) * blendSpeed;

    nastaGroup.visible = nastaWeight > 0.01;
    nastaGroup.scale.setScalar(Math.max(0.001, nastaWeight));
    thaliGroup.visible = thaliWeight > 0.01;
    thaliGroup.scale.setScalar(Math.max(0.001, thaliWeight));

    // Smooth spherical camera + subtle idle sway & pointer parallax
    var smooth = prefersReducedMotion ? 1 : (1 - Math.pow(0.0012, dt));
    var idleYaw = (!dragging && !userOrbited && !prefersReducedMotion) ? Math.sin(elapsed * 0.45) * 0.14 : 0;
    var pointerYaw = !dragging ? mx * 0.22 : 0;
    var pointerPitch = !dragging ? my * 0.12 : 0;

    yaw += ((targetYaw + idleYaw + pointerYaw) - yaw) * smooth;
    pitch += (clamp(targetPitch + pointerPitch, 0.16, 1.24) - pitch) * smooth;
    dist += (targetDist - dist) * smooth;
    camTarget.lerp(desiredCamTarget, smooth);

    var cosP = Math.cos(pitch);
    camera.position.set(
      camTarget.x + Math.sin(yaw) * cosP * dist,
      camTarget.y + Math.sin(pitch) * dist,
      camTarget.z + Math.cos(yaw) * cosP * dist
    );
    camera.lookAt(camTarget);

    // Subtle background rangoli rotation & parallax
    if (!prefersReducedMotion) {
      rangoliGroup.rotation.z = elapsed * 0.045;
      rangoliGroup.position.x = -Math.sin(yaw) * 0.35;
      rangoliGroup.position.y = 0.15 - (pitch - 0.5) * 0.2;
    }

    // Chai liquid color & real-time vertex simmer + ripples
    chaiCol.lerp(chaiTargetCol, 1 - Math.pow(0.02, dt));
    chaiMat.color.copy(chaiCol);

    if (!prefersReducedMotion) {
      for (var i = 0; i < chaiPosAttr.count; i++) {
        var bx = chaiBaseX[i];
        var bz = chaiBaseZ[i];
        var r = Math.hypot(bx, bz);
        var edge = Math.max(0, 1 - Math.pow(r / CHAI_RADIUS, 6));
        var h = (Math.sin(r * 16 - elapsed * 2.2) * 0.0032 + Math.sin(bx * 12 + elapsed * 1.5) * 0.0022) * edge;

        for (var k = ripples.length - 1; k >= 0; k--) {
          var rp = ripples[k];
          var age = elapsed - rp.birth;
          if (age > 2.2) {
            ripples.splice(k, 1);
            continue;
          }
          var d = Math.hypot(bx - rp.x, bz - rp.z);
          h += Math.sin(d * 34 - age * 15) * rp.amp * Math.exp(-age * 1.9) * Math.exp(-d * 1.4) * edge;
        }
        chaiPosAttr.setY(i, h);
      }
      chaiPosAttr.needsUpdate = true;
      chaiGeo.computeVertexNormals();
    }

    // Rising 3D steam particles
    for (var s = 0; s < steamSprites.length; s++) {
      var sp = steamSprites[s];
      if (prefersReducedMotion) {
        sp.material.opacity = 0;
        continue;
      }
      var p = (sp.userData.phase + elapsed * 0.18) % 1;
      sp.position.set(
        sp.userData.ox + Math.sin(elapsed * 1.3 + s) * 0.08 * p,
        CHAI_SURF_Y + 0.08 + p * 1.15,
        sp.userData.oz + Math.cos(elapsed * 1.1 + s) * 0.06 * p
      );
      var sc = 0.24 + p * 0.52;
      sp.scale.set(sc, sc, 1);
      sp.material.opacity = Math.sin(p * Math.PI) * 0.22;
    }

    // Falling ingredient & vada bounce physics
    for (var fi = falling.length - 1; fi >= 0; fi--) {
      var item = falling[fi];
      if (item.type === 'chai') {
        item.vy -= 13.5 * dt;
        item.mesh.position.y += item.vy * dt;
        item.mesh.rotation.x += item.spin.x * dt;
        item.mesh.rotation.y += item.spin.y * dt;
        item.mesh.rotation.z += item.spin.z * dt;

        if (!item.hit && item.mesh.position.y <= CHAI_SURF_Y) {
          item.hit = true;
          item.vy = -0.35;
          addRipple(item.ox, item.oz, 0.022);
          spawnSplashes(item.ox, CHAI_SURF_Y + 0.02, item.oz);
          recomputeChaiColor();
        }
        if (item.hit) {
          var sScale = Math.max(0, item.mesh.scale.x - 3.2 * dt);
          item.mesh.scale.setScalar(sScale);
          if (sScale <= 0.01 || item.mesh.position.y < CHAI_SURF_Y - 0.35) {
            if (item.mesh.parent) item.mesh.parent.remove(item.mesh);
            falling.splice(fi, 1);
          }
        }
      } else if (item.type === 'vada') {
        item.vy -= 14.0 * dt;
        item.mesh.position.y += item.vy * dt;
        if (item.bounces === 0) {
          item.mesh.rotation.x += item.spin.x * dt;
          item.mesh.rotation.z += item.spin.z * dt;
        }
        if (item.mesh.position.y <= item.floorY) {
          item.mesh.position.y = item.floorY;
          if (item.bounces < 2 && Math.abs(item.vy) > 0.65) {
            item.vy = -item.vy * 0.34;
            item.bounces += 1;
          } else {
            item.mesh.rotation.x *= 0.25;
            item.mesh.rotation.z *= 0.25;
            falling.splice(fi, 1);
          }
        }
      }
    }

    // Chai splash droplets
    for (var spl = splashes.length - 1; spl >= 0; spl--) {
      var dr = splashes[spl];
      dr.vy -= 8.8 * dt;
      dr.mesh.position.x += dr.vx * dt;
      dr.mesh.position.y += dr.vy * dt;
      dr.mesh.position.z += dr.vz * dt;
      if (dr.mesh.position.y < CHAI_SURF_Y - 0.02) {
        if (dr.mesh.parent) dr.mesh.parent.remove(dr.mesh);
        splashes.splice(spl, 1);
      }
    }

    renderer.render(scene, camera);
    if (!prefersReducedMotion) {
      requestAnimationFrame(animate);
    }
  }

  requestAnimationFrame(animate);
})();
