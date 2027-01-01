"use strict";
const sheets = { a4: [210, 297], letter: [215.9, 279.4], a3: [297, 420] };
const margin = 7;
function sheetFor(m, id) {
  const w = m.width + margin * 2,
    h = m.height + margin * 2;
  if (id === "custom") return [w, h];
  const [a, b] = sheets[id];
  if (w <= a && h <= b) return [a, b];
  if (w <= b && h <= a) return [b, a];
  return null;
}
function saveFile(data, suffix) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download =
    "carton-" +
    state.structure +
    "-" +
    [state.w, state.d, state.h].join("x") +
    suffix;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const dec = (x) => Number(x.toFixed(4));
function plan() {
  const m = model(state),
    size = sheetFor(m, $("#paper").value);
  if (!size) throw Error("Choose a larger sheet.");
  const [w, h] = size,
    dx = (w - m.width) / 2 - m.x,
    dy = (h - m.height) / 2 - m.y;
  const xy = ([x, y]) => [dec(x + dx), dec(y + dy)];
  const pieces = [];
  if ($("#ink").checked)
    for (const f of m.parts) {
      if (!names.includes(f.name)) continue;
      const [x, y] = xy(f.o);
      pieces.push({
        x,
        y,
        w: dec(f.width),
        h: dec(f.v[1] * f.height),
        source: texture(f, 300 / 25.4),
      });
    }
  const fills = $("#ink").checked
    ? m.parts
        .filter((f) => f.paper)
        .map((f) => ({ color: facePaper(f.paper), points: f.points.map(xy) }))
    : [];
  const paths = [m.cuts, m.scores].map((list) =>
    list.map((path) => path.map(xy)),
  );
  return { w, h, paths, pieces, fills };
}
function downloadSVG() {
  const { w, h, paths, pieces, fills } = plan();
  const images = pieces.map(
    (f) =>
      '<image width="' +
      f.w +
      '" height="' +
      Math.abs(f.h) +
      '" transform="translate(' +
      f.x +
      " " +
      f.y +
      ") scale(1 " +
      Math.sign(f.h) +
      ')" preserveAspectRatio="none" xlink:href="' +
      f.source.toDataURL() +
      '"/>',
  );
  const lines = paths.map(
    (list, i) =>
      '<path id="' +
      (i ? "score" : "cut") +
      '" fill="none" stroke-width="0.18" stroke="' +
      (i ? '#156394" stroke-dasharray="2 1' : "#af391e") +
      '" d="' +
      list.map((path) => "M" + path.join("L")).join(" ") +
      '"/>',
  );
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
    dec(w) +
    'mm" height="' +
    dec(h) +
    'mm" viewBox="0 0 ' +
    dec(w) +
    " " +
    dec(h) +
    '"><g id="art">' +
    fills
      .map(
        ({ color, points }) =>
          '<polygon fill="' + color + '" points="' + points.join(" ") + '"/>',
      )
      .join("") +
    images.join("") +
    "</g>" +
    lines.join("") +
    "</svg>";
  saveFile(new Blob([svg], { type: "image/svg+xml" }), ".svg");
}
// One page. Use a millimetre coordinate system for both raster panels and vector guides.
// Binary JPEG streams are separate from ASCII PDF objects so offsets count bytes.
function downloadPDF() {
  const { w, h, paths, pieces, fills } = plan(),
    pt = 72 / 25.4;
  const parts = [],
    offsets = [0];
  let length = 0;
  function add(bytes) {
    parts.push(bytes);
    length += bytes.length;
  }
  function obj(id, str, stream) {
    offsets[id] = length;
    add(id + " 0 obj\n<< " + str);
    if (stream) {
      add(" /Length " + stream.length + " >>\nstream\n");
      add(stream);
      add("\nendstream");
    } else add(" >>");
    add("\nendobj\n");
  }
  add("%PDF-1.4\n");
  obj(1, "/Type /Catalog /Pages 2 0 R");
  obj(2, "/Type /Pages /Kids [3 0 R] /Count 1");
  const resources = pieces
    .map((_, i) => "/P" + i + " " + (i + 6) + " 0 R")
    .join(" ");
  obj(
    3,
    "/Type /Page /Parent 2 0 R /MediaBox [0 0 " +
      dec(w * pt) +
      " " +
      dec(h * pt) +
      "] /Resources << /Font << /F 5 0 R >> /XObject << " +
      resources +
      " >> >> /Contents 4 0 R",
  );
  let content = pt + " 0 0 -" + pt + " 0 " + dec(h * pt) + " cm\n";
  for (const {
    color,
    points: [p, ...rest],
  } of fills) {
    const rgb = color
      .slice(1)
      .match(/../g)
      .map((hex) => dec(parseInt(hex, 16) / 255));
    content +=
      "q " +
      rgb.join(" ") +
      " rg " +
      p.join(" ") +
      " m " +
      rest.map((pt) => pt.join(" ") + " l").join(" ") +
      " h f Q\n";
  }
  pieces.forEach((f, i) => {
    content +=
      "q " +
      f.w +
      " 0 0 " +
      -f.h +
      " " +
      f.x +
      " " +
      dec(f.y + f.h) +
      " cm /P" +
      i +
      " Do Q\n";
  });
  content += "0.18 w\n";
  paths.forEach((list, i) => {
    content += i ? "0.08 0.38 0.57 RG [2 1] 0 d\n" : "0.69 0.22 0.12 RG\n";
    for (const [a, ...rest] of list)
      content +=
        a.join(" ") +
        " m " +
        rest.map((p) => p.join(" ") + " l").join(" ") +
        " S\n";
  });
  content +=
    "[] 0 d 0 G 7 5 m 27 5 l 7 4 m 7 6 l 27 4 m 27 6 l S\nBT /F 2.7 Tf 1 0 0 -1 29 6 Tm (20 mm    /    Print at 100%    /    Solid: cut    /    Dashed: score) Tj ET\n";
  obj(4, "", content);
  obj(5, "/Type /Font /Subtype /Type1 /BaseFont /Helvetica");
  pieces.forEach(({ source }, i) => {
    const jpeg = Uint8Array.from(
      atob(source.toDataURL("image/jpeg", 0.966).split(",")[1]),
      (c) => c.charCodeAt(0),
    );
    obj(
      6 + i,
      "/Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Width " +
        source.width +
        " /Height " +
        source.height,
      jpeg,
    );
  });
  const start = length;
  add("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const offset of offsets.slice(1))
    add(String(offset).padStart(10, "0") + " 00000 n \n");
  add(
    "trailer\n<< /Size " +
      offsets.length +
      " /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
  );
  saveFile(new Blob(parts, { type: "application/pdf" }), ".pdf");
}
function downloadPNG() {
  const c = document.createElement("canvas");
  c.width = 2400;
  c.height = 2000;
  renderScene(c.getContext("2d"), c.width, c.height, {
    photo: true,
    labels: false,
    net: false,
  });
  c.toBlob((blob) => {
    if (blob) saveFile(blob, ".png");
  });
}
