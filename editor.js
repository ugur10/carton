"use strict";
let isolated = false,
  artwork = false,
  selected = 0,
  handles = [];
const items = () => state.layers[face()]?.items || [];
const active = () => items()[selected];
const flatFace = () => model(state).parts.find((f) => f.name === face());
function inside(path, x, y) {
  let hit = false;
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const [a, b] = path[i],
      [c, d] = path[j];
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) hit = !hit;
  }
  return hit;
}
function renderFace(g, width, height) {
  const f = flatFace();
  const size = Math.min(
    (width - 70) / f.width,
    (height - (width < 600 ? 158 : 210)) / f.height,
  );
  const w = f.width * size,
    h = f.height * size,
    x = (width - w) / 2,
    y = (height - h) / 2 - 8;
  g.clearRect(0, 0, width, height);
  g.save();
  g.translate(x, y);
  g.fillStyle = "#fff";
  g.shadowColor = "#29190830";
  g.shadowBlur = 34;
  g.shadowOffsetY = 9;
  g.fillRect(0, 0, w, h);
  g.shadowColor = "transparent";
  g.imageSmoothingQuality = "high";
  if (f.flip) {
    g.translate(0, h);
    g.scale(1, -1);
  }
  g.drawImage(art.get(f.name), 0, 0, w, h);
  if (state.structure === "pillow") {
    g.setLineDash([4, 3]);
    g.strokeStyle = "#136bc2";
    g.lineWidth = 1;
    for (const line of model(state).scores) {
      if (line.length === 2 || line[0][0] !== f.o[0]) continue;
      g.beginPath();
      line.forEach(([x, y]) => g.lineTo((x - f.o[0]) * size, y * size));
      g.stroke();
    }
  }
  g.restore();
  surfaces.length = 0;
  surfaces.push({
    name: f.name,
    inverse: new DOMMatrix([w, 0, 0, h, x, y]).inverse(),
  });
}
function layerMatrix(item, surface) {
  const { width: W, height: H } = flatFace();
  const { w, h, x, y } = layerBounds(item, W, H);
  return surface.inverse
    .inverse()
    .scaleSelf(1 / W, 1 / H)
    .translateSelf(x, y)
    .rotateSelf(item.rotation)
    .scaleSelf(w, h);
}
function project(matrix, x, y) {
  const p = matrix.transformPoint({ x, y });
  return [p.x, p.y];
}
function selection(g) {
  handles = [];
  const item = active();
  if (!artwork || !item || item.hidden) return;
  const surface = surfaces.find((s) => s.name === face());
  if (
    !surface ||
    (!isolated && !isNet && foldAmount && state.structure === "pillow")
  )
    return;
  const m = layerMatrix(item, surface);
  const corners = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ].map((p) => project(m, ...p));
  const top = project(m, 0, -0.5),
    center = project(m, 0, 0);
  const rotate = plus(
    top,
    mul(sub(top, center), 26 / Math.max(1, Math.hypot(...sub(top, center)))),
  );
  g.save();
  if (drag?.layer) {
    g.strokeStyle = "#22c7f7";
    g.lineWidth = 1;
    g.setLineDash([4, 3]);
    const matrix = surface.inverse.inverse();
    if (item.x === 50)
      segment(g, project(matrix, 0.5, 0), project(matrix, 0.5, 1));
    if (item.y === 50)
      segment(g, project(matrix, 0, 0.5), project(matrix, 1, 0.5));
  }
  g.setLineDash([]);
  g.strokeStyle = "#1655e4";
  g.fillStyle = "white";
  g.lineWidth = 1.6;
  g.shadowColor = "#ffffffdb";
  g.shadowBlur = 2;
  trace(g, corners);
  g.stroke();
  segment(g, top, rotate);
  for (const p of [...corners, rotate]) {
    const knob = p === rotate;
    handles.push({ p, mode: knob ? "rotate" : "size", surface });
    g.beginPath();
    g.arc(...p, knob ? 6 : 4.3, 0, 2 * Math.PI);
    g.fill();
    g.stroke();
  }
  g.restore();
}
function startEdit(e) {
  const x = e.offsetX,
    y = e.offsetY;
  const handle = handles.find(({ p }) => Math.hypot(x - p[0], y - p[1]) < 12);
  const hit = handle?.surface || hitSurface(x, y);
  if (!hit) return false;
  if (face() !== hit.name) {
    $("#face").value = hit.name;
    selected = items().length - 1;
  }
  if (!handle) {
    selected = items().findLastIndex((item) => {
      if (item.hidden) return false;
      const [a, b] = project(layerMatrix(item, hit).inverse(), x, y);
      return Math.abs(a) <= 0.5 && Math.abs(b) <= 0.5;
    });
  }
  refresh();
  const layer = active();
  if (!layer) return isolated || isNet;
  view.setPointerCapture(e.pointerId);
  drag = {
    mode: handle?.mode || "move",
    inverse: hit.inverse,
    layer,
    start: hit.inverse.transformPoint({ x, y }),
    f: flatFace(),
  };
  return true;
}
function moveLayer(e) {
  const { inverse, layer, start, mode, f } = drag;
  const p = inverse.transformPoint({ x: e.offsetX, y: e.offsetY });
  if (!drag.recorded) {
    remember();
    drag.recorded = true;
  }
  const delta = (q) => [
    (q.x - layer.x / 100) * f.width,
    (q.y - layer.y / 100) * f.height,
  ];
  const [a, b] = delta(start),
    [x, y] = delta(p);
  if (mode === "size") {
    layerChange({
      scale: clamp(
        Math.round(
          (layer.scale * Math.hypot(x, y)) / Math.max(0.001, Math.hypot(a, b)),
        ),
        5,
        400,
      ),
    });
  } else if (mode === "rotate") {
    const step = e.shiftKey ? 15 : 1;
    const raw =
      layer.rotation + ((Math.atan2(y, x) - Math.atan2(b, a)) * 180) / Math.PI;
    layerChange({
      rotation: ((Math.round(raw / step) * step + 900) % 360) - 180,
    });
  } else {
    const snap = (v) =>
      !e.altKey && Math.abs(v - 50) < 1.6 ? 50 : clamp(Math.round(v), 0, 100);
    layerChange({
      x: snap(layer.x + 100 * (p.x - start.x)),
      y: snap(layer.y + 100 * (p.y - start.y)),
    });
  }
}
function setFace(name, patch, fast = false) {
  const layers = {
    ...state.layers,
    [name]: { items: [], ...state.layers[name], ...patch },
  };
  state = { ...state, layers };
  redrawArt(name);
  if (fast) {
    updateSliders();
    paint();
  } else refresh();
}
function layerChange(patch) {
  const list = items().slice();
  if (!list[selected]) return;
  if (patch) list[selected] = { ...list[selected], ...patch };
  else {
    list.splice(selected, 1);
    selected = Math.min(selected, list.length - 1);
  }
  setFace(face(), { items: list }, !!drag?.layer);
}
function addLayer(item) {
  if (items().length >= 30) {
    status("Up to 30 layers per face.");
    return;
  }
  remember();
  selected = items().length;
  setFace(face(), { items: [...items(), item] });
  if (!surfaces.some((s) => s.name === face()) || state.structure === "pillow")
    focusFace();
  if (item.kind === "text") $("#content").select();
  else view.focus({ preventScroll: true });
}
function changeFace() {
  selected = items().length - 1;
  focusFace();
  refresh();
}
function focusFace() {
  stop();
  isolated = true;
  isNet = false;
  syncViews();
  paint();
}
function syncViews() {
  $("#scrub").hidden = isNet || isolated;
  $("#key").hidden = !isNet;
  $("#isolate").hidden = !artwork;
  $("#faceBar").hidden = !isolated;
  $("#faceBar b").textContent = face();
  $("#measure").hidden = isolated;
  pressed($("#box"), !isNet && !isolated);
  pressed($("#net"), isNet);
  pressed($("#isolate"), isolated);
  $("#hint").textContent = isolated
    ? "Drag artwork  ·  Shift rotates by 15°"
    : isNet
      ? "Outside face up"
      : artwork
        ? "Select a face or drag to orbit"
        : "Drag to rotate";
  view.style.cursor = isolated ? "default" : isNet ? "crosshair" : "grab";
  view.ariaLabel = isolated
    ? face() + " artwork. Use arrow keys to nudge."
    : isNet
      ? "Flat template with cut and crease lines"
      : "Box preview. Drag or use arrow keys to rotate. Press space to fold.";
}
function syncEditor() {
  const namesNow = Array.from(art.keys());
  if (
    namesNow.join() !== Array.from($("#face").options, (o) => o.value).join()
  ) {
    const prev = face();
    $("#face").replaceChildren(...namesNow.map((n) => new Option(n, n)));
    if (namesNow.includes(prev)) $("#face").value = prev;
    selected = items().length - 1;
  }
  syncViews();
  const item = active(),
    base = state.layers[face()];
  $("#cover").checked = !!base?.cover || !!base?.paper;
  $("#paperColor").value = facePaper(face());
  $("#duplicate").disabled = !item;
  $("#stack").replaceChildren();
  if (!items().length)
    $("#stack").textContent = "Add text, a shape or an image above.";
  const icons = {
    up: "M5 14l7-7 7 7",
    down: "M5 9l7 7 7-7",
    hide: "M2 12Q12 -2 22 12Q12 26 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
    show: "M3 3l18 18M3 12Q12 -2 21 12Q12 26 3 12Z",
  };
  items().forEach((obj, i) => {
    const row = document.createElement("div");
    const label = document.createElement("button");
    label.textContent =
      obj.text ||
      {
        disc: "Circle",
        bar: "Bar",
        bloom: "Bloom",
        image: "Image",
        text: "Text",
      }[obj.kind];
    label.onclick = () => {
      selected = i;
      refresh();
      view.focus({ preventScroll: true });
    };
    pressed(label, selected === i);
    row.append(label);
    for (const [cmd, title, delta] of [
      [obj.hidden ? "show" : "hide", obj.hidden ? "Show" : "Hide", 0],
      ["up", "Bring forward", 1],
      ["down", "Send backward", -1],
    ]) {
      const b = document.createElement("button");
      b.innerHTML =
        '<svg viewBox="0 0 24 24"><path d="' + icons[cmd] + '"/></svg>';
      b.title = b.ariaLabel = title;
      b.disabled = !items()[i + delta];
      b.onclick = () => {
        remember();
        const list = items().slice();
        if (delta) [list[i], list[i + delta]] = [list[i + delta], list[i]];
        else list[i] = { ...obj, hidden: !obj.hidden };
        selected = i + delta;
        setFace(face(), { items: list });
      };
      row.append(b);
    }
    $("#stack").prepend(row);
  });
  $("#placement").hidden = !item;
  if (!item) return;
  $("#words").hidden = item.kind !== "text";
  $("#commands label").hidden = item.kind === "image";
  if (item.color) $("#color").value = item.color;
  if (item.kind === "text") {
    if ($("#content").value !== item.text) $("#content").value = item.text;
    $("#font").value = item.font;
    $("#weightSelect").value = item.weight;
  }
  $("#tracking").parentElement.hidden = item.kind !== "text";
}
function initEditor() {
  $("#editFace").onclick = () => tab(1);
  $("#isolate").onclick = focusFace;
  $("#face").onchange = changeFace;
  for (const [id, n] of [
    ["prev", -1],
    ["next", 1],
  ]) {
    $("#" + id).onclick = () => {
      const select = $("#face");
      select.selectedIndex =
        (select.selectedIndex + n + select.length) % select.length;
      changeFace();
    };
  }
  for (const b of document.querySelectorAll("[data-add]")) {
    b.onclick = () => {
      const kind = b.dataset.add;
      addLayer({
        ...centered,
        kind,
        color: kind === "text" ? "#191f24" : "#ff5629",
        hidden: false,
        ...(kind === "text"
          ? { text: "New text", font: "Fraunces", weight: 600, tracking: 0 }
          : {}),
      });
    };
  }
  $("#duplicate").onclick = () =>
    addLayer({
      ...active(),
      x: clamp(active().x + 4, 0, 100),
      y: clamp(active().y + 4, 0, 100),
    });
  $("#center").onclick = () => {
    remember();
    layerChange({ x: 50, y: 50 });
  };
  $("#remove").onclick = () => {
    remember();
    layerChange(null);
  };
  for (const id of ["cover", "resetPaper"]) {
    $("#" + id).onclick = () => {
      remember();
      setFace(face(), {
        cover: id === "cover" && $("#cover").checked,
        paper: null,
      });
    };
  }
  for (const [id, key] of [
    ["content", "text"],
    ["font", "font"],
    ["weightSelect", "weight"],
    ["color", "color"],
    ["paperColor", "paper"],
  ]) {
    const input = $("#" + id);
    input.oninput = () => {
      if (editing !== input) remember();
      editing = input;
      if (key === "paper") setFace(face(), { paper: input.value, cover: true });
      else
        layerChange({
          [key]: key === "weight" ? Number(input.value) : input.value,
        });
    };
    input.onblur = input.onchange = () => (editing = null);
  }
  view.ondblclick = () => {
    if (artwork && active()?.kind === "text") $("#content").select();
  };
}
