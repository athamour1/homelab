# Server room render

Renders `site/img/render/server-room.jpg` (and `server-room-noai.jpg`) from the plan: the room from the Room
page, the racks and devices from the Racks page, each front from its photo in `site/img/racks`. The live,
interactive version of the same scene is the 3D view tab (`site/room3d-scene.js`).

1. `npm install three@0.170.0` in this folder.
2. `python3 dump_plan.py` writes `plan.json` from `site/index.html`; `python3 dump_plan.py off` writes
   `plan-noai.json`, the plan without the AI setup.
3. `python3 render.py "w=1920&h=1080" out.png`, adding `&plan=plan-noai.json` for the second image. It serves
   the repository over HTTP and renders the scene in headless Chrome with WebGL.

Options in the query string: `cam=x,y,z,tx,ty,tz` (camera and target in metres; the glass wall is at z = 0),
`fov`, `exp` (exposure), `bloom` and `li` (ceiling light intensity).
