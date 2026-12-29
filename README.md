# Magnet tile builder

A touch game for building with see-through magnetic tiles, in 3D and flat. The tiles and the stone floor are cut from photos of a real set.

## Run it

```
python3 -m http.server 8000
```

Then open http://localhost:8000. There is nothing to build. The page loads Three.js and its font from the internet.

## Files

- `index.html`: the whole game (page, styles, tile shapes, builds, snapping, 3D scene)
- `ui/`: the title, magnet icon and castle artwork for wide and narrow screens
- `tiles/`: one picture per shape and color, the floor and the grass. `all.js` holds copies of the same pictures, used when the browser will not hand the files to WebGL
- `builds/shapes.js`: words for building with tiles (walls, rooms, roofs, folding screens), shared by the 3D builds
- `builds/booklet.js`: the 41 models from the booklet that comes with the real set. The 3D ones have extra tiles at the back, so they stand by themselves and survive a gentle push with Physics on
- `builds/dreidel.js`: the dreidel: its tiles, and how it spins and falls
- `builds/videos.js`: 16 ready 3D builds copied from building videos, such as the Christmas tree and the car garage, and six big ones of our own: the Royal Castle, the Race Mountain, the Pirate Ship, the Rocket Launch, the Steam Train and the Dinosaur Family
- `thumbs/`: pictures of the ready 3D builds
- `render/sunny.js`: contact shadows, haze, glow and film colors
- `render/sky.js`: the sky that lights the scene
- `render/handles.js`: the arrows and rings that move and turn a floating tile
- `render/trees.js`: the trees and bushes around the floor
- `toys/models.js`: how the 83 little toys look, all made from round shapes. 13 of them are cars, with wheels that turn
- `toys/ground.js`: maps of where there is room to walk on every storey, and to jump between them
- `toys/roads.js`: finds the ramps of any build, and works out how a car drives down them
- `toys/troupe.js`: what the animals and cars do and say
- `physics/magnets.js`: how a build falls, folds and comes apart

Saved builds are kept in the browser, not in this folder.

## Building a ready build

Under Build ideas, choose All, 3D, Flat or Saved. Open a build to see how many magnets it uses, by shape and color. Magnets never run out: the 3D and flat builders have no limits and no counts.

"Build it" shows a build tile by tile, to play on the screen or to follow with real magnets. It goes from the ground up: always the lowest tile that stands on the floor or joins what is already built. One shape glows at a time. Tap its tile, drag it there, tap the shape or press Next to place it. Back takes the last tile off, and Skip goes straight to the finished build. Both ways of finishing end with a party.

## The dreidel

When the last tile is placed, the dreidel spins on its point, wobbles and falls on a random side. Its color says what happens in the game: blue nothing, red you win everything, green you win half, yellow put one in. Tap it to spin it again.

## Changing a build

"Add or remove tiles" opens a copy of a build in the 3D or flat builder. It is on the page of every build, and also at the end of "Build it". Step back undoes one change at a time: a tile that was added, removed, turned, folded or painted, the unicorn, or Clear all. The last step brings back what was on the floor before the build was opened.

## Toys

The Toys button on every 3D screen lets 20 of the 83 little animals and other toys out, a different group each time. The + button beside it adds ten more, up to 100 (once all kinds are out, their twins come), and the − button sends the last ones home. They start on every level of the build: on the floor, inside, on each storey and on the roof. They walk, hop, chat, go in and out wherever there is an opening wide enough, and jump from one storey to another where nothing is in the way. They never walk or jump through a tile. When tiles move, are added or taken away, the map of every storey is made again a few times a second, so a wall that is pulled off becomes a door, and a toy that loses its floor falls.

Tap a toy to make it jump and talk. Drag it and it is held just like the unicorn: by the point you touch, at the distance it had, and it bumps into tiles, the floor and other toys. With Physics on it can push tiles over; with Physics off the tiles stand like rocks. For that the toys borrow a physics world of their own while one is in the hand or falling. Let go slowly and it lands on its feet, let go in a swing and it flies on. A toy that is hit, or that falls, tumbles and gets up again. Toys that walk do not push tiles. They only live on the screen: they are not saved with a build, and Step back moves tiles, not toys.

## Race cars

Where a build has a ramp that is not too steep (up to about 43 degrees), 8 of the first 20 toys are cars, and they race: on the Rainbow Race Wall, the Race Mountain, the Triple Race Track, the slides, and on any ramp somebody builds. A car jumps to the highest point of the road, waits until the one before it is on its way, and drives down. It takes bends by itself, drops over a gap to the next ramp, turns around when that one goes the other way, and brakes behind whoever is in front. Where there is no way out at the bottom it backs up again and lets the next one have a turn. Other toys may cross a road, but they do not stop on it.

Tap a car in a race to make it faster. Put any car down on a ramp and it drives off from there. When tiles move, the road is worked out again: a car keeps going wherever the road still goes, and falls where it ends.

A ride is worked out as a whole before it starts, without the physics engine, so it costs next to nothing while it runs.

## Physics

In the 3D builder, the second tile on an edge can lean any way. More tiles can join that edge only at right angles, so they never fan out. A yellow dot is a free edge; a small white dot has room for one more tile.

The Physics button on every 3D screen lets go of the build. Joined edges hold like magnets: they swing like a hinge, and let go when pulled too hard. Free edges that come close pull at each other and click together. Drag a tile to pull it off or to join it to another, tap one to knock it. A loose tile floats where it is let go, with arrows to move it and rings to turn it. They point along the room (Global) or along the tile (Local); tap the floor to drop it. Step back undoes one move at a time. Press Physics again to turn it off: whatever is still in the air falls first, then everything stays where it is. In the 3D builder that becomes the build, and Step back can still go back; on the other screens the build is whole again once you go to another step or screen. The physics engine (about 1.2 MB) is only downloaded the first time the button is pressed.

To stay smooth on phones, a tile that lies still falls asleep: it costs nothing until something that moves comes near, a joint of it is pulled, or a magnet lets go. A device that still cannot keep up works out the magnets in fewer passes.

## Credits

- `render/sunny.js` comes from [Tanks of Empires](https://github.com/urikatzz/TanksOfEmpiresWebOnline) (MIT)
- The sky and grass come from [Poly Haven](https://polyhaven.com) (CC0)
- [Three.js](https://threejs.org) (MIT), loaded from jsDelivr
- [Rapier](https://rapier.rs) (Apache 2.0), the physics engine, loaded from jsDelivr
