# Magnet tile builder

A touch game for building with see-through magnetic tiles, in 3D and flat. The tiles and the stone floor are cut from photos of a real set.

## Run it

```
python3 -m http.server 8000
```

Then open http://localhost:8000. There is nothing to build. The page loads Three.js and its font from the internet.

## Files

- `index.html`: the whole game (page, styles, tile shapes, builds, snapping, 3D scene)
- `tiles/`: one picture per shape and color, the floor and the grass. `all.js` holds copies of the same pictures, used when the browser will not hand the files to WebGL
- `thumbs/`: pictures of the ready 3D builds
- `render/sunny.js`: contact shadows, haze, glow and film colors
- `render/sky.js`: the sky that lights the scene

Saved builds and tile counts are kept in the browser, not in this folder.

## Credits

- `render/sunny.js` comes from [Tanks of Empires](https://github.com/urikatzz/TanksOfEmpiresWebOnline) (MIT)
- The sky and grass come from [Poly Haven](https://polyhaven.com) (CC0)
- [Three.js](https://threejs.org) (MIT), loaded from jsDelivr
