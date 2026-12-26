/* Handles around a tile, like the ones in Blender: three rings to turn it and three arrows to move it.
   Only draws them and turns finger moves into angles and distances. What is moved is up to the caller. */
window.tileHandles = (G, scene, project) => {
  const COLOR = ['#f0142d', '#12a83a', '#0a63ff'], ACTIVE = '#ffb300', DOTS = 72;
  /* In pixels, so they look the same from near and far. */
  const WIDE = { line: 3, active: 5, tip: 15, long: 22 }, NEAR = { away: 26, overTile: 13 };
  /* Seen almost from its end, an arrow cannot be dragged. Seen at a slant, it never runs far ahead of the finger. */
  const SLANT = { hidden: .28, least: .6 };
  /* The arrows stick out of the rings. In ring sizes. */
  const ARROW = { from: 1.06, to: 1.42 };
  const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), vec = a => new G.Vector3(...a);
  const group = new G.Group(), paint = c => new G.MeshBasicMaterial({ color: new G.Color(c), transparent: true, depthTest: false, depthWrite: false });
  const part = (geometry, material) => { const m = new G.Mesh(geometry, material); m.renderOrder = 1e6; m.matrixAutoUpdate = false; m.frustumCulled = false; group.add(m); return m; };
  const stemShape = new G.CylinderGeometry(.5, .5, 1, 10), tipShape = new G.ConeGeometry(.5, 1, 18);
  const rings = COLOR.map(c => part(new G.BufferGeometry(), paint(c)));
  const arrows = COLOR.map(c => { const material = paint(c); return { material, stem: part(stemShape, material), tip: part(tipShape, material) }; });
  group.visible = false;
  scene.add(group);
  let now = null, active = null;

  /* Ring n lies across axis n, so it is spanned by the two other axes. */
  const frame = n => ({ at: now.at, size: now.size, axis: now.axes[n], u: now.axes[(n + 1) % 3], v: now.axes[(n + 2) % 3] });
  const point = (f, a) => add(add(f.at, f.u, Math.cos(a) * f.size), f.v, Math.sin(a) * f.size);
  const isActive = (kind, n) => active?.kind === kind && active.n === n;
  /* How an axis looks on the screen: pixels to the right and down for one step along it. */
  const seen = (at, axis) => { const [ax, ay] = project(add(at, axis, -.05)), [bx, by] = project(add(at, axis, .05)); return [(bx - ax) * 10, (by - ay) * 10]; };
  const pixels = () => Math.sqrt(now.axes.reduce((sum, a) => { const [x, y] = seen(now.at, a); return sum + x * x + y * y; }, 0) / 2) || 1;

  /* A ring keeps its line width, so its shape is made again when it looks clearly bigger or smaller. */
  function shapeRing(ring, thick) {
    const step = Math.round(Math.log(thick) / Math.log(1.15));
    if (ring.userData.step === step) return;
    ring.userData.step = step;
    ring.geometry.dispose();
    ring.geometry = new G.TorusGeometry(1, 1.15 ** step, 8, 96);
  }
  function draw() {
    const pixel = 1 / pixels();
    const look = (material, kind, n, fade = 1) => {
      material.color.set(isActive(kind, n) ? ACTIVE : COLOR[n]);
      material.opacity = (!active || isActive(kind, n) ? .95 : .3) * fade;
    };
    for (let n = 0; n < 3; n++) {
      const f = frame(n), { at, size, axis } = f, u = vec(f.u), v = vec(f.v), w = vec(axis);
      shapeRing(rings[n], (isActive('turn', n) ? WIDE.active : WIDE.line) / 2 * pixel / size);
      rings[n].matrix.makeBasis(u, v, w).scale(new G.Vector3(size, size, size)).setPosition(...at);
      look(rings[n].material, 'turn', n);
      const { stem, tip, material } = arrows[n], place = (mesh, wide, from, to) =>
        mesh.matrix.makeBasis(v, w, u).scale(new G.Vector3(wide, to - from, wide)).setPosition(...add(at, axis, (from + to) / 2));
      const end = ARROW.to * size;
      place(stem, (isActive('move', n) ? WIDE.active : WIDE.line) * pixel, 0, end);
      place(tip, WIDE.tip * pixel, end, end + WIDE.long * pixel);
      /* An arrow that points right at the eye cannot be dragged, so it fades away. */
      look(material, 'move', n, isActive('move', n) || usable(at, axis) ? 1 : .15);
    }
  }
  const usable = (at, axis) => Math.hypot(...seen(at, axis)) / pixels() > SLANT.hidden;

  return {
    /* state: {at, axes, size}, or null to hide them. */
    show(state) {
      now = state;
      group.visible = !!state;
      if (state) draw(); else active = null;
    },
    /* The ring or arrow under a finger, ready to be dragged. Over the tile itself the finger has to be more exact. */
    grab(x, y, overTile) {
      if (!now) return null;
      let best = null, most = overTile ? NEAR.overTile : NEAR.away;
      const pixel = 1 / pixels(), consider = (p, found) => {
        const [sx, sy] = project(p), d = Math.hypot(sx - x, sy - y);
        if (d < most) { most = d; best = { ...found(), x, y }; }
      };
      for (let n = 0; n < 3; n++) {
        const f = frame(n), { at, size, axis } = f;
        for (let i = 0; i < DOTS; i++) { const a = i / DOTS * 2 * Math.PI; consider(point(f, a), () => ({ ...f, kind: 'turn', n, a })); }
        if (!usable(at, axis)) continue;
        const from = ARROW.from * size, to = ARROW.to * size + WIDE.long * pixel;
        for (let i = 0; i <= 8; i++) { const along = from + (to - from) * i / 8; consider(add(at, axis, along), () => ({ ...f, kind: 'move', n, along })); }
      }
      active = best && { kind: best.kind, n: best.n };
      return best;
    },
    /* The finger that holds a ring or an arrow moves on: how far the tile turns or moves, along what is seen on the screen. */
    drag(hold, x, y) {
      const turning = hold.kind === 'turn', p = turning ? point(hold, hold.a) : add(hold.at, hold.axis, hold.along);
      const way = turning ? add(hold.u.map(v => -v * Math.sin(hold.a) * hold.size), hold.v, Math.cos(hold.a) * hold.size) : hold.axis;
      const [tx, ty] = seen(p, way), long = tx * tx + ty * ty, full = Math.max(long, hold.least ??= long * .4, turning ? 900 : (SLANT.least * pixels()) ** 2);
      const most = turning ? .6 : 1.5, by = Math.max(-most, Math.min(most, ((x - hold.x) * tx + (y - hold.y) * ty) / full));
      if (turning) hold.a += by; else hold.along += by;
      hold.x = x; hold.y = y;
      return by;
    },
    drop() { active = null; }
  };
};
