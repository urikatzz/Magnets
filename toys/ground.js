/* Where little toys can walk: a map of the floor made from the tiles that stand on it.
   Only sums, no drawing. Points are [x, z] on the floor; a tile is { shape: [corners in the room], ... }. */
window.toyGround = (() => {
  const TOY = .46, STEP = .2, HEAD = 1.15;          // how much room a toy needs around its middle, what it steps over, where its head ends
  const THICK = .07, CELL = .22, BORDER = 3.2;      // half a tile, size of one square of the map, floor around the build that is used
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
  const crosses = (p, q, a, b) => { const s = (o, u, v) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]); return s(p, q, a) * s(p, q, b) < 0 && s(a, b, p) * s(a, b, q) < 0; };

  class Ground {
    /* shapes: every tile as its corners in the room; a tile with a notch comes as its separate parts. posts: round things, such as the unicorn. */
    constructor(shapes, posts = []) {
      this.walls = []; this.floors = [];
      for (const s of shapes) {
        const part = slice(s, STEP, HEAD), top = Math.max(...s.map(v => v[1]));
        if (part.length) this.walls.push({ line: hull(part.map(v => [v[0], v[2]])) });
        else if (top < STEP) this.floors.push({ line: hull(s.map(v => [v[0], v[2]])), top: top + THICK });
      }
      for (const p of posts) this.walls.push({ at: p.at, round: p.round });
      const xs = shapes.flatMap(s => s.map(v => v[0])).concat(posts.flatMap(p => [p.at[0] - p.round, p.at[0] + p.round])), zs = shapes.flatMap(s => s.map(v => v[2])).concat(posts.flatMap(p => [p.at[1] - p.round, p.at[1] + p.round]));
      const span = v => v.length ? [Math.min(...v), Math.max(...v)] : [-1, 1];
      this.build = [span(xs), span(zs)];
      this.from = this.build.map(s => s[0] - BORDER);
      this.wide = Math.ceil((this.build[0][1] - this.build[0][0] + 2 * BORDER) / CELL); this.deep = Math.ceil((this.build[1][1] - this.build[1][0] + 2 * BORDER) / CELL);
      this.#draw(); this.#join();
    }
    #at = i => [this.from[0] + (i % this.wide + .5) * CELL, this.from[1] + (Math.floor(i / this.wide) + .5) * CELL];
    #cell(x, z) { const c = Math.floor((x - this.from[0]) / CELL), r = Math.floor((z - this.from[1]) / CELL); return c < 0 || r < 0 || c >= this.wide || r >= this.deep ? -1 : r * this.wide + c; }
    /* Mark every square that is too close to a wall. */
    #draw() {
      this.taken = new Uint8Array(this.wide * this.deep);
      for (const w of this.walls) {
        const line = w.line ?? [[w.at[0] - w.round, w.at[1] - w.round], [w.at[0] + w.round, w.at[1] + w.round]], reach = TOY + THICK;
        const range = k => [Math.min(...line.map(v => v[k])) - reach, Math.max(...line.map(v => v[k])) + reach].map((v, i) => Math.max(0, Math.min((k ? this.deep : this.wide) - 1, Math.floor((v - this.from[k]) / CELL))));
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
    clear(x, z, spare = 0) { return this.#cell(x, z) >= 0 && this.walls.every(w => distance(x, z, w) >= TOY + THICK - .1 + spare); }
    /* The closest place with room, or null. */
    nearest(x, z) {
      let best = null, least = 1e9;
      for (const i of this.open) { const [a, b] = this.#at(i), d = Math.hypot(a - x, b - z); if (d < least) { least = d; best = [a, b]; } }
      return best;
    }
    roomOf(x, z) { const i = this.#cell(x, z); if (i >= 0 && this.room[i]) return this.room[i]; const p = this.nearest(x, z); return p ? this.room[this.#cell(...p)] : 0; }
    /* Inside a build: walls in most directions, even if a door is open. */
    indoors(x, z) {
      let hit = 0; const ways = 16;
      for (let k = 0; k < ways; k++) {
        const a = (k + .37) / ways * 2 * Math.PI, end = [x + Math.cos(a) * 60, z + Math.sin(a) * 60];
        if (this.walls.some(w => w.line && w.line.some((p, i) => crosses([x, z], end, p, w.line[(i + 1) % w.line.length])))) hit++;
      }
      return hit >= ways * .7;
    }
    /* How high the floor is: a little higher on a tile that lies flat. */
    height(x, z) { let y = 0; for (const f of this.floors) if (f.top > y && within(x, z, f.line)) y = f.top; return y; }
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
    straight(a, b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .12); for (let k = 0; k <= n; k++) if (!this.clear(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, .06)) return false; return true; }
  }
  return { create: (shapes, posts) => new Ground(shapes, posts), TOY };
})();
