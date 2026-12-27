// pull_shot.js tall|wide first last out_folder [--calm]        --calm: nothing moves but the steam, for the Reduce Motion cut
// The film's last shot: the slice comes up out of the pizza while the camera draws back, and ends on exactly the picture the homepage shows.
// Drawn with the homepage's own code (v2/pull.js), one PNG for each film frame (24 a second).
const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path");
const V2 = path.join(__dirname, "../v2/");
const calm = process.argv.includes("--calm"),
  [shape, first, last, out] = process.argv.slice(2).filter(a => a != "--calm"),
  art = V2 + "art/";
const [W, H] = shape == "tall" ? [1080, 1920] : [1920, 1080];
const data = f => `data:image/webp;base64,${fs.readFileSync(f).toString("base64")}`;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
      args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    }),
    page = await browser.newPage();
  page.on("pageerror", e => {
    throw e;
  });
  await page.setContent(`<canvas id="c" width="${W}" height="${H}"></canvas>`);
  await page.addScriptTag({ content: fs.readFileSync(V2 + "pull.js", "utf8") });
  await page.evaluate(
    async ([shot, atlas, parts, W, H, calm]) => {
      const load = async src => {
        const i = new Image();
        i.src = src;
        await i.decode();
        return i;
      };
      const cv = document.querySelector("#c"),
        pull = cheesePull(cv, await load(shot), await load(atlas), parts),
        smooth = (a, b, t) => ((t = Math.min(1, Math.max(0, (t - a) / (b - a)))), t * t * t * (t * (6 * t - 15) + 10));
      // what the last frame shows: the photograph up to its lower right corner, as on the homepage
      const w = W > H ? (832 * W) / H : 808,
        h = (w * H) / W;
      // the slice starts on the pizza, comes up a little too far and settles
      const slice = f =>
        calm
          ? { u: 0, side: 0, tilt: 0 }
          : {
              u: -66 + 66 * smooth(88, 138, f) + 10 * Math.sin(Math.PI * smooth(98, 141, f)),
              side: 0,
              tilt: 0.022 * (1 - smooth(90, 137, f)),
            };
      const NEAR = 2, // how close the camera starts, and on what: the cheese under the slice
        X = 560,
        Y = 352;
      window.frame = f => {
        const go = calm ? 1 : smooth(82, 141, f),
          zoom = NEAR ** (1 - go),
          far = (1 - 1 / zoom) / (1 - 1 / NEAR), // 1 close, 0 at the end
          vw = w / zoom,
          vh = h / zoom,
          x = X * far + (832 - w / 2) * (1 - far) - vw / 2,
          y = Y * far + (832 - h / 2) * (1 - far) - vh / 2;
        pull.settle(slice(f));
        pull.draw(
          slice(f),
          [Math.min(x, 832 - vw), Math.min(y, 832 - vh), vw, vh],
          [28 * (1 - go), 14 * (1 - go)],
          f / 24,
          0.75 - 0.45 * go,
        );
        return cv.toDataURL("image/png");
      };
    },
    [
      data(`${art}hero-${shape}.webp`),
      data(art + "pull.webp"),
      JSON.parse(fs.readFileSync(V2 + "art/parts.json")),
      W,
      H,
      calm,
    ],
  );
  for (let f = +first; f <= +last; f++) {
    const png = await page.evaluate(f => frame(f), f);
    fs.writeFileSync(`${out}/${shape}_${String(f).padStart(4, "0")}.png`, Buffer.from(png.split(",")[1], "base64"));
  }
  await browser.close();
})();
