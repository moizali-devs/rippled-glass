# Rippled glass

![Ripples of sunlight on a wall gather into the words Moiz Ali. The view then moves along the wall past glass bricks, glass fins, a steel plate and turning panes, and each one throws a new picture made of light.](docs/images/scroll.webp)

**Sunlight falls through thick glass. Scroll, and the ripples on the wall gather into words.**

This is a portfolio concept built with Three.js. You walk along one wall past eight pieces of glass. Each piece starts by throwing noise, the way old window glass does. Then its light settles into something you can read: a name, a file and its line numbers, a task list, three documents.

It is an alternate design, not my official portfolio.

## The scroll, beat by beat

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/images/1-hero.jpg" alt="A tall green-edged pane of glass stands in the sun. The light behind it writes Moiz Ali on the wall in thin bright ripples"><br><b>1. The name.</b> Ripples gather into two words.</td>
    <td width="50%" valign="top"><img src="docs/images/2-devlens.jpg" alt="A wall of glass bricks. The light on the wall reads YoutubeDL.py, lines 1257 to 1486, with smaller blocks of lines around it"><br><b>2. Ask a codebase.</b> Eight bricks answer, and one of them has the exact file and lines.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/3-notes.jpg" alt="A row of glass fins shaped like a sound wave. The light above them reads Example, Send the summary, Book the next call, Update the budget"><br><b>3. A call becomes a list.</b> Fins shaped like a sound wave throw four tasks. One does not check out and dissolves.</td>
    <td valign="top"><img src="docs/images/4-rules.jpg" alt="Sunlight passes a slotted steel plate, then a pane of glass, and draws three documents: case report, appeal draft, evidence checklist"><br><b>4. Rules, then AI.</b> A steel plate shuts some of its slots first. Only then does the glass write.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/5-guard.jpg" alt="Tally marks made of light in five rows, beside a pane of glass"><br><b>5. Rehearse first.</b> One stroke is tried on the side, copied, then added to the log as number 274.</td>
    <td valign="top"><img src="docs/images/6-reviews.jpg" alt="Bright grains of light in three groups: a smile over Positive, a flat line over Neutral, a frown over Negative"><br><b>6. A million reviews.</b> A dimpled pane throws loose grains that part into three equal pools.</td>
  </tr>
  <tr>
    <td valign="top"><img src="docs/images/7-running.jpg" alt="A row of turning glass panes throws thirteen and a half bright rectangles on the wall"><br><b>7. Keeps running.</b> Panes turn one after another. Each patch of light is one June of company records.</td>
    <td valign="top"><img src="docs/images/8-contact.jpg" alt="Warm evening light through a pane of glass writes Let's talk on the wall, above the contact links"><br><b>8. Contact.</b> The same kind of pane at the end of the day.</td>
  </tr>
</table>

### On a phone

Tall screens get their own room, not a crop: other glass sizes, other camera positions, and separate light pictures where the wide ones would be too small to read.

![Six phone screens side by side: the name on two lines, the glass bricks, the task list, the three documents, the review pools and the turning panes](docs/images/phones.webp)

## Quick start

You need Node 20.19 or newer in the 20 line, or 22.12 and up.

```sh
npm ci
npm run dev
```

For the production build:

```sh
npm run build
npm run preview    # http://127.0.0.1:5195
```

The solved light maps and the textures are in the repo, so there is nothing else to generate.

## How it works

### The hard part is solved once, offline

A pane of glass cannot add light. It can only move it. So the question for each picture is: if an even sheet of sunlight hits the glass, how far must every point of it bend so that together they draw this picture?

That is an optimal transport problem. [`tools/ot.py`](tools/ot.py) solves it with the back-and-forth method by Jacobs and Léger (2020). The answer is the slope of one smooth surface, which is why it can also be read as the shape of a pane.

There are twelve solved pictures. Each is a grid 400 or 520 points wide that says where every point of the sheet lands. They are stored as 16-bit differences and gzipped, 88 to 218 KB each.

### In the browser, the light is a mesh

- **The sheet keeps its energy.** The sunlight is a fine mesh of up to about 175,000 triangles. A shader moves each vertex from where it would land through flat glass to where the map sends it. The brightness of a triangle is its area at the glass divided by its area on the wall. Where the sheet bunches up or folds over itself, the light adds up, as it does at the bottom of a swimming pool.
- **Noise and meaning are the same mesh.** Scroll blends between random ripples and the solved map. Nothing fades in: the light is always there and only moves.
- **The colour fringes come from the bend.** Red and blue are read a little to either side of green, further apart where the light was bent more.

### The glass is traced

Each pane is a rounded box. For every pixel, a shader sends a ray in, bends it with the refractive index of glass (1.52), and follows up to eight steps inside until it gets out. The green edge comes from how far the ray travelled, because the glass absorbs red faster than green.

When a ray leaves, it looks at the room. The room is not a texture. The wall, the floor, the shadows and the light on the wall are one set of shader functions in [`src/optics.js`](src/optics.js). The camera and every ray that leaves the glass ask the same functions, so what you see through the glass matches what is behind it.

**Where it bends the truth.** The visible pane and the light on the wall read the same solved map, but the light is not traced through that pane. Its relief is deepened so you can see it.

### Scroll is the only clock that matters

Glass, light, camera, sun and captions are functions of one number, the scroll progress. A short damped follow evens out the steps of a mouse wheel. A slow shimmer in the glass and a slight camera shift with the mouse sit on top.

So scrolling back plays the same film in reverse. `npm run check` scrolls to the end and back at four window sizes and compares ten stops pixel for pixel, with the shimmer frozen.

### The pictures count

