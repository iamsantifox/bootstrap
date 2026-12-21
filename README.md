# Shotlist

A film-production shot list app: paste a list, get a checklist, framing suggestions, and a walking route.

**On your phone:** open the published Shotlist web app (installable to the home screen). The native iOS project is in `Shotlist/` and still needs Xcode on a Mac.

The phone app is built as a location-day instrument: a first-run brief, a call sheet with a progress ring, **Shoot mode** with a viewfinder, and a walk route you can check off stop by stop. It opens empty until you paste or create a shot list.

The phone web app lives in `web/`. Serve it locally with:

```bash
python3 -m http.server 4173 --bind 127.0.0.1 --directory web
```

## Features

### Shot list
- **Paste & parse** — `☐`, Markdown `[ ]`/`[x]`, bullets, and numbered lists. Categories preserved exactly (e.g. `NORDIS – MAAN TASALTA`).
- **Project brief** — Intro paragraphs saved and shown at the top of the list.
- **Shot metadata** — Auto-detected shot size (WS/MS/CU), camera angle, and location — editable per shot.
- **Variant grouping** — `Medium` / `Close / detail` nest under the parent with their own checkboxes.
- **Progress tracking** — Accurate counts, search, incomplete filter, multi-project switcher.
- **Unmapped shots** — Flagged until you assign a location in Shot Detail.

### Walk route
- **Location clustering** — Töölö landmarks (Töölöntori, Nordis, Mannerheimintie, etc.).
- **Optimized walk order** — Nearest-neighbor routing; drag to reorder stops manually.
- **Time management** — Per-shot estimates, walk time, start time, ETA finish.
- **Map view** — Numbered stops + dashed path (straight-line estimate at ~5 km/h).
- **Apple Maps navigation** — Walking directions per stop.
- **Coverage order** — Wide → medium → close at each location.

### Framing generator
- Camera, lens (manual or auto), frame rate (24–60 fps / 180° shutter), aspect ratio
- Time of day + weather exposure (fps-aware ND/ISO notes)
- Visual framing diagram with correct aspect letterboxing
- DRONE category suggests DJI Mini 4 Pro (override sticks once saved)

### Export
- PDF call sheet with wrapped text, route ETAs, notes, and locations
- Share from Shots or Route tab

## Requirements

- iOS 17.0+
- Xcode 15.0+

## Getting Started

1. Open `Shotlist/Shotlist.xcodeproj` in Xcode.
2. Set your development team in Signing & Capabilities.
3. Build and run (⌘R).

## Usage

1. **Import** → paste a list → Preview → Create (jumps to Shots). The HIFK Töölö sample is optional.
2. **Route** → Set start time → reorder stops if needed → Navigate
3. **Shots** → Check off roots and variants; edit location/size on detail
4. **Gear** — Defaults autosave when changed

## Tests

```bash
xcodebuild test -project Shotlist/Shotlist.xcodeproj -scheme Shotlist \
  -destination 'platform=iOS Simulator,name=iPhone 15'
```

## License

MIT
