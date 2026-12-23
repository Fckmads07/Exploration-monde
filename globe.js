// Globe en points : terres de Natural Earth (domaine public), jour et nuit réels, aucun outil externe.
(() => {
  const VILLES = {
    paris: { nom: "Paris", lat: 48.86, lon: 2.35, fuseau: "Europe/Paris" },
    tokyo: { nom: "Tokyo", lat: 35.68, lon: 139.69, fuseau: "Asia/Tokyo" },
    marrakech: { nom: "Marrakech", lat: 31.63, lon: -7.99, fuseau: "Africa/Casablanca" },
    maurice: { nom: "Maurice", lat: -20.25, lon: 57.55, fuseau: "Indian/Mauritius" },
  };
  const ORDRE = Object.keys(VILLES);
  const RAD = Math.PI / 180;

  const scene = document.querySelector(".globe");
  const [fond, toile] = scene.querySelectorAll("canvas");
  const ctx = toile.getContext("2d");
  const vol = document.querySelector("#vol");
  const calme = matchMedia("(prefers-reduced-motion: reduce)");

  const vecteur = (lat, lon) => [
    Math.cos(lat * RAD) * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
    Math.cos(lat * RAD) * Math.cos(lon * RAD),
  ];

  // 240 × 120 cases, un bit par case : 1 = terre
  const octets = Uint8Array.from(atob("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfwAAf/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///////44AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//n/////gAAA+AAQAAAAPAAAAAAAAAAAAAAAAAOX/8f////+AAAPgAAAAAAAB8AAAAAAAAAAAAAADAAIfwf////+AAADAAAAAAAAAOAAAAAAAAAAAAAAA/jr/AAP///+AAAAAAAAHwAA//8AAPAAAAAAAAAAf/ju/wAD///+AAAAAAAA4AAH//8AAPAAAAAAAAAAf/zu/4AB///4AAAAAAABwDA/////wPAAAAgAGAAAf/7+//gB///4AAAADgABwH/////////8AAAB//wP///+//4B///4AAAAf4AAgP/////////+BAf////////////////////+GAP8gAwAAAAAAAAAAAB////////////////////+GAP8gAwAAAAAAAAAAAh////////////////////+GB/8gAwAAAAAAAAAAAAA////////PA+Af4ADgAA/n////////////////+AD///////8AOIAHwAAAAD/P////////////////8AH///////4APwADgAAAAH/P//////////////w/gAA/AH////4APzAAAAAAAD/D/////////////5hgAAAHAA////8AP/gAAAAAMAOD////////////8AHgAAAYAAP////wH/gAAAAAOBuP////////////wAPgAAAAAAH////+f/8AAAAA2Ahf////////////gAPAAAAAAAT////+f/+AAAAA3H///////////////AOAAAAAAAB/////f/+AAAAAnv///////////////AIAAAAAAAB///////2AAAAAE///////////////9AAAAAAAAAA//////+HAAAAAH///////////////5AAAAAAAAAAf/////+BgAAAAD///////////////5AAAAAAAAAAf//////wAAAAAB///zfx/////////wAAAAAAAAAAf/////6AAAAAAB/7/gPj/////////jAAAAAAAAAAf/////gAAAAAA/wc/gHx////////8HAAAAAAAAAAf/////AAAAAAA/wGf/n4////////4EAAAAAAAAAAf////+AAAAAAA/Bic//5///////3gGAAAAAAAAAAP////8AAAAAAA/ACM//4///////hwEAAAAAAAAAAH////4AAAAAAAefgA//////////4wcAAAAAAAAAAH////4AAAAAAAP/gAA/////////wz8AAAAAAAAAAB////wAAAAAAAf/gAA/////////wHgAAAAAAAAAAA////AAAAAAAA//8cB/////////4EAAAAAAAAAAAA3///AAAAAAAB///f//////////4AAAAAAAAAAAAAX/5DAAAAAAAB//////z///////4AAAAAAAAAAAAAL/gBgAAAAAAH//////7///////4AAAAAAAAAAAAAF/gBgAAAAAAP////+/8P//////wAAAAAAAAAAAAAE/gAAAAAAAAP////+f+wH/////gAAAAAAAAAAAAACfgBAAAAAAAf/////P/4D/////IAAAAAAAAAAAAAAPgAYAAAAAAf/////v/8D//f/4AAAAAAAAAAAAAAAPwwMAAAAAAf/////n/4A/8P+QAAAAAAAAAAAAAAAH5wBwAAAAAf/////n/wA/wH+wAAAAAAAAAAAAAAAB/gAAAAAAAf/////z/gAfgH+AMAAAAAAAAAAAAAAAT8AAAAAAAf/////z+AAfAF/AIAAAAAAAAAAAAAAAB+AAAAAAA//////94AAPAB/gMAAAAAAAAAAAAAAAAMAAAAAAAf//////AAAPAB/gIAAAAAAAAAAAAAAAAEDwAAAAAP/////+MAAOAAngFAAAAAAAAAAAAAAAAGH/gAAAAH//////8AAGAACAAAAAAAAAAAAAAAAAABv/wAAAAH//////8AAFAAgADAAAAAAAAAAAAAAAAAP/4AAAAD//////4AABAAwABAAAAAAAAAAAAAAAAAP//gAAAB/H////wAAAACYBgAAAAAAAAAAAAAAAAAP//wAAAAAA////wAAAADYDgAAAAAAAAAAAAAAAAAf//wAAAAAA////gAAAAB4PgAAAAAAAAAAAAAAAAAf//4AAAAAA///+AAAAAA4foQAAAAAAAAAAAAAAAA///+AAAAAA///8AAAAAAYfAGAAAAAAAAAAAAAAAA////gAAAAA///4AAAAAAcfYDYAAAAAAAAAAAAAAA////8AAAAAf//4AAAAAAOCMB/BAAAAAAAAAAAAAA/////AAAAAP//wAAAAAAGAAAPiAAAAAAAAAAAAAA/////gAAAAP//wAAAAAAD4AAPwAAAAAAAAAAAAAAf////gAAAAH//wAAAAAAAOAAPYAAAAAAAAAAAAAAP////AAAAAH//4AAAAAAAACAAMAAAAAAAAAAAAAAP///+AAAAAH//4AAAAAAAAAAAAAAAAAAAAAAAAAAH///+AAAAAH//4IAAAAAAAAHjAAAAAAAAAAAAAAAH///8AAAAAP//4MAAAAAAAAvjAAAAAAAAAAAAAAAD///8AAAAAP//4cAAAAAAAB/jgAEAAAAAAAAAAAAA///8AAAAAP//x4AAAAAAAH//wAACAAAAAAAAAAAAf//8AAAAAP//B4AAAAAAAH//wAAAAAAAAAAAAAAAf//4AAAAAH/+BwAAAAAAAf//4AAAAAAAAAAAAAAAf//4AAAAAH//BwAAAAAAD///8AIAAAAAAAAAAAAAf//gAAAAAH//BwAAAAAAD///+AAAAAAAAAAAAAAAf/8AAAAAAD/+BgAAAAAAD////AAAAAAAAAAAAAAAf/8AAAAAAD/8AAAAAAAAD////AAAAAAAAAAAAAAAf/8AAAAAAD/8AAAAAAAAD////AAAAAAAAAAAAAAA//4AAAAAAB/4AAAAAAAAD////AAAAAAAAAAAAAAA//wAAAAAAA/wAAAAAAAAB////AAAAAAAAAAAAAAA//gAAAAAAA/gAAAAAAAAB/h//AAAAAAAAAAAAAAA//gAAAAAAA/AAAAAAAAAB8A/+AAAAAAAAAAAAAAA/8AAAAAAAAAAAAAAAAAAAAAP8AAQAAAAAAAAAAAB/8AAAAAAAAAAAAAAAAAAAAAH8AAIAAAAAAAAAAAB/4AAAAAAAAAAAAAAAAAAAAADwAAOAAAAAAAAAAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAA4AAYAAAAAAAAAAAD+AAAAAAAAAAAAAAAAAAAAAAAYAAwAAAAAAAAAAAB+AAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAD8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHAAAAAAAAAAAAD4AACAefH/vgAAAAAAAAAAAAAAAGAAAAAAAAAAAB//8B///////4AAAAAAAAAAAAAAA/AAAAAAAABgP///8f////////8AAAAAAAAAAAAAB/gAAAABbf//////8///////////AAAAAAAAAHggAvgAAAAH////////////////////AAAAAABv4D////gAAAAf///////////////////4AAAAB////////8AAAAD////////////////////gAAAHf///////8AAAAH/////////////////////gAABj////////wAAHg//////////////////////4AAAAD///////+Bw/gD////////////////////+AAAAB//////////APP//////////////////////AA////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////"), (c) => c.charCodeAt(0));
  const estTerre = (lat, lon) => {
    const x = Math.min(239, Math.floor((lon + 180) / 1.5));
    const y = Math.min(119, Math.floor((90 - lat) / 1.5));
    return (octets[y * 30 + (x >> 3)] >> (7 - (x & 7))) & 1;
  };

  const points = [];
  const N = innerWidth < 700 ? 8000 : 13000;
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const a = i * 2.399963229728653;
    const r = Math.sqrt(1 - y * y);
    const lat = Math.asin(y) / RAD;
    const lon = ((((a / RAD + 180) % 360) + 360) % 360) - 180;
    const terre = estTerre(lat, lon);
    if (terre || i % 5 === 0) points.push(Math.sin(a) * r, y, Math.cos(a) * r, terre);
  }

  // La carte graphique dessine la mer et les points ; le trajet reste en 2D par-dessus
  const gl = fond.getContext("webgl", { alpha: true, antialias: false });
  let programmes;
  function preparer() {
    const compiler = (sommets, pixels) => {
      const p = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER, sommets], [gl.FRAGMENT_SHADER, pixels]]) {
        const o = gl.createShader(type);
        gl.shaderSource(o, "precision mediump float;" + code);
        gl.compileShader(o);
        gl.attachShader(p, o);
      }
      gl.bindAttribLocation(p, 0, "p");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = (nom) => gl.getUniformLocation(p, nom);
      return { p, rayon: u("rayon"), soleil: u("soleil"), vue: u("vue"), grain: u("grain"), tampon: gl.createBuffer() };
    };
    const mer = compiler(
      "attribute vec2 p; varying vec2 v; uniform float rayon; void main() { v = p / (rayon * 2.0); gl_Position = vec4(p, 0, 1); }",
      `varying vec2 v; uniform vec3 soleil; uniform float grain;
       void main() {
         float d = length(v);
         float bord = 1.0 - smoothstep(1.0 - grain, 1.0, d);
         vec3 n = vec3(v, sqrt(max(0.0, 1.0 - d * d)));
         float jour = smoothstep(-0.22, 0.28, dot(n, soleil));
         vec3 nuit = mix(vec3(0.05, 0.13, 0.27), vec3(0.17, 0.33, 0.54), n.z);
         vec3 clair = mix(vec3(0.24, 0.53, 0.76), vec3(0.66, 0.85, 0.95), n.z);
         vec3 c = mix(nuit, clair, jour) + pow(max(0.0, dot(n, soleil)), 6.0) * 0.16;
         gl_FragColor = vec4(c, 1.0) * bord;
       }`);
    const sol = compiler(
      `attribute vec4 p; uniform float rayon, grain; uniform vec3 soleil; uniform vec4 vue; varying vec4 teinte;
       void main() {
         float x = p.x * vue.y - p.z * vue.x, z = p.x * vue.x + p.z * vue.y;
         vec3 v = vec3(x, p.y * vue.w - z * vue.z, p.y * vue.z + z * vue.w);
         float jour = smoothstep(-0.12, 0.1, dot(p.xyz, soleil));
         gl_Position = v.z < 0.02 ? vec4(2, 2, 2, 1) : vec4(v.xy * rayon * 2.0, 0, 1);
         gl_PointSize = grain * (0.4 + 0.6 * v.z) * (p.w > 0.5 ? 1.0 : 0.6);
         // De nuit, les terres s'allument comme des villes
         teinte = p.w > 0.5 ? vec4(mix(vec3(1.0, 0.78, 0.42), vec3(0.03, 0.42, 0.31), jour), 1.0) : vec4(1.0, 1.0, 1.0, 0.15 + 0.4 * jour);
       }`,
      "varying vec4 teinte; void main() { if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vec4(teinte.rgb, 1.0) * teinte.a; }");
    gl.bindBuffer(gl.ARRAY_BUFFER, mer.tampon);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, sol.tampon);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    programmes = [[mer, 2, gl.TRIANGLE_STRIP, 4], [sol, 4, gl.POINTS, points.length / 4]];
  }
  if (gl) {
    preparer();
    fond.addEventListener("webglcontextlost", (e) => e.preventDefault());
    fond.addEventListener("webglcontextrestored", () => { preparer(); mesurer(); });
  }

  function terre3d(rayon, vue, S, s, grain) {
    gl.viewport(0, 0, fond.width, fond.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const [o, n, forme, nombre] of programmes) {
      gl.useProgram(o.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, o.tampon);
      gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0);
      gl.uniform1f(o.rayon, rayon);
      gl.uniform4fv(o.vue, vue);
      gl.uniform3fv(o.soleil, n === 2 ? s : S);
      gl.uniform1f(o.grain, n === 2 ? 3 / (rayon * fond.width) : grain);
      gl.drawArrays(forme, 0, nombre);
    }
  }

  // Direction du Soleil à l'instant présent (à environ 1° près)
  function soleil(date) {
    const jour = (date - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
    const lat = -23.44 * Math.cos(((jour + 10) / 365.25) * 2 * Math.PI);
    const heure = date.getUTCHours() + date.getUTCMinutes() / 60;
    return vecteur(lat, (12 - heure) * 15);
  }

  let ici = "paris", avant = "paris";
  let lacet = 40, tangage = 12; // centre de la vue : longitude, latitude
  let trajet = null; // { t0, duree, de, vers }
  let saisi = null, pause = 0, taille = 0, echelle = 1, visible = true, demande = 0;

  const ecart = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

  function distance(a, b) {
    const [u, v] = [vecteur(a.lat, a.lon), vecteur(b.lat, b.lon)];
    return 6371 * Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
  }

  function annoncer() {
    const v = VILLES[ici];
    const heure = new Intl.DateTimeFormat("fr-CA", { hour: "numeric", minute: "2-digit", timeZone: v.fuseau }).format(new Date());
    const km = Math.round(distance(VILLES[avant], v) / 10) * 10;
    vol.textContent = ici === avant
      ? `Il est ${heure} à ${v.nom}.`
      : `De ${VILLES[avant].nom} à ${v.nom} : ${km.toLocaleString("fr-CA")} km. Il y est ${heure}.`;
    document.querySelectorAll("[data-ville]").forEach((el) => el.setAttribute("aria-pressed", el.dataset.ville === ici));
  }

  function aller(ville, parLaPersonne) {
    if (parLaPersonne) pause = performance.now() + 12000;
    if (ville === ici && trajet === null && Math.abs(ecart(VILLES[ici].lon - lacet)) < 1) return;
    if (ville !== ici) { avant = ici; ici = ville; }
    const v = VILLES[ville];
    trajet = {
      t0: performance.now(), duree: calme.matches ? 0 : 2600,
      de: [lacet, tangage], vers: [lacet + ecart(v.lon - lacet), v.lat * 0.75],
    };
    annoncer();
    relancer();
  }

  // Tourne le globe pour mettre la longitude et la latitude choisies au centre
  function tourner(v, sl, cl, st, ct) {
    const x = v[0] * cl - v[2] * sl;
    const z = v[0] * sl + v[2] * cl;
    return [x, v[1] * ct - z * st, v[1] * st + z * ct];
  }

  function dessiner(t) {
    demande = 0;
    if (trajet) {
      const p = trajet.duree ? Math.min(1, (t - trajet.t0) / trajet.duree) : 1;
      const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      lacet = trajet.de[0] + (trajet.vers[0] - trajet.de[0]) * e;
      tangage = trajet.de[1] + (trajet.vers[1] - trajet.de[1]) * e;
      trajet.p = p;
      if (p === 1) { trajet = null; pause = Math.max(pause, t + 4500); }
    } else if (!saisi && !calme.matches && t > pause) {
      aller(ORDRE[(ORDRE.indexOf(ici) + 1) % ORDRE.length]);
    }

    const l = taille, R = l * 0.44, c = l / 2;
    const [sl, cl, st, ct] = [Math.sin(lacet * RAD), Math.cos(lacet * RAD), Math.sin(tangage * RAD), Math.cos(tangage * RAD)];
    const vue = (v) => tourner(v, sl, cl, st, ct);
    const S = soleil(new Date());
    const s = vue(S);

    ctx.clearRect(0, 0, l, l);
    if (gl) terre3d(R / l, [sl, cl, st, ct], S, s, Math.max(1.8, R * 0.0135) * echelle);
    else {
      ctx.fillStyle = "#6fb0da";
      ctx.beginPath(); ctx.arc(c, c, R, 0, 7); ctx.fill();
    }

    // Trajet : grand cercle qui s'élève au-dessus du sol
    if (avant !== ici) {
      const a = vecteur(VILLES[avant].lat, VILLES[avant].lon), b = vecteur(VILLES[ici].lat, VILLES[ici].lon);
      const angle = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
      const fin = trajet && trajet.duree ? trajet.p ?? 0 : 1;
      let precedent = null;
      ctx.lineCap = "round"; ctx.strokeStyle = "#ff5a36"; ctx.lineWidth = Math.max(2, R * 0.011);
      ctx.beginPath();
      for (let i = 0; i <= 80 * fin; i++) {
        const k = i / 80, h = 1 + Math.sin(k * Math.PI) * angle * 0.16;
        const [u, w] = [Math.sin((1 - k) * angle) / Math.sin(angle), Math.sin(k * angle) / Math.sin(angle)];
        const v = vue([0, 1, 2].map((j) => (a[j] * u + b[j] * w) * h));
        const cache = v[2] < 0 && Math.hypot(v[0], v[1]) < 1;
        const q = [c + v[0] * R, c - v[1] * R];
        if (!cache) precedent ? ctx.lineTo(...q) : ctx.moveTo(...q);
        precedent = cache ? null : q;
      }
      ctx.stroke();
      if (precedent && fin < 1) {
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(...precedent, R * 0.026, 0, 7); ctx.fill(); ctx.stroke();
      }
    }

    for (const cle of ORDRE) {
      const v = vue(vecteur(VILLES[cle].lat, VILLES[cle].lon));
      const el = scene.querySelector(`[data-ville=${cle}]`);
      el.style.transform = `translate(${c + v[0] * R}px, ${c - v[1] * R}px)`;
      el.classList.toggle("derriere", v[2] < 0.08);
      el.classList.toggle("a-gauche", v[0] > 0.45);
    }
    if (!calme.matches) relancer();
  }

  function relancer() { if (!demande && visible && !document.hidden) demande = requestAnimationFrame(dessiner); }

  function mesurer() {
    const d = echelle = Math.min(2, devicePixelRatio || 1);
    taille = scene.clientWidth;
    fond.width = fond.height = toile.width = toile.height = Math.round(taille * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    relancer();
  }

  scene.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    saisi = [e.clientX, e.clientY]; trajet = null; scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener("pointermove", (e) => {
    if (!saisi) return;
    const k = 130 / taille;
    lacet -= (e.clientX - saisi[0]) * k;
    tangage = Math.max(-60, Math.min(70, tangage + (e.clientY - saisi[1]) * k));
    saisi = [e.clientX, e.clientY];
    relancer();
  });
  const lacher = () => { if (saisi) { saisi = null; pause = performance.now() + 8000; } };
  scene.addEventListener("pointerup", lacher);
  scene.addEventListener("pointercancel", lacher);

  document.querySelectorAll("[data-ville]").forEach((el) => el.addEventListener("click", () => {
    aller(el.dataset.ville, true);
    if (!scene.contains(el)) scene.scrollIntoView({ behavior: calme.matches ? "auto" : "smooth", block: "center" });
  }));

  new ResizeObserver(mesurer).observe(scene);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; relancer(); }).observe(scene);
  document.addEventListener("visibilitychange", relancer);
  calme.addEventListener("change", relancer);
  lacet = VILLES.paris.lon + (calme.matches ? 0 : -70);
  tangage = VILLES.paris.lat * 0.75;
  aller("paris");
  annoncer();
})();
