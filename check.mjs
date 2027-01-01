import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
});
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1280, height: 820 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push("unexpected network request");
  });
  page.setDefaultTimeout(12000);
  await page.goto(new URL("./index.html", import.meta.url).href);
  await page.waitForFunction(
    () => ready && !document.querySelector("main").inert,
  );
  const q = (s) => page.locator(s),
    click = (s) => q(s).click();
  const download = async (id) => {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      click("#" + id),
    ]);
    return readFile(await file.path());
  };
  await page.evaluate(() => {
    const ok = (test, msg) => {
      if (!test) throw Error(msg);
    };
    for (const w of [20, 56, 73.2, 160])
      for (const d of [15, 32, 110])
        for (const h of [25, 98, 230]) {
          const size = { w, d, h },
            m = model(size),
            key = (p) => p.map((x) => x.toFixed(4)).join(",");
          ok(m.scores.length === 12, "wrong crease count");
          const edges = m.cuts
            .concat(m.scores)
            .map((edge) => edge.map(key).sort().join("/"));
          ok(new Set(edges).size === edges.length, "duplicate edge");
          const counts = {};
          for (const seg of m.cuts)
            for (const p of seg) {
              const k = key(p);
              counts[k] = (counts[k] || 0) + 1;
              ok(
                p[0] >= m.x - 1e-5 &&
                  p[0] <= m.width + m.x + 1e-5 &&
                  p[1] >= m.y - 1e-5 &&
                  p[1] <= m.height + m.y + 1e-5,
                "bounds",
              );
            }
          ok(
            Object.values(counts).every((n) => n % 2 === 0),
            "open cut contour",
          );
          const closed = model(size, 1);
          for (const part of closed.parts)
            for (const [x, y, z] of part.points)
              ok(
                x >= -1e-5 &&
                  x <= w + 1e-5 &&
                  y >= -1e-5 &&
                  y <= h + 1e-5 &&
                  z >= -d - 1e-5 &&
                  z <= 1e-5,
                "closed dimensions",
              );
          for (const [i, part] of model(size, 0.42).parts.entries()) {
            for (const [j, p] of part.points.entries()) {
              const a = m.parts[i].points;
              ok(
                Math.abs(
                  Math.hypot(...sub(p, part.o)) -
                    Math.hypot(...sub(a[j], m.parts[i].o)),
                ) < 1e-6,
                "fold stretched panel",
              );
            }
          }
        }
    for (const t of [0, 0.1, 0.24, 0.48, 0.65, 0.83, 0.95, 1]) {
      foldAmount = t;
      paint();
    }
  });
  console.log("Verified 36 dimension sets and eight fold positions");
  await click("#play");
  assert.equal(await q("#fold").inputValue(), "0");
  await click("#play");
  assert.equal(await q("#fold").inputValue(), "100");
  await click("#net");
  assert.equal(await q("#sheet").innerText(), "186.24 × 188 mm");
  await click("#box");
  await click("#export");
  const pdf = await download("pdf"),
    xml = (await download("svg")).toString(),
    png = await download("png");
  assert(pdf.toString("latin1").includes("/MediaBox [0 0 595.2756 841.8898]"));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2400, 2000]);
  assert.deepEqual(
    await page.evaluate((src) => {
      const doc = new DOMParser().parseFromString(src, "image/svg+xml");
      return [
        doc.querySelectorAll("image").length,
        doc.documentElement.getAttribute("width"),
        doc.getElementById("score").getAttribute("d").split("M").length - 1,
      ];
    }, xml),
    [6, "210mm", 12],
  );
  await page.keyboard.press("Escape");
  console.log("Verified PDF, SVG and PNG");
  await q("#w").fill("155");
  await q("#w").press("Enter");
  await click("#export");
  assert(await q("#pdf").isDisabled());
  await q("#paper").selectOption("custom");
  assert(await q("#pdf").isEnabled());
  await click("#ink");
  const outline = (await download("svg")).toString();
  assert(!outline.includes("data:image"));
  await page.keyboard.press("Escape");
  await click("#undo");
  assert.equal(await q("#w").inputValue(), "56");
  await q(".tabs button").nth(1).click();
  await q("#face").selectOption("Right");
  const sample = await q("#styles").evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 50;
    c.height = 60;
    const g = c.getContext("2d");
    g.fillStyle = "red";
    g.fillRect(0, 0, 30, 40);
    return c.toDataURL().split(",")[1];
  });
  await q("#image").setInputFiles({
    name: "art.png",
    mimeType: "image/png",
    buffer: Buffer.from(sample, "base64"),
  });
  await q("#placement").waitFor();
  const rect = await q("#view").boundingBox(),
    x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 25, y + 18);
  await page.mouse.up();
  assert(Number(await q("#x").inputValue()) > 50);
  await q("#scale").press("End");
  await click("#file");
  const data = await download("save");
  assert.equal(JSON.parse(data).design.layers.Right.items[0].scale, 400);
  await click("#remove");
  const reopen = async (buffer) => {
    await click("#file");
    await q("#json").setInputFiles({
      name: "a.json",
      mimeType: "application/json",
      buffer,
    });
    await page.waitForFunction(() => !document.querySelector("main").inert);
  };
  await reopen(data);
  assert.equal(await q("#scale").inputValue(), "400");
  await reopen(Buffer.from("{}"));
  assert.match(await q("#status").innerText(), /unchanged/);
  assert.equal(await q("#scale").inputValue(), "400");
  console.log(
    "Verified face placement, saved artwork and invalid project handling",
  );
  const legacy = JSON.parse(data);
  legacy.version = 1;
  legacy.design.layers.Right = {
    ...legacy.design.layers.Right.items[0],
    cover: true,
  };
  delete legacy.design.structure;
  await reopen(Buffer.from(JSON.stringify(legacy)));
  assert.equal(
    await page.evaluate(() => state.layers.Right.cover && items().length),
    1,
  );
  await click("#remove");
  await click("#cover");
  await click('[data-add="disc"]');
  await click('[data-add="text"]');
  await q("#content").fill("Small batch");
  await q("#font").selectOption("Tight");
  await q("#tracking").press("ArrowRight");
  await q("#view").press("ArrowUp");
  assert.equal(await q("#y").inputValue(), "49");
  await click("#undo");
  assert.equal(await q("#y").inputValue(), "50");
  await click("#redo");
  assert.equal(await q("#y").inputValue(), "49");
  const pull = async (index, dx, dy) => {
    const [x, y] = await page.evaluate((i) => handles[i].p, index);
    const rect = await q("#view").boundingBox();
    await page.mouse.move(rect.x + x, rect.y + y);
    await page.mouse.down();
    await page.mouse.move(rect.x + x + dx, rect.y + y + dy, { steps: 3 });
    await page.mouse.up();
  };
  await pull(2, 22, 9);
  assert(+(await q("#scale").inputValue()) > 100);
  await pull(4, 35, 10);
  assert(+(await q("#rotation").inputValue()) > 10);
  await click("#duplicate");
  await q('[aria-label="Send backward"]:not(:disabled)').first().click();
  await q('[aria-label="Hide"]').first().click();
  await click("#file");
  const saved = await download("save");
  await click("#remove");
  await reopen(saved);
  const layers = await page.evaluate(() => items());
  assert.equal(layers.length, 3);
  assert.equal(layers[2].hidden, true);
  assert.equal(layers[1].text, "Small batch");
  assert.equal(layers[1].tracking, 1);
  assert.equal(layers[1].font, "Tight");
  console.log(
    "Verified v1 migration, layers, handles, keyboard, undo, redo and v2 reload",
  );
  await q(".tabs button").nth(0).click();
  for (const id of ["tuck", "mailer", "sleeve", "drawer", "pillow", "gable"]) {
    await click("[data-structure=" + id + "]");
    await page.evaluate(() => {
      const m = model(state);
      const fmt = state.structure;
      const ok = (x, m) => {
        if (!x) throw Error(fmt + " " + m);
      };
      const key = (p) => p.map((x) => Math.round(x * 10000)).join(",");
      const count = new Map();
      for (const line of m.cuts) {
        for (const p of [line[0], line.at(-1)]) {
          count.set(key(p), (count.get(key(p)) || 0) + 1);
        }
      }
      ok(
        [...count.values()].every((n) => n % 2 === 0),
        "open contour",
      );
      const lines = [...m.cuts, ...m.scores];
      const unique = new Set(
        lines.map((line) => line.map(key).sort().join("/")),
      );
      ok(unique.size === lines.length, "duplicate cut or crease");
      for (const p of lines.flat())
        ok(
          p[0] >= m.x - 1e-5 &&
            p[0] <= m.x + m.width + 1e-5 &&
            p[1] >= m.y - 1e-5 &&
            p[1] <= m.y + m.height + 1e-5,
          "cut bounds",
        );
      for (const t of [0, 0.17, 0.48, 0.86, 1]) {
        const spec = { ...state, opening: 0 };
        const box = model(spec, t);
        for (const part of box.parts) {
          ok(part.points.flat().every(Number.isFinite), "invalid geometry");
          if (t === 1 && fmt !== "pillow") {
            for (const [x, y, z] of part.points)
              ok(
                x >= -0.001 &&
                  x <= state.w + 0.001 &&
                  y < state.h + 0.001 &&
                  y >= (fmt === "gable" ? -state.d : -0.001) &&
                  z >= -state.d - 0.001 &&
                  z <= 0.001,
                part.name + " exceeds box dimensions " + [x, y, z],
              );
          }
        }
        foldAmount = t;
        paint();
      }
      if (fmt === "pillow")
        ok(
          m.scores.filter((l) => l.length > 2).length === 4,
          "missing curved creases",
        );
      if (fmt === "drawer")
        ok(
          m.parts.some((f) => f.name === "Tray"),
          "missing blank",
        );
    });
    if (["drawer", "mailer"].includes(id)) {
      await q("#opening").press("End");
      assert.equal(await page.evaluate(() => state.opening), 90);
    }
    await click("#export");
    await q("#paper").selectOption("custom");
    await q("#ink").check();
    const svg = (await download("svg")).toString();
    const pdf = (await download("pdf")).toString("latin1");
    assert(svg.includes('id="score"') && svg.includes("data:image/png"));
    assert(
      pdf.startsWith("%PDF-1.4") &&
        pdf.includes("/DCTDecode") &&
        pdf.endsWith("%%EOF\n"),
    );
    if (id === "pillow") assert(svg.includes("<polygon"));
    await page.keyboard.press("Escape");
  }
  console.log(
    "Verified six structures, folds, dimensions, opening controls, PDF and SVG",
  );
  await q(".tabs button").nth(2).click();
  const prints = new Set(),
    renders = new Set();
  for (let i = 0; i < 4; i++) {
    await q("#finishes button").nth(i).click();
    const [print, render] = await page.evaluate(() => {
      const f = model(state).parts.find((f) => f.name === "Front");
      return [
        texture(f, 3).toDataURL(),
        art.get("Front").toDataURL().slice(0, 15000),
      ];
    });
    prints.add(print);
    renders.add(render);
  }
  assert.equal(prints.size, 1);
  assert(renders.size > 1);
  for (const id of ["stocks", "lamps"]) {
    for (let i = 0; i < 3; i++)
      await q("#" + id + " button")
        .nth(i)
        .click();
  }
  await q("#sweep").press("End");
  assert.equal(await page.evaluate(() => state.sweep), 90);
  await click("#fit");
  await page.keyboard.press("Escape");
  console.log("Verified paper, lights and preview-only finishes");
  for (const width of [1440, 900, 761, 390, 320]) {
    await page.setViewportSize({ width, height: 760 });
    for (const k of [0, 1, 2]) {
      await q(".tabs button").nth(k).click();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow at " + width + " tab " + k,
      );
    }
    await click("#net");
    await click("#home");
  }
  assert.deepEqual(errors, []);
  console.log("Verified three tabs at five viewport widths offline");
} finally {
  await browser.close();
}
