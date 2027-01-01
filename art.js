"use strict";
const looks = [
  [
    "Mori",
    "Ceremonial matcha",
    "Uji, Kyoto",
    "30 g",
    "#e6ed92",
    "#163d31",
    "#ff602f",
  ],
  [
    "Radio",
    "Whole bean coffee",
    "Antigua",
    "200 g",
    "#ff592d",
    "#211e1b",
    "#ffeac0",
  ],
  [
    "Halo",
    "Botanical soap",
    "Juniper",
    "90 g",
    "#c7baff",
    "#292290",
    "#fff9d9",
  ],
];
const stocks = ["White", "Kraft", "Flecked"];
const names = [
  "Front",
  "Right",
  "Back",
  "Left",
  "Top",
  "Bottom",
  "Roof",
  "Roof back",
  "Seal",
  "Seal back",
  "Tray",
  "Lip",
];
const stockColor = () => ["#fffefb", "#c89b68", "#f0eade"][state.stock];
const art = new Map();
function symbol(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4);
    g.beginPath();
    g.ellipse(0, -18, 6, 14, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
function labelArt(g, name, W, H) {
  const style = state.style,
    [, , , , paper, ink, pop] = looks[style];
  const dark = ["Right", "Top"].includes(name),
    base = dark ? ink : paper,
    fg = dark ? paper : ink;
  const { brand, product, origin, weight } = state;
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  function text(
    str,
    x,
    y,
    px,
    max = W * 0.87,
    bold = 560,
    family = "Tight",
    align = "center",
    spacing = 0,
  ) {
    g.font = bold + " " + px + "px " + family;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.letterSpacing = spacing + "px";
    g.fillStyle = fg;
    g.fillText(str, x, y, max);
    g.letterSpacing = "0px";
  }
  function mark(x, y, size) {
    g.fillStyle = fg;
    symbol(g, x, y, size);
  }
  if (
    state.structure === "mailer" &&
    ["Front", "Right", "Left"].includes(name)
  ) {
    if (name === "Front") {
      text(
        brand,
        W * 0.07,
        H * 0.5,
        H * 0.59,
        W * 0.43,
        style === 0 ? 460 : 750,
        style === 0 ? "Fraunces" : "Tight",
        "left",
        -H * 0.02,
      );
      text(
        product.toUpperCase(),
        W * 0.92,
        H * 0.4,
        H * 0.103,
        W * 0.36,
        640,
        "Tight",
        "right",
        H * 0.012,
      );
      text(
        origin + "   /   " + weight,
        W * 0.92,
        H * 0.62,
        H * 0.104,
        W * 0.36,
        540,
        "Tight",
        "right",
      );
    } else {
      for (let i = 0; i < 3; i++)
        mark(W * (0.24 + i * 0.26), H * 0.5, Math.min(W / 3, H) * 0.008);
    }
    return;
  }
  if (name === "Lip") {
    g.fillStyle = ink;
    g.fillRect(0, 0, W, H);
    g.fillStyle = paper;
    symbol(g, W / 2, H / 2, Math.min(W, H) * 0.008);
    return;
  }
  if (name.startsWith("Seal")) {
    text(
      brand.toUpperCase() + "   •   " + origin.toUpperCase(),
      W / 2,
      H / 2,
      H * 0.37,
      W * 0.84,
      650,
      "Tight",
      "center",
      H * 0.045,
    );
    return;
  }
  if (name.startsWith("Roof")) {
    g.fillStyle = ink;
    g.fillRect(0, 0, W, H);
    g.fillStyle = paper;
    symbol(g, W / 2, H / 2, Math.min(W, H) * 0.008);
    return;
  }
  if (name === "Top" || name === "Bottom" || name === "Tray") {
    mark(W / 2, H / 2, Math.min(W, H) * 0.008);
    return;
  }
  if (state.structure === "pillow") {
    const margin = (H * state.d * 0.5) / state.h;
    g.translate(0, margin);
    H -= 2 * margin;
  }
  const unit = Math.min(W, H * 0.68);
  if (name === "Front" || name === "Lid") {
    text(
      product.toUpperCase(),
      W / 2,
      H * 0.073,
      unit * 0.046,
      W * 0.84,
      620,
      "Tight",
      "center",
      unit * 0.009,
    );
    text(
      brand,
      W / 2,
      H * 0.225,
      Math.min(unit * 0.41, H * 0.24),
      W * 0.9,
      style === 0 ? 460 : 760,
      style === 0 ? "Fraunces" : "Tight",
      "center",
      -unit * 0.018,
    );
    g.save();
    g.translate(0, H * 0.37);
    g.scale(W / 600, (H * 0.49) / 600);
    g.beginPath();
    g.rect(0, 0, 600, 600);
    g.clip();
    if (style === 0) {
      g.fillStyle = pop;
      g.beginPath();
      g.arc(390, 160, 119, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 4; i++) {
        const ridge = (x, n) =>
          243 +
          95 * i +
          Math.cos(x / 177 + i * 2.8 + n * 0.012) * 102 +
          Math.sin(x / 113 + i * 4) * 38 +
          n;
        g.fillStyle = i % 2 ? paper : ink;
        g.beginPath();
        for (let x = 0; x <= 600; x += 2) g.lineTo(x, ridge(x, 0));
        g.lineTo(600, 630);
        g.lineTo(0, 630);
        g.fill();
        g.strokeStyle = i % 2 ? ink : paper;
        g.lineWidth = 2.7;
        for (let j = 8; j < 400; j += 8) {
          g.beginPath();
          for (let x = 0; x <= 600; x += 3) g.lineTo(x, ridge(x, j));
          g.stroke();
        }
      }
    } else if (style === 1) {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? pop : ink;
        g.beginPath();
        g.ellipse(300, 174 + i * 84, 319, 101, -0.4, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.translate(300, 299);
      g.strokeStyle = ink;
      g.lineWidth = 3;
      for (let i = 0; i < 64; i++) {
        g.rotate(Math.PI / 32);
        g.beginPath();
        g.ellipse(88, 0, 186, 75, 0.48, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = pop;
      g.beginPath();
      g.arc(0, 0, 81, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    text(
      origin,
      W * 0.07,
      H * 0.93,
      unit * 0.057,
      W * 0.56,
      590,
      "Tight",
      "left",
    );
    text(
      weight,
      W * 0.93,
      H * 0.93,
      unit * 0.057,
      W * 0.28,
      590,
      "Tight",
      "right",
    );
  } else if (name === "Right" || name === "Left") {
    mark(W / 2, H * 0.096, unit * 0.005);
    g.save();
    g.translate(W / 2, H * 0.5);
    g.rotate(-Math.PI / 2);
    text(
      brand,
      0,
      0,
      unit * 0.48,
      H * 0.58,
      530,
      style === 0 ? "Fraunces" : "Tight",
    );
    g.restore();
    text(
      origin.toUpperCase(),
      W / 2,
      H * 0.915,
      unit * 0.065,
      W * 0.78,
      550,
      "Tight",
      "center",
      2,
    );
  } else {
    mark(W / 2, H * 0.13, unit * 0.004);
    text(
      brand,
      W * 0.5,
      H * 0.32,
      unit * 0.18,
      W * 0.75,
      580,
      style === 0 ? "Fraunces" : "Tight",
    );
    text(product, W * 0.5, H * 0.47, unit * 0.061);
    text(origin, W * 0.5, H * 0.55, unit * 0.06);
    g.fillStyle = ink;
    g.fillRect(0.1 * W, H * 0.71, 0.8 * W, 1.8);
    text(weight, W * 0.5, H * 0.83, unit * 0.064);
  }
}
function layerBounds(item, W, H) {
  const s = item.scale / 100;
  let w, h;
  if (item.kind === "image") {
    const k = Math.min(W / item.img.width, H / item.img.height);
    w = item.img.width * k;
    h = item.img.height * k;
  } else if (item.kind === "text") {
    const ctx = metrics;
    ctx.font = item.weight + " 100px " + item.font;
    ctx.letterSpacing = item.tracking + "px";
    w = Math.max(25, ctx.measureText(item.text || " ").width);
    const k = Math.min((W * 0.85) / w, (H * 0.22) / 110);
    w *= k;
    h = k * 110;
  } else {
    w = Math.min(W, H) * 0.44;
    h = item.kind === "bar" ? w * 0.27 : w;
  }
  return {
    w: w * s,
    h: h * s,
    x: (item.x * W) / 100,
    y: (item.y * H) / 100,
    angle: (item.rotation * Math.PI) / 180,
  };
}
const metrics = document.createElement("canvas").getContext("2d");
function drawLayer(g, item, W, H) {
  if (item.hidden) return;
  const { x, y, w, h, angle } = layerBounds(item, W, H);
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = item.color || "#000";
  if (item.kind === "text") {
    g.scale(h / 110, h / 110);
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.font = item.weight + " 100px " + item.font;
    g.letterSpacing = item.tracking + "px";
    g.fillText(item.text, 0, 3);
  } else if (item.kind === "image") g.drawImage(item.img, -w / 2, -h / 2, w, h);
  else if (item.kind === "disc") {
    g.beginPath();
    g.arc(0, 0, w / 2, 0, 2 * Math.PI);
    g.fill();
  } else if (item.kind === "bloom") symbol(g, 0, 0, w / 64);
  else g.fillRect(-w / 2, -h / 2, w, h);
  g.restore();
}
function facePaper(name) {
  const face = state.layers[name];
  return (
    face?.paper ||
    (state.style < 0 || face?.cover ? "#ffffff" : looks[state.style][4])
  );
}
function texture(f, resolution = 10, preview = false) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(f.width * resolution);
  c.height = Math.ceil(f.height * resolution);
  const g = c.getContext("2d"),
    W = c.width,
    H = c.height,
    layer = state.layers[f.name];
  g.fillStyle = facePaper(f.name);
  g.fillRect(0, 0, W, H);
  if (f.flip) {
    g.translate(0, H);
    g.scale(1, -1);
  }
  if (state.style >= 0 && !layer?.cover && !layer?.paper) {
    g.save();
    labelArt(
      g,
      state.structure === "mailer" && f.name === "Top" ? "Lid" : f.name,
      W,
      H,
    );
    g.restore();
  }
  for (const item of layer?.items || []) drawLayer(g, item, W, H);
  g.resetTransform();
  if (preview) paperSurface(g, W, H);
  return c;
}
function redrawArt(only) {
  if (!only) art.clear();
  for (const f of model(state).parts)
    if (names.includes(f.name) && (!only || f.name === only))
      art.set(
        f.name,
        texture(f, Math.min(13, 1700 / Math.max(f.width, f.height)), true),
      );
}
