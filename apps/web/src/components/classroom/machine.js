import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Scene axes are metres across the table, height, and depth towards the viewer.
export function buildMachine(canvas, still = false) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
    preserveDrawingBuffer: still,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    V = (...p) => new T.Vector3(...p);
  const camera = new T.OrthographicCamera(-11, 11, 6.96, -2.04, -50, 60);
  camera.position.set(0, 5.4, 22);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  const cream = 0xfff3d9,
    black = 0x191b26,
    orange = 0xff612b,
    yellow = 0xffbb06,
    green = 0x008360,
    blue = 0x087fea,
    lime = 0xd5ee20,
    pink = 0xf7658d,
    navy = 0x133278;
  let seed = 39;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function add(p, obj, x = 0, y = 0, z = 0) {
    obj.position.set(x, y, z);
    p.add(obj);
    return obj;
  }
  function group(p, ...pos) {
    return add(p, new T.Group(), ...pos);
  }
  const mats = new Map();
  function mat(c) {
    if (typeof c === "object") return c;
    if (!mats.has(c))
      mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.52 }));
    return mats.get(c);
  }
  function mesh(p, g, c, ...pos) {
    const o = add(p, new T.Mesh(g, mat(c)), ...pos);
    o.receiveShadow = o.castShadow = true;
    return o;
  }
  const round = new T.SphereGeometry(1, 40, 26),
    smallSphere = new T.SphereGeometry(1, 18, 12);
  function sph(p, c, x, y, z, w, h = w, d = w) {
    let a = mesh(p, w < 0.32 ? smallSphere : round, c, x, y, z);
    a.scale.set(w, h, d);
    return a;
  }
  function box(p, c, x, y, z, w, h, d, b = 0.06) {
    return mesh(p, new RoundedBoxGeometry(w, h, d, 3, b), c, x, y, z);
  }
  function rod(p, c, x, y, z, r, h, r2 = r) {
    return mesh(p, new T.CylinderGeometry(r, r2, h, 40), c, x, y, z);
  }
  function ring(p, c, x, y, z, r, t) {
    return mesh(p, new T.TorusGeometry(r, t, 14, 60), c, x, y, z);
  }
  function path(p, c, points, r) {
    return mesh(
      p,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((a) => V(...a))),
        Math.max(16, points.length * 3),
        r,
        12,
      ),
      c,
    );
  }
  function segment(p, c, a, b, r) {
    const v = V(...b).sub(V(...a)),
      m = V(...a).lerp(V(...b), 0.5),
      o = rod(p, c, ...m, r, v.length());
    o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
    sph(p, c, ...a, r);
    sph(p, c, ...b, r);
    return o;
  }
  const key = add(scene, new T.DirectionalLight(0xfff3da, 2.45), 6, 10, 5);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    top: 7,
    bottom: -6,
    left: -9,
    right: 9,
    near: 0.15,
    far: 32,
  });
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.bias = -0.00022;
  key.shadow.normalBias = 0.015;
  key.shadow.radius = 4;
  const ambient = add(scene, new T.HemisphereLight(0xe4f6ff, 0xffebc9, 1.47));
  const rim = add(scene, new T.DirectionalLight(0x90caff, 1.45), -3, 4, -4);
  // Soft contact occlusion around the feet, independent of the sun shadow.
  function texture(size, fn) {
    const e = document.createElement("canvas");
    e.width = e.height = size;
    fn(e.getContext("2d"), size);
    const m = new T.CanvasTexture(e);
    m.colorSpace = T.SRGBColorSpace;
    return m;
  }
  const shade = texture(128, (c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#081a16f0");
    g.addColorStop(0.46, "#0b171483");
    g.addColorStop(1, "#081b1600");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  function shadow(x, z, w, d, opacity = 0.65) {
    const a = mesh(
      scene,
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: shade,
        opacity,
        transparent: true,
        depthWrite: false,
      }),
      x,
      0.017,
      z,
    );
    a.rotation.x = -Math.PI / 2;
    a.castShadow = false;
    a.receiveShadow = false;
    return a;
  }
  const grass = texture(512, (c, n) => {
    c.fillStyle = "#89c35e";
    c.fillRect(0, 0, n, n);
    for (let i = 0; i < 80000; i++) {
      c.fillStyle = rnd() > 0.5 ? "#fcffa441" : "#042f2b58";
      c.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 1.5, 1 + rnd() * 2);
    }
  });
  grass.wrapS = grass.wrapT = T.RepeatWrapping;
  grass.repeat.set(9, 5);
  const field = mesh(
    scene,
    new T.PlaneGeometry(44, 22, 160, 90),
    new T.MeshStandardMaterial({
      map: grass,
      roughness: 1,
      vertexColors: true,
    }),
    0,
    0,
    4,
  );
  const xyz = field.geometry.attributes.position,
    colors = [];
  for (let i = 0; i < xyz.count; i++) {
    const x = xyz.getX(i),
      z = 4 - xyz.getY(i);
    const a = Math.min(1, Math.max(0, (Math.abs(x) - 4) / 6)),
      b = Math.max(0, -z - 1) / 5;
    xyz.setZ(
      i,
      a * a * (1.7 + Math.sin(0.6 * x + 0.4 * z)) * 0.19 +
        b * b * (0.32 + 0.22 * Math.cos(0.74 * x)),
    );
    const c = new T.Color(0x98cc97).lerp(
      new T.Color(0x008b73),
      Math.min(1, 0.12 + a * 0.45 + b * 0.2 + Math.max(0, z - 1) * 0.14),
    );
    colors.push(...c.toArray());
  }
  field.geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  field.geometry.computeVertexNormals();
  field.rotation.x = -Math.PI / 2;
  field.castShadow = false;
  // Layered dunes and clipped, sculptural palms.
  for (const [x, y, z, w, h, c] of [
    [-10, -1.1, -9, 8, 2.6, 0x5abb96],
    [9, -1, -10, 9, 2.9, 0x41ad87],
    [-5, -1, -7, 6, 2.3, 0x58ac7f],
    [4, -1, -8, 5, 1.8, 0x66c9a4],
    [-11, -1, -4, 7, 2.6, 0x2e955c],
    [11, -0.7, -3, 7, 2.5, 0x359059],
    [0, -1, -9, 12, 1.8, 0x4dba92],
  ]) {
    const o = sph(scene, c, x, y, z, w, h, 3);
    o.castShadow = false;
    const at = o.geometry.clone(),
      pos = at.attributes.position,
      fade = [];
    for (let i = 0; i < pos.count; i++) {
      const tone = 0.44 + 0.54 * Math.max(0, pos.getY(i)) + 0.13 * pos.getX(i);
      fade.push(tone * 0.95, tone, tone * 0.94);
    }
    at.setAttribute("color", new T.Float32BufferAttribute(fade, 3));
    o.geometry = at;
    o.material = new T.MeshStandardMaterial({
      color: c,
      vertexColors: true,
      roughness: 1,
    });
  }
  function palm(x, z, y, h) {
    const a = group(scene, x, y - 0.22, z);
    a.scale.setScalar(h);
    a.rotation.z = rnd() * 0.18 - 0.09;
    rod(a, 0x755436, 0, 0.55, 0, 0.043, 1.1, 0.075);
    for (let i = 0; i < 8; i++) {
      const g = group(a, 0, 1.05, 0);
      g.rotation.y = (i * Math.PI) / 4;
      const length = 0.41 + rnd() * 0.24,
        geo = new T.SphereGeometry(1, 14, 12),
        p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const t = (1 + p.getX(j)) / 2;
        p.setXYZ(
          j,
          length * t,
          p.getY(j) * 0.038 +
            (0.13 + 0.09 * (i % 2)) * Math.sin(t * Math.PI) -
            t * t * 0.14,
          p.getZ(j) * 0.119,
        );
      }
      geo.computeVertexNormals();
      mesh(g, geo, [0x005c4b, 0x167a52, 0x036049, 0x25915b][i % 4]).castShadow =
        false;
    }
  }
  for (const a of [
    [-8, -4, 0.73, 1.27],
    [-8.97, -4.4, 0.85, 1.8],
    [-6.1, -7, 1.1, 0.77],
    [7.6, -5, 0.92, 1.48],
    [8.65, -4.7, 1, 1.13],
    [9.55, -5, 0.81, 1.9],
    [5.85, -7.3, 1.1, 0.93],
  ])
    palm(...a);
  const assembly = group(scene);
  assembly.name = "Murshid";
  const nightLight = add(
    scene,
    new T.PointLight(0xb7ff4c, 0, 5),
    -1.3,
    2.74,
    1.4,
  );
  const windowLight = add(
    scene,
    new T.PointLight(0xff9961, 0, 5),
    4.66,
    2.55,
    1.61,
  );
  const moon = sph(
    scene,
    new T.MeshBasicMaterial({ color: 0xfff2c4 }),
    -7.02,
    2.8,
    -7.6,
    0.49,
  );
  moon.visible = false;
  function night(switched) {
    ambient.intensity = switched ? 0.61 : 1.47;
    ambient.color.set(switched ? 0x96aaff : 0xe4f6ff);
    ambient.groundColor.set(switched ? 0x575398 : 0xffebc9);
    key.intensity = switched ? 1.5 : 2.45;
    key.color.set(switched ? 0x99bfff : 0xfff3da);
    rim.intensity = switched ? 2.95 : 1.45;
    nightLight.intensity = switched ? 2.7 : 0;
    windowLight.intensity = switched ? 4.9 : 0;
    moon.visible = switched;
    render();
  }
  function book(x, y, z, w, h, angle, c) {
    const g = group(assembly, x, y, z);
    g.rotation.y = angle;
    box(g, cream, 0, h / 2, 0, w - 0.13, h - 0.12, 1.64, 0.055);
    for (let i of [0.052, h - 0.052]) box(g, c, 0, i, 0, w, 0.104, 1.81, 0.05);
    box(g, c, -w / 2 + 0.08, h / 2, 0, 0.18, h, 1.8, 0.085);
    for (let i = 1; i < 4; i++)
      box(
        g,
        0xe4cea5,
        0,
        (i * (h - 0.14)) / 4 + 0.07,
        0.822,
        w - 0.19,
        0.009,
        0.007,
      );
    box(g, iColor(c), 0.64, h - 0.11, 0.91, 0.23, 0.056, 0.39, 0.016);
    function iColor(color) {
      return color === yellow ? blue : orange;
    }
  }
  book(-4.38, 0, 0, 3.04, 0.53, -0.23, navy);
  book(-4.38, 0.53, 0, 2.86, 0.48, 0.08, orange);
  book(-4.36, 1.01, 0, 2.75, 0.41, -0.12, yellow);
  shadow(-4.45, 0.05, 4.7, 3.7, 0.91);
  const clock = group(assembly, -4.54, 2.58, 0);
  clock.rotation.y = 0.29;
  for (const side of [-1, 1]) {
    segment(
      clock,
      black,
      [side * 0.52, -0.64, 0],
      [side * 0.68, -1.105, 0.02],
      0.096,
    );
    segment(
      clock,
      0xa17b43,
      [side * 0.49, 0.6, 0],
      [side * 0.68, 0.99, 0],
      0.06,
    );
    sph(clock, orange, side * 0.66, 0.95, 0, 0.46, 0.235, 0.34).rotation.z =
      -side * 0.56;
  }
  rod(clock, orange, 0, 0, 0, 1, 0.56).rotation.x = Math.PI / 2;
  ring(clock, orange, 0, 0, 0.276, 0.92, 0.102);
  rod(clock, cream, 0, 0, 0.31, 0.873, 0.085).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    box(
      clock,
      black,
      Math.sin(a) * 0.734,
      Math.cos(a) * 0.734,
      0.37,
      0.038,
      0.12,
      0.021,
      0.01,
    ).rotation.z = -a;
  }
  const hand = group(clock, 0, 0, 0.39),
    short = group(clock, 0, 0, 0.395);
  segment(hand, black, [0, -0.06, 0], [0, 0.61, 0], 0.039);
  segment(short, black, [0, 0, 0], [0, 0.4, 0], 0.052);
  sph(clock, orange, 0, 0, 0.46, 0.088);
  rod(clock, black, 0, 1.16, 0, 0.104, 0.19);
  sph(clock, black, 0, 1.28, 0, 0.18, 0.053, 0.18);
  // Pivoting pencil and the companion that follows the task.
  const pivot = group(assembly, -1.16, 0.785, 1.35);
  rod(assembly, 0x035e50, -1.16, 0.35, 1.35, 0.21, 0.7, 0.54);
  sph(assembly, 0x046b61, -1.16, 0.75, 1.35, 0.27);
  const pencil = group(pivot);
  pencil.rotation.z = -Math.PI / 2;
  mesh(pencil, new T.CylinderGeometry(0.184, 0.184, 3.87, 8), yellow, 0, 0, 0);
  rod(pencil, 0xf1c68f, 0, 2.15, 0, 0.056, 0.46, 0.185);
  rod(pencil, black, 0, 2.46, 0, 0.008, 0.175, 0.063);
  rod(pencil, 0x8a96a2, 0, -2.04, 0, 0.195, 0.27);
  rod(pencil, pink, 0, -2.3, 0, 0.177, 0.27);
  for (let y of [-2.13, -2.06, -1.97])
    rod(pencil, cream, 0, y, 0, 0.197, 0.014);
  shadow(-1.16, 1.35, 1.7, 1.55);
  const roller = sph(pivot, pink, 0, 0.42, 0, 0.246);
  const bot = group(assembly, -1.28, 3, 0.15);
  const graphite = new T.MeshStandardMaterial({
    color: 0x191b21,
    roughness: 0.34,
    metalness: 0.32,
  });
  sph(bot, graphite, 0, 0, 0, 1.08, 1.01, 1.02);
  const eyes = [],
    glow = new T.MeshBasicMaterial({ color: 0xe7ff59 });
  for (let side of [-1, 1]) {
    const eye = box(
      bot,
      glow,
      side * 0.299,
      0.04,
      0.991,
      0.147,
      0.43,
      0.094,
      0.068,
    );
    eye.rotation.y = side * 0.25;
    eyes.push(eye);
    const ear = group(bot, side * 1.045, 0, 0);
    sph(ear, black, 0, 0, 0, 0.228, 0.62, 0.595);
    sph(ear, lime, side * 0.18, 0, 0, 0.238, 0.562, 0.539);
    sph(ear, 0x9db515, side * 0.337, 0, 0, 0.085, 0.357, 0.341);
    sph(ear, lime, side * 0.357, 0, 0, 0.089, 0.317, 0.298);
  }
  const arch = Array.from({ length: 33 }, (_, i) => [
    1.15 * Math.cos((i * Math.PI) / 32),
    0.15 + 1.22 * Math.sin((i * Math.PI) / 32),
    0,
  ]);
  path(bot, lime, arch, 0.097);
  path(
    bot,
    black,
    arch.map(([x, y]) => [x * 0.97, y - 0.091, 0]),
    0.061,
  );
  shadow(-1.35, 0.18, 3.9, 2.55, 0.44);
  // A tubular helix feeds the planner. Two rails leave its payload visible.
  function track(t) {
    let a = t * 2 * Math.PI * 1.05 - 1.67;
    return V(
      1.95 + 1.14 * Math.cos(a),
      3.82 - 3.02 * t,
      -0.13 + 0.87 * Math.sin(a),
    );
  }
  const rails = [];
  for (let k of [-1, 1]) {
    const rail = Array.from({ length: 101 }, (_, i) => {
      let v = track(i / 100),
        a = (i / 100) * Math.PI * 2.1 - 1.67;
      return [
        v.x + k * 0.224 * Math.cos(a),
        v.y - 0.24,
        v.z + k * 0.224 * Math.sin(a),
      ];
    });
    rails.push(path(assembly, blue, rail, 0.107));
  }
  for (let t of [0.12, 0.36, 0.62, 0.88]) {
    let p = track(t);
    rod(assembly, 0x0773ab, p.x, (p.y - 0.37) / 2, p.z, 0.052, p.y - 0.35);
  }
  const top = track(0);
  rod(assembly, cream, top.x, top.y + 0.05, top.z, 0.329, 0.39, 0.309);
  ring(assembly, 0xefa540, top.x, top.y - 0.126, top.z, 0.3, 0.043).rotation.x =
    Math.PI / 2;
  rod(assembly, 0x185477, top.x - 0.29, 1.92, top.z - 0.28, 0.062, 3.82);

  rod(assembly, orange, top.x, top.y + 0.448, top.z, 0.695, 0.56, 0.348);
  ring(
    assembly,
    0xff7e31,
    top.x,
    top.y + 0.73,
    top.z,
    0.667,
    0.066,
  ).rotation.x = Math.PI / 2;
  rod(assembly, 0x9e3014, top.x, top.y + 0.733, top.z, 0.595, 0.005);
  for (let i = 0; i < 6; i++)
    sph(
      assembly,
      [lime, pink, blue, yellow, cream, orange][i],
      top.x + 0.38 * Math.cos(i * 1.05),
      top.y + 0.755 + rnd() * 0.123,
      top.z + 0.38 * Math.sin(i * 1.05),
      0.205,
    );
  shadow(1.96, 0, 3.7, 2.6, 0.4);
  const cal = group(assembly, 4.79, 1.54, -0.35);
  cal.rotation.y = -0.33;
  cal.rotation.x = -0.11;
  box(cal, 0x0e7661, 0, 0, -0.22, 2.93, 3.08, 0.59, 0.14);
  box(cal, cream, 0, 0, 0.07, 2.84, 2.97, 0.19, 0.094);
  box(cal, orange, 0, 1.2, 0.156, 2.85, 0.58, 0.14, 0.068);
  for (let i of [-0.88, -0.29, 0.29, 0.88])
    ring(cal, black, i, 1.48, -0.06, 0.36, 0.076).rotation.y = Math.PI / 2;
  const squares = [];
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.61,
        y = 0.52 - j * 0.65;
      box(cal, 0xe3d5ba, x, y, 0.181, 0.49, 0.5, 0.074, 0.037);
      const checked = group(cal, x, y, 0.24);
      squares.push(checked);
      box(
        checked,
        [0x078462, blue, 0xec7541][(j + i) % 3],
        0,
        0,
        0,
        0.489,
        0.5,
        0.09,
        0.044,
      );
      segment(
        checked,
        cream,
        [-0.133, 0, 0.064],
        [-0.032, -0.108, 0.064],
        0.036,
      );
      segment(
        checked,
        cream,
        [-0.032, -0.108, 0.064],
        [0.13, 0.11, 0.064],
        0.036,
      );
    }
  shadow(4.76, -0.05, 4, 2.8, 0.84);
  const out = track(1);
  const exit = V(4.57, 0.33, 1.49);
  const chute = new T.CubicBezierCurve3(
    out,
    V(2.87, 0.6, -0.93),
    V(3.13, 0.34, 1.48),
    exit,
  );
  for (let k of [-1, 1])
    path(
      assembly,
      blue,
      chute.getPoints(40).map((p, i) => {
        const d = chute.getTangent(i / 40);
        return [p.x - d.z * k * 0.222, p.y - 0.23, p.z + d.x * k * 0.222];
      }),
      0.104,
    );
  const hole = rod(assembly, 0x14372e, 5.18, 0.025, 1.5, 0.49, 0.05);
  ring(assembly, green, 5.18, 0.04, 1.5, 0.48, 0.048).rotation.x = Math.PI / 2;
  const beads = [orange, yellow, pink, lime].map((c) =>
    sph(assembly, c, 0, 0, 0, 0.304),
  );
  for (const [x, z, c, r] of [
    [-5.98, 1.27, lime, 0.24],
    [-5.36, 1.77, pink, 0.31],
    [-3.77, 1.78, blue, 0.213],
    [3.75, 2.38, yellow, 0.23],
    [0.8, 2.2, orange, 0.23],
  ]) {
    sph(assembly, c, x, r, z, r);
    shadow(x, z, r * 4, r * 3, 0.65);
  }
  // Event-driven attention. The eyes blink and follow the cursor, then acknowledge a score.
  let hasPointer = false,
    px = 0,
    py = 0,
    last = -10,
    wake = -10,
    elapsed = 1.27,
    frame = 0,
    prev = 0,
    inView = false,
    paused = still,
    selected = -1,
    disposed = false;
  const clip = (x, l = 0, h = 1) => Math.min(h, Math.max(l, x));
  function render() {
    const t = elapsed,
      cycle = t % 1.6,
      score = Math.floor(t / 1.6),
      response = t - wake,
      ack = Math.exp(-cycle * 5) * Math.sin(cycle * 12);
    const watching = hasPointer && t - last < 2;
    const excitement =
      response < 1.35 ? Math.sin(response * 12) * Math.exp(-response * 2.6) : 0;
    bot.position.y =
      2.855 + 0.102 * Math.sin(t * 2.45) + 0.17 * ack + 0.36 * excitement;
    bot.rotation.z =
      0.066 * Math.cos(t * 1.9) - 0.09 + 0.15 * ack + 0.5 * excitement;
    bot.rotation.x +=
      (-0.05 +
        (watching ? py * 0.37 : 0.103 * Math.sin(t * 1.5)) -
        0.2 * ack -
        bot.rotation.x) *
      0.21;
    bot.rotation.y +=
      ((watching ? px * 0.8 + 0.146 : 0.195 + 0.28 * Math.sin(t * 1.93)) +
        0.31 * excitement -
        bot.rotation.y) *
      0.23;
    const blink = (t + 1.2) % 3.72;
    for (let e of eyes)
      e.scale.y =
        blink < 0.17
          ? 0.1 + 0.9 * Math.abs(1 - blink / 0.085)
          : 1 + 0.23 * excitement;
    hand.rotation.z = -0.45 - t * 0.92;
    short.rotation.z = 1.13 - t * 0.076;
    clock.rotation.z = selected === 0 ? 0.066 * Math.sin(t * 31) : 0.053 * ack;
    pivot.rotation.z = 0.182 * Math.sin(t * 1.96);
    roller.position.x = 1.47 * Math.sin(t * 1.96);
    roller.rotation.z = -roller.position.x / 0.246;
    beads.forEach((ball, i) => {
      const f = (t + i * 1.6) % 6.4;
      ball.visible = f < 3.2;
      if (!ball.visible) return;
      if (f < 2.25)
        ball.position.copy(track(0.085 * f + 0.81 * (f / 2.25) ** 1.4));
      else if (f < 2.91)
        ball.position.copy(chute.getPointAt((f - 2.25) / 0.66));
      else {
        const u = (f - 2.91) / 0.29;
        ball.position.set(4.57 + 0.69 * u, 0.33 - 0.79 * u * u, 1.49);
      }
    });
    for (let [i, o] of squares.entries()) {
      const n = (score * 5 + 4) % 12;
      const age = ((n - i) * 5 + 60) % 12;
      o.visible = age < 5;
      o.scale.setScalar(i === n ? Math.min(1, cycle * 7) + 0.2 * ack : 1);
    }
    cal.rotation.z = ack * 0.03;
    renderer.render(scene, camera);
  }
  // Render on every display frame up to 60 fps. If the device can't keep up (several slow
  // renders in a row), step down to 30 fps rather than stutter. Time restarts cleanly after a
  // pause or scroll-away, so the scene never jumps.
  let budget = 1000 / 60 - 1,
    slow = 0;
  function tick(now) {
    if (!inView || paused || disposed) return;
    if (!prev) prev = now;
    if (now - prev >= budget) {
      elapsed += Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const t0 = performance.now();
      render();
      const cost = performance.now() - t0;
      slow = cost > 14 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && budget < 20) budget = 1000 / 30 - 1;
    }
    frame = requestAnimationFrame(tick);
  }
  function run() {
    cancelAnimationFrame(frame);
    prev = 0;
    if (inView && !paused) frame = requestAnimationFrame(tick);
    else render();
  }
  const spy = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    run();
  });
  spy.observe(canvas);
  function resize() {
    let w = Math.min(
      2464,
      Math.round(canvas.clientWidth * Math.min(1.75, devicePixelRatio)),
    );
    if (w > 0) {
      renderer.setSize(w, Math.round((w * 9) / 22), false);
      render();
    }
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  return {
    night,
    pause(b) {
      paused = b;
      run();
    },
    greet() {
      wake = elapsed;
    },
    aim(x, y, over) {
      hasPointer = true;
      last = elapsed;
      px = x;
      py = y;
      selected = over;
    },
    leave() {
      hasPointer = false;
      selected = -1;
    },
    dispose() {
      disposed = true;
      ro.disconnect();
      spy.disconnect();
      cancelAnimationFrame(frame);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      shade.dispose();
      grass.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}
