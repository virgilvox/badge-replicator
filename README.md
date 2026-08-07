# badge.replicator

Four workspaces over one pipeline. Pull art out of photos, then lay it out on a
badge or a wristband and export a print ready PNG.

Live at <https://virgilvox.github.io/badge-replicator/>.

| Tab | What it does |
|---|---|
| flatten | stack photos of a foil card and reject the glare, producing one clean image |
| extract | pull the art off a photo of a wristband and cut it to a transparent PNG |
| badge | lay artwork out as a badge: size, radius, bleed, one or two clip slots, export |
| band | place extracted pieces on a wristband strip: move, size, turn, repeat, export |
| settings | the api key, the model, saved sizes, what is stored |

Nothing is required in order. Drop a finished file straight into the badge tab,
or use extract on its own and never open a layout tab: the transparent PNGs it
produces download as files.

## Flatten

Load 4 to 8 photos of the same card taken with the light in a different place
each time. Mark the four corners of the card in each frame. Each frame is warped
through a projective transform into the same rectangle, then the stack is
reduced pixel by pixel with a rule that rejects whatever moved. Glare moves,
print does not.

| Method | What it keeps |
|---|---|
| median | the middle value. the safe default |
| percentile | a low percentile, which rejects bright foil harder. 20 to 35 for heavy holo |
| darken | the darkest value. right when glare is always brighter than the print |
| mean | the average. smooth, but glare bleeds in |
| trimmed mean | drops the brightest and darkest tails, averages the rest. quieter than median on large stacks |

An optional pass sends the composite to a Gemini image model to remove residual
sheen. That step redraws the image and alters fine detail, so the composite from
the stack stays the master and the model result is a separate output you compare
against it.

## Extract

For art you only have a photo of: on a wrist, curved, angled, lit badly, or
half hidden by a finger.

Drop the photo, drag a box around one piece of the art, and send it. The model
flattens the curve, rebuilds what a fold or a finger hid where that is
unambiguous, and returns the art alone on a flat magenta plate. The transparency
is cut here, against that plate, so it is exact and you can re-cut it as often
as you like without another call.

Three knockout modes:

| Mode | What it cuts |
|---|---|
| key color | every pixel near the key color, wherever it is. the default, matched to the plate |
| edges | only background touching the frame edge, so a plate colored shape inside the art survives |
| none | keeps whatever alpha came back, for results that already have real transparency |

Pick the key color off the returned image with a click, or let it read the
border. Tolerance and edge softness are sliders, and the result crops to what
is left.

Run it once per piece. Each result lands in the art library, which the band tab
places, the badge tab can take whole, and any of which downloads as a
transparent PNG. `skip the model, cut this photo` runs the same knockout on a
flat photo with no api call at all.

## Badge

Any width and height in inches or millimetres, presets you can extend and save,
corner radius, bleed, safe area guide, a background fill, an optional baked
keyline, and PNG export at 150 to 1200 dpi. One clip slot or two side by side,
with the slot width, height, top inset, radius, and the gap between a pair all
adjustable. Corners and slots are transparent in the export. Guides are preview
only. A holographic film proof tilts the badge under a simulated spectrum, on
screen only.

## Band

A wristband strip: length, thickness, material color, end radius, safe area,
keyline, and export at any resolution.

Art goes on as layers. Place a piece from the library, or drop an image
anywhere on the band and it lands as a layer exactly where you dropped it,
which is how you patch a spot that came out wrong. Every layer moves by drag or
arrow key, sizes by its corner handle or a number, turns, mirrors, fades, and
repeats along the strip with a set gap. Layers stack, so a patch goes over what
it is fixing.

Turning the band material off exports the art alone on transparency, for
printing onto stock that is already the right color.

## Running it

```sh
npm install
npm run dev        # vite on the printed port
npm run typecheck  # vue-tsc over the app, tsc over the vite config
npm run build      # dist
```

Pushing to `main` builds and publishes to GitHub Pages through
`.github/workflows/pages.yml`.

## Layout

| Path | What lives there |
|---|---|
| `src/lib/` | pure functions: geometry, units, homography, stacking, knockout, badge and band painting. No Vue, no stores |
| `src/workers/` | the composite worker, which imports the same `src/lib` code the main thread does |
| `src/services/` | network calls. Only `gemini.ts` |
| `src/stores/` | Pinia setup stores: settings, capture, cleanup, artwork, badge, extract, library, band |
| `src/composables/` | canvas preview loop, holo tilt, file drop, log buffer |
| `src/components/` | one folder per workspace plus `common/` |
| `src/views/` | one work column and one rail per route |
| `src/styles/` | app layout keyed off hack.build tokens, plus the film proof |

Rendering math is deliberately outside Vue. `paintBadge` and `paintBand` draw
the preview and the export from the same code at a different resolution, so
what is on screen is what lands in the file. The stacking pass runs in a worker
when the browser has `OffscreenCanvas`, and falls back to the main thread when
it does not, using the same functions either way. The environment panel in
settings tells you which path is active.

Each route contributes two named components, `default` and `rail`, so a
workspace's controls stay in the route table rather than being teleported
across the tree.

## Theme

The design system is [`@virgilvox/hackbuild-ui`](https://github.com/hackbuild/hackbuild-ui).
Components come from that package, colors and spacing come from its tokens, and
`src/styles/app.css` only adds layout the library does not already carry. The one
exception is the film proof in `src/styles/holo.css`, whose spectrum is simulated
diffraction rather than brand color.

## Stored data

Local storage, under the `br.` prefix:

| Key | Contents |
|---|---|
| `br.gemini.key` | your api key |
| `br.gemini.model`, `br.gemini.size`, `br.gemini.prompt` | model settings |
| `br.extract.prompt`, `br.extract.knockout` | extraction instruction and knockout settings |
| `br.badge.spec`, `br.badge.presets`, `br.badge.proof` | the badge |
| `br.band.spec`, `br.band.proof` | the band |
| `br.stack.options` | rejection method and its parameters |
| `br.unit` | inches or millimetres |

The api key is stored so you do not paste it every session. Anything running on
this origin can read it, so use a key you can rotate, and remove it from the
settings tab when you are done. It is sent only to
`generativelanguage.googleapis.com`.

Photos, extracted art, and the art library are never stored. They live in
memory for the session and go when the tab closes.

## Rules

`CLAUDE.md` is the rules file for this repository. Read it before changing
anything.
