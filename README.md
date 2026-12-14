# Orange

[Play Orange](https://orange.gzowo.fun/) · [First version](https://orange.gzowo.fun/v1/)

A tactile browser toy with three varieties of orange, an oak tray and recorded sounds. Drag across the rind to pull up an irregular strip. Keep holding to see strands of pith stretch between the peel and the fruit. The controls and in-game help are in Polish.

## Play

- Click the variety name to try Valencia, Navel or Moro. Click the bowl or press **A** to bring another orange to the tray. Up to three fruit can be on the tray at once.
- Drag on the tray, right-drag or use the arrow keys to roll the selected fruit. In **Tocz**, hold it still to lift it, then drag and release to throw it. **Space** tosses it into the air.
- Peel off the sticker and leaf, tear away the rind and roll the fruit to reach the underside. On a peeled orange, drag a segment to separate it. Hold a segment for a moment before pulling to pick off a single white strand.
- Use **1–6** to peel, roll, squeeze, cut, mist or eat. Draw a stroke across the fruit with **Przetnij** to split it. The cut is equatorial. The stroke affects how the halves separate. Each half can be peeled in turn.
- Pinch, scroll or use **+** and **−** to zoom. **0** restores the starting distance. **Q** shows the full tray or returns to the close-up.
- **Z** undoes an action, **C** clears scraps and juice, **R** resets the scene and **H** hides the controls. **M** toggles sound. The options menu includes three lighting setups, garden ambience and gesture instructions.

## Run locally

Serve the repository root over HTTP with a static server, for example `python3 -m http.server 8777 --bind 127.0.0.1`, then open [localhost:8777](http://localhost:8777/). Use a browser with WebGL 2 and WebAssembly. There is no build step. The game loads its modules, textures and recordings from the same origin. Audio starts after the first interaction.

## How it works

The fruit uses procedurally shaped segments, a continuous rind mesh with a dynamic tear boundary and a separate network of branching fibers. A worker prepares the geometry for the two cut faces. Rapier simulates rolling, gravity, contacts and loose pieces. The collision shapes update as material comes off the fruit. The game draws at reduced resolution during movement and returns to a detailed still frame when at rest.

## Credits

The sound clips were cut, mixed and levelled from CC0 field recordings on Freesound.

- [Peel and crush the orange](https://freesound.org/people/SleepyCatSound/sounds/525199/) by SleepyCatSound
- [Cutting Lemon Or Orange](https://freesound.org/people/IENBA/sounds/703058/) by IENBA
- [Spray mist](https://freesound.org/people/Abir19/sounds/629511/) by Abir19
- [Hard Bowls ball rolling on wooden table](https://freesound.org/people/Rinaldobowles56/sounds/708103/) by Rinaldobowles56
- [Banana Dropping Impacts](https://freesound.org/people/dbstein/sounds/700852/) by dbstein
- [Blackbird in summer](https://freesound.org/people/richwise/sounds/578852/) by richwise

The tray uses [White Oak Veneer](https://polyhaven.com/a/white_oak_veneer) by Jenelle van Heerden. The outdoor view and reflections use [Studio Garden](https://polyhaven.com/a/studio_garden) by Sergej Majboroda. Both are CC0 via Poly Haven. The cut surfaces use a public domain photograph, [Orange fruit sliced](https://commons.wikimedia.org/wiki/File:Orange_fruit_sliced.jpg) by Paolo Neo. The pore, grain and juice cell maps were generated for this project.

- [three.js](https://github.com/mrdoob/three.js) r175 · [MIT license](vendor/THREE-LICENSE.txt)
- [Rapier 3D Compat](https://github.com/dimforge/rapier.js) 0.17.3 · [Apache License 2.0](vendor/RAPIER-LICENSE.txt). The loader streams the original WebAssembly binary from a separate file.
