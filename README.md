# <img src="mark.svg" width="30" align="center" alt=""> Carton

Design a paper box, unfold it on screen and print the pattern at actual size.

**[Open Carton ↗](https://ugur10.github.io/carton/)** · [Print the sample](docs/mori-a4.pdf)

[![A matcha box unfolds into its cutting pattern, then folds back up with a new design](docs/demo.gif)](https://ugur10.github.io/carton/)

Set the dimensions in millimetres. Drop artwork onto a face and drag it into place. Use **Fold** to see how the flaps close, or **Dieline** to check the flat sheet.

- **PDF and SVG** keep the cut and score lines as vectors. Print at 100% and measure the 20 mm mark on the PDF.
- **PNG** captures the lighting and camera angle at 2400 × 2000.
- **File → Save project** keeps an editable copy with your images. Nothing is uploaded.

The reverse-tuck pattern is for thin-card prototypes. Dimensions run from crease to crease. Allow for board thickness and bleed separately before production.

<details>
<summary>Run offline and test</summary>

Download the repository and open <code>index.html</code> in a modern browser. The editor uses native JavaScript, Canvas and CSS. No build step or server is required.

With Node.js, Playwright and Chromium installed, run <code>node check.mjs</code> to check the geometry, exports, project files and responsive layout.

</details>

[MIT](LICENSE) · [Inter Tight](fonts/Inter-OFL.txt) · [Fraunces](fonts/fraunces-OFL.txt)
