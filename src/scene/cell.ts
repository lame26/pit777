import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeCanvas, texture, surface, reelSkin, cellAngle } from './textures';
import { initialGrid } from '../engine/Run';

const v3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export function buildCell(scene: T.Scene) {
  const fixed = new T.Group();
  scene.add(fixed);
  const rust = surface('paint', '#74392e'),
    iron = surface('steel', '#434641'),
    dark = surface('steel', '#272c28');
  const brass = surface('brass', '#ba935c'),
    bronze = surface('brass', '#795f43'),
    jade = surface('paint', '#42544b');
  const cement = surface('concrete', '#7b7868'),
    floor = surface('floor', '#565246'),
    red = surface('paint', '#ad3d2e');
  cement.map!.repeat.set(4, 2);
  floor.map!.repeat.set(4, 4);
  const glow = (color: string) => new T.MeshBasicMaterial({ color });
  const ink = glow('#171b18'),
    amber = glow('#ffd697'),
    white = glow('#dfebd3');
  function mesh(
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = fixed,
  ) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(
    w: number,
    h: number,
    d: number,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = fixed,
  ) {
    return mesh(new T.BoxGeometry(w, h, d), mat, x, y, z, parent);
  }
  function cyl(
    r: number,
    r2: number,
    h: number,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = fixed,
    n = 20,
  ) {
    return mesh(new T.CylinderGeometry(r, r2, h, n), mat, x, y, z, parent);
  }
  function rod(a: T.Vector3, b: T.Vector3, r: number, mat: T.Material, parent: T.Object3D = fixed) {
    const mid = a.clone().lerp(b, 0.5),
      m = cyl(r, r, a.distanceTo(b), mat, mid.x, mid.y, mid.z, parent, 10);
    m.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  }
  function sphere(
    r: number,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = fixed,
  ) {
    return mesh(new T.SphereGeometry(r, 20, 14), mat, x, y, z, parent);
  }
  function face(
    w: number,
    h: number,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    p: T.Object3D = fixed,
  ) {
    return mesh(new T.PlaneGeometry(w, h), mat, x, y, z, p);
  }
  function plate(
    w: number,
    h: number,
    draw: (x: CanvasRenderingContext2D, w: number, h: number) => void,
    lit = false,
  ) {
    const c = makeCanvas(
        Math.min(1536, Math.max(128, Math.round(420 * w))),
        Math.max(64, Math.round(420 * h)),
      ),
      x = c.getContext('2d')!;
    draw(x, c.width, c.height);
    const t = texture(c);
    return lit
      ? new T.MeshBasicMaterial({ map: t, transparent: true })
      : new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.85 });
  }
  function sign(
    text: string,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    fg: string,
    bg: string,
    lit = false,
  ) {
    const mat = plate(
      w,
      h,
      (g, a, b) => {
        g.fillStyle = bg;
        g.fillRect(0, 0, a, b);
        g.fillStyle = fg;
        g.font = 'bold ' + b * 0.65 + 'px monospace';
        g.textBaseline = 'middle';
        g.textAlign = 'center';
        g.fillText(text, a / 2, b * 0.53, a * 0.93);
      },
      lit,
    );
    return face(w, h, mat, x, y, z);
  }
  function screws(x: number, y: number, z: number) {
    const m = cyl(0.032, 0.034, 0.018, bronze, x, y, z, fixed, 8);
    m.rotation.x = Math.PI / 2;
    const slot = box(0.035, 0.006, 0.006, ink, x, y, z + 0.011);
    slot.rotation.z = x * 1.9 + y;
  }
  function rim(w: number, h: number, x: number, y: number, z: number, mat: T.Material, t = 0.042) {
    for (const side of [-1, 1]) {
      box(t, h, 0.06, mat, x + (side * w) / 2, y, z);
      box(w + t, t, 0.06, mat, x, y + (side * h) / 2, z);
    }
  }
  // Cast cabinet side silhouette, extruded along its width.
  function profile(points: number[][], width: number, mat: T.Material, x = 0) {
    const s = new T.Shape();
    points.forEach(([z, y], i) => (i ? s.lineTo(-z, y) : s.moveTo(-z, y)));
    s.closePath();
    const geo = new T.ExtrudeGeometry(s, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.027,
      bevelSize: 0.028,
      bevelSegments: 2,
    });
    geo.rotateY(Math.PI / 2);
    return mesh(geo, mat, x - width / 2, 0, 0);
  }
  const silhouette = [
    [-0.65, 0.15],
    [0.54, 0.15],
    [0.56, 1.12],
    [0.83, 1.24],
    [0.84, 1.48],
    [0.52, 1.65],
    [0.5, 2.72],
    [0.63, 2.83],
    [0.56, 3.29],
    [0.3, 3.48],
    [-0.59, 3.48],
  ];
  profile(silhouette, 2.63, rust);
  for (const s of [-1, 1]) {
    profile(silhouette, 0.075, bronze, s * 1.34);
    profile(silhouette, 0.035, jade, s * 1.4);
    for (let k = 0; k < 3; k++) box(0.055, 0.38, 0.026, brass, s * (1.19 + k * 0.066), 0.65, 0.589);
    box(0.16, 1.19, 0.13, brass, s * 1.24, 2.15, 0.57);
    box(0.1, 1.12, 0.12, bronze, s * 1.24, 2.15, 0.65);
  }
  box(2.87, 0.13, 1.38, dark, 0, 0.12, -0.02);
  box(2.78, 0.065, 1.31, brass, 0, 0.21, -0.01);
  function turned(
    profile: number[][],
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = fixed,
  ) {
    return mesh(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        32,
      ),
      mat,
      x,
      y,
      z,
      parent,
    );
  }
  function conduit(points: T.Vector3[], radius: number, mat: T.Material, parent: T.Object3D = fixed) {
    return mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points),
        Math.max(24, points.length * 2),
        radius,
        8,
        false,
      ),
      mat,
      0,
      0,
      0,
      parent,
    );
  }
  // A pressed, stepped arch with an inlaid rail above the marquee.
  const arch = new T.Shape();
  arch.moveTo(-1.37, 3.31);
  arch.quadraticCurveTo(-1.39, 3.42, -1.23, 3.46);
  arch.bezierCurveTo(-0.68, 3.48, -0.56, 3.71, 0, 3.72);
  arch.bezierCurveTo(0.56, 3.71, 0.68, 3.48, 1.23, 3.46);
  arch.quadraticCurveTo(1.39, 3.42, 1.37, 3.31);
  arch.closePath();
  mesh(
    new T.ExtrudeGeometry(arch, {
      depth: 0.19,
      bevelThickness: 0.024,
      bevelSize: 0.024,
      bevelSegments: 3,
    }),
    jade,
    0,
    0,
    0.46,
  );
  conduit(
    [
      v3(-1.32, 3.42, 0.673),
      v3(-0.92, 3.48, 0.673),
      v3(-0.4, 3.64, 0.673),
      v3(0, 3.68, 0.673),
      v3(0.4, 3.64, 0.673),
      v3(0.92, 3.48, 0.673),
      v3(1.32, 3.42, 0.673),
    ],
    0.019,
    brass,
  );
  const crest = turned(
    [
      [0, 0],
      [0.101, 0.006],
      [0.115, 0.014],
      [0.104, 0.026],
      [0.082, 0.033],
      [0, 0.038],
    ],
    brass,
    0,
    3.53,
    0.66,
  );
  crest.rotation.x = Math.PI / 2;
  // Enamel crown with an engraved sunburst, lettering and incandescent lamps.
  rounded(2.82, 0.55, 0.17, 0.058, bronze, 0, 3.08, 0.57);
  rounded(2.71, 0.5, 0.12, 0.045, brass, 0, 3.08, 0.68);
  const marquee = plate(
    2.6,
    0.425,
    (g, w, h) => {
      g.fillStyle = '#cdb788';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) {
        const a = (i * Math.PI) / 40;
        g.fillStyle = i % 2 ? '#d9c495' : '#cfb580';
        g.beginPath();
        g.moveTo(w / 2, h * 0.82);
        g.arc(w / 2, h * 0.82, w, a, a + 0.039);
        g.fill();
      }
      g.strokeStyle = '#78543a';
      g.lineWidth = 3;
      g.strokeRect(10, 8, w - 20, h - 16);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#523a2b';
      g.font = 'bold ' + h * 0.135 + 'px monospace';
      g.fillText('S E V E N   S E V E N   S E V E N', w / 2, h * 0.18);
      g.font = '900 ' + h * 0.66 + 'px Georgia';
      g.strokeStyle = '#f5dfad';
      g.lineWidth = 5;
      g.strokeText('7  7  7', w / 2, h * 0.62, w * 0.78);
      g.fillStyle = '#8b291e';
      g.fillText('7  7  7', w / 2, h * 0.62, w * 0.78);
      g.fillStyle = '#775737';
      for (const s of [0.055, 0.945]) {
        g.beginPath();
        g.moveTo(w * s, h * 0.31);
        g.lineTo(w * s + h * 0.095, h * 0.52);
        g.lineTo(w * s, h * 0.73);
        g.lineTo(w * s - h * 0.095, h * 0.52);
        g.fill();
      }
    },
    true,
  );
  face(2.6, 0.425, marquee, 0, 3.08, 0.748);
  for (let i = 0; i < 15; i++) {
    const x = -1.29 + i * 0.184;
    sphere(0.035, bronze, x, 3.375, 0.6);
    sphere(0.025, i % 4 === 1 ? brass : amber, x, 3.379, 0.62);
  }
  for (let i = 0; i < 3; i++)
    box(2.48 - i * 0.23, 0.032, 0.18, i % 2 ? rust : brass, 0, 3.43 + i * 0.043, 0.24);
  // Physically recessed five-reel window; the two lips mask the strip turnaround.
  box(2.43, 1.16, 0.1, dark, 0, 2.13, 0.46);
  const reels = Array.from({ length: 5 }, (_, i) => {
    const skin = reelSkin(i);
    skin.paint(initialGrid, initialGrid);
    const mat = new T.MeshStandardMaterial({
      map: skin.t,
      roughness: 0.66,
      metalness: 0.04,
      emissive: '#a08a60',
      emissiveIntensity: 0.11,
      emissiveMap: skin.t,
    });
    const geo = new T.CylinderGeometry(0.71, 0.71, 0.429, 96, 1, true);
    geo.rotateZ(-Math.PI / 2);
    const m = mesh(geo, mat, (i - 2) * 0.451, 2.13, 0.078, scene);
    m.rotation.x = -2.5 * cellAngle;
    return { m, skin };
  });
  for (const y of [1.53, 2.73]) {
    box(2.46, 0.16, 0.28, bronze, 0, y, 0.684);
    box(2.47, 0.05, 0.16, brass, 0, y + (y > 2 ? 0.07 : -0.07), 0.788);
    box(2.28, 0.028, 0.08, y > 2 ? amber : brass, 0, y + (y > 2 ? -0.083 : 0.083), 0.73);
  }
  for (let i = 0; i < 6; i++) box(0.023, 1.06, 0.05, bronze, (i - 2.5) * 0.451, 2.13, 0.703);
  for (const s of [-1, 1]) {
    const tag = sign(s < 0 ? '▸' : '◂', 0.15, 0.16, s * 1.24, 2.13, 0.722, '#f4c074', '#783c2c', true);
    tag.renderOrder = 1;
    for (const y of [1.66, 2.62, 2.89, 3.25, 0.27, 1.08])
      screws(s * 1.29, y, y > 2.8 ? 0.77 : y > 1.5 ? 0.723 : 0.583);
  }
  // Sloped control deck, inset green phosphor readout, raised red plunger.
  rounded(2.77, 0.12, 0.48, 0.045, rust, 0, 1.43, 0.66);
  box(2.8, 0.034, 0.52, brass, 0, 1.5, 0.65);
  box(1.46, 0.285, 0.15, dark, 0.1, 1.29, 0.85);
  const crtCanvas = makeCanvas(768, 140),
    crtTex = texture(crtCanvas);
  const crtMat = new T.MeshBasicMaterial({ map: crtTex });
  face(1.38, 0.244, crtMat, 0.1, 1.29, 0.931);
  rim(1.44, 0.265, 0.1, 1.29, 0.942, bronze, 0.026);
  box(1.05, 0.17, 0.14, dark, 0, 2.826, 0.815);
  const topCRT = face(0.98, 0.138, crtMat, 0, 2.826, 0.889);
  rim(0.99, 0.149, 0, 2.826, 0.88, bronze, 0.012);
  topCRT.renderOrder = 1;
  const buttonBase = cyl(0.188, 0.202, 0.12, brass, -0.97, 1.51, 0.78);
  buttonBase.rotation.x = 0.26;
  const buttonMat = new T.MeshStandardMaterial({
    color: '#aa2f1c',
    emissive: '#e94315',
    emissiveIntensity: 0.15,
    roughness: 0.32,
  });
  const button = sphere(0.158, buttonMat, -0.97, 1.575, 0.8, scene);
  button.scale.y = 0.47;
  sign('AUX', 0.32, 0.085, -0.98, 1.325, 0.929, '#dac392', '#582e23');
  const pivot = new T.Group();
  scene.add(pivot);
  pivot.position.set(1.49, 1.51, 0.12);
  const hub = cyl(0.18, 0.18, 0.23, bronze, 1.48, 1.51, 0.12);
  hub.rotation.z = Math.PI / 2;
  rod(v3(0, 0, 0), v3(0.19, 0.17, 0.08), 0.085, brass, pivot);
  rod(v3(0.19, 0.17, 0.08), v3(0.21, 1.04, 0.16), 0.045, brass, pivot);
  cyl(0.068, 0.057, 0.11, bronze, 0.21, 0.98, 0.155, pivot);
  turned(
    [
      [0.04, -0.15],
      [0.075, -0.135],
      [0.123, -0.1],
      [0.149, -0.049],
      [0.154, 0.014],
      [0.14, 0.067],
      [0.098, 0.114],
      [0.042, 0.137],
      [0, 0.14],
    ],
    red,
    0.21,
    1.115,
    0.16,
    pivot,
  );
  const winding = Array.from({ length: 65 }, (_, i) =>
    v3(
      0.19 + 0.063 * Math.cos((i * Math.PI) / 8),
      0.18 + i * 0.003,
      0.086 + 0.063 * Math.sin((i * Math.PI) / 8),
    ),
  );
  conduit(winding, 0.008, iron, pivot);
  // Lower service panel, coin chute, collection trough and stamped serial plate.
  box(2.42, 0.85, 0.05, jade, 0, 0.73, 0.57);
  rim(2.43, 0.85, 0, 0.73, 0.611, bronze, 0.035);
  sign('P I T   W O R K S', 0.92, 0.115, 0, 1.015, 0.61, '#c6b487', '#344039');
  box(1.03, 0.2, 0.11, bronze, 0, 0.8, 0.63);
  box(0.92, 0.115, 0.03, ink, 0, 0.8, 0.697);
  box(1.56, 0.06, 0.42, iron, 0, 0.485, 0.78);
  const lip = new T.Shape();
  lip.moveTo(-0.8, 0.63);
  lip.quadraticCurveTo(-0.74, 0.46, -0.54, 0.46);
  lip.lineTo(0.54, 0.46);
  lip.quadraticCurveTo(0.74, 0.46, 0.8, 0.63);
  lip.lineTo(0.73, 0.63);
  lip.quadraticCurveTo(0.68, 0.53, 0.53, 0.53);
  lip.lineTo(-0.53, 0.53);
  lip.quadraticCurveTo(-0.68, 0.53, -0.73, 0.63);
  lip.closePath();
  mesh(
    new T.ExtrudeGeometry(lip, {
      depth: 0.05,
      bevelSize: 0.016,
      bevelThickness: 0.015,
      bevelSegments: 3,
    }),
    brass,
    0,
    0,
    0.942,
  );
  conduit(
    [
      v3(-0.49, 0.83, 0.71),
      v3(-0.46, 0.75, 0.745),
      v3(0, 0.735, 0.76),
      v3(0.46, 0.75, 0.745),
      v3(0.49, 0.83, 0.71),
    ],
    0.026,
    bronze,
  );
  for (const s of [-1, 1]) box(0.07, 0.16, 0.41, bronze, s * 0.78, 0.55, 0.79);
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) box(0.19, 0.023, 0.025, ink, s * 1.01, 0.75 + i * 0.046, 0.609);
  sign('SERIES 07  /  1958', 0.89, 0.09, 0, 0.333, 0.611, '#3a3022', '#b4a178');
  // Cell surfaces, expansion joints, flaking lower paint, service conduits and pipe collars.
  box(17, 6, 0.25, cement, 0, 2.9, -1.35);
  box(17, 0.18, 6.38, floor, 0, -0.06, -1.31);
  box(17, 0.18, 2.68, floor, 0, -0.06, 5.16);
  for (const s of [-1, 1]) box(7.3, 0.18, 1.94, floor, s * 4.85, -0.06, 2.85);
  box(0.25, 6, 10, cement, -7.7, 2.9, 1);
  box(0.25, 6, 10, cement, 7.7, 2.9, 1);
  const lower = surface('concrete', '#47554b');
  lower.map!.repeat.set(6, 1);
  box(17, 1.24, 0.04, lower, 0, 0.62, -1.2);
  for (let x = -7; x <= 7; x += 1.55) {
    box(0.018, 5, 0.018, dark, x, 2.5, -1.211);
    for (const y of [1.4, 2.95, 4.27]) {
      const bolt = cyl(0.028, 0.028, 0.013, dark, x + 0.08, y, -1.205);
      bolt.rotation.x = Math.PI / 2;
    }
  }
  for (const y of [1.26, 3.15]) box(16, 0.017, 0.018, dark, 0, y, -1.21);
  for (let i = 0; i < 3; i++) {
    const x = -2.0 - i * 0.135;
    rod(v3(x, 0.03, -0.98), v3(x, 5.1, -0.98), i === 1 ? 0.081 : 0.052, iron);
    for (const y of [0.88, 2.68, 3.72])
      cyl(i === 1 ? 0.098 : 0.073, i === 1 ? 0.098 : 0.073, 0.068, bronze, x, y, -0.98);
  }
  for (let i = 0; i < 2; i++) {
    const y = 3.67 + i * 0.2;
    rod(v3(-7, y, -1.02), v3(7, y, -1.02), 0.055 + i * 0.024, dark);
    for (let x = -6; x < 7; x += 1.4) {
      const m = cyl(0.102, 0.102, 0.065, bronze, x, y, -1.02);
      m.rotation.z = Math.PI / 2;
    }
  }
  sign('C-07', 1.45, 0.5, 2.4, 3.15, -1.205, '#ada591', 'transparent');
  sign('COLLECTION BLOCK', 1.5, 0.13, 2.41, 2.84, -1.202, '#b6ad97', 'transparent');
  // Exposed fluorescent fittings and caged maintenance lamp.
  box(2.55, 0.13, 0.21, iron, -0.3, 3.97, -0.78);
  for (let i = 0; i < 2; i++) {
    const lamp = cyl(0.038, 0.038, 2.27, white, -0.3, 3.89, -0.73 + i * 0.1);
    lamp.rotation.z = Math.PI / 2;
  }
  for (const x of [-1.29, 0.7]) {
    for (let i = 0; i < 8; i++) {
      const link = mesh(new T.TorusGeometry(0.043, 0.009, 6, 12), iron, x, 4.07 + i * 0.079, -0.78);
      link.scale.y = 1.45;
      link.rotation.y = i % 2 ? 1.03 : 0.16;
    }
  }
  conduit(
    [v3(-1.55, 4.0, -0.76), v3(-1.87, 3.78, -0.8), v3(-2.44, 3.59, -0.97), v3(-2.73, 3.88, -1.04)],
    0.017,
    dark,
  );
  turned(
    [
      [0, 0.07],
      [0.09, 0.07],
      [0.11, 0.027],
      [0.18, -0.036],
      [0.19, -0.06],
      [0.16, -0.066],
    ],
    bronze,
    -2.68,
    3.18,
    -0.93,
  );
  const valveX = -2.15;
  const wheel = mesh(new T.TorusGeometry(0.185, 0.027, 9, 28), red, valveX, 2.43, -0.74);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    rod(
      wheel.position,
      v3(valveX + 0.17 * Math.cos(a), 2.43 + 0.17 * Math.sin(a), -0.74),
      0.012,
      bronze,
    );
  }
  rod(v3(valveX, 2.43, -0.99), v3(valveX, 2.43, -0.72), 0.037, iron);
  const bulb = sphere(0.13, amber, -2.68, 2.96, -0.93);
  bulb.scale.y = 1.65;
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    rod(
      v3(-2.68 + 0.15 * Math.cos(a), 2.73, -0.93 + 0.15 * Math.sin(a)),
      v3(-2.68 + 0.15 * Math.cos(a), 3.19, -0.93 + 0.15 * Math.sin(a)),
      0.012,
      iron,
    );
  }
  // ATM and ticket cabinet flank the machine; the receiver is wall-mounted beyond the cabinet.
  const ax = -3.05;
  rounded(1.18, 2.2, 0.74, 0.105, jade, ax, 1.13, -0.17);
  box(1.26, 0.12, 0.83, bronze, ax, 0.1, -0.17);
  rounded(1.22, 0.32, 0.85, 0.075, iron, ax, 2.25, -0.14);
  sign('DEPOSIT', 1.0, 0.17, ax, 2.24, 0.293, '#cbbd93', '#364139');
  rounded(0.88, 0.52, 0.12, 0.045, dark, ax, 1.78, 0.25);
  rounded(0.97, 0.14, 0.38, 0.048, bronze, ax, 1.36, 0.3);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++)
      rounded(0.091, 0.022, 0.056, 0.009, brass, ax - 0.1 + i * 0.12, 1.44, 0.23 + j * 0.082);
  rounded(0.82, 0.22, 0.115, 0.047, bronze, ax, 0.89, 0.216);
  rounded(0.54, 0.11, 0.081, 0.033, iron, ax + 0.16, 1.174, 0.238);
  rounded(0.4, 0.031, 0.018, 0.012, ink, ax + 0.16, 1.174, 0.285);
  box(0.72, 0.16, 0.08, ink, ax, 0.89, 0.246);
  rim(0.72, 0.17, ax, 0.89, 0.27, bronze, 0.028);
  const atmCanvas = makeCanvas(512, 256),
    atmTex = texture(atmCanvas);
  face(0.763, 0.307, new T.MeshBasicMaterial({ map: atmTex }), ax, 1.79, 0.324);
  sign('COIN ACCEPTOR', 0.64, 0.075, ax, 1.025, 0.233, '#c9b890', '#384139');
  sign('C-07  /  TREASURY', 0.73, 0.09, ax, 0.47, 0.221, '#383a31', '#a39a7b');
  const sx = 3.05;
  rounded(1.62, 2.43, 0.34, 0.058, jade, sx, 1.32, -0.65);
  rounded(1.79, 0.19, 0.61, 0.05, bronze, sx, 2.59, -0.48);
  sign('RELIC EXCHANGE', 1.49, 0.13, sx, 2.6, -0.165, '#dbc797', '#2d342e');
  const glass = new T.MeshStandardMaterial({
    color: '#a1c2b9',
    transparent: true,
    opacity: 0.105,
    metalness: 0.35,
    roughness: 0.18,
    depthWrite: false,
  });
  for (const side of [-1, 1]) {
    box(0.078, 2.35, 0.6, bronze, sx + side * 0.833, 1.35, -0.47);
    box(0.048, 2.34, 0.04, brass, sx + side * 0.79, 1.35, -0.154);
  }
  for (let j = 0; j < 3; j++) {
    const y = 0.49 + j * 0.69;
    box(1.63, 0.05, 0.55, brass, sx, y, -0.45);
    box(1.49, 0.021, 0.045, amber, sx, y + 0.64, -0.4);
  }
  const shopShelf = new T.Group();
  scene.add(shopShelf);
  face(1.59, 2.23, glass, sx, 1.42, -0.145);
  const px = 4.75;
  const enamel = new T.MeshPhysicalMaterial({
    color: '#8c2920',
    roughness: 0.34,
    metalness: 0.16,
    clearcoat: 0.43,
    clearcoatRoughness: 0.31,
  });
  function rounded(
    w: number,
    h: number,
    d: number,
    r: number,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = fixed,
  ) {
    return mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent);
  }
  rounded(0.89, 1.32, 0.16, 0.035, iron, px, 2.04, -1.1);
  for (const x of [-0.39, 0.39]) for (const y of [1.46, 2.61]) screws(px + x, y, -1.009);
  rounded(0.66, 0.89, 0.35, 0.09, enamel, px, 2.06, -0.868);
  for (const s of [-1, 1]) rounded(0.066, 0.17, 0.21, 0.027, bronze, px + s * 0.19, 2.45, -0.81);
  const dial = cyl(0.235, 0.235, 0.055, brass, px, 2.1, -0.675);
  dial.rotation.x = Math.PI / 2;
  const dialFace = plate(0.449, 0.449, (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.fillStyle = '#afa481';
    g.beginPath();
    g.arc(0, 0, w * 0.496, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#655a43';
    g.lineWidth = w * 0.012;
    for (const r of [0.47, 0.31, 0.23]) {
      g.beginPath();
      g.arc(0, 0, w * r, 0, Math.PI * 2);
      g.stroke();
    }
    g.font = 'bold ' + w * 0.074 + 'px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 10; i++) {
      const a = i * 0.55 - 1.34;
      g.fillStyle = '#231f18';
      g.beginPath();
      g.arc(Math.cos(a) * w * 0.344, Math.sin(a) * w * 0.344, w * 0.057, 0, 7);
      g.fill();
      g.fillText(String((i + 1) % 10), Math.cos(a) * w * 0.438, Math.sin(a) * w * 0.438);
    }
    g.fillStyle = '#3a382d';
    g.fillText('BLK C', 0, -w * 0.043);
    g.font = 'bold ' + w * 0.105 + 'px monospace';
    g.fillText('007', 0, w * 0.059);
  });
  face(0.449, 0.449, dialFace, px, 2.1, -0.643);
  sign('EXT.  0 0 7', 0.39, 0.076, px, 1.76, -0.682, '#372f22', '#c8b891');
  const receiver = new T.Group();
  scene.add(receiver);
  receiver.position.set(px, 2.47, -0.77);
  const arc = new T.CatmullRomCurve3([
    v3(-0.33, -0.01, 0.085),
    v3(-0.24, 0.078, 0.065),
    v3(-0.15, 0.112, 0.04),
    v3(0.15, 0.112, 0.04),
    v3(0.24, 0.078, 0.065),
    v3(0.33, -0.01, 0.085),
  ]);
  mesh(new T.TubeGeometry(arc, 36, 0.058, 16, false), enamel, 0, 0, 0, receiver);
  for (const s of [-1, 1]) {
    const cup = new T.Group();
    receiver.add(cup);
    cup.position.set(s * 0.312, -0.015, 0.092);
    cup.rotation.z = s * 0.42;
    cup.rotation.x = -0.34;
    sphere(0.078, enamel, 0, 0.045, 0, cup);
    cyl(0.078, 0.113, 0.105, enamel, 0, -0.013, 0, cup);
    cyl(0.115, 0.116, 0.031, enamel, 0, -0.077, 0, cup);
    cyl(0.093, 0.093, 0.012, dark, 0, -0.097, 0, cup);
  }
  const cord: T.Vector3[] = [];
  for (let i = 0; i < 140; i++) {
    const t = i / 139;
    cord.push(
      v3(
        px - 0.26 - 0.21 * Math.sin(t * Math.PI) + 0.034 * Math.cos(t * 85),
        2.41 - t * 0.89,
        -0.78 + 0.032 * Math.sin(t * 85),
      ),
    );
  }
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(cord), 142, 0.019, 5, false), ink, 0, 0, 0);
  sign('DIRECT LINE', 0.8, 0.13, px, 2.83, -1.18, '#e0c7a2', '#713e31');
  // The shaft is an actual opening through the floor panel under the viewing position.
  const shaft = v3(0, 0.046, 2.85);
  box(2.41, 0.022, 1.95, ink, shaft.x, -4, shaft.z);
  for (const s of [-1, 1]) {
    box(0.08, 4, 1.95, dark, s * 1.24, -1.98, shaft.z);
    box(2.48, 4, 0.08, dark, 0, -1.98, shaft.z + s * 1.01);
  }
  const doors = [-1, 1].map((s) => {
    const p = new T.Group();
    p.position.set(s * 1.2, 0.085, 2.85);
    scene.add(p);
    for (let i = 0; i < 7; i++) box(0.067, 0.066, 1.88, iron, -s * (0.08 + i * 0.169), 0, 0, p);
    for (const z of [-0.91, 0.0, 0.91]) box(1.17, 0.067, 0.057, bronze, -s * 0.59, 0, z, p);
    return p;
  });
  // Broad baked contact shadow grounds the cabinet without real-time shadow passes.
  const shadow = makeCanvas(128),
    g = shadow.getContext('2d')!,
    grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(9,9,6,.83)');
  grad.addColorStop(0.56, 'rgba(9,9,6,.50)');
  grad.addColorStop(1, 'transparent');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const shadowMat = new T.MeshBasicMaterial({
    map: texture(shadow),
    transparent: true,
    depthWrite: false,
  });
  const sh = face(4.3, 2.65, shadowMat, 0, 0.037, 0.16);
  sh.rotation.x = -Math.PI / 2;
  for (const [x, w] of [
    [ax, 1.8],
    [sx, 2.12],
  ]) {
    const patch = face(w, 1.4, shadowMat, x, 0.039, -0.21);
    patch.rotation.x = -Math.PI / 2;
  }
  const seam = makeCanvas(32, 128),
    sg = seam.getContext('2d')!,
    shade = sg.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, 'transparent');
  shade.addColorStop(0.72, 'rgba(9,12,9,.19)');
  shade.addColorStop(1, 'rgba(7,10,7,.72)');
  sg.fillStyle = shade;
  sg.fillRect(0, 0, 32, 128);
  const seamMat = new T.MeshBasicMaterial({ map: texture(seam), transparent: true, depthWrite: false });
  face(15.4, 0.58, seamMat, 0, 0.33, -1.17);
  const floorSeam = face(15.4, 0.68, seamMat, 0, 0.038, -0.83);
  floorSeam.rotation.x = -Math.PI / 2;
  floorSeam.rotation.z = Math.PI;
  // === PHASE 2: 4x 3D METAL DRAWERS (under shop shelf) + KEY LOCKBOX + EXIT DOOR ===
  const drawerMeshes: T.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const dg = new T.Group();
    const dx = sx + (i - 1.5) * 0.42;
    dg.position.set(dx, 0.24, -0.34);
    box(0.38, 0.28, 0.42, iron, 0, 0, 0, dg);
    box(0.34, 0.22, 0.03, dark, 0, 0, 0.21, dg);
    box(0.14, 0.032, 0.04, brass, 0, 0.02, 0.23, dg);
    scene.add(dg);
    drawerMeshes.push(dg);
  }

  // Wall Key Lockbox (x = 4.68, y = 1.25, z = -1.06)
  box(0.46, 0.56, 0.16, iron, 4.68, 1.25, -1.08);
  box(0.38, 0.48, 0.04, dark, 4.68, 1.25, -1.01);
  const lockboxKey = new T.Group();
  lockboxKey.position.set(4.68, 1.25, -0.97);
  const keyGlow = new T.MeshBasicMaterial({ color: '#ffd978' });
  mesh(new T.TorusGeometry(0.06, 0.018, 8, 16), keyGlow, 0, 0.1, 0, lockboxKey);
  mesh(new T.CylinderGeometry(0.016, 0.016, 0.18, 8), keyGlow, 0, -0.04, 0, lockboxKey);
  mesh(new T.BoxGeometry(0.05, 0.024, 0.018), keyGlow, 0.025, -0.1, 0, lockboxKey);
  lockboxKey.visible = false;
  scene.add(lockboxKey);

  // Heavy Steel Bunker Exit Door on left wall (x = -4.95, z = 1.3)
  box(0.24, 3.15, 1.72, iron, -4.98, 1.58, 1.3);
  const exitLightMat = new T.MeshBasicMaterial({ color: '#fffef2', transparent: true, opacity: 0 });
  const exitGlowPlane = new T.Mesh(new T.PlaneGeometry(1.48, 2.9), exitLightMat);
  exitGlowPlane.position.set(-4.84, 1.56, 1.3);
  exitGlowPlane.rotation.y = Math.PI / 2;
  scene.add(exitGlowPlane);
  const exitDoor = new T.Group();
  exitDoor.position.set(-4.85, 1.56, 0.55); // hinge edge
  box(0.14, 2.9, 1.5, iron, 0, 0, 0.75, exitDoor);
  box(0.18, 0.22, 0.22, brass, 0.04, -0.05, 1.32, exitDoor);
  scene.add(exitDoor);
  const exitPointLight = new T.PointLight('#fff8dc', 0, 14);
  exitPointLight.position.set(-4.35, 1.75, 1.3);
  scene.add(exitPointLight);

  // Batch static hardware by material; joints, interactive pieces and reels stay independent.
  fixed.updateMatrixWorld(true);
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  for (const child of [...fixed.children]) {
    if (!(child instanceof T.Mesh) || Array.isArray(child.material)) continue;
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geo.applyMatrix4(child.matrixWorld);
    const bucket = batches.get(child.material) || [];
    bucket.push(geo);
    batches.set(child.material, bucket);
    fixed.remove(child);
    child.geometry.dispose();
  }
  for (const [mat, parts] of batches) {
    const joined = mergeGeometries(parts);
    if (joined) {
      const merged = new T.Mesh(joined, mat);
      merged.castShadow = !mat.transparent;
      merged.receiveShadow = true;
      fixed.add(merged);
    }
    parts.forEach((p) => p.dispose());
  }
  return {
    reels,
    pivot,
    button,
    buttonMat,
    doors,
    receiver,
    crtCanvas,
    crtTex,
    atmCanvas,
    atmTex,
    brass,
    amber,
    white,
    marquee,
    shopShelf,
    drawerMeshes,
    lockboxKey,
    keyGlow,
    exitDoor,
    exitLightMat,
    exitPointLight,
  };
}