- **274 strokes.** The solved map holds 273 tally marks. The last one is drawn live, after its rehearsal.
- **Thirteen and a half panes of light.** The databank went from 29,184 companies in June 2026 to 393,836 in November 2026. That is 13.49 times as many, so the fourteenth patch is cut to about half.
- **Three equal pools.** The review groups are drawn the same size on purpose, and the page says so. The real proportions are not shown.

## Project structure

```text
index.html            the text of all eight beats, readable without the scene
src/
  main.js             start-up, render loop, choice of room, fallbacks
  score.js            where each beat starts and ends in the scroll
  stations.js         the eight places: glass, light, camera
  light.js            the light meshes and the pictures they draw
  glass.js            the ray-traced glass
  solid.js            the steel plate
  optics.js           ripples, wall, floor and sun, as shared shader code
  room.js             draws the wall and floor behind everything
  maps.js             loads the solved maps and the textures
  scroll.js           damped scroll
  captions.js         caption fades
  style.css           type, layout, still version
public/maps/          the solved light maps
public/tex/           plaster and limestone
public/stills/        photographs for the still version
public/licenses/      licences for the font and Three.js
tools/                checks, performance, README pictures, offline generators
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run check` | Compares frames scrolling down and up at four window sizes, tests the links and the still versions, including losing the graphics mid-visit |
| `npm run contrast` | Measures text contrast against the picture behind the words |
| `npm run perf` | Frame pacing over a full scroll, and the cost of single frames |
| `npm run stills` | Takes the photographs for the still version |
| `npm run media` | Takes the pictures in this README (needs ffmpeg) |
| `npm run targets` | Draws the pictures that the light maps are solved from |

Run `npm run build` before `check`, `contrast`, `perf`, `stills` or `media`. They open the build in Chromium, which you can install with `npx playwright-core install chromium`. To use your own browser, set `CHROMIUM_PATH`.

### Making the light maps and textures again

You only need this to change a picture or a material. It takes Python 3 with numba, NumPy, Pillow and SciPy.

```sh
python -m pip install -r tools/requirements.txt
npm run targets                          # draws the pictures into targets/
python tools/ot.py targets public/maps   # add names, such as "lens talk", to solve only those
python tools/stone.py                    # plaster and limestone, from noise
```

One picture takes from under a minute to a few minutes on a desktop processor. With numba 0.68, NumPy 2.5, SciPy 1.18 and Pillow 13, both textures and the three maps I solved again (`name`, `name-tall`, `lens`) came out identical to the ones in the repo.

## Performance

Measured in Chromium on Windows, on a desktop with an AMD RX 9070 XT and a 60 Hz screen. Each run is a 7 second scroll down and a 7 second scroll up. I ran it three times.

| Viewport | Drawn at | Median frame | Frames over 20 ms, per run | Slowest frame, per run |
| --- | --- | --- | --- | --- |
| 1440 x 900 | 2520 x 1575 | 16.7 ms | 0, 0, 1 of about 838 | 16.9, 17.7, 67.1 ms |
| 390 x 844 | 682 x 1477 | 16.7 ms | 2, 0, 0 of about 838 | 100, 17.5, 17.7 ms |

16.7 ms is the limit of a 60 Hz screen. The three slow frames came while other heavy work was running on the same machine, and I did not trace them. One frame on its own takes about 1 ms on that card, for up to about 455,000 triangles.

**What this does not show.** That is a fast desktop graphics card. The phone row is a phone-sized window on the same machine. Ordinary laptops, real phones, Safari and Firefox are untested.

- **Download:** the script is 614 kB, or 160 kB with gzip. The light maps add about 1 MB on a wide screen and 1.4 MB on a tall one, the two textures 0.6 MB.
- **One safeguard:** before the page appears it times a few frames. If they are slow it lowers the resolution, down to 0.8 times the CSS size, and uses smaller light pictures. Resolution never goes above 1.75 times the CSS size.

## Accessibility and fallbacks

- **Reduced motion** gets a still page: a photograph of each beat with the same words and normal scrolling.
- **No WebGL 2**, or no support for the float textures the light needs, gets the same still page. Add `?still` to the address to see it.
- **Graphics lost mid-visit** switches to the still page too, at the beat you were reading.
- **No JavaScript** leaves the still page as well.
- The text is real HTML, the canvas is hidden from screen readers, links show a clear focus ring, and the first Tab stop skips to the contact links.
- **Text contrast** is measured with `npm run contrast`. The worst 1% of samples stay at 4.5 to 1 or better in most places. The lowest are 4.2 (DevLens on a phone, just before its text fades) and 4.4 (reviews and contact on a wide screen).

One limit: in the animated version only the caption on screen is exposed, so a screen reader meets the text as the page scrolls. The still page has it all at once.

## Credits

Design and code by [Moiz Ali](https://github.com/moizali-devs), built with Claude Code.

- [Three.js](https://threejs.org), MIT
- [Jost](https://github.com/indestructible-type/Jost) by The Jost Project Authors, SIL Open Font License 1.1, through [Fontsource](https://fontsource.org)
- The solver follows Matt Jacobs and Flavien Léger, "A fast approach to optimal transport: the back-and-forth method", 2020
- The light maps, textures, glass and shaders were made for this project. There are no downloaded models or images

The page mentions [yt-dlp](https://github.com/yt-dlp/yt-dlp) because it is the demo codebase for DevLens. None of its code is used here.

## Licence

The code is [MIT](LICENSE). The Jost font keeps its own licence, the SIL Open Font License 1.1. The licence texts for the font and Three.js are in [`public/licenses`](public/licenses) and ship with the build.
