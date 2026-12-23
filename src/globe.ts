import * as THREE from 'three'
import type { Point } from './lib/geo'
import { PAYS, paysAu, type Formes, type Pays } from './lib/pays'
import { hauteur, soleil } from './lib/soleil'

const rad = Math.PI / 180
/** Même repère que three-conic-polygon-geometry : longitude 0 face à +z, est vers +x. */
const vers3D = ([lng, lat]: Point, r = 1) =>
  new THREE.Vector3(r * Math.cos(lat * rad) * Math.sin(lng * rad), r * Math.sin(lat * rad), r * Math.cos(lat * rad) * Math.cos(lng * rad))
const tour = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180
const doux = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

const CIEL_FRAG = /* glsl */ `
uniform float hauteur; uniform sampler2D nom; uniform float voile; uniform vec2 taille; varying vec2 v;
float alea(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  float jour = smoothstep(-4., 24., hauteur), aube = exp(-pow((hauteur - 1.) / 9., 2.));
  vec3 haut = mix(vec3(.004,.007,.035), vec3(.008,.085,.30), jour);
  vec3 bas = mix(vec3(.012,.026,.115), vec3(.035,.25,.47), jour);
  haut = mix(haut, vec3(.045,.028,.16), aube * .8);
  bas = mix(bas, vec3(.70,.155,.075), aube * .85);
  vec3 c = mix(bas, haut, smoothstep(0., .85, v.y));
  c += vec3(.55,.16,.03) * aube * exp(-pow((v.y - .1) * 5., 2.)) * .5;
  vec2 g = v * taille / 34.; vec2 cel = floor(g); float a = alea(cel);
  float etoile = step(.86, a) * smoothstep(.11, .0, length(fract(g) - vec2(alea(cel + 3.), alea(cel + 7.)) * .8 - .1));
  c += etoile * (1. - jour) * (1. - aube * .7) * (.25 + a * .5) * smoothstep(.05, .5, v.y);
  c = mix(c, vec3(1., .97, .92), texture2D(nom, v).a * voile);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`

const TERRE_VERT = /* glsl */ `
attribute float pays; uniform sampler2D etat; varying vec3 vRad; varying vec3 vVue; varying vec4 vEtat;
void main(){
  vEtat = texture2D(etat, vec2((pays + .5) / 256., .5));
  vRad = normalize(position);
  vec3 p = position + vRad * (length(position) - 30000.) * vEtat.r * 2.6;
  vec4 m = modelViewMatrix * vec4(p, 1.); vVue = m.xyz; gl_Position = projectionMatrix * m;
}`
const TERRE_FRAG = /* glsl */ `
uniform vec3 soleil; uniform mat3 normalMatrix2; uniform float dansVerre; varying vec3 vRad; varying vec3 vVue; varying vec4 vEtat;
void main(){
  vec3 radial = normalize(normalMatrix2 * vRad), face = normalize(cross(dFdx(vVue), dFdy(vVue)));
  if (dansVerre > .5 && dot(normalize(-vVue), radial) > .0) discard; // à travers le verre, on ne voit que l'autre côté
  float flanc = 1. - smoothstep(.35, .75, abs(dot(face, radial)));
  float s = dot(normalize(vRad), soleil), jour = smoothstep(-.12, .22, s), aube = exp(-pow((s - .03) / .1, 2.));
  vec3 c = mix(vec3(.022,.042,.16), mix(vec3(.60,.72,.74), vec3(.95,.93,.86), smoothstep(.1, .9, s)), jour);
  c = mix(c, vec3(1., .33, .16), aube * .55);
  c = mix(c, vec3(.10,.62,.48) * (.35 + jour * .8), vEtat.g * .75);
  c = mix(c, vec3(1., .50, .07), vEtat.r * .95);
  float bord = pow(1. - abs(dot(normalize(-vVue), radial)), 3.);
  c = c * mix(1., .42, flanc) + bord * vec3(.35,.5,.8) * .5;
  gl_FragColor = vec4(gl_FrontFacing || flanc > .5 ? c : c * .4, 1.);
  #include <colorspace_fragment>
}`

/** Éclairage de studio que le verre reflète : une grande lampe douce, un liseré froid, un liseré chaud. */
function studio() {
  const s = new THREE.Scene()
  s.background = new THREE.Color('#0b1230')
  for (const [couleur, force, l, h, x, y, z] of [['#ffffff', 9, 1.7, 1, -3.2, 5, 4], ['#9fd0ff', 5, 0.5, 6, -7, 0, 1], ['#ffb98a', 5, 0.5, 6, 7, -1, 1]] as const) {
    const lampe = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(force), side: THREE.DoubleSide }))
    lampe.scale.set(l, h, 1); lampe.position.set(x, y, z); lampe.lookAt(0, 0, 0)
    s.add(lampe)
  }
  return s
}

