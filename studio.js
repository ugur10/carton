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
  structure: "tuck",
  finish: 0,
  opening: 0,
  stock: 0,
  light: 0,
  sweep: 0,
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
const redo = [],
  undo = [],
  view = $("#view"),
  tabs = [...document.querySelectorAll(".tabs button")];
function status(msg = "") {
  $("#status").textContent = msg;
}
function remember() {
  redo.length = 0;
  $("#redo").disabled = true;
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
function undoLast(forward = false) {
  const [source, dest] = forward ? [redo, undo] : [undo, redo];
  if (!source.length) return;
  dest.push(state);
  state = source.pop();
  dirty = true;
  $("#undo").disabled = !undo.length;
  $("#redo").disabled = !redo.length;
  redrawArt();
  selected = items().length - 1;
  refresh();
}
$("#undo").onclick = () => undoLast();
$("#redo").onclick = () => undoLast(true);
function home(structure) {
  const [yaw, pitch] = {
    mailer: [25, 49],
    drawer: [-29, 29],
    sleeve: [30, 30],
    pillow: [22, 19],
  }[structure] || [32, 16];
  return { yaw, pitch, zoom: 100 };
}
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
    ratio =
      animation || (drag && !drag.layer)
        ? Math.min(1, 850 / r.width)
        : Math.min(devicePixelRatio * 1.3, 2.5);
  if (!r.width || !r.height) return;
  const w = Math.round(r.width * ratio),
    h = Math.round(r.height * ratio);
  if (view.width !== w || view.height !== h) {
    view.width = w;
    view.height = h;
  }
  const g = view.getContext("2d");
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  if (isolated) renderFace(g, r.width, r.height);
  else renderScene(g, r.width, r.height);
  selection(g);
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
    paint();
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
  isolated = false;
  syncViews();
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
  set(home(state.structure), false, false);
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
  if (artwork && startEdit(e)) return;
  if (isolated) return;
  if (isNet || !foldAmount) return;
  stop();
  view.setPointerCapture(e.pointerId);
  drag = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch };
};
view.onpointermove = (e) => {
  if (drag?.layer) {
    moveLayer(e);
    return;
  }
  if (drag)
    rotate(
      drag.yaw - (e.clientX - drag.x) * 0.56,
      drag.pitch + (e.clientY - drag.y) * 0.45,
    );
};
view.onlostpointercapture = () => {
  drag = null;
  paint();
};
view.onkeydown = (e) => {
  if (artwork && active()) {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      $("#remove").click();
      return;
    }
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1,
        item = active();
      remember();
      layerChange({
        x: clamp(
          item.x + step * ((e.key === "ArrowRight") - (e.key === "ArrowLeft")),
          0,
          100,
        ),
        y: clamp(
          item.y + step * ((e.key === "ArrowDown") - (e.key === "ArrowUp")),
          0,
          100,
        ),
      });
      return;
    }
  }
  if (isolated) return;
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
  artwork = n === 1;
  if (artwork) focusFace();
  else if (isolated || n === 2) toggleNet(false);
  syncViews();
  paint();
  $("aside").scrollTop = 0;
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
for (const [id, [title, label, path]] of Object.entries(formats)) {
  const b = document.createElement("button");
  b.dataset.structure = id;
  b.title = title;
  b.innerHTML =
    '<svg viewBox="0 0 32 32"><path d="' + path + '"/></svg>' + label;
  b.onclick = () => {
    if (state.structure === id) return;
    stop();
    foldAmount = 1;
    syncFold();
    const dimensions = {
      mailer: [110, 72, 32],
      drawer: [60, 28, 80],
      sleeve: [78, 30, 76],
      pillow: [86, 30, 104],
      gable: [54, 40, 79],
      tuck: [56, 32, 98],
    }[id];
    const [w, d, h] = dimensions;
    set(
      {
        structure: id,
        w,
        d,
        h,
        ...home(id),
        opening: id === "drawer" ? 36 : 0,
      },
      true,
    );
  };
  $("#formats").append(b);
}
group("finishes", "finish", finishes, (finish) => set({ finish }, true));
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
    const next = { ...state, [key]: el.valueAsNumber };
    if (
      state.structure === "pillow" &&
      pillowDepth(next.w, next.d, next.h) < next.d
    ) {
      el.value = state[key];
      status("For a pillow, keep depth within 48% of width and 61% of height.");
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
  ["tracking", "Tracking", -5, 30, ""],
  ["scale", "Size", 5, 400, "%"],
  ["x", "Horizontal", 0, 100, "%"],
  ["y", "Vertical", 0, 100, "%"],
  ["rotation", "Angle", -180, 180, "°"],
];
const face = () => $("#face").value;
const lightPosition = ["sweep", "Light angle", -90, 90, "°"];
const opening = ["opening", "Open", 0, 90, "%"];
for (const [key, label, min, max] of [
  ...camera,
  ...placement,
  opening,
  lightPosition,
]) {
  const cam = camera.some((a) => a[0] === key);
  const el = inputRow(
    key === "sweep"
      ? "lightPosition"
      : key === "opening"
        ? "openingRow"
        : cam
          ? "camera"
          : "adjust",
    key,
    label,
    "range",
  );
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
    if (cam || key === "opening" || key === "sweep") {
      if (key === "opening") {
        foldAmount = 1;
        stop();
      }
      if (isNet) toggleNet(false);
      set(patch, false, false);
    } else layerChange(patch);
  };
  el.onchange = () => (editing = null);
}
function updateSliders() {
  const layer = active();
  for (const [key, , min, max, unit] of [
    ...camera,
    ...placement,
    opening,
    lightPosition,
  ]) {
    const value = state[key] ?? layer?.[key];
    if (value === undefined) continue;
    const el = $("#" + key);
    el.value = value;
    el.previousElementSibling.value = value + unit;
    el.style.setProperty("--at", ((value - min) / (max - min)) * 100 + "%");
  }
}
const centered = { scale: 100, x: 50, y: 50, rotation: 0 };
initEditor();
$("#stockLabel").onclick = () => tab(2);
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
    : sheetFor(m, "a3")
      ? "Choose A3 or Custom to print this template at actual size."
      : "Choose Custom to print this template at actual size.";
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
  const id = state.structure;
  $("aside h2").textContent = formats[id][0];
  $("#instructions").textContent = formats[id][3];
  $("#openingRow").hidden = !["drawer", "mailer"].includes(id);
  for (const b of $("#formats").children)
    pressed(b, b.dataset.structure === id);
  $("#stockLabel").textContent =
    stocks[state.stock] + " paper  ·  " + finishes[state.finish];
  syncEditor();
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
$("#fit").onclick = () => {
  $("#export").click();
  $("#paper").focus();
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
      addLayer({ ...centered, kind: "image", src, img: image, hidden: false });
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
    if (zone === view) {
      const hit = hitSurface(e.offsetX, e.offsetY);
      if (hit) $("#face").value = hit.name;
    }
    tab(1);
    upload(e.dataTransfer.files[0]);
  };
}
function save() {
  const blob = new Blob(
    [
      JSON.stringify({ version: 2, design: state }, (k, v) =>
        k === "img" ? undefined : v,
      ),
    ],
    { type: "application/json" },
  );
  if (blob.size > 160 * 1024 * 1024) {
    $("#files").close();
    status("Project over 160 MB. Reduce image sizes before saving.");
    return;
  }
  saveFile(blob, ".carton.json");
  dirty = false;
  $("#files").close();
}
$("#save").onclick = save;
$("#open").onclick = () => $("#json").click();
const between = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
async function parseProject(data) {
  const { version, design: s } = JSON.parse(data);
  if (
    ![1, 2].includes(version) ||
    !grounds.includes(s.ground) ||
    !s.layers ||
    typeof s.layers !== "object" ||
    Array.isArray(s.layers)
  )
    throw Error();
  const result = {
    sweep: 0,
    ground: s.ground,
    layers: {},
    structure: "tuck",
    finish: 0,
    opening: 0,
  };
  if (version === 2) {
    if (
      !Object.hasOwn(formats, s.structure) ||
      typeof s.structure !== "string" ||
      !Number.isInteger(s.finish) ||
      !between(s.finish, 0, 3) ||
      !between(s.opening, 0, 90)
    )
      throw Error();
    if (!between(s.sweep, -90, 90)) throw Error();
    Object.assign(result, {
      structure: s.structure,
      finish: s.finish,
      opening: s.opening,
      sweep: s.sweep,
    });
  }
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
  if (result.structure === "pillow" && pillowDepth(s.w, s.d, s.h) < s.d)
    throw Error();
  const color = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
  const decoded = new Map();
  for (const [k, v] of Object.entries(s.layers)) {
    if (!names.includes(k)) throw Error();
    const list = version === 1 ? [{ ...v, kind: "image" }] : v.items;
    if (
      !Array.isArray(list) ||
      list.length > 30 ||
      (v.paper != null && !color(v.paper))
    )
      throw Error();
    const face = { cover: !!v.cover, paper: v.paper || null, items: [] };
    for (const input of list) {
      const item = { kind: input.kind, hidden: !!input.hidden };
      if (!["text", "bar", "disc", "bloom", "image"].includes(item.kind))
        throw Error();
      for (const [name, , lo, hi] of placement) {
        if (name === "tracking" && item.kind !== "text") continue;
        if (!between(input[name], lo, hi)) throw Error();
        item[name] = input[name];
      }
      if (item.kind === "image") {
        if (
          typeof input.src !== "string" ||
          !/^data:image\/png;base64,iVBORw0KGgo/.test(input.src)
        )
          throw Error();
        item.src = input.src;
        if (!decoded.has(item.src))
          decoded.set(item.src, await loadImage(item.src));
        item.img = decoded.get(item.src);
      } else {
        if (!color(input.color)) throw Error();
        item.color = input.color;
        if (item.kind === "text") {
          const { font, text, weight } = input;
          if (
            typeof text !== "string" ||
            text.length > 100 ||
            !["Fraunces", "Tight", "monospace"].includes(font) ||
            ![400, 600, 800].includes(weight)
          )
            throw Error();
          Object.assign(item, { font, text, weight });
        }
      }
      face.items.push(item);
    }
    result.layers[k] = face;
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
    redrawArt();
    selected = items().length - 1;
    toggleNet(false);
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
    if (e.key.toLowerCase() === "z" && e.target.type !== "text") {
      e.preventDefault();
      undoLast(e.shiftKey);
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
