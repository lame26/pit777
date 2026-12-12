import * as T from 'three';
import type { CellSymbol, SymbolMark } from '../types/clover';
export const makeCanvas = (w: number, h = w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
export function texture(c: HTMLCanvasElement) {
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function surface(kind: 'concrete' | 'paint' | 'brass' | 'steel' | 'floor', hex: string) {
  const S = 128;
  const c = makeCanvas(S),
    x = c.getContext('2d')!,
    rng = random(123 + hex.charCodeAt(2));
  x.fillStyle = hex;
  x.fillRect(0, 0, S, S);
  const img = x.getImageData(0, 0, S, S),
    d = img.data;
  const noises = [8, 24, 48].map((n) => ({ n, v: Float32Array.from({ length: n * n }, () => rng()) }));
  for (let y = 0; y < S; y++)
    for (let u = 0; u < S; u++) {
      let f = 0;
      for (const { n, v } of noises) {
        const a = (u * n) / S,
          b = (y * n) / S,
          i = Math.floor(a),
          j = Math.floor(b),
          dx = a - i,
          dy = b - j;
        const ix = (i + 1) % n,
          jy = (j + 1) % n;
        f +=
          ((v[i + j * n] * (1 - dx) + v[ix + j * n] * dx) * (1 - dy) +
            (v[i + jy * n] * (1 - dx) + v[ix + jy * n] * dx) * dy -
            0.5) *
          (n === 8 ? 1.15 : 0.5);
      }
      const k = (y * S + u) * 4,
        gr = (rng() - 0.5) * (kind === 'concrete' ? 46 : 30);
      for (let ch = 0; ch < 3; ch++) d[k + ch] = d[k + ch] * (1 + f * 0.72) + gr;
      if (kind !== 'concrete' && f > 0.42 && rng() < 0.75) {
        d[k] = 96 + gr;
        d[k + 1] = 56 + gr;
        d[k + 2] = 32 + gr;
      }
    }
  x.putImageData(img, 0, 0);
  for (let i = 0; i < (kind === 'concrete' ? 45 : 150); i++) {
    const u = Math.floor(rng() * S),
      v = Math.floor(rng() * S);
    x.fillStyle = rng() > 0.45 ? 'rgba(225,213,173,.26)' : 'rgba(12,10,7,.42)';
    x.fillRect(u, v, Math.max(1, Math.floor(rng() * (kind === 'brass' ? 18 : 5))), 1);
  }
  if (kind === 'concrete')
    for (let i = 0; i < 22; i++) {
      const a = Math.floor(rng() * S),
        b = Math.floor(rng() * S);
      x.fillStyle = 'rgba(22,16,10,.22)';
      x.fillRect(a, b, 1 + Math.floor(rng() * 4), 16 + Math.floor(rng() * 28));
    }
  const t = texture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.NearestFilter;
  t.minFilter = T.NearestMipmapNearestFilter;
  t.anisotropy = 1;
  const relief = makeCanvas(S),
    rg = relief.getContext('2d')!;
  rg.drawImage(c, 0, 0, S, S);
  const pixels = rg.getImageData(0, 0, S, S);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = 165 + pixels.data[i + 1] * 0.33;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
  }
  rg.putImageData(pixels, 0, 0);
  const rough = new T.CanvasTexture(relief);
  rough.wrapS = rough.wrapT = T.RepeatWrapping;
  rough.magFilter = T.NearestFilter;
  rough.minFilter = T.NearestMipmapNearestFilter;
  return new T.MeshStandardMaterial({
    map: t,
    bumpMap: t,
    bumpScale: kind === 'concrete' ? 0.032 : 0.005,
    roughness: kind === 'brass' ? 0.56 : 0.96,
    roughnessMap: rough,
    metalness: kind === 'concrete' ? 0 : kind === 'brass' ? 0.72 : 0.34,
  });
}

const glyphs = new Map<CellSymbol, HTMLCanvasElement>();
export function glyph(id: CellSymbol) {
  const cached = glyphs.get(id);
  if (cached) return cached;
  const c = makeCanvas(256),
    x = c.getContext('2d')!;
  x.lineJoin = 'round';
  x.lineCap = 'round';
  x.strokeStyle = '#382b20';
  x.lineWidth = 7;
  function path(d: string, fill: string, stroke = true) {
    const p = new Path2D(d);
    x.fillStyle = fill;
    x.fill(p);
    if (stroke) x.stroke(p);
  }
  function line(d: string, color: string, w: number) {
    x.save();
    x.strokeStyle = color;
    x.lineWidth = w;
    x.stroke(new Path2D(d));
    x.restore();
  }
  function oval(a: number, b: number, rx: number, ry: number, fill: string, rot = 0) {
    x.beginPath();
    x.ellipse(a, b, rx, ry, rot, 0, Math.PI * 2);
    x.fillStyle = fill;
    x.fill();
    x.stroke();
  }
  if (id === 'cherry') {
    path('M74 154 Q93 108 121 55 Q152 78 172 145 L165 152 Q145 90 122 67 Q105 103 84 159Z', '#547248');
    path('M120 65 Q144 13 207 35 Q185 76 120 65Z', '#486943');
    line('M130 60 Q166 42 190 40', '#9f9b65', 4);
    oval(80, 164, 40, 44, '#9c3930', 0.24);
    oval(166, 167, 43, 45, '#b64535', -0.22);
    line('M52 160 Q56 143 69 139 M139 164 Q143 147 155 143', '#f3b789', 8);
    line('M83 197 Q103 189 108 174 M171 202 Q190 195 197 178', '#632d24', 6);
  } else if (id === 'lemon') {
    path(
      'M40 151 Q32 140 49 125 Q69 63 133 61 Q178 47 194 64 Q219 64 210 87 Q214 128 180 167 Q135 211 80 192 Q50 192 48 173 Q30 173 40 151Z',
      '#d5aa39',
    );
    path('M152 67 Q158 27 214 33 Q205 64 162 70Z', '#567449');
    line('M63 136 Q85 83 131 79', '#f7df89', 9);
    line('M94 177 Q155 186 190 122', '#a77533', 6);
    for (let i = 0; i < 25; i++) {
      x.fillStyle = '#96662e';
      x.fillRect(112 + ((i * 17) % 61), 124 + ((i * 7) % 31), 3, 3);
    }
  } else if (id === 'clover') {
    path('M122 135 Q151 171 124 214 L141 220 Q164 164 140 128Z', '#637747');
    for (let i = 0; i < 4; i++) {
      x.save();
      x.translate(127, 120);
      x.rotate((Math.PI * i) / 2 + 0.12);
      path('M0 7 C-10 -7 -61 -29 -49 -59 Q-36 -83 -8 -64 Q4 -95 29 -81 C70 -60 26 -19 0 7Z', '#4b7450');
      line('M1 -4 Q1 -25 15 -52', '#a0a675', 4);
      x.restore();
    }
  } else if (id === 'bell') {
    oval(128, 65, 14, 16, '#bf8735');
    oval(131, 178, 20, 22, '#a37130');
    path(
      'M48 171 Q75 149 81 111 Q82 70 123 67 Q164 60 174 104 Q185 146 207 157 L212 172 Q144 202 49 184Z',
      '#d1a044',
    );
    line('M91 142 Q100 90 118 84', '#fae19a', 10);
    line('M56 170 Q137 186 200 161', '#82562b', 7);
  } else if (id === 'diamond') {
    path('M29 95 L72 57 L170 51 L222 89 L133 206Z', '#89a5a4');
    path('M29 95 L88 99 L133 206Z', '#587d83');
    path('M88 99 L132 54 L166 96 L133 206Z', '#b1c7b9');
    path('M166 96 L222 89 L133 206Z', '#668c91');
    line('M42 91 L78 68 L119 64', '#e6dfbd', 7);
  } else if (id === 'treasure') {
    path('M38 111 Q35 65 68 62 L178 54 Q205 52 213 99 L209 176 L66 201 L38 180Z', '#9b5a32');
    path('M39 111 L66 130 L214 103 L209 123 L66 153 L39 133Z', '#cfa44e');
    path('M65 130 L66 201 L81 198 L82 128Z', '#d3aa58');
    path('M172 114 L189 111 L187 180 L171 184Z', '#d3aa58');
    path('M115 129 L143 124 L143 150 L116 155Z', '#dfb75e');
  } else {
    x.save();
    x.translate(128, 134);
    x.transform(1, -0.07, -0.12, 1, 0, 0);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = 'bold 205px Georgia';
    x.lineWidth = 13;
    x.strokeText(id === 'seven' ? '7' : id === 'six' ? '6' : '9', 0, 0);
    x.fillStyle = id === 'nine' ? '#557647' : '#a94031';
    x.fillText(id === 'seven' ? '7' : id === 'six' ? '6' : '9', 0, 0);
    x.restore();
  }
  glyphs.set(id, c);
  return c;
}
const all: CellSymbol[] = ['lemon', 'cherry', 'clover', 'bell', 'diamond', 'treasure', 'seven'];
export const segments = 12,
  cellAngle = (2 * Math.PI) / segments;
export function reelSkin(col: number) {
  const c = makeCanvas(segments * 256, 256),
    x = c.getContext('2d')!,
    t = texture(c);
  t.wrapS = T.RepeatWrapping;
  t.generateMipmaps = false;
  t.minFilter = T.LinearFilter;
  const paper = makeCanvas(256),
    p = paper.getContext('2d')!,
    r = random(912);
  const grad = p.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#ac986e');
  grad.addColorStop(0.1, '#ddd0aa');
  grad.addColorStop(0.5, '#ede0bd');
  grad.addColorStop(0.93, '#ded0a9');
  grad.addColorStop(1, '#a39470');
  p.fillStyle = grad;
  p.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1700; i++) {
    p.fillStyle = r() > 0.4 ? 'rgba(80,50,30,.13)' : 'rgba(255,255,223,.3)';
    p.fillRect(r() * 256, r() * 256, r() * 2 + 1, r() * 2);
  }
  function drawMarkStamp(mark: SymbolMark) {
    x.save();
    if (mark === 'gold') {
      x.strokeStyle = '#eab308';
      x.lineWidth = 14;
      x.strokeRect(-114, -114, 228, 228);
      x.fillStyle = '#ca8a04';
      x.fillRect(36, -110, 74, 48);
      x.fillStyle = '#fef9c3';
      x.font = 'bold 34px monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('×2', 73, -85);
    } else {
      const cfg: Record<Exclude<SymbolMark, 'gold'>, { bg: string; fg: string; txt: string }> = {
        ticket: { bg: '#166534', fg: '#bbf7d0', txt: '+T' },
        battery: { bg: '#075985', fg: '#bae6fd', txt: '⚡' },
        echo: { bg: '#581c87', fg: '#e9d5ff', txt: '2×' },
        ward: { bg: '#713f12', fg: '#fef08a', txt: '✚' },
      };
      const st = cfg[mark];
      x.fillStyle = st.bg;
      x.strokeStyle = st.fg;
      x.lineWidth = 5;
      x.beginPath();
      x.arc(76, -80, 34, 0, Math.PI * 2);
      x.fill();
      x.stroke();
      x.fillStyle = st.fg;
      x.font = 'bold 32px monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(st.txt, 76, -79);
    }
    x.restore();
  }
  function paint(from: CellSymbol[], to: CellSymbol[], toMarks?: (SymbolMark | null)[]) {
    for (let i = 0; i < segments; i++) {
      let sym = all[(col * 3 + i * 5) % 7];
      let mark: SymbolMark | null = null;
      if (i >= 1 && i <= 3) sym = from[(i - 1) * 5 + col];
      if (i >= 7 && i <= 9) {
        const idx = (i - 7) * 5 + col;
        sym = to[idx];
        mark = toMarks?.[idx] ?? null;
      }
      x.save();
      x.translate((i + 0.5) * 256, 128);
      x.rotate(-Math.PI / 2);
      x.drawImage(paper, -128, -128);
      x.drawImage(glyph(sym), -123, -124, 246, 248);
      if (mark) drawMarkStamp(mark);
      x.fillStyle = '#998965';
      x.fillRect(-113, 125, 226, 2);
      x.restore();
    }
    t.needsUpdate = true;
  }
  return { t, paint };
}