export type Evenements = { choisir: (p: Pays) => void; survoler: (p: Pays | null, x: number, y: number) => void }

export class Globe {
  private rendu: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30)
  private terre = new THREE.Group()
  private etat = new Uint8Array(256 * 4)
  private texEtat = new THREE.DataTexture(this.etat, 256, 1)
  private texNom = new THREE.CanvasTexture(document.createElement('canvas'))
  private ciel: THREE.ShaderMaterial
  private matTerre: THREE.ShaderMaterial
  private villes!: THREE.Points
  private pins = new THREE.Group()
  private trajet?: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>
  private rayon: THREE.Mesh
  private anneau = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffb14a', side: THREE.DoubleSide, transparent: true }))
  formes: Formes = []
  private choisi = -1
  private survol = -1
  private nom = ''
  private lng = 20
  private lat = 15
  private zoom = 1
  private vol: { de: Point; delta: Point; t0: number; duree: number; hauteur: number } | null = null
  private elan: Point = [0, 0]
  private altitude = 0
  private altitudeVue: number | null = null
  private voile = 0
  private calme = matchMedia('(prefers-reduced-motion: reduce)')
  private fin = new AbortController()
  private canvas: HTMLCanvasElement
  private evenements: Evenements

  constructor(canvas: HTMLCanvasElement, evenements: Evenements) {
    this.canvas = canvas
    this.evenements = evenements
    this.rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.rendu.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    this.rendu.transmissionResolutionScale = 0.6
    const pmrem = new THREE.PMREMGenerator(this.rendu)
    this.scene.environment = pmrem.fromScene(studio(), 0.02).texture
    pmrem.dispose()

    this.ciel = new THREE.ShaderMaterial({
      uniforms: { hauteur: { value: 0 }, nom: { value: this.texNom }, voile: { value: 0 }, taille: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy * 2., 1., 1.); }',
      fragmentShader: CIEL_FRAG, depthTest: false, depthWrite: false,
    })
    const fond = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.ciel)
    fond.frustumCulled = false
    fond.renderOrder = -1
    fond.onBeforeRender = (rendu) => { this.ciel.uniforms.voile.value = this.voile * (rendu.getRenderTarget() ? 0.5 : 1); this.ciel.uniformsNeedUpdate = true }
    this.scene.add(fond, this.terre)

    const verre = new THREE.MeshPhysicalMaterial({
      transmission: 1, thickness: 0.8, ior: 1.22, roughness: 0.04, color: '#d9efff', attenuationColor: '#3f8fd0', attenuationDistance: 4,
      iridescence: 0.35, iridescenceIOR: 1.25, envMapIntensity: 0.9, specularIntensity: 1,
    })
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), verre))

    this.matTerre = new THREE.ShaderMaterial({
      uniforms: { etat: { value: this.texEtat }, soleil: { value: new THREE.Vector3(0, 0, 1) }, normalMatrix2: { value: new THREE.Matrix3() }, dansVerre: { value: 0 } },
      vertexShader: TERRE_VERT, fragmentShader: TERRE_FRAG, side: THREE.DoubleSide,
    })
    this.rayon = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 12).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: '#ffd27a' }))
    this.rayon.visible = false
    this.terre.add(this.pins, this.rayon, this.anneau)
    this.ecouter()
    this.rendu.setAnimationLoop(this.image)
  }

  /** Affiche les pays en relief, calculés d'avance par scripts/terres.mjs. */
  poser(donnees: ArrayBuffer) {
    const [n, m] = new Uint32Array(donnees, 0, 2)
    const brut = new THREE.InterleavedBuffer(new Int16Array(donnees, 8, n * 4), 4), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(brut, 3, 0))
    g.setAttribute('pays', new THREE.InterleavedBufferAttribute(brut, 1, 3))
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(donnees, 8 + n * 8, m), 1))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30600)
    const terres = new THREE.Mesh(g, this.matTerre)
    terres.scale.setScalar(1 / 30000)
    terres.onBeforeRender = (rendu) => { this.matTerre.uniforms.dansVerre.value = rendu.getRenderTarget() ? 1 : 0; this.matTerre.uniformsNeedUpdate = true }
    this.terre.add(terres)

    const lumieres = new THREE.BufferGeometry().setFromPoints(PAYS.map((p) => vers3D(p.pos, 1.026)))
    lumieres.setAttribute('force', new THREE.Float32BufferAttribute(PAYS.map((p) => Math.min(1, 0.35 + Math.log10(1 + (p.population ?? 0) / 1e6) / 3)), 1))
    this.villes = new THREE.Points(lumieres, new THREE.ShaderMaterial({
      uniforms: { soleil: this.matTerre.uniforms.soleil, dpr: { value: this.rendu.getPixelRatio() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float force; uniform vec3 soleil; uniform float dpr; varying float f; void main(){ f = force * (1. - smoothstep(-.15, .1, dot(normalize(position), soleil))); vec4 m = modelViewMatrix * vec4(position, 1.); gl_PointSize = dpr * force * 70. / -m.z; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying float f; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(1., .72, .36, f * (smoothstep(.28, .1, d) + .55 * pow(max(0., 1. - d), 3.))); }',
    }))
    this.terre.add(this.villes)
    this.canvas.dataset.pret = '1'
  }

  heure(date: Date) {
    const s = soleil(date)
    this.matTerre.uniforms.soleil.value.copy(vers3D([s.lng, s.lat]))
    this.altitude = this.choisi < 0 ? 0 : hauteur(date, PAYS[this.choisi].pos)
  }

  visites(ids: Set<string>) {
    PAYS.forEach((p, i) => (this.etat[i * 4 + 1] = ids.has(p.id) ? 255 : 0))
    this.texEtat.needsUpdate = true
  }

  aller(pays: Pays, depuis: Pays | null) {
    this.choisi = PAYS.indexOf(pays)
    this.nom = pays.nom
    this.voile = 0
    this.rayon.visible = false
    this.dessinerNom()
    this.voler(pays.pos)
    this.zoom = pays.superficie < 30000 ? 1.16 : pays.superficie < 800000 ? 1.08 : 1
    const ici = vers3D(pays.pos)
    this.anneau.position.copy(ici).multiplyScalar(1.08)
    this.anneau.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ici)
    this.pins.clear()
    for (const l of pays.lieux) {
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }))
      pin.position.copy(vers3D(l.pos, 1.075))
      this.pins.add(pin)
    }
    this.trajet?.geometry.dispose()
    this.trajet?.removeFromParent()
    this.trajet = undefined
    if (!depuis || depuis === pays) return
    const a = vers3D(depuis.pos), b = vers3D(pays.pos), angle = a.angleTo(b)
    if (angle < 0.02 || angle > 3.1) return
    const points = Array.from({ length: 65 }, (_, i) => {
      const t = i / 64
      return a.clone().multiplyScalar(Math.sin((1 - t) * angle)).addScaledVector(b, Math.sin(t * angle)).divideScalar(Math.sin(angle)).multiplyScalar(1.05 + Math.sin(t * Math.PI) * angle * 0.13)
    })
    this.trajet = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 128, 0.0045, 6), new THREE.MeshBasicMaterial({ color: '#ffe3ad' }))
    this.trajet.geometry.setDrawRange(0, 0)
    this.terre.add(this.trajet)
  }

  montrerLieu(i: number, pos: Point) {
    this.pins.children.forEach((p, j) => { p.scale.setScalar(i === j ? 2 : 1); ((p as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(i === j ? '#ff5a36' : '#ffffff') })
    this.voler(pos)
  }

  /** Traverse le globe de verre jusqu'au point opposé. */
  creuser(de: Point, a: Point) {
    this.rayon.position.copy(vers3D(de, 1.35))
    this.rayon.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vers3D(a))
    this.rayon.scale.set(1, 0.001, 1)
    this.rayon.visible = true
    this.debutRayon = performance.now()
    this.zoom = 1
    this.voler([de[0] + 62, de[1] * 0.4], 1100)
    this.finCreuser = setTimeout(() => this.voler([a[0] - 24, a[1]], 1500), this.calme.matches ? 0 : 1900)
  }
  private debutRayon = 0
  private finCreuser = 0 as unknown as ReturnType<typeof setTimeout>

  private voler([lng, lat]: Point, duree?: number) {
    clearTimeout(this.finCreuser)
    const delta: Point = [tour(lng - this.lng), lat * 0.86 - this.lat]
    const loin = Math.hypot(...delta)
    this.elan = [0, 0]
    this.vol = { de: [this.lng, this.lat], delta, t0: performance.now(), duree: this.calme.matches ? 1 : duree ?? 900 + loin * 9, hauteur: Math.min(0.32, loin / 400) }
  }

  taille(l: number, h: number, centre: { x: number; y: number; r: number }) {
    this.rendu.setSize(l, h, false)
    this.camera.aspect = l / h
    this.cadre = { l, h, ...centre }
    this.ciel.uniforms.taille.value.set(l, h)
    this.dessinerNom()
  }
  private cadre = { l: 1, h: 1, x: 0, y: 0, r: 1 }

  /** Le nom du pays est peint dans le ciel, derrière le globe : le verre le déforme. */
  private dessinerNom() {
    const { l, h, x, y } = this.cadre, c = this.texNom.image as HTMLCanvasElement, k = Math.min(devicePixelRatio, 1.5)
    if (l < 2 || !this.nom) return
    c.width = l * k; c.height = h * k
    const g = c.getContext('2d')!
    g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'
    const police = (t: number) => (g.font = `800 ${t}px "Bricolage Grotesque", system-ui, sans-serif`)
    const mots = this.nom.split(/\s+|(?<=-)/), large = Math.min(x, l - x) * 2 * 0.96
    // Le découpage en lignes qui donne les plus grandes lettres
    let mieux = { t: 0, lignes: [this.nom] }
    for (let n = 1; n <= Math.min(3, mots.length); n++) {
      const lignes: string[] = [], cible = this.nom.length / n
      for (const m of mots) { const d = lignes.at(-1); if (d === undefined || (d.length + m.length / 2 > cible && lignes.length < n)) lignes.push(m); else lignes[lignes.length - 1] = d.endsWith('-') ? d + m : `${d} ${m}` }
      police(100)
      const t = Math.min((large / Math.max(...lignes.map((s) => g.measureText(s).width))) * 100, (h * 0.8) / n, h * 0.42)
      if (t > mieux.t) mieux = { t, lignes }
    }
    police(mieux.t)
    mieux.lignes.forEach((s, i) => g.fillText(s, x, y + (i - (mieux.lignes.length - 1) / 2) * mieux.t * 0.86))
    this.texNom.dispose()
    this.texNom.needsUpdate = true
  }

  private sousLeCurseur(e: PointerEvent): Point | null {
    const b = this.canvas.getBoundingClientRect()
    const rayon = new THREE.Raycaster()
    rayon.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.camera)
    const p = rayon.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1.02), new THREE.Vector3())
    if (!p) return null
    this.terre.worldToLocal(p).normalize()
    return [Math.atan2(p.x, p.z) / rad, Math.asin(p.y) / rad]
  }

  private ecouter() {
    const o = { signal: this.fin.signal }, doigts = new Map<number, PointerEvent>()
    let bouge = 0, ecart = 0
    this.canvas.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, e); this.canvas.setPointerCapture(e.pointerId); bouge = 0; ecart = 0; this.elan = [0, 0] }, o)
    this.canvas.addEventListener('pointermove', (e) => {
      const avant = doigts.get(e.pointerId)
      if (!avant) {
        const p = e.pointerType === 'mouse' ? this.sousLeCurseur(e) : null
        const pays = (p && paysAu(this.formes, p, 120)) || null
        this.survol = pays ? PAYS.indexOf(pays) : -1
        this.canvas.style.cursor = pays ? 'pointer' : 'grab'
        this.evenements.survoler(pays, e.clientX, e.clientY)
        return
      }
      doigts.set(e.pointerId, e)
      if (doigts.size === 2) {
        const [a, b] = [...doigts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        if (ecart) this.zoom = THREE.MathUtils.clamp((this.zoom * d) / ecart, 0.8, 3)
        ecart = d; bouge = 99
        return
      }
      const dx = e.clientX - avant.clientX, dy = e.clientY - avant.clientY, k = 57 / (this.cadre.r * this.zoom)
      bouge += Math.abs(dx) + Math.abs(dy)
      if (bouge < 6) return
      this.vol = null; clearTimeout(this.finCreuser)
      this.elan = [-dx * k, dy * k]
      this.lng += this.elan[0]; this.lat = THREE.MathUtils.clamp(this.lat + this.elan[1], -85, 85)
      this.evenements.survoler(null, 0, 0)
    }, o)
    const lacher = (e: PointerEvent) => {
      if (!doigts.delete(e.pointerId) || e.type === 'pointercancel' || bouge >= 6) return
      const p = this.sousLeCurseur(e), pays = p && paysAu(this.formes, p, 250)
      if (pays) this.evenements.choisir(pays)
    }
    this.canvas.addEventListener('pointerup', lacher, o)
    this.canvas.addEventListener('pointercancel', lacher, o)
    this.canvas.addEventListener('pointerleave', () => { this.survol = -1; this.evenements.survoler(null, 0, 0) }, o)
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = THREE.MathUtils.clamp(this.zoom * Math.exp(-e.deltaY / 900), 0.8, 3) }, { ...o, passive: false })
  }

  private zoomVu = 0.55
  /** Si l'appareil ne suit pas, on dessine moins de pixels plutôt que de saccader. */
  private lent = 0
  private avant = 0
  private alleger(t: number) {
    const ecart = t - this.avant
    this.avant = t
    if (!this.villes || ecart > 250) return
    this.lent = Math.max(0, this.lent + (ecart > 42 ? 1 : -1))
    const dpr = this.rendu.getPixelRatio()
    if (this.lent < 30 || dpr <= 0.8) return
    this.lent = 0
    this.rendu.setPixelRatio(Math.max(0.8, dpr * 0.82))
    ;(this.villes.material as THREE.ShaderMaterial).uniforms.dpr.value = this.rendu.getPixelRatio()
  }

  private image = (t: number) => {
    this.alleger(t)
    let recul = 0
    if (this.vol) {
      const k = Math.min(1, (performance.now() - this.vol.t0) / this.vol.duree), d = doux(k)
      this.lng = this.vol.de[0] + this.vol.delta[0] * d
      this.lat = this.vol.de[1] + this.vol.delta[1] * d
      recul = Math.sin(k * Math.PI) * this.vol.hauteur
      this.trajet?.geometry.setDrawRange(0, Math.floor(128 * d) * 36)
      if (k === 1) this.vol = null
    } else {
      this.lng += this.elan[0] *= 0.94
      this.lat = THREE.MathUtils.clamp(this.lat + (this.elan[1] *= 0.94), -85, 85)
    }
    if (this.rayon.visible) this.rayon.scale.y = this.calme.matches ? 2.7 : 0.001 + 2.7 * doux(Math.min(1, (performance.now() - this.debutRayon) / 1700))
    const onde = this.calme.matches ? 0.5 : (t / 2200) % 1
    this.anneau.scale.setScalar(0.025 + onde * 0.05)
    ;(this.anneau.material as THREE.MeshBasicMaterial).opacity = 1 - onde
    const bercer = this.calme.matches ? 0 : 1
    this.terre.rotation.set((this.lat + Math.sin(t / 5200) * 0.9 * bercer) * rad, -(this.lng + Math.sin(t / 4100) * 1.6 * bercer) * rad, 0)

    let change = false
    for (let i = 0; i < PAYS.length; i++) {
      const but = i === this.choisi ? 255 : i === this.survol ? 120 : 0, v = this.etat[i * 4]
      if (v !== but) { this.etat[i * 4] = Math.abs(but - v) < 6 ? but : v + (but - v) * 0.16; change = true }
    }
    if (change) this.texEtat.needsUpdate = true
    this.altitudeVue = this.altitudeVue === null || this.calme.matches ? this.altitude : this.altitudeVue + (this.altitude - this.altitudeVue) * 0.05
    this.ciel.uniforms.hauteur.value = this.altitudeVue
    this.voile += (0.94 - this.voile) * 0.05

    this.zoomVu += (this.zoom - this.zoomVu) * (this.calme.matches ? 1 : 0.06)
    const { l, h, x, y, r } = this.cadre
    const apparent = Math.max(0.05, ((r / h) * 2 * this.zoomVu) * (1 - recul))
    this.camera.position.z = Math.max(1.5, Math.hypot(1, 1 / (apparent * Math.tan((this.camera.fov / 2) * rad))))
    this.camera.setViewOffset(l, h, l / 2 - x, h / 2 - y, l, h)
    this.camera.updateMatrixWorld()
    this.terre.updateMatrixWorld()
    this.matTerre.uniforms.normalMatrix2.value.getNormalMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.matrixWorldInverse, this.terre.matrixWorld))
    this.rendu.render(this.scene, this.camera)
  }

  detruire() {
    this.fin.abort()
    clearTimeout(this.finCreuser)
    this.rendu.setAnimationLoop(null)
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose() })
    this.rendu.dispose()
  }
}
