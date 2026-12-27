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
  const STEP = 1 / 240, GRAVITY = 20;
  /* How often every magnet is worked out in one step. A device that needs more than this many milliseconds a frame does
     fewer passes, until it has time to spare. Builds stand just as well, joints only feel a little softer. */
  const PASSES = { most: 14, least: 8, busy: 6, spare: 3 };
  const MAGNET = { strength: 60, reach: 0.26, friction: 1.6 };  // force of one magnet, distance it lets go, hinge drag
  /* Loose tiles only feel each other up close. A tile in the hand reaches further, so it is easy to aim. */
  const PULL = { near: 0.8, held: 1.7, strength: 55, stiffness: 7, click: 0.2, again: .4, every: 8 };
  const AIM = { beside: 1, depth: 7, keep: .25 };              // how a held tile finds the right distance from the eye, and how much better another aim must be
  const FOLDED = .77;                                          // tiles closer together than about 40 degrees do not join
  const HAND = { strength: 170, carry: 900, stiffness: 8, calm: 6 };  // pulls a tile off without tearing the build, then carries it firmly
  /* A held tile keeps its angle, as in a firm grip. Edges close by may still turn it, so the grip eases near them.
     Fingers shake and arrive in jumps, so the hand glides after them (times in seconds), and moves nearer or further at a limited speed. */
  const WRIST = { stiffness: 6, firm: 60, near: 14, glide: .035, deepen: .16, reach: 9 };
  /* A tile passing by does not catch on everything: edges only reach for it once the hand slows down. */
  const PASSING = { slow: 1.2, fast: 3.2 };
  /* After a click the hand goes soft, so the tile stays put until the finger really moves away from it. */
  const STUCK = { strength: 30, leave: 1.1 };
  /* A loose tile can float where it was let go, out of the reach of gravity, to be turned. Its magnets still work:
     once they click it goes back to being a normal tile, after this many seconds. Close to straight it turns straight. */
  /* Its magnets reach less far, so it is not pulled away while it is being placed. */
  const FLOAT = { settle: .4, straight: 8 * Math.PI / 180, above: .1, top: 14, moved: .4, reach: .4 };
  /* A tile that was just pulled off is left alone until the hand has gone this far, or waited this long. */
  const LEAVING = { far: 1.8, time: 1.5 };
  /* A gap that a held tile fits turns the tile and draws it in, while the finger is this close to its middle. */
  const GAP = { beside: 1.25, strength: 138, joins: .3, moves: .5, corner: .15, seen: 2.6, hand: 30 };
  /* A click soaks up the speed of the tile, and holds extra hard for a moment. */
  const CLICK = { keeps: .25, grip: 3, time: .35 };
  /* While a tile is in the hand, a big build is steadied as if by the other hand: it hardly moves,
     its other magnets hold tighter, and the held tile comes off easier. */
  const STEADY = { most: 14, grip: .13, rest: 4, mass: 1.7 };
  const AIR = { slide: .15, turn: .5 };
  const THIN = .025, THICK = .065, SKIN = .055;                // half the thickness of a tile's core, its heart, and its full size on the floor
  const FLOOR = { half: 23, top: -SKIN, lawn: -.42 };
  const FRIEND = { mass: 3, inertia: [3, 1.6, 3], middle: 1.3 };
  /* A guest is a little toy that lives around the build. It walks by itself and only feels what touches it, until something
     hits it or a hand takes it: then it is a real body, that swings, falls, rolls and knocks things over.
     In the hand it is held just like the friend, and it is as heavy as a few tiles until it lies still, or it could not push them.
     One that is put down gently, slower than this, lands on its feet instead of rolling away. */
  const GUEST = { mass: .6, spin: .035, round: .33, knock: 1, throw: 15, slow: .45, roll: 2.2, gentle: 4, upright: 14, soft: 9, hand: 200, heavy: 1.5 };
  const REST = { speed: .1, time: .8 };
  /* A tile that lies still for this long (longer while a magnet draws it) falls asleep: it stands like a rock and costs nothing. It wakes up when something that
     moves comes this near (further if it is fast), when a joint of it is pulled this far from how it was, or when one lets go. */
  const SLEEP = { after: .6, drawn: 2, near: .25, ahead: .06, stirs: .25, pulled: .012 };

  /* Who can touch whom: tiles meet each other by their core, and the floor by their full size. */
  const CORE = 1, SKIRT = 2, GROUND = 4, TOY = 8, group = (is, hits) => (is << 16) | hits;

  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const length = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
  const apart = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); };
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

  const rows = (X, Y, Z) => [0, 1, 2].map(i => [X[i], Y[i], Z[i]]);
  /* Turn a rotation around an axis of the room. */
  function rotated(M, axis, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const spin = v => add(add(add([0, 0, 0], v, c), cross(axis, v), s), axis, dot(axis, v) * (1 - c));
    const X = spin(column(M, 0)), y = spin(column(M, 1)), x = add([0, 0, 0], X, 1 / length(X));
    const Y = add(y, x, -dot(x, y)), Y1 = add([0, 0, 0], Y, 1 / length(Y));
    return rows(x, Y1, cross(x, Y1));
  }
  /* The same rotation, or the straight one next to it: every side along the floor or upright. */
  function straightened(M) {
    const main = (v, not) => [0, 1, 2].filter(i => i !== not).reduce((a, b) => Math.abs(v[b]) > Math.abs(v[a]) ? b : a), unit = (i, v) => [0, 1, 2].map(k => k === i ? Math.sign(v[i]) || 1 : 0);
    const X = column(M, 0), Y = column(M, 1), i = main(X), x = unit(i, X), y = unit(main(Y, i), Y), S = rows(x, y, cross(x, y));
    const cosine = ([0, 1, 2].reduce((sum, k) => sum + dot(column(S, k), column(M, k)), 0) - 1) / 2;
    return cosine > Math.cos(FLOAT.straight) ? S : M;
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
  const STIFF = spring(60), GRIP = spring(HAND.stiffness), DRAW = spring(PULL.stiffness), TWIST = spring(WRIST.stiffness);

  /* frozen: the tiles and the friend stay exactly where they are, and only guests move. */
  function create(RAPIER, tiles, friend, frozen = false) {
    const world = new RAPIER.World(xyz([0, 0, 0]));
    world.timestep = STEP;
    const still = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const slab = (half, top) => world.createCollider(RAPIER.ColliderDesc.cuboid(half, 1, half).setTranslation(0, top - 1, 0)
      .setFriction(.7).setCollisionGroups(group(GROUND, SKIRT | TOY)), still);
    slab(FLOOR.half, FLOOR.top);
    slab(400, FLOOR.lawn);

    const bodies = [];
    let born = 0;
    function body(place, rotation, mass, inertia) {
      const b = world.createRigidBody((frozen ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(...place).setRotation(rotation)
        .setAdditionalMassProperties(mass, xyz([0, 0, 0]), xyz(inertia), { x: 0, y: 0, z: 0, w: 1 })
        .setLinearDamping(AIR.slide).setAngularDamping(AIR.turn).setCanSleep(false).setCcdEnabled(true));
      const item = { id: born++, b, mass, inertia, x: place, v: [0, 0, 0], w: [0, 0, 0], M: null, I: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], light: frozen ? 0 : 1 / mass, asleep: frozen, quiet: 0, box: null };
      bodies.push(item);
      return item;
    }
    const solid = (desc, item, groups) => world.createCollider(desc.setDensity(0).setFriction(.5).setRestitution(.05).setCollisionGroups(groups), item.b);

    for (const t of tiles) {
      const { area, middle, xx, yy } = weigh(t.parts), mass = area / 4, [, X, Y] = t.m;
      const item = body(at(t.m, middle), quaternion(X, Y, cross(X, Y)), mass, [mass * yy, mass * xx, mass * (xx + yy)]);
      item.middle = middle;
      item.solid = [];
      if (!frozen) item.edges = rim(t.outline, middle);
      item.corners = corners(t.outline, middle);
      for (const [polys, half] of [[t.core, THIN], [t.heart, THICK]]) for (const p of polys)
        item.solid.push(solid(RAPIER.ColliderDesc.convexHull(plate(p, middle, half)), item, group(CORE, CORE | TOY)));
      for (const p of t.parts) solid(RAPIER.ColliderDesc.convexHull(plate(p, middle, SKIN, SKIN)), item, group(SKIRT, GROUND));
    }
    if (friend) {
      const k = friend.scale, up = FRIEND.middle * k, turn = friend.turn ?? { x: 0, y: 0, z: 0, w: 1 };
      const item = body(add(friend.at, column(turned(turn), 1), up), turn, FRIEND.mass * k ** 3, FRIEND.inertia.map(i => i * k ** 5));
      item.up = up;
      const part = (desc, y, z) => solid(desc.setTranslation(0, y * k - up, z * k), item, group(TOY, CORE | GROUND | TOY));
      part(RAPIER.ColliderDesc.cuboid(.85 * k, .3 * k, .85 * k), .33, .3);
      part(RAPIER.ColliderDesc.ball(.85 * k), 1.15, 0);
      part(RAPIER.ColliderDesc.ball(.95 * k), 2.75, .08);
    }

    const built = bodies.length, guests = new Map();  // guests come after the build and the friend, and are not part of a snapshot
    /* From walking to tumbling, starting with some speed. */
    function loosen(guest, speed = [0, 0, 0]) {
      if (guest.item) return;
      const { b, c } = guest;
      b.setBodyType(RAPIER.RigidBodyType.Dynamic, true); c.setSensor(false);
      b.setLinvel(xyz(speed), true); b.setAngvel(xyz([speed[2] * 1.5, 0, -speed[0] * 1.5]), true);
      guest.item = { id: born++, b, guest, mass: GUEST.mass, inertia: Array(3).fill(GUEST.spin), x: list(b.translation()), v: [...speed], w: [0, 0, 0], M: turned(b.rotation()), I: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], light: 1 / GUEST.mass, asleep: false, quiet: 0, box: null };
      guest.calm = 0; guest.careful = false; bodies.push(guest.item); wake();
    }
    function burden(guest, mass) {
      const spin = GUEST.spin * mass / GUEST.mass, item = guest.item; item.mass = mass; item.light = 1 / mass; item.inertia = Array(3).fill(spin);
      guest.b.setAdditionalMassProperties(mass, xyz([0, 0, 0]), xyz(Array(3).fill(spin)), { x: 0, y: 0, z: 0, w: 1 }, true);
    }
    /* Walkers that are hit by something that moves start to tumble. */
    function bowl() {
      for (const g of guests.values()) {
        if (g.item) continue;
        let by = null;
        world.intersectionPairsWith(g.c, other => { const i = bodies.find(i => i.b.handle === other.parent()?.handle); if (i && length(i.v) > GUEST.knock) by = i; });
        if (by) loosen(g, clamp(add([0, 1.5, 0], by.v, .6), GUEST.throw / 2));
      }
    }

    /* A point of one body held to a point of another, or to a place in the room. */
    const local = (item, p) => { const d = sub(p, item.x); return [0, 1, 2].map(i => dot(column(item.M, i), d)); };
    const hold = (a, b, p, strength, soft, q = p) => ({ a, b, la: local(a, p), lb: b && local(b, q), to: p, strength, soft, pull: [0, 0, 0] });
    const join = (a, ea, b, eb, mine, theirs, size) => ({ a, b, ea, eb, size, drag: MAGNET.friction * size / 2, twist: [0, 0, 0],
      ends: mine.map((p, i) => hold(a, b, p, MAGNET.strength * size / 2, STIFF, theirs[i])) });
    const fetch = () => { for (const i of bodies) if (!i.asleep || !i.M) { i.x = list(i.b.translation()); i.M = turned(i.b.rotation()); } };
    fetch();

    let bonds = [], pulls = [], hand = null, calm = 0, spare = 0, passes = PASSES.most, cost = 0, dropped = 0, joined = 0, ticks = 0;
    const parted = new Map();  // pairs that just came apart, and when they may join again
    if (!frozen) tiles.forEach((t, i) => tiles.slice(0, i).forEach((o, j) => {
      const mine = sides(t.outline).map(e => e.map(q => at(t.m, q))), theirs = sides(o.outline).map(e => e.map(q => at(o.m, q)));
      mine.forEach((e, ea) => theirs.forEach((f, eb) => {
        const s = shared(e, f);
        if (!s) return;
        const ends = [.08, .92].map(k => add(s.from, sub(s.to, s.from), k));
        bonds.push(join(bodies[i], ea, bodies[j], eb, ends, ends, s.size));
      }));
    }));

    /* The part below runs for every magnet, many times in every step. It is written out in plain numbers and changes
       its lists in place, because making new little lists here costs more time than the physics itself. */
    function push({ v, w, I, light }, r, p, k) {
      const m = k * light, x = (r[1] * p[2] - r[2] * p[1]) * k, y = (r[2] * p[0] - r[0] * p[2]) * k, z = (r[0] * p[1] - r[1] * p[0]) * k;
      v[0] += p[0] * m; v[1] += p[1] * m; v[2] += p[2] * m;
      w[0] += I[0][0] * x + I[0][1] * y + I[0][2] * z; w[1] += I[1][0] * x + I[1][1] * y + I[1][2] * z; w[2] += I[2][0] * x + I[2][1] * y + I[2][2] * z;
    }
    /* How easily a point of a body moves, as a matrix. */
    function ease(K, { I, light }, [x, y, z]) {
      for (let i = 0; i < 3; i++) {
        /* Push along axis i: how that turns the body, and how the turn moves the point. */
        const c0 = i === 1 ? -z : i === 2 ? y : 0, c1 = i === 0 ? z : i === 2 ? -x : 0, c2 = i === 0 ? -y : i === 1 ? x : 0;
        const a = I[0][0] * c0 + I[0][1] * c1 + I[0][2] * c2, b = I[1][0] * c0 + I[1][1] * c1 + I[1][2] * c2, c = I[2][0] * c0 + I[2][1] * c1 + I[2][2] * c2;
        K[0][i] += b * z - c * y; K[1][i] += c * x - a * z; K[2][i] += a * y - b * x; K[i][i] += light;
      }
    }
    const work = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    function mulInto(out, M, v) {
      const x = v[0], y = v[1], z = v[2];
      out[0] = M[0][0] * x + M[0][1] * y + M[0][2] * z; out[1] = M[1][0] * x + M[1][1] * y + M[1][2] * z; out[2] = M[2][0] * x + M[2][1] * y + M[2][2] * z;
    }
    function inverseInto(out, [[a, b, c], [d, e, f], [g, h, i]]) {
      const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C), [X, Y, Z] = out;
      X[0] = A * k; X[1] = (c * h - b * i) * k; X[2] = (b * f - c * e) * k;
      Y[0] = B * k; Y[1] = (a * i - c * g) * k; Y[2] = (c * d - a * f) * k;
      Z[0] = C * k; Z[1] = (b * g - a * h) * k; Z[2] = (a * e - b * d) * k;
    }
    const matrix = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const clamp = (v, most) => { const l = length(v); return l > most ? add([0, 0, 0], v, most / l) : v; };

    function ready(h) {
      const { a, b } = h;
      h.ra ??= [0, 0, 0]; h.K ??= matrix(); h.gap ??= [0, 0, 0];
      for (const row of work) row[0] = row[1] = row[2] = 0;
      mulInto(h.ra, a.M, h.la); ease(work, a, h.ra);
      if (b) { h.rb ??= [0, 0, 0]; mulInto(h.rb, b.M, h.lb); ease(work, b, h.rb); }
      inverseInto(h.K, work);
      for (let i = 0; i < 3; i++) h.gap[i] = a.x[i] + h.ra[i] - (b ? b.x[i] + h.rb[i] : h.to[i]);
      push(a, h.ra, h.pull, 1);
      if (b) push(b, h.rb, h.pull, -1);
    }
    const change = [0, 0, 0];
    function solve(h) {
      const { a, b, ra, rb, K, gap, pull } = h, { rate, mass, fade } = h.soft, v = a.v, w = a.w;
      let x = v[0] + w[1] * ra[2] - w[2] * ra[1] + gap[0] * rate, y = v[1] + w[2] * ra[0] - w[0] * ra[2] + gap[1] * rate, z = v[2] + w[0] * ra[1] - w[1] * ra[0] + gap[2] * rate;
      if (b) { const v = b.v, w = b.w; x -= v[0] + w[1] * rb[2] - w[2] * rb[1]; y -= v[1] + w[2] * rb[0] - w[0] * rb[2]; z -= v[2] + w[0] * rb[1] - w[1] * rb[0]; }
      const keep = 1 - fade, most = h.strength * STEP;
      let p = pull[0] * keep - (K[0][0] * x + K[0][1] * y + K[0][2] * z) * mass, q = pull[1] * keep - (K[1][0] * x + K[1][1] * y + K[1][2] * z) * mass, r = pull[2] * keep - (K[2][0] * x + K[2][1] * y + K[2][2] * z) * mass;
      const l = Math.sqrt(p * p + q * q + r * r);
      if (l > most) { const k = most / l; p *= k; q *= k; r *= k; }
      change[0] = p - pull[0]; change[1] = q - pull[1]; change[2] = r - pull[2];
      pull[0] = p; pull[1] = q; pull[2] = r;
      push(a, ra, change, 1);
      if (b) push(b, rb, change, -1);
    }
    function rub({ a, b, J, twist, drag }) {
      const x = a.w[0] - b.w[0], y = a.w[1] - b.w[1], z = a.w[2] - b.w[2], most = drag * STEP;
      let p = twist[0] - (J[0][0] * x + J[0][1] * y + J[0][2] * z), q = twist[1] - (J[1][0] * x + J[1][1] * y + J[1][2] * z), r = twist[2] - (J[2][0] * x + J[2][1] * y + J[2][2] * z);
      const l = Math.sqrt(p * p + q * q + r * r);
      if (l > most) { const k = most / l; p *= k; q *= k; r *= k; }
      const d0 = p - twist[0], d1 = q - twist[1], d2 = r - twist[2], I = a.I, L = b.I;
      twist[0] = p; twist[1] = q; twist[2] = r;
      for (let i = 0; i < 3; i++) { a.w[i] += I[i][0] * d0 + I[i][1] * d1 + I[i][2] * d2; b.w[i] -= L[i][0] * d0 + L[i][1] * d1 + L[i][2] * d2; }
    }
    /* Where a body is, how it is turned, how it moves, and how easily it turns. */
    function read(i) {
      const p = i.b.translation(), v = i.b.linvel(), w = i.b.angvel(), { inertia, I } = i, M = i.M = turned(i.b.rotation());
      i.x = [p.x, p.y, p.z]; i.v = [v.x, v.y, v.z]; i.w = [w.x, w.y, w.z];
      const a = 1 / inertia[0], b = 1 / inertia[1], c = 1 / inertia[2];
      for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) I[r][q] = M[r][0] * M[q][0] * a + M[r][1] * M[q][1] * b + M[r][2] * M[q][2] * c;
    }

    const key = (a, b) => a.id < b.id ? a.id * 1e5 + b.id : b.id * 1e5 + a.id;
    /* Which tiles every tile is joined to. */
    function neighbours() {
      const next = new Map(), link = (a, b) => next.has(a) ? next.get(a).push(b) : next.set(a, [b]);
      for (const { a, b } of bonds) { link(a, b); link(b, a); }
      return next;
    }
    /* Everything that hangs together with a tile. */
    function together(item, next = neighbours()) {
      const all = new Set([item]);
      for (const i of all) for (const n of next.get(i) ?? []) all.add(n);   // a set also visits what is added on the way
      return all;
    }
    /* ---------- Falling asleep, and waking up ---------- */
    const speedOf = i => Math.max(length(i.v), length(i.w) / 2);
    function doze(i) {
      i.asleep = true; i.light = 0; i.v = [0, 0, 0]; i.w = [0, 0, 0]; for (const row of i.I) row.fill(0);
      i.b.setLinvel(xyz(i.v), false); i.b.setAngvel(xyz(i.w), false); i.b.setBodyType(RAPIER.RigidBodyType.Fixed, false);
      for (const bond of bonds) if (bond.a === i || bond.b === i) for (const h of bond.ends) h.rest = h.gap && [...h.gap];
    }
    function rouse(i) {
      i.quiet = 0; if (!i.asleep || frozen) return;
      i.asleep = false; i.light = 1 / i.mass; i.b.setBodyType(RAPIER.RigidBodyType.Dynamic, true); read(i);
    }
    /* The space a body takes up. */
    function space(i) {
      if (i.asleep && i.box) return i.box;
      const lo = [0, 0, 0], hi = [0, 0, 0], points = i.now?.map(e => e.from);
      for (let k = 0; k < 3; k++) { const size = i.edges ? THICK : i.guest ? .5 : 1.7 * i.up / FRIEND.middle, at = points ? points.map(p => p[k]) : [i.x[k]]; lo[k] = Math.min(...at) - size; hi[k] = Math.max(...at) + size; }
      return i.box = { lo, hi };
    }
    const beside = (a, b, room) => { for (let k = 0; k < 3; k++) if (a.lo[k] > b.hi[k] + room || b.lo[k] > a.hi[k] + room) return false; return true; };
    function drowse() {
      const movers = [];
      for (const i of bodies) {
        if (i.asleep) continue;
        const speed = speedOf(i), mine = i === hand?.a;
        i.quiet = mine || speed > REST.speed ? 0 : i.quiet + PULL.every * STEP;
        if (mine || speed > SLEEP.stirs) movers.push({ box: space(i), room: SLEEP.near + speed * SLEEP.ahead, i });
      }
      for (const { a, b, ends } of bonds) if (a.asleep !== b.asleep && ends.some(h => !h.rest || !h.gap || apart(h.gap, h.rest) > SLEEP.pulled)) rouse(a.asleep ? a : b);
      const drawn = new Set(pulls.flatMap(h => [h.a, h.b]));
      for (const i of bodies) {
        if (!i.edges || !i.asleep && i.quiet < (drawn.has(i) ? SLEEP.drawn : SLEEP.after)) continue;
        const near = movers.some(m => m.i !== i && beside(m.box, space(i), m.room));
        if (near) rouse(i); else if (!i.asleep) doze(i);
      }
    }
    let steadied = new Set();
    function steady() {
      const was = steadied, next = neighbours(); steadied = new Set();
      const held = hand?.a.edges && hand.a, seen = new Set(held ? [held] : bodies);
      let own = 0;
      const settle = group => {
        const mass = group.reduce((sum, i) => sum + i.mass, 0);
        if (mass < STEADY.mass) return 0;
        for (const i of group) steadied.add(i);
        return mass;
      };
      if (held) { const rest = [...together(held, next)].filter(i => i !== held); rest.forEach(i => seen.add(i)); own = settle(rest); }
      for (const i of bodies) if (i.edges && !seen.has(i)) { const group = [...together(i, next)]; group.forEach(j => seen.add(j)); settle(group); }
      for (const i of was) if (!steadied.has(i)) i.b.setLinearDamping(AIR.slide);
      for (const i of steadied) if (!was.has(i)) i.b.setLinearDamping(STEADY.most);
      for (const bond of bonds) {
        const mine = held && (bond.a === held || bond.b === held);
        const grip = ticks < bond.fresh ? CLICK.grip : own && mine && !hand.stuck ? STEADY.grip : held && !mine ? STEADY.rest : 1;
        for (const h of bond.ends) h.strength = MAGNET.strength * bond.size / 2 * grip;
      }
    }
    /* The best gap for the held tile: two edges that meet in a corner of its shape, close to where the finger points. */
    function gapFor(held, own, crowded) {
      const { from } = hand, aimed = sub(sub(hand.spot, hand.arm), from), way = add([0, 0, 0], aimed, 1 / length(aimed)), beside = p => { const d = sub(p, from); return length(add(d, way, -dot(d, way))); };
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
          /* A square fits the same gap in eight ways: take the one that needs the least turning. */
          const spots = [[f.i, c.at, v], [f.i, first, p], [g.i, second, q]];
          const turning = spots.reduce((sum, [, mine, to]) => sum + length(sub(mul(held.M, mine), sub(to, middle))), 0) / 3;
          const deep = dot(sub(middle, from), way), score = off + Math.abs(deep - hand.depth) * .1 + turning * .15;
          if (!(best?.score <= score)) best = { score, deep, middle, spots };
        }
      } });
      return best;
    }
    /* Look for free edges near each other. The ones that touch join, the others start to pull. */
    function seek() {
      const shapes = bodies.filter(i => i.edges), linked = new Set(bonds.map(b => key(b.a, b.b))), found = [];
      const own = hand?.a.edges && together(hand.a), mates = new Map();
      for (const i of shapes) if (!i.asleep || !i.now) i.now = i.edges.map(e => { const from = add(i.x, mul(i.M, e.from)), to = add(i.x, mul(i.M, e.to)); return { size: e.size, from, to, middle: add(add([0, 0, 0], from, .5), to, .5), inside: mul(i.M, e.inside) }; });
      const mate = (i, e, inside) => { const at = i.now[e]; mates.has(at) ? mates.get(at).push(inside) : mates.set(at, [inside]); };
      for (const { a, ea, b, eb } of bonds) if (!hand?.stuck || a !== hand.a && b !== hand.a) { mate(a, ea, b.now[eb].inside); mate(b, eb, a.now[ea].inside); }
      /* No room where another tile already lies the same way. */
      const crowded = (e, inside) => dot(e.inside, inside) > FOLDED || !!mates.get(e)?.some(m => dot(m, inside) > FOLDED);
      let aim = null;
      const catching = hand?.leaving || hand?.turning || hand?.moving ? 0 : hand ? 1 - Math.min(1, Math.max(0, (hand.speed - PASSING.slow) / (PASSING.fast - PASSING.slow))) : 1;
      shapes.forEach((a, n) => { for (const b of shapes.slice(0, n)) {
        if (a.asleep && b.asleep) continue;
        const held = hand && (a === hand.a || b === hand.a), reach = !held ? PULL.near : hand.floating ? FLOAT.reach : PULL.held, pair = key(a, b);
        if (apart(a.x, b.x) > 4.6 + (held ? AIM.depth : 0) || linked.has(pair) || parted.get(pair) > ticks) continue;
        a.now.forEach((e, ea) => b.now.forEach((f, eb) => {
          /* Too far apart to pull, however they lie. */
          if (!held && apart(e.middle, f.middle) > reach + Math.abs(e.size - f.size) / 2) return;
          const m = meet(e, f);
          if (!m || crowded(e, f.inside) || crowded(f, e.inside)) return;
          if (m.gap < reach && (!held || catching)) found.push({ ...m, a, ea, b, eb, e, f, pair, reach, ease: held ? catching : 1 });
          if (!held || !hand.way || own.has(a) && own.has(b)) return;
          const way = a === hand.a ? m.way : add([0, 0, 0], m.way, -1), deep = dot(way, hand.way), beside = length(add(way, hand.way, -deep));
          const other = a === hand.a ? b : a, side = a === hand.a ? eb : ea, same = hand.aim?.tile === other && hand.aim.edge === side, score = beside + Math.abs(deep) * .1 - (same ? AIM.keep : 0);
          if (beside < AIM.beside && Math.abs(deep) < AIM.depth && !(aim?.score < score)) aim = { deep, score, edge: side, tile: other };
        }));
      } });
      let gap = own && hand.way && !hand.floating && catching > 0 && gapFor(hand.a, hand.stuck ? new Set([hand.a]) : own, crowded);
      /* A tile that clicked onto some edge on its way lets go again when the finger points at a gap it fits. */
      if (gap && hand.stuck) {
        if (length(sub(gap.middle, hand.a.x)) < GAP.moves) gap = null;
        else {
          const mine = b => b.a === hand.a || b.b === hand.a;
          for (const b of bonds) if (mine(b)) parted.set(key(b.a, b.b), ticks + PULL.again / STEP / 2);
          bonds = bonds.filter(b => !mine(b)); hand.stuck = hand.joined = false; hand.angle = hand.a.M;
        }
      }
      const arrived = gap && gap.spots.every(([, mine, to]) => length(sub(add(hand.a.x, mul(hand.a.M, mine)), to)) < GAP.joins);
      if (hand) { hand.drawn = !!gap; slip(!!gap || !!own && own.size === 1); }  // a loose tile passes by the others
      if (hand) {
        hand.aim = gap ? null : aim;
        if (hand.wanted != null) hand.goal = hand.wanted;
        else if (gap) hand.goal = gap.deep;
        else hand.goal = aim && !hand.stuck && catching ? Math.max(1, hand.depth + aim.deep * catching) : hand.depth;
        hand.near = found.some(m => m.a === hand.a || m.b === hand.a);
      }
      pulls = [];
      const busy = new Set();
      for (const m of found.sort((p, q) => p.gap - q.gap)) {
        if (busy.has(m.e) || busy.has(m.f) || linked.has(m.pair)) continue;
        if (gap && !arrived && (m.a === hand.a || m.b === hand.a)) continue;
        busy.add(m.e); busy.add(m.f); linked.add(m.pair);
        if (m.gap < PULL.click) {
          bonds.push({ ...join(m.a, m.ea, m.b, m.eb, m.mine, m.theirs, m.size), fresh: ticks + CLICK.time / STEP });
          joined++; rouse(m.a); rouse(m.b);
          if (hand && (m.a === hand.a || m.b === hand.a)) {
            hand.stuck = true; hand.angle = hand.a.M;
            hand.a.v = add([0, 0, 0], hand.a.v, CLICK.keeps); hand.a.w = add([0, 0, 0], hand.a.w, CLICK.keeps);
          }
        }
        else for (let i = 0; i < 2; i++) {
          const h = hold(m.a, m.b, m.mine[i], 0, DRAW, m.theirs[i]);
          h.reach = m.reach; h.most = PULL.strength * m.size / 2 * m.ease; pulls.push(h);
        }
      }
      /* Drawn towards places in the room, not towards the tiles there, so the build is not pulled apart. */
      if (gap) for (const [, mine, to] of gap.spots) {
        const h = hold(hand.a, null, add(hand.a.x, mul(hand.a.M, mine)), GAP.strength, DRAW);
        h.to = to; h.most = GAP.strength; h.reach = Infinity; pulls.push(h);
      }
    }
    /* A loose tile in the hand slides past the others instead of ramming them. */
    let slips = null;
    function slip(on) {
      if (!!slips === on) return;
      const item = slips ?? hand.a;
      for (const c of item.solid ?? []) c.setCollisionGroups(on ? group(CORE, 0) : group(CORE, CORE | TOY));
      slips = on ? item : null;
    }
    const attached = () => bonds.some(b => b.a === hand.a || b.b === hand.a);
    /* The hand sits on the line from the eye through the finger, and never goes under the floor. */
    function follow() {
      if (hand.floating) { hand.speed = 0; hand.spot = add(hand.spot, sub(hand.floating, hand.spot), 1 - Math.exp(-STEP / WRIST.glide)); return; }
      const k = 1 - Math.exp(-STEP / WRIST.glide), was = hand.spot;
      hand.from = add(hand.from, sub(hand.finger.from, hand.from), k);
      const way = add(hand.way, sub(hand.finger.way, hand.way), k);
      hand.way = add([0, 0, 0], way, 1 / length(way));
      const lowest = hand.way[1] < 0 ? (.1 - hand.from[1]) / hand.way[1] : Infinity;
      const deeper = (hand.goal - hand.depth) * (1 - Math.exp(-STEP / WRIST.deepen)), most = WRIST.reach * STEP;
      hand.depth += Math.max(-most, Math.min(most, deeper));
      if (hand.depth > lowest) hand.depth = lowest;
      if (hand.goal > lowest) hand.goal = lowest;
      hand.spot = add(hand.from, hand.way, hand.depth);
      const step = sub(hand.spot, was), aside = length(add(step, hand.way, -dot(step, hand.way))) / STEP;
      hand.speed += (aside - hand.speed) * (1 - Math.exp(-STEP / .08));
    }
    /* A tile that is still attached is pulled at the point under the finger. A loose one is carried by its middle,
       with that point kept under the finger, so the pull never twists it. */
    function carry() {
      const { a } = hand, loose = hand.free && a.edges;
      if (!hand.drawn) hand.arm = mul(a.M, hand.point);
      hand.la = loose ? [0, 0, 0] : hand.point;
      hand.to = loose ? sub(hand.spot, hand.arm) : hand.spot;
      /* However it is turned, a loose tile stays above the floor. */
      if (loose) hand.to[1] = Math.max(hand.to[1], FLOAT.above - Math.min(...a.edges.map(e => dot(a.M[1], e.from))));
    }
    /* Keep the held tile at its angle. */
    function wrist() {
      const { a, angle } = hand, axis = [0, 1, 2].reduce((sum, i) => add(sum, cross(column(angle, i), column(a.M, i)), .5), [0, 0, 0]);
      const sine = length(axis), cosine = ([0, 1, 2].reduce((sum, i) => sum + dot(column(angle, i), column(a.M, i)), 0) - 1) / 2;
      hand.off = sine > 1e-6 ? add([0, 0, 0], axis, Math.atan2(sine, cosine) / sine) : [0, 0, 0];
      hand.J = inverse(a.I);
      hand.twist = [0, 0, 0];
      hand.grip = hand.drawn || !hand.free || a.guest ? 0 : (hand.near || hand.stuck ? WRIST.near : WRIST.firm) * Math.max(1, a.mass ** 2);
      if (!hand.grip) hand.angle = a.M;
    }
    function steer() {
      if (!hand.grip) return;
      const want = mul(hand.J, add(hand.a.w, hand.off, TWIST.rate));
      const next = clamp(add(add([0, 0, 0], hand.twist, 1 - TWIST.fade), want, -TWIST.mass), hand.grip * STEP), d = sub(next, hand.twist);
      hand.twist = next;
      hand.a.w = add(hand.a.w, mul(hand.a.I, d));
    }

    function tick() {
      ticks++;
      for (const i of bodies) {
        if (i.asleep) continue;
        read(i);
        if (i !== hand?.a || !hand.free || i.guest) i.v[1] -= GRAVITY * STEP;  // a loose tile weighs nothing in the hand
        if (i.guest?.careful) {
          const lean = cross(column(i.M, 1), [0, 1, 0]), k = 1 - Math.exp(-STEP * 30);
          i.w = add(i.w, sub(add([0, 0, 0], lean, GUEST.upright), i.w), k); i.v = [i.v[0] * (1 - STEP * GUEST.soft), i.v[1], i.v[2] * (1 - STEP * GUEST.soft)];
        }
      }
      if (ticks % PULL.every === 0) {
        seek(); steady();
        /* Two tiles that fell asleep just now stop pulling at each other: neither can move, so there is nothing to work out (it would divide by zero). */
        if (!frozen) { drowse(); pulls = pulls.filter(h => !h.a.asleep || !h.b.asleep); }
      }
      const before = bonds.length;
      let active = bonds.filter(bond => !bond.a.asleep || !bond.b.asleep);
      for (const bond of active) {
        const { a, b, twist } = bond;
        for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) work[i][k] = a.I[i][k] + b.I[i][k];
        inverseInto(bond.J ??= matrix(), work);
        twist[0] = twist[1] = twist[2] = 0;
        ready(bond.ends[0]); ready(bond.ends[1]);
      }
      const torn = new Set(active.filter(bond => bond.ends.some(h => length(h.gap) >= MAGNET.reach)));
      for (const { a, b, ends } of torn) {
        parted.set(key(a, b), ticks + PULL.again / STEP);
        for (const h of ends) { push(h.a, h.ra, h.pull, -1); push(h.b, h.rb, h.pull, 1); }
        rouse(a); rouse(b);
      }
      if (torn.size) { bonds = bonds.filter(bond => !torn.has(bond)); active = active.filter(bond => !torn.has(bond)); }
      dropped += before - bonds.length;
      for (const h of pulls) { ready(h); h.strength = h.most * Math.max(0, 1 - length(h.gap) / h.reach); }
      if (hand) {
        const joined = attached();
        hand.free = !joined || hand.stuck;
        follow();
        if (hand.joined && !joined) hand.leaving = { at: hand.spot, until: ticks + LEAVING.time / STEP };
        else if (hand.leaving && !hand.floating && (ticks > hand.leaving.until || length(sub(hand.spot, hand.leaving.at)) > LEAVING.far)) hand.leaving = null;
        hand.joined = joined;
        if (joined) hand.since ??= ticks; else hand.since = null;
        carry();
        ready(hand);
        const deep = dot(hand.gap, hand.way);
        if (length(add(hand.gap, hand.way, -deep)) > STUCK.leave || !attached()) hand.stuck = false;
        const loose = !attached();
        wrist();
        hand.strength = hand.stuck ? STUCK.strength : hand.drawn ? GAP.hand : hand.a.guest ? GUEST.hand : (loose && hand.a.edges ? HAND.carry : HAND.strength) * Math.max(1, hand.a.mass);
      }
      for (let n = 0; n < passes; n++) {
        if (hand) { solve(hand); steer(); }
        pulls.forEach(solve);
        for (const bond of active) { rub(bond); solve(bond.ends[0]); solve(bond.ends[1]); }
      }
      for (const i of bodies) if (!i.asleep) { i.b.setLinvel(xyz(i.v), true); i.b.setAngvel(xyz(i.w), true); }
      world.step();
    }

    const wake = () => { calm = 0; };
    return {
      /* Move time on. Slow devices get slow motion instead of ever longer frames. Tells how many magnets let go and how many joined. */
      advance(seconds) {
        dropped = joined = 0;
        for (const g of guests.values()) if (g.item) g.calm = length(list(g.b.linvel())) < GUEST.slow && length(list(g.b.angvel())) < GUEST.slow * 4 ? g.calm + seconds : 0;
        if (calm > REST.time && (!hand || hand.floating)) return { dropped, joined };
        const before = ticks, began = performance.now();
        for (spare = Math.min(spare + seconds, 1 / 30); spare >= STEP; spare -= STEP) tick();
        const moving = bodies.some(i => !i.asleep && (length(list(i.b.linvel())) > REST.speed || length(list(i.b.angvel())) > REST.speed * 2));
        calm = moving ? 0 : calm + (ticks - before) * STEP;
        if (guests.size) bowl();
        cost += (performance.now() - began - cost) * .1;
        if (cost > PASSES.busy) passes = PASSES.least; else if (cost < PASSES.spare) passes = PASSES.most;
        if (hand?.floating && hand.since && !hand.turning && !hand.moving && ticks > hand.since + FLOAT.settle / STEP) this.release();
        fetch();
        return { dropped, joined };
      },
      get resting() { return calm > REST.time && (!hand || !!hand.floating); },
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
      /* Everything needed to come back to this moment, as plain data: it also fits a new simulation of the same tiles. */
      snapshot() {
        return {
          tiles: this.tiles(), friend: this.friend(), poses: bodies.slice(0, built).map(i => ({ x: i.x, turn: { ...i.b.rotation() } })),
          bonds: bonds.map(({ a, b, ea, eb, size, ends }) => ({ a: bodies.indexOf(a), b: bodies.indexOf(b), ea, eb, size, mine: ends.map(h => h.la), theirs: ends.map(h => h.lb) })),
          floating: hand?.floating ? { n: bodies.indexOf(hand.a), angle: hand.angle } : null
        };
      },
      restore({ poses, bonds: kept, floating }) {
        this.release();
        bodies.slice(0, built).forEach((i, n) => {
          rouse(i); i.box = null;
          i.b.setTranslation(xyz(poses[n].x), true); i.b.setRotation(poses[n].turn, true);
          i.b.setLinvel(xyz([0, 0, 0]), true); i.b.setAngvel(xyz([0, 0, 0]), true);
        });
        fetch();
        parted.clear();
        const place = (item, l) => add(item.x, mul(item.M, l));
        bonds = kept.map(k => { const a = bodies[k.a], b = bodies[k.b]; return join(a, k.ea, b, k.eb, k.mine.map(l => place(a, l)), k.theirs.map(l => place(b, l)), k.size); });
        if (!floating) return;
        const { x } = bodies[floating.n];
        this.grab(floating.n, x, add(x, [0, 0, 1], 9), [0, 0, -1]);
        hand.leaving = { at: x, until: Infinity };
        this.float();
        hand.angle = floating.angle;
      },
      /* Hold body n at a point, seen from the eye. Then lead it with the line from the eye through the finger.
         The friend comes after the last tile. */
      grab(n, point, from, way) {
        const leaving = hand?.floating && hand.a === bodies[n] && hand.leaving && { at: point, until: ticks + LEAVING.time / STEP };
        this.release(); rouse(bodies[n]);
        hand = hold(bodies[n], null, point, HAND.strength * Math.max(1, bodies[n].mass), GRIP);
        const depth = dot(sub(point, from), way);
        Object.assign(hand, { from, way, depth, goal: depth, finger: { from, way }, spot: point, point: hand.la, arm: sub(point, bodies[n].x), speed: 0, angle: bodies[n].M, twist: [0, 0, 0], leaving });
        hand.a.b.setAngularDamping(HAND.calm); steady(); wake();
      },
      /* depth: how far from the eye it should go, if the caller knows better than the magnets. */
      lead(from, way, depth) { if (hand) { hand.finger = { from, way }; if (depth != null) hand.goal = hand.wanted = depth; } wake(); },
      /* Let go of a loose tile without dropping it. One that was only just pulled off waits to be moved
         before its magnets work again, or it would jump right back. False if the held thing is not a loose tile. */
      float() {
        if (!hand?.a.edges || attached()) return false;
        Object.assign(hand, { floating: hand.a.x, spot: hand.a.x, point: [0, 0, 0], arm: [0, 0, 0], aim: null, angle: hand.drawn ? hand.a.M : hand.angle });
        wake();
        return true;
      },
      /* The floating tile: which one, where, and which way its sides and its face point. */
      get floating() { return hand?.floating ? { n: bodies.indexOf(hand.a), at: hand.a.x, axes: [0, 1, 2].map(i => column(hand.a.M, i)) } : null; },
      /* Turn it around an axis of the room. While a finger turns it, its magnets wait. */
      turn(axis, angle) {
        if (!hand?.floating) return;
        hand.turning ??= hand.angle;
        hand.turning = rotated(hand.turning, axis, angle);
        hand.angle = straightened(hand.turning);
        wake();
      },
      /* Move it along an axis of the room. While a finger moves it, its magnets wait. */
      shift(axis, distance) {
        if (!hand?.floating) return;
        const to = add(hand.floating, axis, distance), wide = FLOOR.half - 2;
        hand.moving = true;
        hand.floating = [Math.max(-wide, Math.min(wide, to[0])), Math.max(FLOAT.above, Math.min(FLOAT.top, to[1])), Math.max(-wide, Math.min(wide, to[2]))];
        wake();
      },
      /* The finger is off the tile again. If it was really moved, its magnets work again. */
      placed() {
        if (hand?.moving && hand.leaving && length(sub(hand.floating, hand.leaving.at)) > FLOAT.moved) hand.leaving = null;
        if (hand) hand.turning = hand.moving = null;
        wake();
      },
      /* A guest comes in, by any name. tall: how high it is. */
      welcome(id, tall) {
        const round = Math.min(GUEST.round, tall / 2 - .02), b = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -50, 0)
          .setAdditionalMassProperties(GUEST.mass, xyz([0, 0, 0]), xyz(Array(3).fill(GUEST.spin)), { x: 0, y: 0, z: 0, w: 1 }).setLinearDamping(AIR.slide).setAngularDamping(GUEST.roll).setCanSleep(false).setCcdEnabled(true));
        const c = world.createCollider(RAPIER.ColliderDesc.capsule(Math.max(.01, tall / 2 - round), round).setDensity(0).setFriction(.7).setRestitution(.3).setSensor(true).setCollisionGroups(group(TOY, CORE | TOY | GROUND)), b);
        guests.set(id, { b, c, up: tall / 2, item: null, calm: 0 });
      },
      dismiss(id) { const g = guests.get(id); if (!g) return; this.settle(id); world.removeRigidBody(g.b); guests.delete(id); },
      /* Where a walking guest is now. */
      stand(id, [x, y, z], face) {
        const g = guests.get(id); if (!g || g.item) return;
        g.b.setTranslation({ x, y: y + g.up + .02, z }, false); g.b.setRotation({ x: 0, y: Math.sin(face / 2), z: 0, w: Math.cos(face / 2) }, false);
      },
      /* A loose guest: where its feet are, how it is turned, and for how long it has been lying still. Null while it walks. */
      guest(id) {
        const g = guests.get(id); if (!g?.item) return null;
        const turn = g.b.rotation(); return { at: add(list(g.b.translation()), column(turned(turn), 1), -g.up), middle: list(g.b.translation()), turn, still: hand?.a === g.item ? 0 : g.calm, careful: g.careful };
      },
      /* The hand takes a guest, as it takes the friend. */
      grabGuest(id, point, from, way) { const g = guests.get(id); if (!g) return; loosen(g); burden(g, GUEST.heavy); g.careful = false; this.grab(bodies.indexOf(g.item), point, from, way); },
      loosen(id, speed) { const g = guests.get(id); if (g) loosen(g, speed); },
      /* It walks by itself again. */
      settle(id) {
        const g = guests.get(id); if (!g?.item) return;
        if (hand?.a === g.item) this.release();
        burden(g, GUEST.mass);
        bodies.splice(bodies.indexOf(g.item), 1); g.item = null;
        g.b.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, false); g.c.setSensor(true);
      },
      /* gently: a guest in the hand is put down, not thrown. */
      release(gently = false) {
        if (hand?.a.guest) {
          const { b, guest } = hand.a, v = clamp(list(b.linvel()), GUEST.throw); guest.careful = gently || length(v) < GUEST.gentle;
          b.setLinvel(xyz(guest.careful ? [0, Math.min(0, v[1]), 0] : v), true);
        }
        hand?.a.b.setAngularDamping(hand.a.guest ? GUEST.roll : AIR.turn); slip(false); hand = null; pulls = []; steady(); wake();
      },
      poke(n, point, way, speed = 22) {
        const i = bodies[n]; rouse(i);
        i.b.applyImpulseAtPoint(xyz(add([0, 0, 0], way, speed * i.mass)), xyz(point), true); wake();
      },
      free() { world.free(); }
    };
  }
  return { create };
})();
