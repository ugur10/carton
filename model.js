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
function model(spec, t = 0) {
  const { w, d, h, structure = "tuck", opening = 0 } = spec;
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
  function result() {
    const pts = parts.flatMap((f) => f.points);
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const x = Math.min(...xs),
      y = Math.min(...ys);
    return {
      parts,
      cuts,
      scores,
      x,
      y,
      width: Math.max(...xs) - x,
      height: Math.max(...ys) - y,
    };
  }
  const kit = { w, d, h, opening, t, panel, turn, bend, rad, Y };
  if (structure === "pillow") {
    pillow(kit, cuts, scores);
    return result();
  }
  if (structure === "mailer") {
    mailer(kit);
    return result();
  }
  const tube = structure === "sleeve" || structure === "drawer";
  const roof = structure === "gable";
  const front = panel(
    "Front",
    [0, 0, 0],
    turn(0),
    Y,
    w,
    h,
    null,
    tube ? [1, 3] : [0, 1, 3],
  );
  const left = panel(
    "Left",
    mul(turn(-bend), -d),
    turn(-bend),
    Y,
    d,
    h,
    null,
    tube ? [] : [0, 2],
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
    tube ? [1] : [0, 2, 1],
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
    tube ? [1] : roof ? [0, 1, 2] : [1, 2],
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
  if (tube) {
    if (structure === "drawer") drawer(kit);
    return result();
  }
  if (roof) gable(kit, [front, back], [left, right]);
  for (const sign of roof ? [1] : [-1, 1]) {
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
    cap.flip = sign < 0;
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
  return result();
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
    const { name, inverse, path } = surfaces[i];
    if (path && !inside(path, x, y)) continue;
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
  const fullHeight = height;
  const offset = opts.photo ? 0 : width < 600 ? 54 : 74;
  height -= offset * 2 + (opts.photo ? 0 : width < 600 ? 6 : 26);
  g.save();
  g.translate(0, offset);
  if (opts.photo || (!drag && !animation)) g.imageSmoothingQuality = "high";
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
  g.clearRect(0, -offset, width, fullHeight);
  if (!flat)
    sweep(
      g,
      width,
      fullHeight,
      m,
      (p) => {
        const [x, y] = map(p);
        return [x, y + offset];
      },
      zoom,
      t,
      b,
      offset,
    );
  if (!opts.photo) surfaces.length = 0;
  const paint = ({ face: f, points }) => {
    const path = points.map(map),
      origin = map(f.o),
      u = proj(f.u),
      v = proj(f.v);
    const flip =
      f.flip ?? (["Dust", "Tuck"].includes(f.name) && f.o[1] < h / 2);
    const normal = mul(f.n, (flip ? -1 : 1) / Math.hypot(...f.n));
    const cos = dot(normal, eye);
    if (Math.abs(cos) < 0.00001) return;
    const front = cos > 0;
    const printed = front && art.has(f.name);
    const matrix = new DOMMatrix([
      u[0] * zoom * f.width,
      u[1] * zoom * f.width,
      v[0] * zoom * f.height,
      v[1] * zoom * f.height,
      ...origin,
    ]);
    if (f.span) matrix.scaleSelf(1 / f.span, 1).translateSelf(-f.slice, 0);
    g.save();
    trace(g, path);
    const strip = f.span || f.paper;
    if (strip && t) {
      // Extend the shared edges along the local tangent, never across a crease.
      const a = sub(path[1], path[0]),
        b = sub(path[2], path[3]);
      const offset = (v) => mul(v, 1.32 / Math.max(0.5, Math.hypot(...v)));
      trace(g, [
        sub(path[0], offset(a)),
        plus(path[1], offset(a)),
        plus(path[2], offset(b)),
        sub(path[3], offset(b)),
      ]);
    }
    g.clip();
    g.fillStyle = f.paper && front ? facePaper(f.paper) : stockColor();
    if (!printed) g.fillRect(0, 0, width, height);
    if (printed) {
      g.save();
      g.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
      g.drawImage(art.get(f.name), 0, 0, 1, 1);
      g.restore();
      if (!opts.photo && (flat || t === 0 || t === 1) && cos > 0.01) {
        if (flip) matrix.translateSelf(0, 1).scaleSelf(1, -1);
        matrix.f += offset;
        surfaces.push({
          name: f.name,
          inverse: matrix.inverse(),
          path: path.map(([x, y]) => [x, y + offset]),
        });
      }
    }
    if (!flat && t && !f.span) {
      illuminate(
        g,
        f,
        [dot(normal, ex), dot(normal, ey), cos],
        front,
        width,
        height,
        t,
      );
      if (!front && !strip) {
        // Occlusion where the walls meet, with a softer falloff toward the opening.
        g.save();
        g.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
        const depth =
          state.structure === "drawer" && f.name === "Tray"
            ? state.opening / 100
            : 1;
        const shade = g.createLinearGradient(0, 0, 0, Math.max(0.04, depth));
        shade.addColorStop(0, "#2c1c1309");
        shade.addColorStop(0.64, "#241b141d");
        shade.addColorStop(1, "#20161687");
        g.fillStyle = shade;
        g.fillRect(0, 0, 1, 1);
        const edge = g.createLinearGradient(0, 0, 1, 0);
        edge.addColorStop(0, "#23191860");
        edge.addColorStop(0.17, "#26181205");
        edge.addColorStop(0.8, "#26181205");
        edge.addColorStop(1, "#23191845");
        g.fillStyle = edge;
        g.fillRect(0, 0, 1, 1);
        g.restore();
      }
      if (!strip) {
        g.globalAlpha = ease(t, 0, 0.4);
        trace(g, f.points.map(map));
        g.strokeStyle = front ? "#301b1733" : "#2c140e68";
        g.lineWidth = clamp(zoom * 0.72, 1.4, 7);
        g.stroke();
        g.strokeStyle = front ? "#fffbe484" : "#ffeedb99";
        g.lineWidth = clamp(zoom * 0.32, 1, 4);
        g.stroke();
      }
    }
    g.restore();
  };
  const items = m.parts
    .filter((f) => {
      if (t < 1) return true;
      if (f.inner || ["Glue", "Dust", "Tuck", "Corner", "Ear"].includes(f.name))
        return false;
      if (
        state.structure === "mailer" &&
        !state.opening &&
        ["Wing", "Lip"].includes(f.name)
      )
        return false;
      if (state.structure === "pillow" && dot(f.n, eye) * (f.flip ? -1 : 1) < 0)
        return false;
      if (
        ["tuck", "gable"].includes(state.structure) &&
        dot(f.n, eye) * (f.flip ? -1 : 1) < 0
      )
        return false;
      return true;
    })
    .map((face) => ({ face, points: face.points }));
  if (state.structure === "pillow" && t > 0) {
    // The curved leaves have no planar ordering during a fold.
    if (t === 1) {
      // Draw the tucked ends first. Each bowed printable sheet has a
      // continuous silhouette and a single lighting gradient across the arc.
      items.filter((i) => !i.face.span).forEach(paint);
      for (const name of ["Front", "Back"]) {
        const faces = items
          .filter((i) => i.face.name === name)
          .map((i) => i.face);
        if (!faces.length) continue;
        const first = faces[0],
          last = faces.at(-1);
        const outline = [
          ...faces.map((f) => f.points[0]),
          last.points[1],
          last.points[2],
          ...faces.map((f) => f.points[3]).reverse(),
        ].map(map);
        const start = map(first.o)[0],
          end = map(at(last, last.width, 0))[0];
        if (end - start < 0.001) continue;
        g.save();
        trace(g, outline);
        g.clip();
        const grad = g.createLinearGradient(start, 0, end, 0);
        for (const f of faces) {
          const pos = (map(at(f, f.width / 2, 0))[0] - start) / (end - start);
          const normal = [dot(f.n, ex), dot(f.n, ey), dot(f.n, eye)];
          const shade = clamp(0.27 - dot(normal, keyLight()) * 0.46, 0.01, 0.7);
          grad.addColorStop(clamp(pos, 0, 1), "rgba(21,16,19," + shade + ")");
          const u = proj(f.u),
            v = proj(f.v);
          const matrix = new DOMMatrix([
            u[0] * zoom * w,
            u[1] * zoom * w,
            v[0] * zoom * h,
            v[1] * zoom * h,
            ...map(f.o),
          ]).translateSelf(-f.slice, 0);
          if (!opts.photo) {
            matrix.f += offset;
            surfaces.push({
              name: f.name,
              inverse: matrix.inverse(),
              path: f.points.map(map).map(([x, y]) => [x, y + offset]),
            });
            matrix.f -= offset;
          }
          g.save();
          g.transform(
            matrix.a,
            matrix.b,
            matrix.c,
            matrix.d,
            matrix.e,
            matrix.f,
          );
          const image = art.get(name);
          const bleed = Math.min(0.002, 1.4 / Math.abs(matrix.a)),
            x = Math.max(0, f.slice - bleed);
          const sw = Math.min(1, f.slice + f.span + bleed) - x;
          g.drawImage(
            image,
            x * image.width,
            0,
            sw * image.width,
            image.height,
            x,
            0,
            sw,
            1,
          );
          g.restore();
        }
        g.fillStyle = grad;
        g.fillRect(0, 0, width, height);
        illuminate(
          g,
          first,
          [dot(first.n, ex) * 0.45, 0, 1],
          true,
          width,
          height,
          t,
          true,
        );
        g.restore();
      }
    } else
      items.sort((a, b) => dot(sub(a.face.o, b.face.o), eye)).forEach(paint);
  } else paintOrder(items, eye, paint);
  if (!t && !opts.photo) {
    for (const [list, color, dash] of [
      [m.cuts, "#af391e", []],
      [m.scores, "#156394", [5, 3]],
    ]) {
      g.strokeStyle = color;
      g.lineWidth = 1;
      g.setLineDash(dash);
      for (const line of list) {
        g.beginPath();
        line.forEach((p, i) => (i ? g.lineTo(...map(p)) : g.moveTo(...map(p))));
        g.stroke();
      }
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
    } else if (
      state.structure !== "pillow" &&
      t === 1 &&
      Math.abs(state.yaw) < 82 &&
      state.pitch >= 0
    ) {
      const right = state.yaw >= 0,
        x = right ? 0 : w;
      dim([x, 0, 0], [x, h, 0], h, right ? 23 : -23);
      dim([0, h, 0], [w, h, 0], w, 24);
      const side = right ? w : 0;
      if (Math.abs(state.yaw) > 12)
        dim([side, h, 0], [side, h, -d], d, right ? 24 : -24);
    }
  }
  g.restore();
}
