// BLISHOT hero: the portfolio floats in a slow ring of light. The film that turns to
// face you wakes up and plays; gold dust drifts through. Pointer and scroll steer the camera.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, ShaderMaterial,
  TextureLoader, VideoTexture, SRGBColorSpace, Color, BufferGeometry, Float32BufferAttribute,
  Points, PointsMaterial, AdditiveBlending, Raycaster, Vector2, Vector3, MathUtils, LinearFilter,
} from 'three';

const vert = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const frag = /* glsl */`
  uniform sampler2D uMap;
  uniform float uAspect, uRadius, uDim, uOpacity, uRim, uHover;
  uniform vec3 uGold, uTint;
  varying vec2 vUv;
  float sdRound(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float d = sdRound(p, vec2(uAspect * 0.5, 0.5), uRadius);
    float aa = fwidth(d) * 1.2;
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    vec3 c = texture2D(uMap, vUv).rgb;
    // warm, filmic falloff towards the back of the ring
    c = mix(uTint * dot(c, vec3(0.3, 0.55, 0.15)), c, uDim) * mix(0.32, 1.0, uDim);
    c += uHover * 0.05;
    float v = smoothstep(0.85, 0.2, length((vUv - 0.5) * vec2(1.0, 0.8)));
    c *= mix(0.8, 1.0, v);
    // gold rim, strongest on the film facing you
    float rim = (1.0 - smoothstep(0.0, aa * 1.5, abs(d + uRim))) * uRim * 250.0;
    c = mix(c, uGold, clamp(rim, 0.0, 1.0) * 0.85);
    gl_FragColor = vec4(c, alpha * uOpacity);
    #include <colorspace_fragment>
  }
`;

