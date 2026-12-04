# Interactive plan

The original plan page, unchanged: plain HTML, CSS and JavaScript with no build step.

## Open it

```
python3 -m http.server 8000
```

Run that in this folder, then open <http://localhost:8000>. Opening `index.html` straight from disk works too. It loads the Ubuntu font from Google Fonts; without internet it falls back to a system font.

## What you can do in it

- Switch the **AI setup** on or off at the top right. Every page, total and diagram follows.
- Edit quantities and prices on the **Bill of materials**; totals update and the table copies as CSV.
- Drag boxes in any diagram; the lines re-route around the others.
- Click a device on the **Rack** page for its details, and switch between **Diagram** and **Photos**. Photos shows every rack to scale with real front photos (sources in `img/racks/CREDITS.md`).
- Change the inputs of the calculators on the **Power** page.
- Filter and sort the **Projects** page.
- Present the plan from the **Pitch** tab: 21 slides with speaker notes, then an appendix with one slide per cluster or machine group and every side quest on its own slide, climbing to the crazy ideas from the Projects page, all built from the same data. Arrow keys or a swipe move, F goes full screen, G shows all slides, N the notes.

Your edits are saved in your browser only (localStorage), never in this folder.

## Files

| File | What |
| --- | --- |
| `index.html` | The page and the Overview tab |
| `styles.css` | All styles, light and dark |
| `gate.js`, `gate-config.js` | The password gate for the GitHub Pages copy; `gate-config.js` here is empty, so locally there is no password |
| `room3d-dash.js` | The TV wall's SIEM, production cluster and CCTV boards, the two aisle monitors and the energy monitor in the 3D view; the globe's land dots come from Natural Earth (public domain) |
| `models/`, `audio/` | The 3D view's glTF models and the speakers' music, with `models/CREDITS.txt` |
| `engine.js` | Shared helpers, the AI switch and the diagram engine (routing that avoids crossings) |
| `data.js` | Bill of materials items and rack devices |
| `img/racks/` | Front photos for the Photos view on the Rack page, with `CREDITS.md` |
| `bom.js`, `rack.js`, `net.js`, `ipam.js`, `power.js`, `room.js`, `specs.js`, `k8s.js`, `tls.js`, `siem.js`, `retro.js`, `sidequests.js`, `projects.js`, `pitch.js` | One file per tab |

After changing anything here, run `python3 tools/export_plan.py` from the repo root to refresh `docs/plan/` and `docs/img/`.
