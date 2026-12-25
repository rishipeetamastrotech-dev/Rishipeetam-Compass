# Rishipeetam Vastu Compass (Android)

A WebView app built with the Android SDK tools only. Package `com.rishipeetam.compass`, separate from the Rishipeetam Vastu app.

- `app/assets/core.js` — all arithmetic: padas, zones, sun, phone attitude, trust, plots. No screen code.
- `app/assets/data.js` — made by `node tools/make-data.js` from the Rishipeetam Vastu app (32 padas, 16 zones, room rules). Do not edit by hand; English wording is in the tool.
- `app/assets/dial.js` — draws the dial (4 kinds, 3 themes); used by the 3D rings, map, plan and report. `scene.js` — the 3D instrument (three.js).
- `app/assets/app.js` — compass, measuring, sun check, readings, report, settings. `ar.js` — camera. `survey.js` — map and plan. `ui.js` — language, storage, sheets, pictures.
- `app/assets/config.js` — contact details and **map sources**. The satellite pictures come from Esri without an account; get an account or key of your own before a public release.
- `MainActivity.java` — sensors (the page fetches `Android.sensor()` each frame), the earth's field, camera, gallery, print.
- `keys/` — signing key, the only copy. Back it up; never share it.

`bash tools/build.sh` makes the signed APK in `dist/`. Raise versionCode and versionName in `app/AndroidManifest.xml` first.
"What can I build here" on the map: `build.js` is the arithmetic, `rooms.js` finds the floor plans (checked by `tools/plantest.mjs`), `house.js` the screens, `laws.js` the building rules place by place; where each rule comes from and when to look again is in `docs/laws.md`. A place without a rule shows a general estimate and says so.
`node tools/testall.mjs <folder>` runs every test (about 45 seconds) and leaves screenshots. `node tools/icon.mjs` redraws the icon.

Texts are written in place as `tt('తెలుగు','English')`. Hindi, Kannada and Tamil come from the table in `app/assets/langs.js`, one line per English phrase; `node tools/calctest.mjs` fails if a phrase has no line there.

## Website
`node tools/web.mjs` puts the same pages together in `website/`, ready for any https host; `node tools/webtest.mjs <folder>` tests it. `web/web.js` stands in for `MainActivity.java`; true north comes from NOAA's World Magnetic Model (`tools/WMM2025.COF`, good until the end of 2029, checked against `tools/wmm-test.txt`). Edit `app/assets` or `web`, never `website`.

## On another computer
The tests need Node.js and Microsoft Edge. Building the APK also needs JDK 21, the Android SDK (platform 36, build-tools 36.0.0; set `JAVA_HOME` and `ANDROID_HOME`) and the owner's `keys/` folder, which is not in this repository. Without it `build.sh` makes a new key, and phones refuse that APK as an update.
