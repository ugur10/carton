"use strict";
const finishes = ["Matte", "Gloss", "Embossed", "Metallic"];
const lamps = [
  [-0.46, -0.63, 0.62],
  [-0.76, -0.5, 0.33],
  [0.81, -0.39, 0.24],
];
// Repeatable grain at the paper scale. Keep colour and relief out of the print path.
function keyLight() {
  const [x, y, z] = lamps[state.light],
    angle = (state.sweep * Math.PI) / 180;
  return [
    x * Math.cos(angle) + z * Math.sin(angle),
    y,
    z * Math.cos(angle) - x * Math.sin(angle),
  ];
}
const samples = new Map();
function grain() {
  if (samples.has(state.stock)) return samples.get(state.stock);
  const tile = document.createElement("canvas");
  tile.width = tile.height = 384;
  const g = tile.getContext("2d"),
    image = g.createImageData(384, 384);
  let seed = 71;
  const noise = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
  for (let i = 0; i < image.data.length; i += 4) {
    const x = (noise() + noise() - 1) * [29, 66, 49][state.stock];
    image.data[i] = image.data[i + 1] = image.data[i + 2] = x > 0 ? 255 : 0;
    image.data[i + 3] = Math.abs(x);
  }
  g.putImageData(image, 0, 0);
  if (state.stock) {
    for (let i = 0; i < 3600; i++) {
      g.strokeStyle = i % 3 ? "#42240b40" : "#fff4dd72";
      g.lineWidth = 0.5 + noise() * 1.1;
      const x = noise() * 384,
        y = noise() * 384;
      segment(g, [x, y], [x + noise() * 8 - 4, y + noise() * 4 - 2]);
    }
    if (state.stock === 2)
      for (let i = 0; i < 340; i++) {
        g.fillStyle = i % 4 ? "#735e4663" : "#6e604ba1";
        g.beginPath();
        g.ellipse(
          noise() * 384,
          noise() * 384,
          noise() * 3,
          0.95,
          noise() * Math.PI,
          0,
          Math.PI * 2,
        );
        g.fill();
      }
  }
  samples.set(state.stock, tile);
  return tile;
}
function paperSurface(g, W, H) {
  if (state.stock) {
    g.globalCompositeOperation = "multiply";
    g.globalAlpha = state.stock === 1 ? 0.82 : 0.95;
    g.fillStyle = stockColor();
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
  }
  if (state.finish === 2) {
    const pixels = g.getImageData(0, 0, W, H),
      c = pixels.data;
    const heights = new Uint8Array(W * H);
    for (let i = 0; i < heights.length; i++)
      heights[i] = (c[4 * i] + 2 * c[4 * i + 1] + c[4 * i + 2]) / 4;
    const r = Math.max(1, Math.round(Math.min(W, H) / 265));
    for (let y = r; y < H - r; y++)
      for (let x = r; x < W - r; x++) {
        const i = y * W + x,
          delta = heights[i + r * (W + 1)] - heights[i - r * (W + 1)];
        for (let j = i * 4; j < i * 4 + 3; j++) c[j] += delta * 0.45;
      }
    g.putImageData(pixels, 0, 0);
  }
  g.globalAlpha = [0.86, 0.36, 0.88, 0.47][state.finish];
  g.fillStyle = g.createPattern(grain(), "repeat");
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
}
function hull(points) {
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1) {
        const [x, y] = out.at(-2),
          [u, v] = out.at(-1);
        if ((u - x) * (p[1] - y) > (v - y) * (p[0] - x)) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return half(sorted).concat(half(sorted.reverse()));
}
const shadowBuffer = document.createElement("canvas");
function sweep(g, width, height, m, map, zoom, t, b, offset) {
  g.save();
  g.translate(0, -offset);
  g.fillStyle = state.ground;
  g.fillRect(0, 0, width, height);
  const lamp = keyLight();
  const wash = g.createRadialGradient(
    width * (lamp[0] < 0 ? 0.26 : 0.74),
    height * 0.32,
    0,
    width * 0.48,
    height * 0.32,
    width * 0.89,
  );
  wash.addColorStop(0, "#ffffff6b");
  wash.addColorStop(0.52, "#ffffff00");
  wash.addColorStop(1, state.light === 1 ? "#31202739" : "#2a252618");
  g.fillStyle = wash;
  g.fillRect(0, 0, width, height);
  if (b > 0 && t > 0.28) {
    // Blur a low-resolution mask. Working at the device pixel ratio here
    // makes orbiting a large mockup unreasonably expensive.
    const scale = Math.min(0.5, 360 / Math.max(width, height));
    const W = Math.ceil(width * scale),
      H = Math.ceil(height * scale);
    if (shadowBuffer.width !== W || shadowBuffer.height !== H) {
      shadowBuffer.width = W;
      shadowBuffer.height = H;
    }
    const mask = shadowBuffer.getContext("2d");
    mask.clearRect(0, 0, W, H);
    const pts = m.parts.flatMap((f) => f.points),
      floor = Math.max(...pts.map((p) => p[1]));
    const size = Math.min(width, height);
    const factor = state.light === 1 ? 1.6 : 1;
    for (const [travel, blur, alpha] of [
      [0.68, 0.056, 0.17],
      [0.42, 0.025, 0.15],
      [0.14, 0.012, 0.21],
      [0.016, 0.004, 0.37],
    ]) {
      const shadow = pts
        .filter((p) => travel > 0.2 || floor - p[1] < 0.6)
        .map(([x, y, z]) => {
          const p = map([x, floor, z]);
          p[0] -= lamp[0] * zoom * ((floor - y) * travel * factor + 0.25);
          p[1] -= Math.sin(b) * zoom * (floor - y) * travel * 0.47;
          return mul(p, scale);
        });
      if (shadow.length < 3) continue;
      mask.filter =
        "blur(" + Math.max(0.7, (size * blur * scale) / factor) + "px)";
      mask.fillStyle =
        "rgba(36,23,14," + alpha * ease(t, 0.28, 1) * ease(b, 0, 0.13) + ")";
      trace(mask, hull(shadow));
      mask.fill();
    }
    g.drawImage(shadowBuffer, 0, 0, W / scale, H / scale);
  }
  g.restore();
}
// Reflected strip lights move across the projected surface with the camera.
function illuminate(g, f, normal, front, width, height, t, curved = false) {
  const [x, y, z] = normal,
    lamp = keyLight(),
    amount = ease(t, 0, 0.52);
  const incidence = dot(normal, lamp) * (front ? 1 : -1);
  const shade = clamp(
    (front ? 0.28 : 0.57) - incidence * (state.light === 1 ? 0.53 : 0.44),
    0.01,
    0.78,
  );
  const fill = () => g.fillRect(0, 0, width, height);
  g.globalAlpha = amount;
  const ambient = g.createLinearGradient(
    0,
    height * 0.04,
    width * 0.31,
    height,
  );
  ambient.addColorStop(0, "rgba(21,18,23," + shade * 0.73 + ")");
  ambient.addColorStop(0.6, "rgba(21,18,23," + shade + ")");
  ambient.addColorStop(1, "rgba(33,18,12," + (shade + 0.1) + ")");
  if (!curved) {
    g.fillStyle = ambient;
    fill();
  }
  if (front) {
    const metal = state.finish === 3,
      gloss = state.finish === 1;
    const phase = x * (f.span ? 0.23 : 0.58) + y * 0.14 + lamp[0] * 0.31;
    const span = Math.min(width, height) * 1.12,
      start = width * 0.5 - span * (0.58 + phase);
    const beam = g.createLinearGradient(start, 0, start + span, height * 0.23);
    const stops = metal
      ? [
          [0, "#30242a66"],
          [0.13, "#e5ecff47"],
          [0.3, "#fffcefb3"],
          [0.38, "#fff5e54d"],
          [0.43, "#33161735"],
          [0.63, "#170a2060"],
          [0.76, "#fff9ecb3"],
          [0.79, "#d3e4ff55"],
          [0.98, "#22172653"],
          [1, "#e8dbbc4a"],
        ]
      : gloss
        ? [
            [0, "#eef9ff00"],
            [0.35, "#fafcff15"],
            [0.53, "#fffcf867"],
            [0.54, "#fffffd05"],
            [0.81, "#ebf6ff0a"],
            [0.9, "#ffffff3d"],
            [1, "#ffffff00"],
          ]
        : [
            [0, "#fffff900"],
            [0.49, "#fffef910"],
            [1, "#cce4fc00"],
          ];
    for (const [pos, color] of stops) beam.addColorStop(pos, color);
    g.fillStyle = beam;
    fill();
    if (gloss || metal) {
      g.globalAlpha = amount * (1 - Math.abs(z)) ** 3 * 0.38;
      g.fillStyle = "#fbfcff";
      fill();
    }
  } else {
    g.globalAlpha = amount * 0.34;
    g.fillStyle = g.createPattern(grain(), "repeat");
    fill();
  }
}
