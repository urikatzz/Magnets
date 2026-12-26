/* Physics for a build made of magnetic tiles. Knows nothing about the page or how things are drawn.

   Rapier moves the tiles and handles everything that bumps into something. The magnets are solved here, because
   the game has to know how hard each one is pulled: past its strength a magnet slips, and once the two edges
   are too far apart it lets go. Two magnets sit on every shared edge, so joined tiles swing like a hinge.
   Free edges that come close pull at each other, and click together when they meet.

   A tile comes in as {m, outline, parts, core, heart}:
     m        [P, X, Y], where its corner sits and which way its sides run
     outline  its polygon; the magnets run along these edges
     parts    the same area as convex polygons
     core     the parts, a little smaller, so tiles that share an edge do not collide there
     heart    the parts, smaller again: full thickness here lets tiles lie on each other and still fold up */
window.magnetPhysics = (() => {
  const STEP = 1 / 240, PASSES = 14, GRAVITY = 20;
  const MAGNET = { strength: 25, reach: .22, friction: 1.6 };  // force of one magnet, distance it lets go, hinge drag
  /* Loose tiles only feel each other up close. A tile in the hand reaches further, so it is easy to aim. */
  const PULL = { near: .5, held: 1.1, strength: 24, stiffness: 7, click: .17, again: .4, every: 8 };
  const AIM = { beside: 1, depth: 7, ease: .25 };              // how a held tile finds the right distance from the eye
  const FOLDED = .77;                                          // tiles closer together than about 40 degrees do not join
  const HAND = { strength: 170, carry: 80, stiffness: 5, calm: 4 };  // pulls a tile off, carries it more gently, and stops the swinging
  /* After a click the hand goes soft, so the tile stays put until the finger really moves away from it. */
  const STUCK = { strength: 30, leave: .9 };
  /* A gap that a held tile fits turns the tile and draws it in, while the finger is this close to its middle. */
  const GAP = { beside: .9, strength: 70, joins: .3, moves: .5, corner: .15, seen: 2.6, hand: 30 };
  /* A click soaks up the speed of the tile, and holds extra hard for a moment. */
  const CLICK = { keeps: .25, grip: 3, time: .35 };
  /* While a tile is in the hand, a big build is steadied as if by the other hand: it hardly moves,
     its other magnets hold tighter, and the held tile comes off easier. */
  const STEADY = { most: 14, grip: .35, rest: 4, mass: 1.7 };
  const AIR = { slide: .15, turn: .5 };
  const THIN = .025, THICK = .065, SKIN = .055;                // half the thickness of a tile's core, its heart, and its full size on the floor
  const FLOOR = { half: 23, top: -SKIN, lawn: -.42 };
  const FRIEND = { mass: 3, inertia: [3, 1.6, 3], middle: 1.3 };
  const REST = { speed: .1, time: .8 };

  /* Who can touch whom: tiles meet each other by their core, and the floor by their full size. */
  const CORE = 1, SKIRT = 2, GROUND = 4, TOY = 8, group = (is, hits) => (is << 16) | hits;

  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const length = a => Math.hypot(a[0], a[1], a[2]);
  const mul = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];
  const xyz = v => ({ x: v[0], y: v[1], z: v[2] }), list = v => [v.x, v.y, v.z];
  const at = (m, q) => add(add(m[0], m[1], q[0]), m[2], q[1]);
  const sides = poly => poly.map((a, i) => [a, poly[(i + 1) % poly.length]]);

  /* Rows of the rotation matrix of a quaternion. */
  const turned = ({ x, y, z, w }) => [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
  const column = (M, i) => [M[0][i], M[1][i], M[2][i]];
  /* Quaternion of the rotation whose columns are X, Y and Z. */
  function quaternion(X, Y, Z) {
    const t = X[0] + Y[1] + Z[2];
    let q;
    if (t > 0) q = [Y[2] - Z[1], Z[0] - X[2], X[1] - Y[0], 1 + t];
    else if (X[0] > Y[1] && X[0] > Z[2]) q = [1 + X[0] - Y[1] - Z[2], X[1] + Y[0], Z[0] + X[2], Y[2] - Z[1]];
    else if (Y[1] > Z[2]) q = [X[1] + Y[0], 1 + Y[1] - X[0] - Z[2], Y[2] + Z[1], Z[0] - X[2]];
    else q = [Z[0] + X[2], Y[2] + Z[1], 1 + Z[2] - X[0] - Y[1], X[1] - Y[0]];
    const l = Math.hypot(...q);
    return { x: q[0] / l, y: q[1] / l, z: q[2] / l, w: q[3] / l };
  }
  function inverse(M) {
    const a = cross(M[1], M[2]), b = cross(M[2], M[0]), c = cross(M[0], M[1]), d = 1 / dot(M[0], a);
    return [[a[0] * d, b[0] * d, c[0] * d], [a[1] * d, b[1] * d, c[1] * d], [a[2] * d, b[2] * d, c[2] * d]];
  }

  /* Area, middle and spread of a flat shape. */
  function weigh(parts) {
    let area = 0, x = 0, y = 0, xx = 0, yy = 0;
    for (const part of parts) for (const [a, b] of sides(part)) {
      const k = a[0] * b[1] - b[0] * a[1];
      area += k / 2; x += (a[0] + b[0]) * k / 6; y += (a[1] + b[1]) * k / 6;
      xx += (a[0] * a[0] + a[0] * b[0] + b[0] * b[0]) * k / 12; yy += (a[1] * a[1] + a[1] * b[1] + b[1] * b[1]) * k / 12;
    }
    x /= area; y /= area;
    return { area: Math.abs(area), middle: [x, y], xx: Math.abs(xx / area - x * x), yy: Math.abs(yy / area - y * y) };
  }

  /* A flat polygon as a solid plate. With a rim, every side also moves out by that much. */
  function plate(poly, middle, half, rim = 0) {
    const [ax, ay] = poly[0], [bx, by] = poly[1], [cx, cy] = poly[2];
    const way = Math.sign((bx - ax) * (cy - by) - (by - ay) * (cx - bx)), points = [];
    for (const [a, b] of sides(poly)) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l * way * rim, (a[0] - b[0]) / l * way * rim];
      for (const v of rim ? [a, b] : [a]) for (const z of [-half, half]) points.push(v[0] - middle[0] + n[0], v[1] - middle[1] + n[1], z);
    }
    return new Float32Array(points);
  }

  /* The stretch two edges share, or null. */
  function shared([a, b], [c, d]) {
    const l = length(sub(b, a)), u = add([0, 0, 0], sub(b, a), 1 / l), along = p => dot(sub(p, a), u);
    const off = p => length(sub(sub(p, a), add([0, 0, 0], u, along(p))));
    if (off(c) > .09 || off(d) > .09) return null;
    const from = Math.max(0, Math.min(along(c), along(d))), to = Math.min(l, Math.max(along(c), along(d)));
    return to - from < .4 ? null : { from: add(a, u, from), to: add(a, u, to), size: to - from };
  }

  /* The best way for two edges to meet: which points belong together, and how far apart they are now.
     A short edge goes to either end of a longer one, or to its middle. */
  function meet(e, f) {
    if (e.size > f.size) { const m = meet(f, e); return m && { ...m, mine: m.theirs, theirs: m.mine }; }
    const u = add([0, 0, 0], sub(f.to, f.from), 1 / f.size), lean = dot(sub(e.to, e.from), u) / e.size;
    if (Math.abs(lean) < .5) return null;
    const [lo, hi] = lean > 0 ? [e.from, e.to] : [e.to, e.from], spare = f.size - e.size, at = dot(sub(lo, f.from), u);
    const off = spare < .05 ? 0 : [0, spare / 2, spare].reduce((a, b) => Math.abs(b - at) < Math.abs(a - at) ? b : a);
    const mine = [.08, .92].map(k => add(lo, sub(hi, lo), k)), theirs = [.08, .92].map(k => add(f.from, u, off + k * e.size));
    const gaps = mine.map((p, i) => sub(theirs[i], p));
    return { mine, theirs, size: e.size, gap: Math.max(length(gaps[0]), length(gaps[1])), way: add(add([0, 0, 0], gaps[0], .5), gaps[1], .5) };
  }

  /* The edges of a tile around its own middle, each with the direction that points into the tile. */
  function rim(outline, middle) {
    const way = Math.sign(sides(outline).reduce((n, [a, b]) => n + a[0] * b[1] - b[0] * a[1], 0));
    return sides(outline).map(([a, b]) => {
      const size = Math.hypot(b[0] - a[0], b[1] - a[1]), flat = v => [v[0] - middle[0], v[1] - middle[1], 0];
      return { from: flat(a), to: flat(b), size, inside: [(a[1] - b[1]) / size * way, (b[0] - a[0]) / size * way, 0] };
    });
  }

  /* The corners of a tile: the points on both sides, and where the middle is, counted along the two sides. */
  function corners(outline, middle) {
    const n = outline.length, flat = v => [v[0] - middle[0], v[1] - middle[1], 0], turn = Math.sign(sides(outline).reduce((k, [a, b]) => k + a[0] * b[1] - b[0] * a[1], 0));
    return outline.map((v, i) => {
      const at = flat(v), next = flat(outline[(i + 1) % n]), prev = flat(outline[(i + n - 1) % n]);
      const a = sub(next, at), b = sub(prev, at), la = length(a), lb = length(b), area = a[0] * b[1] - a[1] * b[0];
      return { at, next, prev, la, lb, cos: dot(a, b) / la / lb, open: area * turn > 0,
        s: (-at[0] * b[1] + at[1] * b[0]) / area, t: (-a[0] * at[1] + a[1] * at[0]) / area };
    }).filter(c => c.open);
  }

  /* A soft pull towards zero error that stays steady at any stiffness. */
  function spring(hertz) {
    const w = 2 * Math.PI * hertz, a = 2 + STEP * w, b = STEP * w * a, c = 1 / (1 + b);
    return { rate: w / a, mass: b * c, fade: c };
  }
  const STIFF = spring(60), GRIP = spring(HAND.stiffness), DRAW = spring(PULL.stiffness);

  function create(RAPIER, tiles, friend) {
    const world = new RAPIER.World(xyz([0, 0, 0]));
    world.timestep = STEP;
    const still = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const slab = (half, top) => world.createCollider(RAPIER.ColliderDesc.cuboid(half, 1, half).setTranslation(0, top - 1, 0)
      .setFriction(.7).setCollisionGroups(group(GROUND, SKIRT | TOY)), still);
    slab(FLOOR.half, FLOOR.top);
    slab(400, FLOOR.lawn);

    const bodies = [];
    function body(place, rotation, mass, inertia) {
      const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...place).setRotation(rotation)
        .setAdditionalMassProperties(mass, xyz([0, 0, 0]), xyz(inertia), { x: 0, y: 0, z: 0, w: 1 })
        .setLinearDamping(AIR.slide).setAngularDamping(AIR.turn).setCanSleep(false).setCcdEnabled(true));
      const item = { b, mass, inertia, x: place, v: [0, 0, 0], w: [0, 0, 0], M: null, I: null };
      bodies.push(item);
      return item;
    }
    const solid = (desc, item, groups) => world.createCollider(desc.setDensity(0).setFriction(.5).setRestitution(.05).setCollisionGroups(groups), item.b);

    for (const t of tiles) {
      const { area, middle, xx, yy } = weigh(t.parts), mass = area / 4, [, X, Y] = t.m;
      const item = body(at(t.m, middle), quaternion(X, Y, cross(X, Y)), mass, [mass * yy, mass * xx, mass * (xx + yy)]);
      item.middle = middle;
      item.solid = [];
      item.edges = rim(t.outline, middle);
      item.corners = corners(t.outline, middle);
      for (const [polys, half] of [[t.core, THIN], [t.heart, THICK]]) for (const p of polys)
        item.solid.push(solid(RAPIER.ColliderDesc.convexHull(plate(p, middle, half)), item, group(CORE, CORE | TOY)));
      for (const p of t.parts) solid(RAPIER.ColliderDesc.convexHull(plate(p, middle, SKIN, SKIN)), item, group(SKIRT, GROUND));
    }
    if (friend) {
      const k = friend.scale, up = FRIEND.middle * k;
      const item = body(add(friend.at, [0, up, 0]), { x: 0, y: 0, z: 0, w: 1 }, FRIEND.mass * k ** 3, FRIEND.inertia.map(i => i * k ** 5));
      item.up = up;
      const part = (desc, y, z) => solid(desc.setTranslation(0, y * k - up, z * k), item, group(TOY, CORE | GROUND));
      part(RAPIER.ColliderDesc.cuboid(.85 * k, .3 * k, .85 * k), .33, .3);
      part(RAPIER.ColliderDesc.ball(.85 * k), 1.15, 0);
      part(RAPIER.ColliderDesc.ball(.95 * k), 2.75, .08);
    }

    /* A point of one body held to a point of another, or to a place in the room. */
    const local = (item, p) => { const d = sub(p, item.x); return [0, 1, 2].map(i => dot(column(item.M, i), d)); };
    const hold = (a, b, p, strength, soft, q = p) => ({ a, b, la: local(a, p), lb: b && local(b, q), to: p, strength, soft, pull: [0, 0, 0] });
    const join = (a, ea, b, eb, mine, theirs, size) => ({ a, b, ea, eb, size, drag: MAGNET.friction * size / 2, twist: [0, 0, 0],
      ends: mine.map((p, i) => hold(a, b, p, MAGNET.strength * size / 2, STIFF, theirs[i])) });
    const fetch = () => { for (const i of bodies) { i.x = list(i.b.translation()); i.M = turned(i.b.rotation()); } };
    fetch();

    let bonds = [], pulls = [], hand = null, calm = 0, spare = 0, dropped = 0, joined = 0, ticks = 0;
    const parted = new Map();  // pairs that just came apart, and when they may join again
    tiles.forEach((t, i) => tiles.slice(0, i).forEach((o, j) => {
      const mine = sides(t.outline).map(e => e.map(q => at(t.m, q))), theirs = sides(o.outline).map(e => e.map(q => at(o.m, q)));
      mine.forEach((e, ea) => theirs.forEach((f, eb) => {
        const s = shared(e, f);
        if (!s) return;
        const ends = [.08, .92].map(k => add(s.from, sub(s.to, s.from), k));
        bonds.push(join(bodies[i], ea, bodies[j], eb, ends, ends, s.size));
      }));
    }));

    const push = (item, r, p, k) => {
      item.v = add(item.v, p, k / item.mass);
      item.w = add(item.w, mul(item.I, cross(r, p)), k);
    };
    /* How easily a point of a body moves, as a matrix. */
    const ease = (K, item, r) => [0, 1, 2].forEach(i => {
      const e = [0, 0, 0]; e[i] = 1;
      const d = add(cross(mul(item.I, cross(r, e)), r), e, 1 / item.mass);
      K[0][i] += d[0]; K[1][i] += d[1]; K[2][i] += d[2];
    });
    const world3 = (item, l) => mul(item.M, l);
    const clamp = (v, most) => { const l = length(v); return l > most ? add([0, 0, 0], v, most / l) : v; };

    function ready(h) {
      const K = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      h.ra = world3(h.a, h.la); ease(K, h.a, h.ra);
      if (h.b) { h.rb = world3(h.b, h.lb); ease(K, h.b, h.rb); }
      h.K = inverse(K);
      h.gap = sub(add(h.a.x, h.ra), h.b ? add(h.b.x, h.rb) : h.to);
      push(h.a, h.ra, h.pull, 1);
      if (h.b) push(h.b, h.rb, h.pull, -1);
    }
    function solve(h) {
      let speed = add(h.a.v, cross(h.a.w, h.ra));
      if (h.b) speed = sub(speed, add(h.b.v, cross(h.b.w, h.rb)));
      const want = mul(h.K, add(speed, h.gap, h.soft.rate));
      const next = clamp(add(add([0, 0, 0], h.pull, 1 - h.soft.fade), want, -h.soft.mass), h.strength * STEP), d = sub(next, h.pull);
      h.pull = next;
      push(h.a, h.ra, d, 1);
      if (h.b) push(h.b, h.rb, d, -1);
    }
    function rub(bond) {
      const { a, b } = bond, next = clamp(sub(bond.twist, mul(bond.J, sub(a.w, b.w))), bond.drag * STEP), d = sub(next, bond.twist);
      bond.twist = next;
      a.w = add(a.w, mul(a.I, d)); b.w = sub(b.w, mul(b.I, d));
    }

    const key = (a, b) => { const i = bodies.indexOf(a), j = bodies.indexOf(b); return i < j ? i * 1000 + j : j * 1000 + i; };
    /* Everything that hangs together with a tile. */
    function together(item) {
      const all = new Set([item]);
      for (let grew = true; grew;) { grew = false; for (const { a, b } of bonds) if (all.has(a) !== all.has(b)) { all.add(a); all.add(b); grew = true; } }
      return all;
    }
    let steadied = [];
    function steady() {
      for (const i of steadied) i.b.setLinearDamping(AIR.slide);
      steadied = [];
      const held = hand?.a.edges && hand.a, seen = new Set(held ? [held] : bodies);
      let own = 0;
      const settle = group => {
        const mass = group.reduce((sum, i) => sum + i.mass, 0);
        if (mass < STEADY.mass) return 0;
        for (const i of group) { i.b.setLinearDamping(STEADY.most); steadied.push(i); }
        return mass;
      };
      if (held) { const rest = [...together(held)].filter(i => i !== held); rest.forEach(i => seen.add(i)); own = settle(rest); }
      for (const i of bodies) if (i.edges && !seen.has(i)) { const group = [...together(i)]; group.forEach(j => seen.add(j)); settle(group); }
      for (const bond of bonds) {
        const mine = held && (bond.a === held || bond.b === held);
        const grip = ticks < bond.fresh ? CLICK.grip : own && mine && !hand.stuck ? STEADY.grip : held && !mine ? STEADY.rest : 1;
        for (const h of bond.ends) h.strength = MAGNET.strength * bond.size / 2 * grip;
      }
    }
    /* The best gap for the held tile: two edges that meet in a corner of its shape, close to where the finger points. */
    function gapFor(held, own, crowded) {
      const { from, way } = hand, beside = p => { const d = sub(p, from); return length(add(d, way, -dot(d, way))); };
      const rims = [];
      for (const i of bodies) if (i.edges && !own.has(i)) for (const e of i.now) if (beside(add(e.from, sub(e.to, e.from), .5)) < GAP.seen) rims.push({ i, e });
      let best = null;
      rims.forEach((f, n) => { for (const g of rims.slice(0, n)) for (const [v, p] of [[f.e.from, f.e.to], [f.e.to, f.e.from]]) for (const [w, q] of [[g.e.from, g.e.to], [g.e.to, g.e.from]]) {
        if (length(sub(v, w)) > GAP.corner) continue;
        const a = sub(p, v), b = sub(q, w), la = f.e.size, lb = g.e.size, cos = dot(a, b) / la / lb;
        for (const c of held.corners) for (const [first, second, l1, l2, s, t] of [[c.next, c.prev, c.la, c.lb, c.s, c.t], [c.prev, c.next, c.lb, c.la, c.t, c.s]]) {
          if (Math.abs(l1 - la) > .1 || Math.abs(l2 - lb) > .1 || Math.abs(c.cos - cos) > .12) continue;
          const middle = add(add(v, a, s), b, t), off = beside(middle);
          if (off > GAP.beside || middle[1] < -.1) continue;
          const into = (at, d, l) => { const m = sub(middle, at), k = add(m, d, -dot(m, d) / l / l); return add([0, 0, 0], k, 1 / length(k)); };
          if (crowded(f.e, into(v, a, la)) || crowded(g.e, into(w, b, lb))) continue;
          const N = cross(a, b), tilt = Math.abs(dot(N, column(held.M, 2))) / length(N), deep = dot(sub(middle, from), way);
          const score = off + Math.abs(deep - hand.depth) * .1 + (1 - tilt) * .2;
          if (!(best?.score <= score)) best = { score, deep, middle, spots: [[f.i, c.at, v], [f.i, first, p], [g.i, second, q]] };
        }
      } });
      return best;
    }
    /* Look for free edges near each other. The ones that touch join, the others start to pull. */
    function seek() {
      const shapes = bodies.filter(i => i.edges), linked = new Set(bonds.map(b => key(b.a, b.b))), found = [];
      const own = hand?.a.edges && together(hand.a), mates = new Map();
      for (const i of shapes) i.now = i.edges.map(e => ({ size: e.size, from: add(i.x, mul(i.M, e.from)), to: add(i.x, mul(i.M, e.to)), inside: mul(i.M, e.inside) }));
      const mate = (i, e, inside) => { const at = i.now[e]; mates.has(at) ? mates.get(at).push(inside) : mates.set(at, [inside]); };
      for (const { a, ea, b, eb } of bonds) if (!hand?.stuck || a !== hand.a && b !== hand.a) { mate(a, ea, b.now[eb].inside); mate(b, eb, a.now[ea].inside); }
      /* No room where another tile already lies the same way. */
      const crowded = (e, inside) => dot(e.inside, inside) > FOLDED || !!mates.get(e)?.some(m => dot(m, inside) > FOLDED);
      let aim = null;
      shapes.forEach((a, n) => { for (const b of shapes.slice(0, n)) {
        const held = hand && (a === hand.a || b === hand.a), reach = held ? PULL.held : PULL.near, pair = key(a, b);
        if (length(sub(a.x, b.x)) > 4.6 + (held ? AIM.depth : 0) || linked.has(pair) || parted.get(pair) > ticks) continue;
        a.now.forEach((e, ea) => b.now.forEach((f, eb) => {
          const m = meet(e, f);
          if (!m || crowded(e, f.inside) || crowded(f, e.inside)) return;
          if (m.gap < reach) found.push({ ...m, a, ea, b, eb, e, f, pair, reach });
          if (!held || !hand.way || own.has(a) && own.has(b)) return;
          const way = a === hand.a ? m.way : add([0, 0, 0], m.way, -1), deep = dot(way, hand.way), beside = length(add(way, hand.way, -deep));
          if (beside < AIM.beside && Math.abs(deep) < AIM.depth && !(aim?.score < beside + Math.abs(deep) * .1)) aim = { deep, score: beside + Math.abs(deep) * .1 };
        }));
      } });
      let gap = own && hand.way && gapFor(hand.a, hand.stuck ? new Set([hand.a]) : own, crowded);
      /* A tile that clicked onto some edge on its way lets go again when the finger points at a gap it fits. */
      if (gap && hand.stuck) {
        if (length(sub(gap.middle, hand.a.x)) < GAP.moves) gap = null;
        else {
          const mine = b => b.a === hand.a || b.b === hand.a;
          for (const b of bonds) if (mine(b)) parted.set(key(b.a, b.b), ticks + PULL.again / STEP / 2);
          bonds = bonds.filter(b => !mine(b)); hand.stuck = false;
        }
      }
      const arrived = gap && gap.spots.every(([, mine, to]) => length(sub(add(hand.a.x, mul(hand.a.M, mine)), to)) < GAP.joins);
      if (hand) { hand.drawn = !!gap; slip(!!gap); }
      if (gap) { hand.depth += (gap.deep - hand.depth) * AIM.ease; follow(); }
      else if (aim) { hand.depth = Math.max(1, hand.depth + aim.deep * AIM.ease); follow(); }
      pulls = [];
      const busy = new Set();
      for (const m of found.sort((p, q) => p.gap - q.gap)) {
        if (busy.has(m.e) || busy.has(m.f) || linked.has(m.pair)) continue;
        if (gap && !arrived && (m.a === hand.a || m.b === hand.a)) continue;
        busy.add(m.e); busy.add(m.f); linked.add(m.pair);
        if (m.gap < PULL.click) {
          bonds.push({ ...join(m.a, m.ea, m.b, m.eb, m.mine, m.theirs, m.size), fresh: ticks + CLICK.time / STEP });
          joined++;
          if (hand && (m.a === hand.a || m.b === hand.a)) {
            hand.stuck = true;
            hand.a.v = add([0, 0, 0], hand.a.v, CLICK.keeps); hand.a.w = add([0, 0, 0], hand.a.w, CLICK.keeps);
          }
        }
        else for (let i = 0; i < 2; i++) {
          const h = hold(m.a, m.b, m.mine[i], 0, DRAW, m.theirs[i]);
          h.reach = m.reach; h.most = PULL.strength * m.size / 2; pulls.push(h);
        }
      }
      /* Drawn towards places in the room, not towards the tiles there, so the build is not pulled apart. */
      if (gap) for (const [, mine, to] of gap.spots) {
        const h = hold(hand.a, null, add(hand.a.x, mul(hand.a.M, mine)), GAP.strength, DRAW);
        h.to = to; h.most = GAP.strength; h.reach = Infinity; pulls.push(h);
      }
    }
    /* A tile on its way into a gap slides past its new neighbours instead of ramming them. */
    let slips = null;
    function slip(on) {
      if (!!slips === on) return;
      const item = slips ?? hand.a;
      for (const c of item.solid ?? []) c.setCollisionGroups(on ? group(CORE, 0) : group(CORE, CORE | TOY));
      slips = on ? item : null;
    }
    /* The hand sits on the line from the eye through the finger, and never goes under the floor. */
    function follow() {
      const { from, way } = hand;
      if (from[1] + way[1] * hand.depth < .1 && way[1] < 0) hand.depth = (.1 - from[1]) / way[1];
      hand.to = add(from, way, hand.depth);
    }

    function tick() {
      ticks++;
      for (const i of bodies) {
        i.x = list(i.b.translation()); i.M = turned(i.b.rotation());
        i.v = list(i.b.linvel()); i.w = list(i.b.angvel());
        i.v[1] -= GRAVITY * STEP;
        const S = i.M.map(row => row.map((v, k) => v / i.inertia[k]));
        i.I = S.map(row => i.M.map(other => dot(row, other)));
      }
      if (ticks % PULL.every === 0) { seek(); steady(); }
      const before = bonds.length;
      for (const bond of bonds) {
        bond.J = inverse(bond.a.I.map((row, i) => add(row, bond.b.I[i])));
        bond.twist = [0, 0, 0];
        bond.ends.forEach(ready);
      }
      bonds = bonds.filter(bond => {
        const kept = bond.ends.every(h => length(h.gap) < MAGNET.reach);
        if (!kept) parted.set(key(bond.a, bond.b), ticks + PULL.again / STEP);
        if (!kept) for (const h of bond.ends) { push(h.a, h.ra, h.pull, -1); push(h.b, h.rb, h.pull, 1); }
        return kept;
      });
      dropped += before - bonds.length;
      for (const h of pulls) { ready(h); h.strength = h.most * Math.max(0, 1 - length(h.gap) / h.reach); }
      if (hand) {
        ready(hand);
        const deep = dot(hand.gap, hand.way);
        if (length(add(hand.gap, hand.way, -deep)) > STUCK.leave || !bonds.some(b => b.a === hand.a || b.b === hand.a)) hand.stuck = false;
        const free = hand.a.edges && !bonds.some(b => b.a === hand.a || b.b === hand.a);
        hand.strength = hand.stuck ? STUCK.strength : hand.drawn ? GAP.hand : (free ? HAND.carry : HAND.strength) * Math.max(1, hand.a.mass);
      }
      for (let n = 0; n < PASSES; n++) {
        if (hand) solve(hand);
        pulls.forEach(solve);
        for (const bond of bonds) { rub(bond); solve(bond.ends[0]); solve(bond.ends[1]); }
      }
      for (const i of bodies) { i.b.setLinvel(xyz(i.v), true); i.b.setAngvel(xyz(i.w), true); }
      world.step();
    }

    const wake = () => { calm = 0; };
    return {
      /* Move time on. Slow devices get slow motion instead of ever longer frames. Tells how many magnets let go and how many joined. */
      advance(seconds) {
        dropped = joined = 0;
        if (calm > REST.time && !hand) return { dropped, joined };
        for (spare = Math.min(spare + seconds, 1 / 30); spare >= STEP; spare -= STEP) {
          tick();
          const moving = bodies.some(i => length(list(i.b.linvel())) > REST.speed || length(list(i.b.angvel())) > REST.speed * 2);
          calm = moving ? 0 : calm + STEP;
        }
        fetch();
        return { dropped, joined };
      },
      get resting() { return calm > REST.time && !hand; },
      get magnets() { return bonds.length; },
      /* Where every tile is now, in the same [P, X, Y] form it came in. */
      tiles: () => tiles.map((_, n) => {
        const i = bodies[n], X = column(i.M, 0), Y = column(i.M, 1);
        return [add(add(i.x, X, -i.middle[0]), Y, -i.middle[1]), X, Y];
      }),
      friend: () => {
        if (!friend) return null;
        const i = bodies[tiles.length];
        return { at: add(i.x, column(i.M, 1), -i.up), turn: i.b.rotation() };
      },
      /* Hold body n at a point, seen from the eye. Then lead it with the line from the eye through the finger.
         The friend comes after the last tile. */
      grab(n, point, from, way) {
        hand = hold(bodies[n], null, point, HAND.strength * Math.max(1, bodies[n].mass), GRIP);
        Object.assign(hand, { from, way, depth: dot(sub(point, from), way) });
        hand.a.b.setAngularDamping(HAND.calm); steady(); wake();
      },
      lead(from, way) { if (hand) { Object.assign(hand, { from, way }); follow(); } wake(); },
      release() { hand?.a.b.setAngularDamping(AIR.turn); slip(false); hand = null; pulls = []; steady(); wake(); },
      poke(n, point, way, speed = 14) {
        const i = bodies[n];
        i.b.applyImpulseAtPoint(xyz(add([0, 0, 0], way, speed * i.mass)), xyz(point), true); wake();
      },
      free() { world.free(); }
    };
  }
  return { create };
})();
