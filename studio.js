"use strict";
const $ = (s) => document.querySelector(s);
const grounds = [
  "#eeede8",
  "#f5e1da",
  "#c9d5c7",
  "#cccae9",
  "#c2d5e9",
  "#ffffff",
];
const dims = [
  ["w", "Width", 20, 160],
  ["d", "Depth", 15, 110],
  ["h", "Height", 25, 230],
];
const fields = [
  ["brand", "Brand", 20],
  ["product", "Product", 42],
  ["origin", "Origin or variant", 24],
  ["weight", "Size", 12],
];
function preset(i) {
  const [brand, product, origin, weight] = looks[i];
  return { brand, product, origin, weight, style: i };
}
let state = {
  ...preset(0),
  w: 56,
  d: 32,
  h: 98,
  stock: 0,
  light: 0,
  ground: grounds[0],
  yaw: 32,
  pitch: 16,
  zoom: 100,
  layers: {},
};
let foldAmount = 1,
  isNet = false,
  measures = true,
  animation = 0,
  ready = false,
  drag = null,
  dirty = false;
const undo = [],
  view = $("#view"),
  tabs = [...document.querySelectorAll(".tabs button")];
function status(msg = "") {
  $("#status").textContent = msg;
}
function remember() {
  undo.push(state);
  if (undo.length > 25) undo.shift();
  $("#undo").disabled = false;
  dirty = true;
  status();
}
function set(patch, redraw = false, record = true) {
  if (record) remember();
  state = { ...state, ...patch };
  if (redraw) redrawArt();
  refresh();
}
function undoLast() {
  if (!undo.length) return;
  state = undo.pop();
  dirty = true;
  $("#undo").disabled = !undo.length;
  redrawArt();
  refresh();
}
$("#undo").onclick = undoLast;
function syncFold() {
  $("#progress").value = Math.round(100 * foldAmount) + "%";
  $("#play").ariaLabel = animation
    ? "Pause"
    : foldAmount > 0.5
      ? "Unfold"
      : "Fold";
  $("#play").title = $("#play").ariaLabel;
  $("#play path").setAttribute(
    "d",
    animation ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 4v16l14-8z",
  );
  $("#fold").value = 100 * foldAmount;
  $("#fold").style.setProperty("--at", foldAmount * 100 + "%");
}
function paint() {
  if (!ready) return;
  const r = view.getBoundingClientRect(),
    ratio = Math.min(devicePixelRatio * 1.3, 2.5);
  if (!r.width || !r.height) return;
  const w = Math.round(r.width * ratio),
    h = Math.round(r.height * ratio);
  if (view.width !== w || view.height !== h) {
    view.width = w;
    view.height = h;
  }
  const g = view.getContext("2d");
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  renderScene(g, r.width, r.height);
}
new ResizeObserver(paint).observe(view);
function stop() {
  cancelAnimationFrame(animation);
  animation = 0;
  syncFold();
}
function play() {
  if (animation) {
    stop();
    return;
  }
  const from = foldAmount,
    to = from > 0.5 ? 0 : 1,
    start = performance.now();
  function tick(now) {
    const part = clamp((now - start) / 1850, 0, 1);
    foldAmount = from + (to - from) * part;
    animation = part < 1 ? requestAnimationFrame(tick) : 0;
    syncFold();
    paint();
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    foldAmount = to;
    syncFold();
    paint();
  } else animation = requestAnimationFrame(tick);
}
$("#play").onclick = play;
$("#fold").oninput = (e) => {
  foldAmount = +e.target.value / 100;
  stop();
  paint();
};
const pressed = (el, test) => el.setAttribute("aria-pressed", String(test));
function toggleNet(flat) {
  stop();
  isNet = flat;
  $("#scrub").hidden = flat;
  $("#key").hidden = !flat;
  pressed($("#box"), !flat);
  pressed($("#net"), flat);
  $("#hint").textContent = flat ? "Outside face up" : "Drag to rotate";
  view.style.cursor = flat ? "default" : "grab";
  view.ariaLabel = flat
    ? "Flat template with cut and crease lines"
    : "Box preview. Drag or use arrow keys to rotate. Press space to fold.";
  paint();
}
$("#net").onclick = () => toggleNet(true);
$("#box").onclick = () => {
  if (foldAmount === 0) foldAmount = 1;
  toggleNet(false);
};
$("#measure").onclick = (e) => {
  measures = !measures;
  pressed(e.currentTarget, measures);
  paint();
};
$("#home").onclick = () => {
  foldAmount = 1;
  toggleNet(false);
  set({ yaw: 32, pitch: 16, zoom: 100 }, false, false);
};
const camera = [
  ["yaw", "Rotation", -180, 180, "°"],
  ["pitch", "Tilt", -75, 75, "°"],
  ["zoom", "Zoom", 55, 140, "%"],
];
function rotate(yaw, pitch) {
  state = {
    ...state,
    yaw: Math.round(((((yaw + 180) % 360) + 360) % 360) - 180),
    pitch: Math.round(clamp(pitch, -75, 75)),
  };
  updateSliders();
  paint();
}
view.onpointerdown = (e) => {
  const hit = hitSurface(e.offsetX, e.offsetY);
  if (hit && tabs[1].getAttribute("aria-pressed") === "true") {
    $("#face").value = hit.name;
    refresh();
    const layer = state.layers[hit.name];
    if (layer) {
      const start = hit.inverse.transformPoint({ x: e.offsetX, y: e.offsetY });
      view.setPointerCapture(e.pointerId);
      drag = { layer, start, inverse: hit.inverse };
      return;
    }
  }
  if (isNet || !foldAmount) return;
  stop();
  view.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch };
};
view.onpointermove = (e) => {
  if (drag?.layer) {
    const p = drag.inverse.transformPoint({ x: e.offsetX, y: e.offsetY });
    if (!drag.recorded) {
      remember();
      drag.recorded = true;
    }
    layerChange({
      x: clamp(Math.round(drag.layer.x + 100 * (p.x - drag.start.x)), 0, 100),
      y: clamp(Math.round(drag.layer.y + 100 * (p.y - drag.start.y)), 0, 100),
    });
    return;
  }
  if (drag)
    rotate(
      drag.yaw - (e.clientX - drag.x) * 0.56,
      drag.pitch + (e.clientY - drag.y) * 0.45,
    );
};
view.onlostpointercapture = () => (drag = null);
view.onkeydown = (e) => {
  if (isNet) return;
  const key = e.key;
  if (key.startsWith("Arrow") || key === " ") e.preventDefault();
  if (key === " ") play();
  else
    rotate(
      state.yaw + (key === "ArrowRight" ? 5 : key === "ArrowLeft" ? -5 : 0),
      state.pitch + (key === "ArrowUp" ? 5 : key === "ArrowDown" ? -5 : 0),
    );
};
function tab(n) {
  tabs.forEach((b, i) => pressed(b, i === n));
  document.querySelectorAll(".panel").forEach((el, i) => (el.hidden = i !== n));
}
tabs.forEach((b, i) => (b.onclick = () => tab(i)));
const groups = {};
function group(id, key, choices, select) {
  groups[id] = { key, choices };
  choices.forEach((label, i) => {
    const b = document.createElement("button");
    if (key === "ground") {
      b.style.background = label;
      b.ariaLabel = b.title = [
        "Stone",
        "Rose",
        "Sage",
        "Lilac",
        "Sky",
        "White",
      ][i];
    } else b.textContent = label;
    if (key === "style") {
      b.style.background = looks[i][4];
      b.style.color = looks[i][5];
    }
    b.onclick = () => select(i);
    $("#" + id).append(b);
  });
}
group(
  "styles",
  "style",
  looks.map((a) => a[0]),
  (i) => {
    const defaults = state.style >= 0 ? preset(state.style) : null,
      patch = preset(i);
    if (defaults)
      for (const [key] of fields)
        if (state[key] !== defaults[key]) patch[key] = state[key];
    set(patch, true);
  },
);
group("stocks", "stock", stocks, (stock) => set({ stock }, true));
group("lamps", "light", ["Soft", "Contrast", "Rim"], (light) => set({ light }));
group("grounds", "ground", grounds, (i) => set({ ground: grounds[i] }));
$("#clear").onclick = () => set({ style: -1 }, true);
function inputRow(parent, key, label, type) {
  const el = document.createElement("label"),
    input = document.createElement("input");
  el.textContent = label;
  input.type = type;
  input.id = key;
  el.append(input);
  $("#" + parent).append(el);
  return input;
}
for (const [key, label, lo, hi] of dims) {
  const el = inputRow("sizes", key, label, "number");
  el.min = lo;
  el.max = hi;
  el.step = 0.1;
  el.title = lo + "–" + hi + " mm";
  el.onchange = () => {
    if (!el.checkValidity() || !el.value) {
      el.value = state[key];
      status(label + " accepts " + lo + "–" + hi + " mm in 0.1 mm steps.");
      return;
    }
    set({ [key]: el.valueAsNumber }, true);
  };
  el.onkeydown = (e) => {
    if (e.key === "Enter") el.blur();
  };
}
let editing = null;
for (const [key, label, max] of fields) {
  const el = inputRow("copy", key, label, "text");
  el.maxLength = max;
  el.oninput = () => {
    if (editing !== el) remember();
    editing = el;
    state = { ...state, [key]: el.value };
    redrawArt();
    paint();
  };
  el.onblur = () => (editing = null);
}
const placement = [
  ["scale", "Image size", 5, 400, "%"],
  ["x", "Horizontal", 0, 100, "%"],
  ["y", "Vertical", 0, 100, "%"],
  ["rotation", "Angle", -180, 180, "°"],
];
const face = () => $("#face").value;
$("#face").replaceChildren(...names.map((name) => new Option(name, name)));
$("#face").onchange = () => {
  focusFace();
  refresh();
};
function focusFace() {
  const [yaw, pitch] = [
    [0, 0],
    [90, 0],
    [180, 0],
    [-90, 0],
    [0, 75],
    [0, -75],
  ][names.indexOf(face())];
  if (!isNet) {
    stop();
    foldAmount = 1;
    syncFold();
    rotate(yaw, pitch);
  }
}
function layerChange(patch) {
  const name = face(),
    layers = { ...state.layers };
  if (!patch) delete layers[name];
  else layers[name] = { ...layers[name], ...patch };
  state = { ...state, layers };
  redrawArt(name);
  refresh();
}
for (const [key, label, min, max] of [...camera, ...placement]) {
  const cam = camera.some((a) => a[0] === key);
  const el = inputRow(cam ? "camera" : "adjust", key, label, "range");
  el.min = min;
  el.max = max;
  const value = document.createElement("output");
  value.htmlFor.add(key);
  value.style.float = "right";
  el.before(value);
  el.oninput = () => {
    if (editing !== el) remember();
    editing = el;
    const patch = { [key]: el.valueAsNumber };
    if (cam) {
      if (isNet) toggleNet(false);
      set(patch, false, false);
    } else layerChange(patch);
  };
  el.onchange = () => (editing = null);
}
function updateSliders() {
  const layer = state.layers[face()];
  $("#placement").hidden = !layer;
  $("#cover").checked = !!layer?.cover;
  for (const [key, , min, max, unit] of [...camera, ...placement]) {
    const value = state[key] ?? layer?.[key];
    if (value === undefined) continue;
    const el = $("#" + key);
    el.value = value;
    el.previousElementSibling.value = value + unit;
    el.style.setProperty("--at", ((value - min) / (max - min)) * 100 + "%");
  }
}
const centered = { scale: 100, x: 50, y: 50, rotation: 0 };
$("#center").onclick = () => {
  remember();
  layerChange(centered);
};
$("#remove").onclick = () => {
  remember();
  layerChange(null);
};
$("#cover").onchange = (e) => {
  remember();
  layerChange({ cover: e.target.checked });
};
function updateFit() {
  const m = model(state),
    id = $("#paper").value,
    fit = sheetFor(m, id);
  const size =
    Number(m.width.toFixed(2)) + " × " + Number(m.height.toFixed(2)) + " mm";
  $("#sheet").textContent = size;
  $("#summary").textContent = "Flat template · " + size;
  $("#fit").textContent =
    (id === "custom" ? "Custom" : $("#paper").selectedOptions[0].textContent) +
    (fit ? " fits" : " too small");
  $("#fit").style.color = fit ? "" : "#b53313";
  $("#warning").textContent = fit
    ? ""
    : "This net needs more room. Choose a larger sheet or Custom for an exact fit.";
  $("#pdf").disabled = $("#svg").disabled = !fit;
}
$("#paper").onchange = updateFit;
function refresh() {
  for (const [id, { key, choices }] of Object.entries(groups)) {
    Array.from($("#" + id).children).forEach((b, i) =>
      pressed(b, (key === "ground" ? choices[i] : i) === state[key]),
    );
  }
  for (const [key] of [...dims, ...fields]) $("#" + key).value = state[key];
  $("#copy").hidden = $("#clear").hidden = state.style === -1;
  $("#stockLabel").textContent = stocks[state.stock] + " stock";
  document.documentElement.style.setProperty("--ground", state.ground);
  updateSliders();
  updateFit();
  paint();
}
$("#file").onclick = () => $("#files").showModal();
$("#help").onclick = () => $("#guide").showModal();
$("#showNet").onclick = () => {
  $("#guide").close();
  toggleNet(true);
};
$("#export").onclick = () => {
  stop();
  updateFit();
  $("#downloads").showModal();
};
for (const [id, action] of Object.entries({
  pdf: downloadPDF,
  svg: downloadSVG,
  png: downloadPNG,
})) {
  $("#" + id).onclick = () => {
    try {
      action();
    } catch {
      $("#warning").textContent = "Export failed. Try a smaller size.";
    }
  };
}
const busy = (flag) => {
  document.querySelector("main").inert = flag;
  document.querySelector("header").inert = flag;
};
async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  if (!img.width || img.width * img.height > 24000000) throw Error();
  return img;
}
async function upload(file) {
  if (!file) return;
  busy(true);
  status("Preparing artwork…");
  try {
    if (
      !/^image\/(png|jpeg|webp)$/.test(file.type) ||
      file.size > 12 * 1024 * 1024
    )
      throw Error();
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url),
        c = document.createElement("canvas"),
        s = Math.min(1, 2048 / Math.max(img.width, img.height));
      c.width = Math.max(1, Math.round(img.width * s));
      c.height = Math.max(1, Math.round(img.height * s));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const src = c.toDataURL(),
        image = await loadImage(src);
      remember();
      layerChange({ ...centered, src, img: image, cover: true });
      focusFace();
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    status("Use a valid PNG, JPEG or WebP under 12 MB and 24 megapixels.");
  } finally {
    busy(false);
  }
}
$("#image").onchange = (e) => {
  upload(e.target.files[0]);
  e.target.value = "";
};
for (const zone of [$("#drop"), view]) {
  zone.ondragover = (e) => {
    e.preventDefault();
    zone.classList.add("over");
  };
  zone.ondragleave = () => zone.classList.remove("over");
  zone.ondrop = (e) => {
    e.preventDefault();
    zone.classList.remove("over");
    tab(1);
    if (zone === view) {
      const hit = hitSurface(e.offsetX, e.offsetY);
      if (hit) $("#face").value = hit.name;
    }
    upload(e.dataTransfer.files[0]);
  };
}
function save() {
  saveFile(
    new Blob(
      [
        JSON.stringify({ version: 1, design: state }, (k, v) =>
          k === "img" ? undefined : v,
        ),
      ],
      { type: "application/json" },
    ),
    ".carton.json",
  );
  dirty = false;
  $("#files").close();
}
$("#save").onclick = save;
$("#open").onclick = () => $("#json").click();
const between = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
async function parseProject(data) {
  const { version, design: s } = JSON.parse(data);
  if (
    version !== 1 ||
    !grounds.includes(s.ground) ||
    !s.layers ||
    typeof s.layers !== "object" ||
    Array.isArray(s.layers)
  )
    throw Error();
  const result = { ground: s.ground, layers: {} };
  for (const [k, , a, b] of [
    ...dims,
    ...camera,
    ["style", "", -1, 2],
    ["stock", "", 0, 2],
    ["light", "", 0, 2],
  ]) {
    if (
      !between(s[k], a, b) ||
      (!dims.some((d) => d[0] === k) && !Number.isInteger(s[k]))
    )
      throw Error();
    result[k] = s[k];
  }
  for (const [k, , n] of fields) {
    if (typeof s[k] !== "string" || s[k].length > n) throw Error();
    result[k] = s[k];
  }
  for (const [k, v] of Object.entries(s.layers)) {
    if (
      !names.includes(k) ||
      typeof v.cover !== "boolean" ||
      typeof v.src !== "string" ||
      !/^data:image\/png;base64,iVBORw0KGgo/.test(v.src)
    )
      throw Error();
    const layer = { cover: v.cover, src: v.src };
    for (const [name, , lo, hi] of placement) {
      if (!between(v[name], lo, hi)) throw Error();
      layer[name] = v[name];
    }
    layer.img = await loadImage(v.src);
    result.layers[k] = layer;
  }
  return result;
}
$("#json").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  $("#files").close();
  busy(true);
  try {
    if (file.size > 160 * 1024 * 1024) throw Error();
    const project = await parseProject(await file.text());
    remember();
    state = project;
    dirty = false;
    foldAmount = 1;
    toggleNet(false);
    redrawArt();
    refresh();
  } catch {
    status("Could not open this Carton project. Your design is unchanged.");
  } finally {
    busy(false);
  }
};
addEventListener("keydown", (e) => {
  if (!ready || document.querySelector("main").inert || $("dialog[open]"))
    return;
  if (e.ctrlKey || e.metaKey) {
    if (e.key.toLowerCase() === "s") {
      e.preventDefault();
      save();
    }
    if (
      e.key.toLowerCase() === "z" &&
      !e.shiftKey &&
      e.target.type !== "text"
    ) {
      e.preventDefault();
      undoLast();
    }
  }
});
addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
});
busy(true);
Promise.all(
  ["500 24px Tight", "460 44px Fraunces"].map((f) => document.fonts.load(f)),
)
  .then(() => {
    ready = true;
    redrawArt();
    refresh();
    busy(false);
  })
  .catch((error) => {
    console.error(error);
    status("Could not start Carton. Check your files and reload.");
  });
