# Will's Birthday Barbershop — 3D Free-Cut Barbershop

A mobile-friendly WebGL haircut game celebrating Will's 30th birthday, with original Blender 4.3-authored assets. Right-click and drag in the game viewport to rotate the chair horizontally and change camera elevation vertically. Scroll the mouse wheel over the viewport to smoothly zoom; Front resets the view. Left-click and drag uses the chosen barber tool. The rotation slider, turn controls, and Front/Top buttons remain available for touch and keyboard users. Individually anchored curls bend under spring dynamics; cut fragments fall and can collect on the cape or floor. Hair lengths respond to clipper guards and a taper lever, and short scalp hair is rendered as follicle strokes. Razor mode automatically zooms in on almost 5,000 individually removable beard hairs.

## Free cut
- Scissors, clippers, dye, comb, razor, undo and before/after inspection. Every tool is available immediately; no levels or required steps.
- Adjust clipper guard and lever manually, including foil skin finishes.
- Finish with a birthday card and screenshot download.

The styling and guard lengths are simplified game simulations; real guard settings vary by model and hair type.

## After the haircut: After Hours
Reveal your cut and step outside. Walk into any pedestrian to challenge them in the original Night Shift rooftop arena. Each opponent has its own appearance and AI archetype. First to win two rounds takes the match. Return to the street, challenge another opponent or rematch; your exact haircut, dye and beard persist.

- Walk on the encounter map with arrow keys; Shift to dash and C to switch camera.
- Arena controls: left/right to move; hold away from the opponent for standing guard, or down alone for crouching low guard (down + away still works). Walking forward gently aligns with the opponent’s depth; sidesteps override the alignment. Forward/back automatically reverse when fighters switch sides. Up/Q and E sidestep in depth. S provides an alternate standing guard (down + S for low guard).
- A launches Will’s original four-part open-hand chain: left slap, right slap, backhand, rising palm. Forward+A drives in, down+A attacks low, and up+A is a rising palm. Repeated A continues the slap chain even while holding forward; a modest footwork assist helps near-range strikes connect. D kicks; down+D sweeps, forward+D turns into a round kick. G grapples, F uses full Focus, Shift dashes. M opens a pauseable move list; touch controls are available.
- Attacks have startup, active and recovery windows, high/mid/low hit levels, guard and crouch reactions, buffered follow-ups, knockback, focus meter, round timer, combo tracking, AI defense and depth-aware hitboxes. The arena uses original characters, moves, art and sounds.

## Run
Open `dist/index.html` in a modern WebGL-capable browser, or deploy the contents of `dist` to a static host. No runtime CDN dependencies.

## Soundtrack
Ten original neo-soul arrangements created using [Cadence Groove Maker](https://woeman.github.io/cadence/), exported as note/velocity/timing patterns in `dist/tracks.js`, and played with an original Web Audio synth mix in `dist/radio.js`. Press play to loop the selected track; use previous or next to switch.

The 3D character's appearance is inspired by the provided photo, not a photorealistic scan. No account, camera or external runtime required.


## Blender asset pipeline
- `assets/wills-barbershop.blend` contains the editable sculpted character, upholstered chair, draped cape, 48 partial-length curl meshes, reference groom, furnished barbershop set, and preview camera/lighting.
- `assets/will-character-chair.glb` is a standard interchange model of the static character, cape and chair, ready for a separately implemented grooming system.
- `assets/build_blender.py` builds the mesh collection using Blender 4.3 and exports `dist/blender-meshes.js` with evaluated vertex and triangle buffers. It is loaded locally before the game, so no external asset server is needed.
- The live grooming and beard are generated using the same scalp surface as the Blender sculpt; the reference groom in the .blend is not part of the shavable game.
- The appearance is a stylized original model inspired by Will's photograph, not a scanned or photorealistic likeness.

To regenerate assets: `blender -b -t 4 --python assets/build_blender.py`. Append `-- --render` to make a still preview.

The street crowd uses original Blender sculpted meshes in `assets/street-people.blend`, rebuilt with `blender -b -t 4 --python assets/build_street_people.py -- --render`. The runtime blends vertex weights over shoulder, elbow, hip and knee joints for seamless garments. Reset haircut restores the original hair, color, and beard from the chair, reveal, or street mode.
