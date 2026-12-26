/* Physics for a build made of magnetic tiles. Knows nothing about the page or how things are drawn.

   Rapier moves the tiles and handles everything that bumps into something. The magnets are solved here, because
   the game has to know how hard each one is pulled: past its strength a magnet slips, and once the two edges
   are too far apart it lets go. Two magnets sit on every shared edge, so joined tiles swing like a hinge.

   A tile comes in as {m, outline, parts, core, heart}:
     m        [P, X, Y], where its corner sits and which way its sides run
     outline  its polygon; the magnets run along these edges
     parts    the same area as convex polygons
     core     the parts, a little smaller, so tiles that share an edge do not collide there
     heart    the parts, smaller again: full thickness here lets tiles lie on each other and still fold up */
window.magnetPhysics = (() => {
  const STEP = 1 / 240, PASSES = 14, GRAVITY = 20;
  const MAGNET = { strength: 25, reach: .22, friction: 1.6 };  // force of one magnet, distance it lets go, hinge drag
  const HAND = { strength: 170, stiffness: 5 };                // strong enough to pull a tile off its neighbours
  const THIN = .025, THICK = .065, SKIN = .055;                // half the thickness of a tile's core, its heart, and its full size on the floor
  const FLOOR = { half: 23, top: -SKIN, lawn: -.42 };
  const FRIEND = { mass: 3, inertia: [3, 1.6, 3], middle: 1.3 };
  const REST = { speed: .06, time: .8 };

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

  /* A soft pull towards zero error that stays steady at any stiffness. */
  function spring(hertz) {
    const w = 2 * Math.PI * hertz, a = 2 + STEP * w, b = STEP * w * a, c = 1 / (1 + b);
    return { rate: w / a, mass: b * c, fade: c };
  }
  const STIFF = spring(60), GRIP = spring(HAND.stiffness);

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
        .setLinearDamping(.15).setAngularDamping(.5).setCanSleep(false).setCcdEnabled(true));
      const item = { b, mass, inertia, x: place, v: [0, 0, 0], w: [0, 0, 0], M: null, I: null };
      bodies.push(item);
      return item;
    }
    const solid = (desc, item, groups) => world.createCollider(desc.setDensity(0).setFriction(.5).setRestitution(.05).setCollisionGroups(groups), item.b);

    for (const t of tiles) {
      const { area, middle, xx, yy } = weigh(t.parts), mass = area / 4, [, X, Y] = t.m;
      const item = body(at(t.m, middle), quaternion(X, Y, cross(X, Y)), mass, [mass * yy, mass * xx, mass * (xx + yy)]);
      item.middle = middle;
      for (const [polys, half] of [[t.core, THIN], [t.heart, THICK]]) for (const p of polys)
        solid(RAPIER.ColliderDesc.convexHull(plate(p, middle, half)), item, group(CORE, CORE | TOY));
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
    const hold = (a, b, p, strength, soft) => ({ a, b, la: local(a, p), lb: b && local(b, p), to: p, strength, soft, pull: [0, 0, 0] });
    const fetch = () => { for (const i of bodies) { i.x = list(i.b.translation()); i.M = turned(i.b.rotation()); } };
    fetch();

    let bonds = [], hand = null, calm = 0, spare = 0, dropped = 0;
    tiles.forEach((t, i) => tiles.slice(0, i).forEach((o, j) => {
      const mine = sides(t.outline).map(e => e.map(q => at(t.m, q))), theirs = sides(o.outline).map(e => e.map(q => at(o.m, q)));
      for (const e of mine) for (const f of theirs) {
        const s = shared(e, f);
        if (!s) continue;
        const [a, b] = [bodies[i], bodies[j]], inner = k => add(s.from, sub(s.to, s.from), k);
        bonds.push({ a, b, drag: MAGNET.friction * s.size / 2, twist: [0, 0, 0],
          ends: [inner(.08), inner(.92)].map(p => hold(a, b, p, MAGNET.strength * s.size / 2, STIFF)) });
      }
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

    function tick() {
      for (const i of bodies) {
        i.x = list(i.b.translation()); i.M = turned(i.b.rotation());
        i.v = list(i.b.linvel()); i.w = list(i.b.angvel());
        i.v[1] -= GRAVITY * STEP;
        const S = i.M.map(row => row.map((v, k) => v / i.inertia[k]));
        i.I = S.map(row => i.M.map(other => dot(row, other)));
      }
      const before = bonds.length;
      for (const bond of bonds) {
        bond.J = inverse(bond.a.I.map((row, i) => add(row, bond.b.I[i])));
        bond.twist = [0, 0, 0];
        bond.ends.forEach(ready);
      }
      bonds = bonds.filter(bond => {
        const kept = bond.ends.every(h => length(h.gap) < MAGNET.reach);
        if (!kept) for (const h of bond.ends) { push(h.a, h.ra, h.pull, -1); push(h.b, h.rb, h.pull, 1); }
        return kept;
      });
      dropped += before - bonds.length;
      if (hand) ready(hand);
      for (let n = 0; n < PASSES; n++) {
        if (hand) solve(hand);
        for (const bond of bonds) { rub(bond); solve(bond.ends[0]); solve(bond.ends[1]); }
      }
      for (const i of bodies) { i.b.setLinvel(xyz(i.v), true); i.b.setAngvel(xyz(i.w), true); }
      world.step();
    }

    const wake = () => { calm = 0; };
    return {
      /* Move time on. Slow devices get slow motion instead of ever longer frames. Returns how many magnets let go. */
      advance(seconds) {
        dropped = 0;
        if (calm > REST.time && !hand) return 0;
        for (spare = Math.min(spare + seconds, 1 / 30); spare >= STEP; spare -= STEP) {
          tick();
          const moving = bodies.some(i => length(list(i.b.linvel())) > REST.speed || length(list(i.b.angvel())) > REST.speed * 2);
          calm = moving ? 0 : calm + STEP;
        }
        fetch();
        return dropped;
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
      /* Hold body n at a point, and lead it there. The friend comes after the last tile. */
      grab(n, point) { hand = hold(bodies[n], null, point, HAND.strength * Math.max(1, bodies[n].mass), GRIP); wake(); },
      lead(point) { if (hand) hand.to = [point[0], Math.max(0, point[1]), point[2]]; wake(); },
      release() { hand = null; wake(); },
      poke(n, point, way, speed = 14) {
        const i = bodies[n];
        i.b.applyImpulseAtPoint(xyz(add([0, 0, 0], way, speed * i.mass)), xyz(point), true); wake();
      },
      free() { world.free(); }
    };
  }
  return { create };
})();
