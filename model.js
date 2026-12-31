"use strict";
// Millimetres. X right, Y down, Z toward the viewer.
const plus = (a, b) => a.map((x, i) => x + b[i]),
  mul = (a, s) => a.map((x) => x * s),
  sub = (a, b) => plus(a, mul(b, -1)),
  dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0),
  cross = ([a, b, c], [x, y, z]) => [
    b * z - c * y,
    c * x - a * z,
    a * y - b * x,
  ],
  at = (f, x, y) => plus(f.o, plus(mul(f.u, x), mul(f.v, y)));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function ease(t, start = 0, end = 1) {
  const a = clamp((t - start) / (end - start), 0, 1);
  return a * a * (3 - 2 * a);
}
function model({ w, d, h }, t = 0) {
  const parts = [],
    cuts = [],
    scores = [];
  const rad = Math.PI / 2,
    bend = rad * ease(t, 0, 0.56),
    lid = rad * ease(t, 0.69, 1),
    tuck = rad * ease(t, 0.56, 0.86),
    dust = rad * ease(t, 0.48, 0.75);
  const Y = [0, 1, 0],
    turn = (a) => [Math.cos(a), 0, -Math.sin(a)];
  const lip = Math.min(13, w * 0.24, h * 0.21),
    glue = Math.min(12, d * 0.32);
  function panel(name, o, u, v, width, height, poly, omit = [], hinge = -1) {
    const f = {
      name,
      o,
      u,
      v,
      width,
      height,
      n: cross(u, v),
      poly: poly || [
        [0, 0],
        [width, 0],
        [width, height],
        [0, height],
      ],
    };
    f.points = f.poly.map(([x, y]) => at(f, x, y));
    parts.push(f);
    if (!t)
      f.points.forEach((a, i) => {
        if (!omit.includes(i))
          (i === hinge ? scores : cuts).push([
            a,
            f.points[(i + 1) % f.points.length],
          ]);
      });
    return f;
  }
  const front = panel("Front", [0, 0, 0], turn(0), Y, w, h, null, [0, 1, 3]);
  const left = panel(
    "Left",
    mul(turn(-bend), -d),
    turn(-bend),
    Y,
    d,
    h,
    null,
    [0, 2],
    1,
  );
  const right = panel(
    "Right",
    [w, 0, 0],
    turn(bend),
    Y,
    d,
    h,
    null,
    [0, 2, 1],
    3,
  );
  const back = panel(
    "Back",
    at(right, d, 0),
    turn(bend * 2),
    Y,
    w,
    h,
    null,
    [1, 2],
    3,
  );
  panel(
    "Glue",
    at(back, w, 0),
    turn(bend * 2 + rad * ease(t, 0.04, 0.45)),
    Y,
    glue,
    h,
    [
      [0, 0],
      [glue, glue * 0.48],
      [glue, h - glue * 0.48],
      [0, h],
    ],
    [],
    3,
  );
  for (const sign of [-1, 1]) {
    const base = sign === -1 ? front : back,
      y = sign === -1 ? 0 : h;
    const dir = (face, a) =>
      plus(mul(Y, sign * Math.cos(a)), mul(face.n, -Math.sin(a)));
    // Local flap coordinates run from the crease toward the outside of the sheet.
    const size = Math.min(w * 0.46, d * 0.82),
      b = Math.min(4, size * 0.3);
    for (const side of [left, right]) {
      panel(
        "Dust",
        at(side, 0, y),
        side.u,
        dir(side, dust),
        d,
        size,
        [
          [0, 0],
          [d, 0],
          [d - 1, b],
          [d - 2, size],
          [b, size],
          [1, b],
        ],
        [],
        0,
      );
    }
    const cap = panel(
      sign < 0 ? "Top" : "Bottom",
      at(base, 0, y),
      base.u,
      dir(base, lid),
      w,
      d,
      null,
      [2],
      0,
    );
    const tip = Math.min(4, lip * 0.5);
    panel(
      "Tuck",
      at(cap, 0, d),
      base.u,
      dir(base, lid + tuck),
      w,
      lip,
      [
        [0, 0],
        [w, 0],
        [w - 1, 1],
        [w - 1, lip - tip],
        [w - 1 - tip, lip],
        [tip + 1, lip],
        [1, lip - tip],
        [1, 1],
      ],
      [],
      0,
    );
  }
  return {
    parts,
    cuts,
    scores,
    x: -d,
    y: -d - lip,
    width: 2 * (d + w) + glue,
    height: h + 2 * (d + lip),
  };
}
// Split intersecting projected panels by their 3D planes before painting far to near.
function paintOrder(items, eye, paint) {
  if (!items.length) return;
  const [item, ...rest] = items,
    { o, n } = item.face;
  const far = [],
    near = [],
    side = dot(eye, n) < 0 ? -1 : 1;
  for (const next of rest) {
    const pts = next.points,
      dist = pts.map((p) => dot(sub(p, o), n) * side);
    if (Math.max(...dist) < 1e-5) {
      far.push(next);
      continue;
    }
    if (Math.min(...dist) > -1e-5) {
      near.push(next);
      continue;
    }
    const a = [],
      b = [];
    pts.forEach((p, i) => {
      const j = (i + 1) % pts.length,
        x = dist[i],
        y = dist[j];
      if (x <= 0) a.push(p);
      if (x >= 0) b.push(p);
      if (x * y < 0) {
        const cut = plus(p, mul(sub(pts[j], p), x / (x - y)));
        a.push(cut);
        b.push(cut);
      }
    });
    far.push({ ...next, points: a });
    near.push({ ...next, points: b });
  }
  paintOrder(far, eye, paint);
  paint(item);
  paintOrder(near, eye, paint);
}
function trace(g, points) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}
function segment(g, a, b) {
  g.beginPath();
  g.moveTo(...a);
  g.lineTo(...b);
  g.stroke();
}
// Visible face transforms, in painting order, for placing artwork with the pointer.
const surfaces = [];
function hitSurface(x, y) {
  for (let i = surfaces.length - 1; i >= 0; i--) {
    const { name, inverse } = surfaces[i];
    const point = inverse.transformPoint({ x, y });
    if (point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)
      return { name, inverse };
  }
}
function renderScene(g, width, height, opts = {}) {
  const { w, d, h } = state,
    flat = opts.net ?? isNet,
    t = flat ? 0 : foldAmount;
  const show = opts.labels ?? measures;
  const m = model(state, t),
    a = ((state.yaw * Math.PI) / 180) * ease(t, 0, 0.65),
    b = ((state.pitch * Math.PI) / 180) * ease(t, 0, 0.65);
  const ex = [Math.cos(a), 0, -Math.sin(a)],
    ez = cross(ex, [0, 1, 0]),
    ey = plus([0, Math.cos(b), 0], mul(ez, Math.sin(b))),
    eye = cross(ex, ey);
  const proj = (p) => [dot(p, ex), dot(p, ey)];
  const pts = m.parts.flatMap((f) => f.points.map(proj)),
    xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const l = Math.min(...xs),
    r = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const pad = show
    ? Math.min(45, width * 0.1, height * 0.11)
    : Math.min(height, width) * 0.075;
  const zoom =
    Math.min((width - 2 * pad) / (r - l), (height - 2 * pad) / (bottom - top)) *
    (flat ? 1 : state.zoom / 100);
  const map = (p) => {
    const [x, y] = proj(p);
    return [
      width / 2 + (x - (l + r) / 2) * zoom,
      height / 2 + (y - (top + bottom) / 2) * zoom,
    ];
  };
  g.clearRect(0, 0, width, height);
  if (opts.photo) {
    g.fillStyle = state.ground;
    g.fillRect(0, 0, width, height);
  }
  if (!flat) {
    const cx = width / 2,
      cy = height / 2 + ((bottom - top) * zoom) / 2;
    const s = zoom * (r - l);
    for (const [dx, dy, rx, ry, opacity] of [
      [0.19, -0.045, 0.83, 0.19, 0.16],
      [0.08, -0.035, 0.59, 0.09, 0.24],
      [0.03, -0.025, 0.38, 0.05, 0.28],
    ]) {
      g.save();
      g.translate(cx + s * dx, cy + s * dy);
      g.scale(rx * s, ry * s);
      const shade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      shade.addColorStop(
        0,
        "rgba(49,34,16," + opacity * ease(t, 0.25, 1) + ")",
      );
      shade.addColorStop(1, "rgba(49,34,16,0)");
      g.fillStyle = shade;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
  }
  if (!opts.photo) surfaces.length = 0;
  if (t === 1 && b > 0) {
    const foot = [
      [0, h, 0],
      [w, h, 0],
      [w, h, -d],
      [0, h, -d],
    ].map(map);
    g.save();
    for (const [alpha, spread, offset] of [
      [0.32, 0.017, 0.004],
      [0.18, 0.05, 0.032],
    ]) {
      g.save();
      g.translate(zoom * w * offset, zoom * w * offset * 0.3);
      g.filter = "blur(" + Math.max(1, zoom * w * spread) + "px)";
      trace(g, foot);
      g.fillStyle = "rgba(44,31,15," + alpha + ")";
      g.fill();
      g.restore();
    }
    g.restore();
  }
  const lamp = [
    [-0.48, -0.7, 0.48],
    [-0.85, -0.55, 0.2],
    [0.8, -0.5, 0.4],
  ][state.light];
  const paint = ({ face: f, points }) => {
    const path = points.map(map),
      origin = map(f.o),
      u = proj(f.u),
      v = proj(f.v);
    const normal = mul(
      f.n,
      ["Top"].includes(f.name) ||
        (["Dust", "Tuck"].includes(f.name) && f.o[1] < h / 2)
        ? -1
        : 1,
    );
    const front = dot(normal, eye) >= 0;
    g.save();
    trace(g, path);
    g.fillStyle = stockColor();
    g.strokeStyle = "#4e402e45";
    g.lineWidth = 1;
    g.stroke();
    g.fill();
    g.clip();
    if (front && art.has(f.name)) {
      if (
        !opts.photo &&
        (flat || t === 0 || t === 1) &&
        Math.abs(dot(normal, eye)) > 0.01
      ) {
        const m = new DOMMatrix([
          u[0] * zoom * f.width,
          u[1] * zoom * f.width,
          v[0] * zoom * f.height,
          v[1] * zoom * f.height,
          ...origin,
        ]);
        if (f.name === "Top") m.translateSelf(0, 1).scaleSelf(1, -1);
        surfaces.push({ name: f.name, inverse: m.inverse() });
      }
      g.transform(
        u[0] * zoom,
        u[1] * zoom,
        v[0] * zoom,
        v[1] * zoom,
        ...origin,
      );
      g.drawImage(art.get(f.name), 0, 0, f.width, f.height);
      if (!flat && t > 0) {
        const light = g.createLinearGradient(0, 0, f.width, f.height);
        light.addColorStop(0, "#ffffff15");
        light.addColorStop(0.5, "#ffffff00");
        light.addColorStop(1, "#30170612");
        g.fillStyle = light;
        g.fillRect(0, 0, f.width, f.height);
        g.lineWidth = 0.27;
        g.strokeStyle = "#ffffff4a";
        g.strokeRect(0, 0, f.width, f.height);
      }
    }
    if (!flat) {
      const brightness = dot(
        [dot(normal, ex), dot(normal, ey), dot(normal, eye)],
        lamp,
      );
      const shade =
        clamp((front ? 0.24 : 0.34) - 0.31 * brightness, 0.01, 0.56) *
        ease(t, 0, 0.45);
      g.fillStyle = "rgba(34,25,14," + shade + ")";
      if (front && art.has(f.name)) g.fillRect(0, 0, f.width, f.height);
      else g.fillRect(0, 0, width, height);
    }
    g.restore();
  };
  const items = m.parts
    .filter((f) => t < 1 || art.has(f.name))
    .map((face) => ({ face, points: face.points }));
  paintOrder(items, eye, paint);
  if (!t) {
    for (const [list, color, dash] of [
      [m.cuts, "#af391e", []],
      [m.scores, "#156394", [5, 3]],
    ]) {
      g.strokeStyle = color;
      g.lineWidth = 1;
      g.setLineDash(dash);
      for (const [a, b] of list) segment(g, map(a), map(b));
    }
    g.setLineDash([]);
  }
  if (show) {
    function dim(p, q, label, dist) {
      const a = map(p),
        c = map(q),
        dx = c[0] - a[0],
        dy = c[1] - a[1],
        len = Math.hypot(dx, dy);
      if (len < 30) return;
      g.save();
      g.translate(...a);
      g.rotate(Math.atan2(dy, dx));
      g.strokeStyle = "#39383170";
      g.lineWidth = 1;
      segment(g, [0, dist], [len, dist]);
      for (const x of [0, len]) {
        segment(g, [x, dist - 4], [x, dist + 4]);
      }
      g.translate(len / 2, dist);
      if (dx < -0.1 || (dx === 0 && dy > 0)) g.rotate(Math.PI);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "550 12px Tight";
      const text = Number(label.toFixed(2)) + " mm",
        tw = g.measureText(text).width + 9;
      g.fillStyle = state.ground;
      g.fillRect(-tw / 2, -9, tw, 18);
      g.fillStyle = "#46473f";
      g.fillText(text, 0, 0);
      g.restore();
    }
    if (!t) {
      dim([m.x, m.y, 0], [m.x + m.width, m.y, 0], m.width, -21);
      dim([m.x, m.y, 0], [m.x, m.y + m.height, 0], m.height, 21);
    } else if (t === 1 && Math.abs(state.yaw) < 82 && state.pitch >= 0) {
      const right = state.yaw >= 0,
        x = right ? 0 : w;
      dim([x, 0, 0], [x, h, 0], h, right ? 23 : -23);
      dim([0, h, 0], [w, h, 0], w, 24);
      const side = right ? w : 0;
      if (Math.abs(state.yaw) > 12)
        dim([side, h, 0], [side, h, -d], d, right ? 24 : -24);
    }
  }
}
