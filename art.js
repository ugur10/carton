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
const names = ["Front", "Right", "Back", "Left", "Top", "Bottom"];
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
  if (name === "Top" || name === "Bottom") {
    if (name === "Top") {
      g.translate(0, H);
      g.scale(1, -1);
    }
    mark(W / 2, H / 2, Math.min(W, H) * 0.008);
    return;
  }
  const unit = Math.min(W, H * 0.68);
  if (name === "Front") {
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
function texture(f, resolution = 10) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(f.width * resolution);
  c.height = Math.ceil(f.height * resolution);
  const g = c.getContext("2d"),
    W = c.width,
    H = c.height,
    layer = state.layers[f.name];
  g.fillStyle = stockColor();
  g.fillRect(0, 0, W, H);
  if (state.style >= 0 && !layer?.cover) labelArt(g, f.name, W, H);
  if (layer) {
    const image = layer.img,
      scale = (Math.min(W / image.width, H / image.height) * layer.scale) / 100;
    g.save();
    g.translate(
      (W * layer.x) / 100,
      (H * (f.name === "Top" ? 100 - layer.y : layer.y)) / 100,
    );
    if (f.name === "Top") g.scale(1, -1);
    g.rotate((layer.rotation * Math.PI) / 180);
    g.scale(scale, scale);
    g.drawImage(image, -image.width / 2, -image.height / 2);
    g.restore();
  }
  if (state.stock) {
    g.globalCompositeOperation = "multiply";
    g.globalAlpha = state.stock === 1 ? 0.48 : 0.28;
    g.fillStyle = stockColor();
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
    let seed = 71;
    const rng = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296;
    for (let n = 0; n < (W * H) / 48; n++) {
      g.fillStyle = n % 2 ? "#291c0a69" : "#ffffffa8";
      g.fillRect(
        rng() * W,
        rng() * H,
        rng() * (state.stock === 2 ? 4 : 2),
        1 + rng(),
      );
    }
  }
  return c;
}
function redrawArt(only) {
  for (const f of model(state).parts)
    if (names.includes(f.name) && (!only || f.name === only))
      art.set(f.name, texture(f));
}