export function createHero({ canvas, works, onPick, onHover }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 100);
  const world = new Group();
  scene.add(world);

  // The ring
  const loader = new TextureLoader();
  const ring = new Group();
  const ringTilt = new Group();
  ringTilt.add(ring);
  world.add(ringTilt);
  const PW = 1.18, PH = PW * 16 / 9;
  const R = 3.35;
  const panels = works.map((w, i) => {
    const tex = loader.load(w.poster);
    tex.colorSpace = SRGBColorSpace;
    const mat = new ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true,
      uniforms: {
        uMap: { value: tex }, uAspect: { value: PW / PH }, uRadius: { value: 0.05 }, uDim: { value: 1 },
        uOpacity: { value: 1 }, uRim: { value: 0 }, uHover: { value: 0 },
        uGold: { value: new Color('#e2bd86') }, uTint: { value: new Color('#8f6a3e') },
      },
    });
    const m = new Mesh(new PlaneGeometry(PW, PH), mat);
    const a = (i / works.length) * Math.PI * 2;
    m.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
    m.rotation.y = a;
    m.userData = { work: w, poster: tex, hover: 0, phase: i * 1.7 };
    ring.add(m);
    return m;
  });

  // The film facing you plays
  const vid = document.createElement('video');
  vid.muted = true; vid.loop = true; vid.playsInline = true; vid.setAttribute('playsinline', ''); vid.preload = 'auto';
  const vtex = new VideoTexture(vid);
  vtex.colorSpace = SRGBColorSpace; vtex.minFilter = LinearFilter; vtex.magFilter = LinearFilter;
  const ext = vid.canPlayType('video/webm; codecs="vp9"') ? 'webm' : 'mp4';
  let front = null;
  let videoOn = true;
  function setFront(p) {
    if (p === front) return;
    if (front) front.material.uniforms.uMap.value = front.userData.poster;
    front = p;
    if (!videoOn) return;
    const want = p;
    vid.src = `/media/${p.userData.work.id}-pre.${ext}`;
    vid.addEventListener('playing', () => { if (front === want) want.material.uniforms.uMap.value = vtex; }, { once: true });
    vid.play().catch(() => {});
  }

  // Gold dust
  const N = 560;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 16;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 10;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 12 - 1;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const dust = new Points(dustGeo, new PointsMaterial({ color: new Color('#e9c999'), size: 0.024, transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  const state = { mx: 0, my: 0, tx: 0, ty: 0, scroll: 0, intro: 0, spin: 0, speed: 0.0019, running: false, paused: false, baseZ: 12 };
  let mobile = false;
  const tmp = new Vector3();

  function layout() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    mobile = w < 861;
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    ringTilt.rotation.x = mobile ? 0.16 : 0.2;
    const t = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2));
    const fitH = (mobile ? 4.2 : 5.6) / t;
    const fitW = (mobile ? 3.5 : 9.4) / (t * camera.aspect);
    state.baseZ = Math.max(fitH, fitW) + R * 0.5;
    world.position.y = mobile ? 1.35 : 1.25;
  }
  layout();

  // Picking: hover on desktop, tap anywhere
  const ray = new Raycaster();
  const ndc = new Vector2(9, 9);
  let hovered = null;
  const toNdc = (e) => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  const hit = () => {
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(panels, false).find((x) => x.object.material.uniforms.uOpacity.value > 0.55);
    return h ? h.object : null;
  };
  canvas.addEventListener('pointermove', toNdc);
  canvas.addEventListener('pointerleave', () => { ndc.set(9, 9); });
  canvas.addEventListener('click', (e) => { toNdc(e); const o = hit(); if (o) onPick?.(o.userData.work); });

  let last = performance.now();
  function tick(now) {
    if (!state.running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    state.mx += (state.tx - state.mx) * 0.05;
    state.my += (state.ty - state.my) * 0.05;
    const s = state.scroll, k = state.intro;

    if (!state.paused) state.spin += state.speed * (dt * 60) * (1 + s * 2.5);
    ring.rotation.y = state.spin + (1 - k) * -2.2 + s * 1.2 + state.mx * 0.25;
    ring.scale.setScalar(0.6 + 0.4 * k + s * 0.25);
    ringTilt.rotation.z = state.mx * -0.04;
    ringTilt.position.y = -s * 0.8;

    camera.position.set(state.mx * 0.6, 0.6 + state.my * 0.4 + s * 1.6, state.baseZ + (1 - k) * 10 + s * 2);
    camera.lookAt(0, 0.2 - s * 0.5, 0);

    let best = null, bestZ = -99;
    panels.forEach((p) => {
      p.getWorldPosition(tmp);
      const depth = MathUtils.clamp((tmp.z + R) / (2 * R), 0, 1);
      const u = p.material.uniforms;
      u.uDim.value = 0.22 + 0.78 * depth * depth;
      u.uOpacity.value = Math.min(1, k * 1.4) * (0.3 + 0.7 * depth);
      u.uRim.value = 0.004 * MathUtils.smoothstep(depth, 0.86, 1.0);
      p.userData.hover += ((p === hovered ? 1 : 0) - p.userData.hover) * 0.12;
      u.uHover.value = p.userData.hover;
      p.position.y = Math.sin(now * 0.0007 + p.userData.phase) * 0.06;
      p.scale.setScalar(1 + p.userData.hover * 0.05);
      if (tmp.z > bestZ) { bestZ = tmp.z; best = p; }
    });
    if (k > 0.3) setFront(best);

    dust.rotation.y += 0.0004 * dt * 60;
    dust.position.y = Math.sin(now * 0.0002) * 0.1;
    dust.material.opacity = 0.7 * k;

    if (!mobile && ndc.x < 2) {
      const o = hit();
      if (o !== hovered) { hovered = o; onHover?.(!!o); }
    } else if (hovered) { hovered = null; onHover?.(false); }

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', layout);
  return {
    state,
    start() {
      if (state.running) return;
      state.running = true; last = performance.now();
      if (videoOn && front && !state.paused) vid.play().catch(() => {});
      requestAnimationFrame(tick);
    },
    stop() { state.running = false; vid.pause(); },
    setPaused(p) { state.paused = p; videoOn = !p; if (p) vid.pause(); else if (front) { const f = front; front = null; setFront(f); } },
    pointer(x, y) { state.tx = x; state.ty = y; },
    resize: layout,
    renderOnce() { const was = state.running; state.running = true; tick(performance.now()); state.running = was; },
  };
}
