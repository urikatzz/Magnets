/* Where little toys can walk: a map of the floor, and one of every storey of the build: each height where tiles lie level.
   Sloping tiles are for the cars: toys/roads.js finds their way down, and here it is kept free of others.
   Only sums, no drawing. Points are [x, z] on a storey; a tile is a list of its corners in the room. */
window.toyGround = (() => {
  const TOY = .46, STEP = .2, HEAD = 1.15;          // how much room a toy needs around its middle, what it steps over, where its head ends
  const THICK = .07, CELL = .22, BORDER = 3.2;      // half a tile, size of one square of the map, floor around the build that is used
  const LEVEL = .18, FOOT = .22, SEAM = .06;        // how crooked a tile may lie and still be a floor, how far a toy stays from an edge it could fall off, how far tiles of one floor may be apart
  const LEAP = { most: 4.7, over: .5, near: .85, far: 1.75 };   // how high a toy can jump to another storey, how much higher it goes on the way, how far it jumps
  const VAULT = { over: [.6, 1.7, 2.8, 4], near: .9, far: 2.9, tight: .3 };   // the big jump of a car to the start of a road, at any height: how far over it, from how far, and how close to a wall it may land
  const LANE = .8;                                  // nobody stands this close to the middle of a road
  const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  /* The part of a flat shape between two heights. */
  function slice(shape, low, high) {
    const cut = (q, inside, y) => q.flatMap((a, i) => {
      const b = q[(i + 1) % q.length], A = inside(a), B = inside(b), k = (y - a[1]) / (b[1] - a[1]);
      return A === B ? A ? [b] : [] : [[a[0] + (b[0] - a[0]) * k, y, a[2] + (b[2] - a[2]) * k], ...B ? [b] : []];
    });
    return cut(cut(shape, v => v[1] >= low, low), v => v[1] <= high, high);
  }
  /* The outline of some points on the floor. */
  function hull(points) {
    const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = q => { const h = []; for (const v of q) { while (h.length > 1 && turn(h.at(-2), h.at(-1), v) <= 1e-9) h.pop(); h.push(v); } h.pop(); return h; };
    const h = [...half(p), ...half([...p].reverse())];
    return h.length ? h : p.slice(0, 1);
  }
  const toLine = (x, z, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k);
  };
  const within = (x, z, q) => q.length > 2 && q.every((a, i) => { const b = q[(i + 1) % q.length]; return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });
  /* From a point to a wall: 0 inside it. */
  const distance = (x, z, w) => w.round != null ? Math.max(0, Math.hypot(x - w.at[0], z - w.at[1]) - w.round) : within(x, z, w.line) ? 0 : Math.min(...w.line.map((a, i) => toLine(x, z, a, w.line[(i + 1) % w.line.length])));
  /* The same, but only as far as it matters: quick for everything further off. */
  const box = line => [0, 1].map(k => [Math.min(...line.map(v => v[k])), Math.max(...line.map(v => v[k]))]);
  const touches = (x, z, f, by) => { const [[x0, x1], [z0, z1]] = f.box ??= box(f.line); return x > x0 - by && x < x1 + by && z > z0 - by && z < z1 + by && distance(x, z, f) <= by; };
  const crosses = (p, q, a, b) => { const s = (o, u, v) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]); return s(p, q, a) * s(p, q, b) < 0 && s(a, b, p) * s(a, b, q) < 0; };

  let paving;  // toys/roads.js, once it is needed
  const pave = shapes => (paving ??= window.toyRoads({ slice, hull, distance, touches, THICK })).create(shapes);

  /* One height to walk on. The lowest is the floor of the room, which is everywhere; the others are only where their tiles are. */
  class Storey {
    constructor(y, floors, shapes, posts, area) {
      this.y = y; this.floors = floors; this.walls = [];
      for (const s of shapes) { const part = slice(s, y + STEP, y + HEAD); if (part.length) this.walls.push({ line: hull(part.map(v => [v[0], v[2]])) }); }
      for (const p of posts) this.walls.push({ at: p.at, round: p.round });
      this.build = area; const border = this.upper ? 0 : BORDER;
      this.from = area.map(s => s[0] - border);
      this.wide = Math.ceil((area[0][1] - area[0][0] + 2 * border) / CELL); this.deep = Math.ceil((area[1][1] - area[1][0] + 2 * border) / CELL);
      this.#draw(); this.#join();
    }
    /* Cars drive here: others may cross, but nobody stops. */
    reserve(points) {
      if (points.length) this.open = this.open.filter(i => { const [x, z] = this.#at(i); return points.every(p => Math.hypot(p[0] - x, p[1] - z) >= LANE); });
      this.byRoom = null;
    }
    /* Can somebody walk from here to the edge of the map, where nothing is built? */
    outside(x, z) { return !this.upper && this.roomOf(x, z) === this.room[0]; }
    get upper() { return this.y > 0; }
    #at = i => [this.from[0] + (i % this.wide + .5) * CELL, this.from[1] + (Math.floor(i / this.wide) + .5) * CELL];
    #cell(x, z) { const c = Math.floor((x - this.from[0]) / CELL), r = Math.floor((z - this.from[1]) / CELL); return c < 0 || r < 0 || c >= this.wide || r >= this.deep ? -1 : r * this.wide + c; }
    /* Is there something under all of a toy's feet? */
    holds(x, z, foot = FOOT) {
      if (!this.upper) return true;
      const on = (a, b) => this.floors.some(f => touches(a, b, f, SEAM));
      return on(x, z) && (!foot || on(x + foot, z) && on(x - foot, z) && on(x, z + foot) && on(x, z - foot));
    }
    /* Mark every square that is too close to a wall, or to an edge. */
    #draw() {
      this.taken = new Uint8Array(this.wide * this.deep);
      if (this.upper) for (let i = 0; i < this.taken.length; i++) if (!this.holds(...this.#at(i))) this.taken[i] = 1;
      for (const w of this.walls) {
        const line = w.line ?? [[w.at[0] - w.round, w.at[1] - w.round], [w.at[0] + w.round, w.at[1] + w.round]], reach = TOY + THICK;
        const range = k => [Math.min(...line.map(v => v[k])) - reach, Math.max(...line.map(v => v[k])) + reach].map(v => Math.max(0, Math.min((k ? this.deep : this.wide) - 1, Math.floor((v - this.from[k]) / CELL))));
        const [c0, c1] = range(0), [r0, r1] = range(1);
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const i = r * this.wide + c; if (!this.taken[i] && distance(...this.#at(i), w) < reach) this.taken[i] = 1; }
      }
    }
    #next(i) {
      const c = i % this.wide, r = (i - c) / this.wide, out = [];
      for (const [dc, dr] of WAYS) {
        const x = c + dc, y = r + dr; if (x < 0 || y < 0 || x >= this.wide || y >= this.deep) continue;
        /* Not diagonally past a corner. */
        if (this.taken[y * this.wide + x] || dc && dr && (this.taken[r * this.wide + x] || this.taken[y * this.wide + c])) continue;
        out.push(y * this.wide + x);
      }
      return out;
    }
    /* Squares that can be reached from each other get the same number, so a closed room has its own. */
    #join() {
      this.room = new Int32Array(this.taken.length); this.open = []; let n = 0;
      for (let i = 0; i < this.taken.length; i++) {
        if (this.taken[i]) continue; this.open.push(i); if (this.room[i]) continue;
        const todo = [i]; this.room[i] = ++n;
        while (todo.length) for (const j of this.#next(todo.pop())) if (!this.room[j]) { this.room[j] = n; todo.push(j); }
      }
    }
    /* Is there room for a toy right here? */
    clear(x, z, spare = 0) { return this.#cell(x, z) >= 0 && this.holds(x, z, FOOT - .08) && this.walls.every(w => distance(x, z, w) >= TOY + THICK - .1 + spare); }
    /* Is there a wall between two places? */
    between(a, b) { return this.walls.some(w => w.line && w.line.some((p, i) => crosses(a, b, p, w.line[(i + 1) % w.line.length]))); }
    /* The closest place with room, or null. One behind a wall counts as further away. */
    nearest(x, z) {
      let best = null, least = 1e9;
      for (const i of this.open) {
        const p = this.#at(i), d = Math.hypot(p[0] - x, p[1] - z); if (d >= least) continue;
        const far = d + (this.between([x, z], p) ? 2 : 0); if (far < least) { least = far; best = p; }
      }
      return best;
    }
    roomOf(x, z) { const i = this.#cell(x, z); if (i >= 0 && this.room[i]) return this.room[i]; const p = this.nearest(x, z); return p ? this.room[this.#cell(...p)] : 0; }
    /* Inside a build: walls in most directions, even if a door is open. */
    indoors(x, z) {
      let hit = 0; const ways = 16;
      for (let k = 0; k < ways; k++) { const a = (k + .37) / ways * 2 * Math.PI; if (this.between([x, z], [x + Math.cos(a) * 60, z + Math.sin(a) * 60])) hit++; }
      return hit >= ways * .7;
    }
    /* How high the feet are here: on top of the tile. */
    height(x, z) { let y = this.y; for (const f of this.floors) if (f.top > y && touches(x, z, f, SEAM)) y = f.top; return y; }
    /* Any free square, of one room if asked for. */
    any(pick, room = 0) {
      const all = room ? (this.byRoom ??= new Map()).get(room) ?? this.byRoom.set(room, this.open.filter(i => this.room[i] === room)).get(room) : this.open;
      return all.length ? this.#at(all[Math.floor(pick() * all.length)]) : null;
    }
    /* A free place, picked with random numbers from pick(). In one room if asked for, inside or outside if asked for. */
    place(pick, { room = 0, inside = null } = {}) {
      /* Inside is always within the outline of the build; looking only there also finds a tiny room. */
      const [[x0, x1], [z0, z1]] = this.build, near = i => { const [x, z] = this.#at(i); return x > x0 && x < x1 && z > z0 && z < z1; };
      const from = this.open.filter(i => (!room || this.room[i] === room) && (inside !== true || near(i)));
      for (let k = 0; k < 40 && from.length; k++) { const p = this.#at(from[Math.floor(pick() * from.length)]); if (inside === null || this.indoors(...p) === inside) return p; }
      return null;
    }
    /* The way from one place to another around the walls, as a list of points, or null when there is none. */
    route(from, to) {
      const start = this.#cell(...this.#onMap(from)), end = this.#cell(...this.#onMap(to));
      if (start < 0 || end < 0 || this.room[start] !== this.room[end]) return null;
      const came = new Int32Array(this.taken.length).fill(-1), todo = [end]; came[end] = end;
      for (let k = 0; k < todo.length && came[start] < 0; k++) for (const j of this.#next(todo[k])) if (came[j] < 0) { came[j] = todo[k]; todo.push(j); }
      const cells = [start]; while (cells.at(-1) !== end) cells.push(came[cells.at(-1)]);
      /* Straight on wherever nothing is in the way. */
      const points = cells.map(this.#at), out = []; let i = 0;
      while (i < points.length - 1) { let j = points.length - 1; while (j > i + 1 && !this.straight(points[i], points[j])) j--; out.push(points[j]); i = j; }
      return out.length ? out : [points[0]];
    }
    #onMap(p) { const i = this.#cell(...p); return i >= 0 && !this.taken[i] ? p : this.nearest(...p) ?? p; }
    straight(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / .12)); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (!this.clear(x, z, .06)) return false; } return true; }
  }

  class Ground {
    #shapes; #paved; #leaps = new Map(); #missed = new Map();
    /* shapes: every tile as its corners in the room; a tile with a notch comes as its separate parts. posts: round things, such as the unicorn. */
    constructor(shapes, posts = []) {
      this.#shapes = shapes;
      const span = v => v.length ? [Math.min(...v), Math.max(...v)] : [-1, 1], flat = [], area = q => [0, 1].map(k => span(q.flatMap(f => f.line.map(v => v[k]))));
      for (const s of shapes) { const [low, high] = span(s.map(v => v[1])); if (high - low < LEVEL) flat.push({ line: hull(s.map(v => [v[0], v[2]])), low, top: high + THICK }); }
      const xs = shapes.flatMap(s => s.map(v => v[0])).concat(posts.flatMap(p => [p.at[0] - p.round, p.at[0] + p.round])), zs = shapes.flatMap(s => s.map(v => v[2])).concat(posts.flatMap(p => [p.at[1] - p.round, p.at[1] + p.round]));
      /* Tiles that lie level at about the same height are one storey. */
      const storeys = [{ y: 0, floors: flat.filter(f => f.top - THICK < STEP) }];
      for (const f of flat.filter(f => f.top - THICK >= STEP).sort((a, b) => a.low - b.low)) { const last = storeys.at(-1); if (last.y && f.low - last.y < LEVEL) last.floors.push(f); else storeys.push({ y: f.low, floors: [f] }); }
      this.storeys = storeys.map(({ y, floors }) => new Storey(y, floors, shapes, y ? [] : posts, y ? area(floors) : [span(xs), span(zs)])).filter(s => !s.upper || s.open.length);
      this.#paved = pave(shapes); this.roads = this.#paved.list;
      for (const r of this.roads) r.closed = this.#closed(r);
      for (const s of this.storeys) s.reserve(this.roads.flatMap(r => r.frames.filter((f, i) => !f.air && i % 4 === 0 && Math.abs(f.y - s.y) < .5).map(f => f.at)));
    }
    /* Does a ride end where there is no way out? Then the car can only drive back up. */
    #closed({ frames, falls }) { const f = frames.at(-1); if (!f || falls) return false; const s = this.under(...f.at, f.y); return s.upper || !s.outside(...f.at); }
    /* A ride from anywhere on a ramp, see toys/roads.js. */
    drive(from) { const ride = this.#paved.drive(from); ride.closed = this.#closed(ride); return ride; }
    slopes(x, z, y) { return this.#paved.slopes(x, z, y); }
    get floor() { return this.storeys[0]; }
    /* Where somebody at this height comes to stand. */
    under(x, z, y) { return this.storeys.findLast(s => s.y <= y + .35 && s.holds(x, z, 0)) ?? this.floor; }
    /* The same storey as before the tiles moved a little, or null. */
    same(old) { return !old.upper ? this.floor : this.storeys.find(s => s.upper && Math.abs(s.y - old.y) < .35) ?? null; }
    /* What stands between two heights, as walls. */
    #cut(from, to) { return this.#shapes.map(s => slice(s, from, to)).filter(q => q.length).map(q => ({ line: hull(q.map(v => [v[0], v[2]])) })); }
    #between(low, high) {
      const key = low.y + '|' + high.y; if (this.#leaps.has(key)) return this.#leaps.get(key);
      const top = high.y + LEAP.over + HEAD, found = { shaft: this.#cut(low.y + STEP, top), above: this.#cut(high.y + STEP, top) };
      this.#leaps.set(key, found); return found;
    }
    /* A jump from the room somebody is in to another storey: where to start, and where to land. Nothing may be in the way:
       straight up beside the edge, over it, and down, or the other way around. Null when no such place was found. */
    leap(pick, from, at, to, tries = 40) {
      const [low, high] = from.y < to.y ? [from, to] : [to, from]; if (high.y - low.y > LEAP.most) return null;
      const { shaft, above } = this.#between(low, high), room = from.roomOf(...at), hopeless = [low.y, high.y, from === low, room].join('|'), space = TOY + THICK - .08, free = (p, walls) => walls.every(w => distance(...p, w) >= space);
      /* Tried twice without finding a way: there is none, until the tiles move. */
      if (this.#missed.get(hopeless) > 1) return null;
      for (let k = 0; k < tries; k++) {
        const u = high.any(pick, from === high ? room : 0); if (!u) return null;
        const a = pick() * 2 * Math.PI, d = LEAP.near + pick() * (LEAP.far - LEAP.near), l = [u[0] + Math.cos(a) * d, u[1] + Math.sin(a) * d];
        if (!low.clear(...l) || from === low && low.roomOf(...l) !== room || this.under(...l, high.y - .4) !== low || !free(l, shaft)) continue;
        let open = true; for (let i = 1; i <= 8 && open; i++) open = free([l[0] + (u[0] - l[0]) * i / 8, l[1] + (u[1] - l[1]) * i / 8], above);
        if (open) return from === low ? { start: l, end: u } : { start: u, end: l };
      }
      this.#missed.set(hopeless, (this.#missed.get(hopeless) ?? 0) + 1);
      return null;
    }
    /* Where a car can start its big jump to the start of a road: straight up beside it, over whatever stands there, and down.
       Gives the place, and how far over the start it has to go. Null when there is no such place. */
    vault(pick, from, at, road, tries = 40) {
      if (from.y > road.y + .4) return null;
      const high = Math.max(from.y, road.y), room = from.roomOf(...at), [x, z] = road.at, free = (p, list, space = TOY + THICK - .08) => list.every(w => distance(...p, w) >= space);
      for (const over of VAULT.over) {
        const top = high + over + HEAD, key = ['road', from.y, x, z, road.y, room, over].join('|'); if (this.#missed.get(key) > 1) continue;
        if (!this.#leaps.has(key)) this.#leaps.set(key, { shaft: this.#cut(from.y + STEP, top), above: this.#cut(high + over - STEP, top), down: this.#cut(high + .4, top) });
        const { shaft, above, down } = this.#leaps.get(key); if (!free(road.at, down, VAULT.tight)) continue;
        for (let k = 0; k < tries; k++) {
          const a = pick() * 2 * Math.PI, d = VAULT.near + pick() * (VAULT.far - VAULT.near), l = [x + Math.cos(a) * d, z + Math.sin(a) * d];
          if (!from.clear(...l) || from.roomOf(...l) !== room || this.under(...l, high) !== from || !free(l, shaft)) continue;
          let open = true; for (let i = 1; i <= 8 && open; i++) open = free([l[0] + (x - l[0]) * i / 8, l[1] + (z - l[1]) * i / 8], above, i > 6 ? VAULT.tight : undefined);
          if (open) return { from: l, over };
        }
        this.#missed.set(key, (this.#missed.get(key) ?? 0) + 1);
      }
      return null;
    }
  }
  return { create: (shapes, posts) => new Ground(shapes, posts), TOY, OVER: LEAP.over };
})();
