# Driftglass

**[See it in your browser](https://landejo.github.io/driftglass-web/)** or **[install the Mac screen saver](https://landejo.github.io/driftglass-web/install.html)**.

Living sea scenes rendered as text, with a clock and an almanac. Six scenes, switchable:

| Key | Scene | What it is |
|---|---|---|
| 1 | `bloom` | Jellyfish adrift in dark water: clear bells with a visible inner bell, canals and gonads, a fringed margin, frilled arms, fine tentacles. The default scene |
| 2 | `shark` | A great white that swims in from the murk, passes, and leaves quiet water behind it; pilot fish at its snout and a shoal that scatters. Every 6 to 10 minutes it comes right up to the glass |
| 3 | `whale` | A humpback and her calf passing slowly underwater: bodies that flex up and down, long drooping flippers, broad flukes, throat pleats |
| 4 | `dolphins` | Dolphins in open sunlit water, drawn in finer text than the other scenes: one glides past close up while others cross, breathe or leap far behind. Every 5 to 7 minutes one or two come close to look at you, corkscrew, or dart by |
| 5 | `surface` | Whale watching from just above the water: swell and chop, a far headland, gulls, and humpbacks that breathe and roll, and now and then dive tail-up, slap a tail or a flipper, or breach |
| 6 | `mantas` | Rays soaring through plankton and light: a mixed group of eagle, leopard, bat, tiger and plain stingrays that lean into wide turns, tails trailing along the way they came; each is one clean disc, boldly marked or plain on the back and pale beneath, the wing beat rolling out to the tips |

Inspired by [ASCII Reef](https://ascii-reef.github.io/) and
[Kurage Dashboard](https://horizonx.so/explore/kurage-dashboard). Driftglass is an original work
and contains no code or artwork from either.

## How it draws

Each scene is painted as smooth shapes into a small off-screen image (the shark is a real 3D mesh).
A WebGL pass then turns every character cell on screen into a glyph: line characters (`| / - \`)
along edges and thin features, density characters elsewhere, coloured from the scene, over a soft glow.
Requires WebGL 2 (Safari 15+ / macOS 12+); without it a plainer fallback runs and only the jellyfish scene is available, since the others use 3D animals.

## Build and install (on the Mac)

Requires Apple's Command Line Tools (`xcode-select --install`).

```bash
./build.sh --install
```

- **Screen saver:** System Settings > Screen Saver > Driftglass. Its **Options** button holds every setting below.
- **Standalone app:** `open ~/Applications/Driftglass.app`. Keys: `1` to `6` scene, `S` next, `C` cycle,
  `T` theme, `A` show or hide the almanac, `+` / `-` clock size, `[` / `]` speed, `O` settings panel (Esc closes it).
  Moving the mouse brings up the controls; Esc, Cmd+Q or any other key quits.
- **No build:** open `web/index.html` in a browser. Same keys, plus `F` for full screen.

**The controls.** In the app or a browser, point at the clock, the almanac or the bottom edge and a bar appears along the
bottom: hide or show the clock and the almanac, the brightness of each, and the brightness of the whole picture. The
clock and the almanac can be dragged at any time, and resized by the handle at any corner (double-click one for
the usual size). The bar goes three seconds after the mouse has left. The screen saver takes no mouse input;
its Options have the same settings, apart from the brightness of the whole picture.

If System Settings or the app was open during `--install`, quit and reopen it to load the new build.

## Settings

| Setting | Values | URL form |
|---|---|---|
| Scene | bloom, shark, whale, dolphins, surface, mantas, cycle, random | `?scene=` |
| Theme | dark (near-black water) or ocean (deep blue water) | `?theme=` |
| Speed | 25 to 200 percent of the original pace; default 60, for a calmer scene | `?speed=` |
| Whale activity | whale-watch scene only: how often the special moments come, from 0 (a breach about every 14 minutes) through 60, the default (about every 8), to 100 (about every 5). Fluke dives come two to three times as often. They come one at a time, with a breath first and a quiet spell after. Waits are in real seconds, unaffected by Speed | `?activity=` |
| Clock | show or hide; size 40 to 250 percent; brightness 20 to 160 percent; position | `?clockon=0` `?clocksize=` `?clockbright=` `?clockpos=` |
| Almanac | show or hide; size 50 to 250 percent; brightness 20 to 160 percent; position | `?infoon=0` `?infosize=` `?infobright=` `?infopos=` |
| Brightness | the whole picture, 20 to 100 percent (app and browser) | `?bright=` |
| Lines | sun, tide (the curve), sea (temperature, swell, wind), moon, year (the year and day number, after the date; off by default) | `?show=sun,tide,sea,moon,year` |
| Place | a ZIP code, or a city and state (or country); the nearest tide station is chosen with it. Or by hand: latitude, longitude, NOAA tide station id. And optionally a USGS river gauge number | `?lat=` `?lon=` `?station=` `?river=` |
| Light | follow the real sun and moon (on by default) | `?world=0` |
| Dim | never, sunset to sunrise, or 10 pm to 6 am; and how far (10 to 100 percent) | `?dim=off|sunset|22-06` `?dimlevel=` |
| Frames | 30 (default) or 60 per second; 60 is smoother and costs about twice as much | `?fps=` |

**Moving the clock and the almanac.** They are separate blocks. In a browser or the app, move the
mouse and drag either one; the place is remembered, and "reset positions" in the settings puts them back (by default the
almanac sits under the clock). The screen saver takes no mouse input, so its Options offer preset places
for each instead: top left, top centre, top right, centre, bottom left, bottom centre, bottom right.
A position in a URL is one of `tl tc tr c bl bc br`, or `x,y` from 0 to 1.

Other URL options: `?every=MIN` (minutes per scene when cycling, default 5), `?rows=N` (rows of text,
default 112; higher is finer), `?hud=0` (no clock or almanac), `?clock=12`, `?credit=0`.
Choices made in a browser or the app are remembered; the screen saver keeps its own in its Options sheet.

## Following the real sky

With **Light** on, the water darkens from sunset to sunrise, light shafts lean with the sun's height
(steep at midday, slanted when it is low, from the east before noon) and weaken as it sinks; after dark
a risen moon gives faint shafts in proportion to how much of it is lit. Above water, the sea and sky dim
with the sun.

**The stars in the whale-watch scene** come out as the sun goes down. They are the real ones: 1,444 stars down to
magnitude 5 from the Yale Bright Star Catalogue, placed where they stand over Carmel Bay looking west, at your clock's
time of night, and setting as the night goes on (checked against PyEphem to within 0.1 degree). The moon and planets are
not drawn. Once in ten to twenty-five minutes of darkness one falls. With **Light** off, it is always a clear evening.

## Almanac

- **Place:** it starts at Carmel River Beach, California, with the Carmel Cove tide station and the Carmel River gauge.
  To see your own, type a ZIP code or a city in the settings and press find. To use another tide station, enter its id by
  hand; find one at tidesandcurrents.noaa.gov (seven digits for most US stations). With all the boxes empty it goes back
  to Carmel River Beach.
- **Tide and day** share one chart, from 8 hours ago to 16 hours ahead. The curve is NOAA's prediction for the
  station, in feet above MLLW, with the height now and the next two turning points; the dashed line is zero, so
  minus tides show. Its scale normally runs from -2 to 7 ft and does not stretch to fit the day, so a big tide
  looks big. The band beneath is night in indigo and day in amber, with golden hour brighter. With the tide
  off, or no station, a plain bar shows today from midnight to midnight.
- **Sun, golden hour and moon** are computed on the device. Checked against PyEphem on 11 dates from
  2026 to 2030: sunrise and sunset within about 2.3 minutes, moonrise and moonset within about 1.7.
  Golden hour is taken as the sun between the horizon and 6 degrees up. The moon's disc is drawn with its true
  lit shape (mirrored south of the equator); beside it, whichever comes next of rise and set, and of new and full.
- **River** (optional) appears when a USGS gauge number is set: a month of daily flow on a square-root scale,
  then the latest flow in cubic feet per second and the gauge height in feet. Gauge height is measured from the
  gauge's own zero; it is not the depth of the water. A gauge that has been dry all month says so. The
  Carmel River near Carmel is 11143250. Find others at waterdata.usgs.gov. Readings are provisional.
- **Sea:** water temperature measured at the NOAA station when it has a sensor (otherwise a modelled sea
  surface temperature), and modelled swell and wind for the latitude and longitude from Open-Meteo.
  Units are Fahrenheit, feet, seconds and knots.
- **More about the tide, the moon and the river:** in the app or a browser, click any of the three in the almanac. The
  tide's pop-up has 2, 7 or 30 days of curve to read with the mouse, the next highs and lows, what the station measures now
  where it has a sensor, and the month's lowest daylight tides, for tidepooling. The moon's pop-up has
  its face drawn in text with the real seas in place, its distance, the times and bearings of its rise, highest point
  and set, the next four phases and the coming four weeks. The river's has 7 days, 30 days or 12 months of flow against
  what is typical for the date, and how today ranks over the gauge's whole record. Esc, the x or a click outside closes it.
- Times are shown in the computer's time zone.

## What goes over the network

Nothing is loaded from the network to run the page. Only the tide, sea and river lines fetch data, and only
while they are switched on:

| To | What is sent | How often |
|---|---|---|
| `api.tidesandcurrents.noaa.gov` | the tide station id | tide once a day; water temperature every 30 minutes; a month of tides, the measured level and the station's name when its pop-up is opened |
| `geocoding-api.open-meteo.com`, and `api.zippopotam.us` for ZIP codes the first does not know | what you type in the place box | only when you press find |
| `api.tidesandcurrents.noaa.gov` | nothing about you: the list of tide stations, to pick the nearest on this computer | only when you press find |
| `marine-api.open-meteo.com`, `api.open-meteo.com` | latitude and longitude rounded to 0.01 degree (about 1 km) | every 30 minutes |
| `api.waterdata.usgs.gov` | the river gauge number, if one is set | daily flow twice a day; latest reading every 30 minutes; a year of history when its pop-up is opened |

Until you enter a place of your own, those requests are about Carmel River Beach, and they start the first time it runs.
Every service also sees your internet address, as any website does. For no requests at all, enter your own place with no
river gauge and turn the tide and sea lines off.

## Sharing it

- **Send the source, not a built copy.** The build is only ad-hoc signed, so a `.saver` or `.app` sent to
  someone else is blocked by macOS and they would have to override its protection to run it. Building
  from source avoids that. `bash make-friends-zip.sh` makes a zip to send, holding only what is needed. In it,
  `START-HERE.html` walks them through installing, and this does the work:

  ```bash
  bash install.sh
  ```

  It gets Apple's Command Line Tools if they are missing (from Apple, by Apple's installer), builds, and installs into
  their own user folder. `bash install.sh --uninstall` takes it off again. Nobody should disable Gatekeeper for this.
- **Signing properly** needs a paid Apple Developer ID plus notarization; only worth it for wider distribution.
- **It is not a lock.** Use the screen saver with "require password" for that. The standalone app quits on
  any key and keeps the display awake while it runs.
- **Tell them what it contacts** (the table above), and that it shows Carmel River Beach until they enter their own place.

## Adding a scene

A scene is an object with `init()`, `draw(ctx, dt, t)`, `stat()`, background colours `top()`/`bot()`,
a `rays` amount, and optionally `gl3d(dt, t)` for 3D geometry. For another 3D swimmer, give
`swimScene()` in `web/parts/4-swimmers.js` a body profile and fin outlines, as the shark, whale and rays do
(the dolphins have their own: see `podStep()`; a scene can also ask for finer text with `rows`). Add it to `SCENES` and `ORDER` in
`web/parts/5-main.js`, then run `web/assemble.sh`.

## Files

- `web/index.html`: the assembled single file the wrappers bundle
- `web/parts/`: its sources (renderer, creatures, scenes, 3D swimmers, almanac, main loop)
- `mac/DriftglassView.m`: screen saver (WKWebView in a ScreenSaverView, with an Options sheet)
- `mac/App.m`: full-screen app, one window per display
- `build.sh`: compiles and ad-hoc signs both
