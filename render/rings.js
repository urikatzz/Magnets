/* Three coloured rings around a tile, to turn it with a finger, like the rotate tool in Blender.
   Only draws the rings and turns finger moves into angles. What is turned is up to the caller. */
window.turnRings = (G, scene, project) => {
  const COLOR = ['#f0142d', '#12a83a', '#0a63ff'], ACTIVE = '#ffb300', DOTS = 72;
  const NEAR = { ring: 30, overTile: 15 };  // how close a finger must be, in pixels
  const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
  const group = new G.Group(), rings = COLOR.map(c => {
    const line = new G.Mesh(new G.TorusGeometry(1, .04, 10, 96), new G.MeshBasicMaterial({ color: new G.Color(c), transparent: true, opacity: .95, depthTest: false, depthWrite: false }));
    line.renderOrder = 1e6;
    group.add(line);
    return line;
  });
  group.visible = false;
  scene.add(group);
  let now = null, active = -1;

  /* Ring n lies across axis n, so it is spanned by the two other axes. */
  const frame = n => ({ at: now.at, size: now.size, axis: now.axes[n], u: now.axes[(n + 1) % 3], v: now.axes[(n + 2) % 3] });
  const point = (f, a) => add(add(f.at, f.u, Math.cos(a) * f.size), f.v, Math.sin(a) * f.size);

  return {
    /* state: {at, axes, size}, or null to hide the rings. */
    show(state) {
      now = state;
      group.visible = !!state;
      if (!state) { active = -1; return; }
      rings.forEach((ring, n) => {
        const { u, v, axis } = frame(n), vec = a => new G.Vector3(...a);
        ring.matrixAutoUpdate = false;
        ring.matrix.makeBasis(vec(u), vec(v), vec(axis)).scale(new G.Vector3(state.size, state.size, state.size)).setPosition(...state.at);
        ring.material.color.set(n === active ? ACTIVE : COLOR[n]);
        ring.material.opacity = active < 0 || n === active ? .95 : .25;
      });
    },
    /* The ring under a finger, ready to be dragged. Over the tile itself the finger has to be more exact. */
    grab(x, y, overTile) {
      if (!now) return null;
      let best = null, most = overTile ? NEAR.overTile : NEAR.ring;
      for (let n = 0; n < 3; n++) {
        const f = frame(n);
        for (let i = 0; i < DOTS; i++) {
          const a = i / DOTS * 2 * Math.PI, [sx, sy] = project(point(f, a)), d = Math.hypot(sx - x, sy - y);
          if (d < most) { most = d; best = { ...f, n, a, x, y }; }
        }
      }
      if (best) active = best.n;
      return best;
    },
    /* How far the ring turns when the finger that holds it moves on: along the ring, as it looks on the screen. */
    drag(hold, x, y) {
      const [ax, ay] = project(point(hold, hold.a - .02)), [bx, by] = project(point(hold, hold.a + .02));
      const tx = (bx - ax) / .04, ty = (by - ay) / .04, full = Math.max(tx * tx + ty * ty, hold.least ??= (tx * tx + ty * ty) * .4, 900);
      const angle = Math.max(-.6, Math.min(.6, ((x - hold.x) * tx + (y - hold.y) * ty) / full));
      hold.a += angle; hold.x = x; hold.y = y;
      return angle;
    },
    drop() { active = -1; }
  };
};
