/* Where little cars can drive: every tile that lies like a ramp, and the way down from it, tile by tile.
   Nothing here knows any build by name, so a track somebody made up works just as well as a ready one.
   Only sums, no drawing. It borrows what toys/ground.js knows about flat shapes. */
window.toyRoads = ({ slice, hull, distance, touches, THICK }) => {
  const SLOPE = { steep: .73, level: .985 };                       // how upright the normal of a tile is at least to drive on it, and to call it level
  const SPEED = { start: .8, cruise: 1.7, climb: 1.4, least: .8, most: 3.8, pull: 5, fall: 9 };
  const STEP = .25, DROP = 2.4, ROLL = 3.4, SHORT = .8;            // the highest bump it drives over, the deepest fall it dares, how far it rolls on over the floor, the least height worth a ride
  const NOSE = .52, LOOK = 1, SIDE = 1.3, BUMPER = .12;            // from its middle to a wall when it stops, how far it looks ahead for a bend, and how far to the side
  const BODY = [.25, .75], TICK = 1 / 30, LONGEST = 40 / TICK;     // between these heights a car hits things; a ride is worked out as pictures, 30 for every second
  const unit = ([x, z]) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1];

  /* A tile as something to drive on: its outline on the floor and how it leans. Null when it is too steep. */
  function deck(shape) {
    const n = [0, 0, 0], middle = [0, 1, 2].map(k => shape.reduce((s, v) => s + v[k], 0) / shape.length);
    shape.forEach((a, i) => { const b = shape[(i + 1) % shape.length]; for (let k = 0; k < 3; k++) { const p = (k + 1) % 3, q = (k + 2) % 3; n[k] += (a[p] - b[p]) * (a[q] + b[q]); } });
    const long = Math.hypot(...n) * (n[1] < 0 ? -1 : 1), up = n.map(v => v / long);
    if (!(up[1] >= SLOPE.steep)) return null;
    return {
      shape, up, line: hull(shape.map(v => [v[0], v[2]])), slopes: up[1] < SLOPE.level, down: unit([up[0], up[2]]),
      height: (x, z) => middle[1] - ((x - middle[0]) * up[0] + (z - middle[2]) * up[2]) / up[1] + THICK / up[1]
    };
  }

  class Roads {
    #solids; #decks;
    constructor(shapes) {
      this.#solids = shapes.map(shape => { const span = k => { const v = shape.map(p => p[k]); return [Math.min(...v), Math.max(...v)]; }; return { shape, x: span(0), y: span(1), z: span(2) }; });
      this.#decks = shapes.map(deck).filter(Boolean);
      this.list = this.#find();
    }
    /* What is under a place: the highest tile that is not above most, or the floor of the room. */
    #under(x, z, most) {
      let best = { y: 0, up: [0, 1, 0], deck: null };
      for (const d of this.#decks) if (touches(x, z, d, .1)) { const y = d.height(x, z); if (y <= most && y > best.y) best = { y, up: d.up, deck: d }; }
      return best;
    }
    /* Would a car at this height bump into something here? */
    #solid(x, z, y) {
      const [low, high] = BODY.map(h => y + h);
      return this.#solids.some(s => {
        if (s.y[0] > high || s.y[1] < low || x < s.x[0] - BUMPER || x > s.x[1] + BUMPER || z < s.z[0] - BUMPER || z > s.z[1] + BUMPER) return false;
        const part = slice(s.shape, low, high); return part.length > 0 && distance(x, z, { line: hull(part.map(v => [v[0], v[2]])) }) < BUMPER;
      });
    }
    /* The same, on the way to a place this far ahead, along whatever the road does there. */
    #blocked([x, y, z], way, far) {
      for (let d = Math.min(.2, far); ; d = Math.min(far, d + .2)) {
        const a = x + way[0] * d, b = z + way[1] * d, s = this.#under(a, b, y + STEP + .6 * d);
        if (this.#solid(a, b, s.y > y - .15 - .9 * d ? s.y : y)) return true;
        if (d >= far) return false;
      }
    }
    /* Does the road go on this way, level or down a ramp? */
    #open([x, y, z], way, far) { return this.#under(x + way[0] * far, z + way[1] * far, y + STEP).y > y - .1 - .9 * far && !this.#blocked([x, y, z], way, far); }
    /* A bend: straight on it ends, but to one side it goes on. */
    #bend(p, way) {
      if (this.#open(p, way, LOOK)) return null;
      const sides = [[-way[1], way[0]], [way[1], -way[0]]].filter(w => this.#open(p, w, SIDE)); if (!sides.length) return null;
      /* Rather downhill, if there is a choice. */
      const low = w => this.#under(p[0] + w[0] * SIDE, p[2] + w[1] * SIDE, p[1] + STEP).y;
      return sides.sort((a, b) => low(a) - low(b))[0];
    }
    /* Is this place on a ramp? */
    slopes(x, z, y) { const s = this.#under(x, z, y + .4); return !!s.deck?.slopes && y - s.y < .5; }

    /* One ride from a place on a ramp, for as long as the road goes on. way is the direction it looks in; without one it goes downhill.
       frames: where the car is, 30 times a second. falls: did it drop off somewhere? end: 'floor' when it rolled out, or what stopped it. */
    drive({ at: [x, z], y, way = null, speed = SPEED.start }) {
      const frames = [], seen = new Set(); let v = speed, fall = 0, air = false, landed = false, falls = false, rolled = 0, end = 'long';
      while (frames.length < LONGEST) {
        if (air) {
          fall += SPEED.fall * TICK; const was = y; y -= fall * TICK;
          if (!this.#blocked([x, y, z], way, NOSE)) { x += way[0] * v * TICK; z += way[1] * v * TICK; }
          const s = this.#under(x, z, was + .02); landed = y <= s.y;
          if (landed) { y = s.y; air = false; v = Math.max(SPEED.least, v * .7); }
          frames.push({ at: [x, z], y, way, up: landed ? s.up : [way[0] * .35, 1, way[1] * .35], air: !landed, lands: landed, go: v * TICK }); continue;
        }
        const s = this.#under(x, z, y + STEP), level = !s.deck?.slopes; if (s.deck) seen.add(s.deck);
        way ??= level ? [0, 1] : s.deck.down;
        if (level) {
          v += (SPEED.cruise - v) * 1.2 * TICK;
          const bend = this.#bend([x, y, z], way); if (bend) way = bend;
          rolled = s.y < STEP ? rolled + v * TICK : 0; if (rolled > ROLL) { end = 'floor'; break; }
        } else {
          const down = dot(way, s.deck.down), steep = Math.hypot(s.up[0], s.up[2]) / s.up[1]; rolled = 0;
          /* It fell onto a ramp that goes the other way: it turns around. If it drove onto one, its motor takes it up. */
          if (landed && down < 0) { way = s.deck.down; v = SPEED.least; }
          else if (down > -.3) { way = unit([way[0] + s.deck.down[0] * .12, way[1] + s.deck.down[1] * .12]); v += SPEED.pull * steep * down * TICK; }
          else v += (SPEED.climb - v) * 2 * TICK;
        }
        landed = false; v = Math.min(SPEED.most, Math.max(SPEED.least, v));
        if (this.#blocked([x, y, z], way, NOSE)) { end = 'wall'; break; }
        const next = [x + way[0] * v * TICK, z + way[1] * v * TICK], ahead = this.#under(...next, y + STEP);
        if (y - ahead.y > DROP) { end = 'edge'; break; }
        [x, z] = next;
        if (y - ahead.y > STEP) { air = falls = true; fall = 0; } else y = ahead.y;
        frames.push({ at: [x, z], y, way, up: ahead.deck && !air ? ahead.up : [0, 1, 0], air, lands: false, go: v * TICK });
      }
      return { frames, falls, end, seen };
    }

    /* Every ramp with nothing above it that leads to it, from the highest down. */
    #find() {
      const found = [];
      for (const d of this.#decks) {
        if (!d.slopes) continue;
        const top = Math.max(...d.shape.map(v => v[1])), edge = d.shape.filter(v => v[1] > top - .08); if (edge.length !== 2) continue;
        const [a, b] = edge; if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 1.6) continue;
        const at = [0, 2].map((k, i) => (a[k] + b[k]) / 2 + d.down[i] * .5), y = d.height(...at); if (this.#under(...at, y + .3).deck !== d || this.#solid(...at, y)) continue;
        const ride = this.drive({ at, y, way: d.down }), last = ride.frames.at(-1); if (!last || y - last.y < SHORT) continue;
        found.push({ at, y, way: d.down, deck: d, ...ride });
      }
      /* A ramp that another road already comes along is a part of that one. */
      const roads = [];
      for (const r of found.sort((a, b) => b.y - a.y)) if (!roads.some(o => o.seen.has(r.deck))) roads.push(r);
      return roads;
    }
  }
  return { create: shapes => new Roads(shapes) };
};
