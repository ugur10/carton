# <img src="mark.svg" width="30" align="center" alt=""> Carton

Design a package, turn it in the light and print the pattern at actual size.

**[Open Carton ↗](https://ugur10.github.io/carton/)** · [Try a printable A4 sample](docs/mori-a4.pdf)

[![A sliding drawer, an unfolding gable carton and a custom label applied to a hinged mailer](docs/demo.gif)](https://ugur10.github.io/carton/)

**Design** · Start with a tuck box, mailer, sleeve, drawer, pillow box or gable top. Set the dimensions in millimetres and scrub through the folds.

**Artwork** · Drop in a logo, set type and layer shapes. Drag on the package or work on one face at a time. Use the arrow keys to nudge and Shift to rotate in 15° steps.

**Studio** · Choose a paper and finish, move the light and export a 2400 × 2000 PNG. Save an editable project from **File**. Everything stays in your browser.

<details>
<summary>Print and fold</summary>

PDF and SVG keep cut and score lines as vectors. Artwork is rasterized at 300 pixels per inch. Paper grain, embossing, reflections and shadows are preview effects.

Print at 100% on thin card and check the PDF’s 20 mm mark. Open **Folding guide** for the selected pattern. These are prototypes. Test a plain copy first and allow for bleed and board thickness before production. Pillow width follows the sheet, and the curved folds are approximate.

</details>

<details>
<summary>Run offline and test</summary>

Download the repository and open <code>index.html</code> in a modern browser. Carton uses native JavaScript, Canvas and CSS with locally hosted fonts. No build step or server required.

With Node.js, Playwright and Chromium installed, run <code>node check.mjs</code> to check geometry, editing, exports, saved projects and mobile layouts.

</details>

[MIT](LICENSE) · [Inter Tight](fonts/Inter-OFL.txt) · [Fraunces](fonts/fraunces-OFL.txt)
