"use strict";
// Each icon follows the same viewing angle as its folded sample.
const formats = {
  tuck: [
    "Reverse tuck",
    "Tuck",
    "M7 7 19 3l7 3v19l-12 4-7-3ZM7 7l7 3 12-4M14 10v19M19 3l3-2 6 3-2 2",
    "Glue the narrow tab inside the opposite wall. Fold the small flaps inward at both ends, then tuck the two lids into the box.",
  ],
  mailer: [
    "Hinged mailer",
    "Mailer",
    "M3 17l16-6 10 5v7l-16 6-10-5ZM3 17l10 5 16-6M13 22v7M3 17 2 8l16-6 1 9",
    "Stand up the front and back. Glue the four tapered corner tabs inside the side walls. Fold the lid wings inward and slide the long lip behind the front wall.",
  ],
  sleeve: [
    "Open sleeve",
    "Sleeve",
    "M5 8l12-5 10 4v16l-12 6-10-5ZM5 8l10 4 12-5M15 12v17M9 9l8-3 7 2",
    "Wrap the four walls around your item. Glue the small tapered tab inside the opposite panel and let it dry. Leave both ends open.",
  ],
  drawer: [
    "Drawer box",
    "Drawer",
    "M5 13 16 9l11 4v11l-11 5-11-5ZM5 13l11 5 11-5M16 18v11M7 14V6l9-4 9 4v7M7 6l10 4 8-4M17 10v7",
    "Glue the sleeve along its narrow tab. On the second piece, turn up all four walls and glue each small corner tab inside a long wall. Slide the tray into the sleeve.",
  ],
  pillow: [
    "Pillow box",
    "Pillow",
    "M5 5Q16 10 26 4Q23 15 27 26Q16 22 6 28Q9 16 5 5ZM5 5Q16 15 26 4M6 28Q15 17 27 26",
    "Use a curved edge to score both lens shapes. Glue the long tab inside the opposite edge, bow the body gently and press in one flap at a time at each end. Width is measured along the sheet.",
  ],
  gable: [
    "Gable top",
    "Gable",
    "M5 13l6-6V3l11 4v4l5 5v10l-11 4-11-5ZM5 13l11 5 11-2M16 18v12M11 7l11 4-6 7",
    "Glue the side seam. Close the bottom dust flaps and tuck the base. Bring the roof panels over the triangular ends and bond the two narrow strips together at the ridge.",
  ],
};
const X = [1, 0, 0];
function gable({ w, d, t, panel, Y }, walls, ends) {
  const rise = d * 0.53,
    length = Math.hypot(d / 2, rise),
    fin = Math.min(10, d * 0.24);
  const a = Math.atan2(d / 2, rise) * ease(t, 0.55, 0.9);
  for (const [i, f] of walls.entries()) {
    const v = plus(mul(Y, -Math.cos(a)), mul(f.n, -Math.sin(a)));
    const top = panel(
      i ? "Roof back" : "Roof",
      f.o,
      f.u,
      v,
      w,
      length,
      null,
      [2],
      0,
    );
    top.flip = true;
    panel(
      i ? "Seal back" : "Seal",
      at(top, 0, length),
      f.u,
      mul(Y, -1),
      w,
      fin,
      null,
      [],
      0,
    ).flip = true;
  }
  for (const side of ends) {
    panel(
      "Peak",
      side.o,
      side.u,
      mul(Y, -1),
      d,
      rise,
      [
        [0, 0],
        [d, 0],
        [d / 2, rise],
      ],
      [],
      0,
    ).flip = true;
  }
}
// A linked strip of front, floor, back, lid and closing lip.
// The front carries the long walls. Tapered ears on the floor and lid clear those walls.
function mailer({ w, d, h, t, opening, panel, turn, Y, rad }) {
  const a = rad * ease(t, 0, 0.52),
    b = rad * ease(t, 0.18, 0.64);
  const lid = a + b + rad * (1 - opening / 100) * ease(t, 0.68, 1);
  const tilt = (x) => [0, Math.cos(x), -Math.sin(x)];
  const front = panel("Front", [0, 0, 0], X, Y, w, h, null, [1, 2, 3]);
  const floor = panel(
    "Bottom",
    at(front, 0, h),
    X,
    tilt(a),
    w,
    d,
    null,
    [1, 2, 3],
    0,
  );
  const back = panel(
    "Back",
    at(floor, 0, d),
    X,
    tilt(a + b),
    w,
    h,
    null,
    [1, 2, 3],
    0,
  );
  const top = panel(
    "Top",
    at(back, 0, h),
    X,
    tilt(lid),
    w,
    d,
    null,
    [1, 2, 3],
    0,
  );
  const lip = Math.min(h * 0.76, d * 0.42);
  panel(
    "Lip",
    at(top, 0, d),
    X,
    tilt(lid + rad * ease(t, 0.55, 0.82)),
    w,
    lip,
    [
      [0, 0],
      [w, 0],
      [w - 2, lip],
      [2, lip],
    ],
    [],
    0,
  );
  for (const s of [-1, 1]) {
    const u = turn(s * rad * ease(t, 0.46, 0.76));
    panel(
      s < 0 ? "Left" : "Right",
      s < 0 ? mul(u, -d) : [w, 0, 0],
      u,
      Y,
      d,
      h,
      null,
      [],
      s < 0 ? 1 : 3,
    );
    for (const f of [floor, back, top]) {
      const size =
        f === back ? Math.min(d * 0.4, 12) : Math.min(h * 0.46, d * 0.36);
      const bend = rad * ease(t, 0.12, 0.47);
      const axis = plus(mul(X, Math.cos(bend)), mul(f.n, -s * Math.sin(bend)));
      const edge = at(f, s < 0 ? 0 : w, 0),
        k = Math.min(3, size * 0.46);
      panel(
        f === top ? "Wing" : "Ear",
        s < 0 ? sub(edge, mul(axis, size)) : edge,
        axis,
        f.v,
        size,
        f.height,
        s < 0
          ? [
              [0, k],
              [size, 0],
              [size, f.height],
              [0, f.height - k],
            ]
          : [
              [0, 0],
              [size, k],
              [size, f.height - k],
              [0, f.height],
            ],
        [],
        s < 0 ? 1 : 3,
      );
    }
  }
}
function drawer({ w, d, h, t, opening, panel, turn, Y, rad }) {
  // Second blank starts below the sleeve, exterior up. Flip the whole tray
  // over while building the walls, then feed it into the sleeve from above.
  const W = w - 2,
    H = h - 1,
    D = d - 1.6;
  const k = ease(t, 0.04, 0.65),
    slide = ease(t, 0.65, 1),
    angle = Math.PI * k;
  const u = turn(angle),
    normal = cross(u, Y);
  const lift = ease(t, 0.2, 0.52);
  const o = plus(
    [
      w / 2,
      (h + D + 6) * (1 - lift) +
        (-H - 5) * lift * (1 - slide) +
        (0.5 - (h * opening) / 100) * slide,
      (-d + 0.8) * k +
        (d + Math.hypot(w, d)) * ease(t, 0, 0.22) * (1 - ease(t, 0.54, 0.65)),
    ],
    mul(u, -W / 2),
  );
  const base = panel("Tray", o, u, Y, W, H, null, [0, 1, 2, 3]);
  const a = rad * ease(t, 0.24, 0.58),
    b = rad * ease(t, 0.04, 0.42);
  for (const s of [-1, 1]) {
    const axis = turn(angle + s * a);
    const edge = at(base, s < 0 ? 0 : W, 0);
    panel(
      "Rail",
      s < 0 ? sub(edge, mul(axis, D)) : edge,
      axis,
      Y,
      D,
      H,
      null,
      [],
      s < 0 ? 1 : 3,
    );
    const v = plus(mul(Y, s * Math.cos(b)), mul(normal, -Math.sin(b)));
    const end = panel(
      s < 0 ? "Top" : "Bottom",
      at(base, 0, s < 0 ? 0 : H),
      u,
      v,
      W,
      D,
      null,
      [1, 3],
      0,
    );
    end.flip = s < 0;
    const size = Math.min(12, H * 0.34, D * 0.55),
      c = rad * ease(t, 0, 0.27);
    for (const sign of [-1, 1]) {
      const tab = plus(
        mul(u, Math.cos(c)),
        mul(end.n, -sign * s * Math.sin(c)),
      );
      const o = at(end, sign < 0 ? 0 : W, 0);
      const q = sign < 0 ? sub(o, mul(tab, size)) : o;
      // Taper the ear to leave a sliver of waste next to the rail.
      const ear = panel(
        "Corner",
        q,
        tab,
        v,
        size,
        D,
        sign < 0
          ? [
              [0, 1.5],
              [size, 0],
              [size, D],
              [0, D - 1.5],
            ]
          : [
              [0, 0],
              [size, 1.5],
              [size, D - 1.5],
              [0, D],
            ],
        [],
        sign < 0 ? 1 : 3,
      );
      ear.flip = s < 0;
    }
  }
}
function pillowDepth(w, d, h) {
  return Math.min(w * 0.48, h * 0.61, d);
}
function pillow({ w, d, h, t, panel, turn, Y, rad }, cuts, scores) {
  // Two equal, developed arcs. Keep their arclength fixed as the seam closes.
  const depth = pillowDepth(w, d, h),
    n = 40,
    step = w / n,
    glue = Math.min(10, w * 0.14);
  let lo = 0,
    hi = 1.55;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    if (((Math.sin(mid / 2) ** 2 / Math.sin(mid / n)) * 2) / n < depth / w)
      lo = mid;
    else hi = mid;
  }
  const heights = [0];
  for (let i = 0; i < n; i++)
    heights.push(heights[i] - step * Math.sin(hi * ((2 * i + 1) / n - 1)));
  const bow = (i) => (i === n ? 0 : heights[i]);
  if (!t) {
    for (const [j, name] of ["Front", "Back"].entries()) {
      const f = panel(name, [j * w, 0, 0], X, Y, w, h, null, [0, 1, 2, 3]);
      for (const sign of [-1, 1]) {
        const y = sign < 0 ? 0 : h;
        for (const dir of [-1, 1]) {
          const curve = Array.from({ length: n + 1 }, (_, i) =>
            at(f, i * step, y + dir * sign * bow(i)),
          );
          // Keep a continuous dash phase on curved scores.
          (dir === 1 ? cuts : scores).push(curve);
          if (dir === 1) {
            const cap = panel(
              "Lens",
              f.o,
              X,
              Y,
              w,
              h,
              curve.map(([x, y]) => [x - j * w, y]),
              curve.map((_, i) => i),
            );
            cap.paper = name;
          }
        }
      }
      (j ? scores : cuts).push([f.o, at(f, 0, h)]);
    }
  } else {
    const k = ease(t, 0, 0.75),
      alpha = hi * k;
    let p = [0, 0, 0];
    for (const [j, name] of ["Front", "Back"].entries()) {
      for (let i = 0; i < n; i++) {
        const u = turn(Math.PI * j * k + alpha * ((2 * i + 1) / n - 1));
        const shim = (idx) => bow(idx) * ease(t, 0.55, 1);
        const a = shim(i),
          b = shim(i + 1);
        const slice = panel(name, p, u, Y, step, h, [
          [0, a],
          [step, b],
          [step, h - b],
          [0, h - a],
        ]);
        slice.slice = i / n;
        slice.span = 1 / n;
        p = at(slice, step, 0);
        for (const s of [-1, 1]) {
          const y = s < 0 ? 0 : h;
          const k = ease(t, j ? 0.56 : 0.74, j ? 0.82 : 1);
          const v = plus(
            mul(Y, s * Math.cos(rad * k)),
            mul(turn(Math.PI * j * ease(t, 0, 0.75) + rad), Math.sin(rad * k)),
          );
          // End leaves turn inward from the curved crease. The back closes first.
          const end = panel("Lens", at(slice, 0, y - s * a), u, v, step, depth);
          const edge = at(slice, step, y - s * b);
          end.points = [
            end.o,
            edge,
            plus(edge, mul(v, bow(i + 1) + b)),
            plus(end.o, mul(v, bow(i) + a)),
          ];
          end.n = cross(mul(sub(edge, end.o), 1 / step), v);
          end.flip = s < 0;
          end.paper = name;
          end.inner = j === 1;
        }
      }
    }
    const axis = turn(Math.PI * 2 * k - alpha);
    panel("Glue", p, axis, Y, glue, h, [
      [0, 0],
      [glue, 3],
      [glue, h - 3],
      [0, h],
    ]);
    return;
  }
  panel(
    "Glue",
    [2 * w, 0, 0],
    X,
    Y,
    glue,
    h,
    [
      [0, 0],
      [glue, 3],
      [glue, h - 3],
      [0, h],
    ],
    [],
    3,
  );
}
