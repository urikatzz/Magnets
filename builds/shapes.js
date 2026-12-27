/* Words for building with tiles, shared by all ready 3D builds.
   Sizes: a square is 2 wide, y is up, z points to the front. */
window.tileShapes = ({ T, thru }) => {
  const H = Math.sqrt(3), DEG = Math.PI / 180;
  const range = n => [...Array(n).keys()], both = f => [1, -1].flatMap(f), pick = (list, i) => list[i % list.length];
  /* 'blue' is a blue square, 'panes blue' a blue window, and so on. */
  const named = spec => spec.includes(' ') ? spec.split(' ') : ['sq', spec];
  const square = (spec, A, B, C) => { const [t, c] = named(spec); return thru(t, c, A, B, C); };
  const equi = (c, A, B, C) => thru('equi', c, A, B, C);
  const right = (c, corner, A, B) => thru('right', c, A, B, corner);
  const tall = (c, tip, A, B) => thru('tall', c, tip, A, B);

  /* A wall on the floor line a-b ([x, z] points), a flat tile, and a square room of four walls: front, right, back, left. */
  const wall = (spec, a, b, y = 0) => square(spec, [a[0], y + 2, a[1]], [b[0], y + 2, b[1]], [b[0], y, b[1]]);
  const flat = (spec, x, y, z) => square(spec, [x - 1, y, z - 1], [x + 1, y, z - 1], [x + 1, y, z + 1]);
  const room = (x, y, z, specs) => {
    const c = [[x - 1, z + 1], [x + 1, z + 1], [x + 1, z - 1], [x - 1, z - 1]];
    return specs.flatMap((s, i) => s ? [wall(s, c[i], c[(i + 1) % 4], y)] : []);
  };
  const roof = (x, y, z, colors) => {
    const c = [[x - 1, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z - 1], [x - 1, y, z - 1]];
    return colors.map((k, i) => equi(k, [x, y + Math.SQRT2, z], c[(i + 1) % 4], c[i]));
  };
  /* Side view builds: p = [x, y]. A plank reaches from the back to the front, the others stand in the front or back plane. */
  const at = (p, z) => [p[0], p[1], z];
  const plank = (spec, p, q) => square(spec, at(p, 1), at(p, -1), at(q, -1));
  const sideEqui = (c, z, p, q, r) => equi(c, at(p, z), at(q, z), at(r, z));
  const sideRight = (c, z, corner, p, q) => right(c, at(corner, z), at(p, z), at(q, z));
  /* A pyramid of four tall triangles. */
  const spire = (x, y, z, colors) => {
    const c = [[x - 1, y, z + 1], [x + 1, y, z + 1], [x + 1, y, z - 1], [x - 1, y, z - 1]], tip = [x, y + Math.sqrt(3.2 ** 2 - 1), z];
    return c.map((p, i) => tall(pick([].concat(colors), i), tip, c[(i + 1) % 4], p));
  };
  /* A standing picture. Every tile is 'shape colour turn left bottom', and turn is clockwise.
     at: [x, z] where the picture begins. way: which way it runs, 0 is to the right and 90 to the front. y: how high it stands. */
  const panel = (list, { at: [x0, z0] = [0, 0], way = 0, y: y0 = 0 } = {}) => list.trim().split(/\s*\/\s*/).map(item => {
    const [t, c, r, left, bottom] = item.split(' '), a = r * DEG, cs = Math.cos(a), sn = Math.sin(a);
    const q = T[t].poly.map(([u, v]) => [u * cs - v * sn, -(u * sn + v * cs)]), dx = +left - Math.min(...q.map(p => p[0])), dy = +bottom - Math.min(...q.map(p => p[1]));
    return thru(t, c, ...q.slice(0, 3).map(([u, v]) => [x0 + (u + dx) * Math.cos(way * DEG), y0 + v + dy, z0 + (u + dx) * Math.sin(way * DEG)]));
  });
  /* A wall that folds like a paper screen: [way, picture] for every part, each 2 wide unless a third number says how wide. */
  const screen = (at, parts) => {
    let [x, z] = at;
    return parts.flatMap(([way, list, wide = 2]) => { const out = panel(list, { at: [x, z], way }); x += wide * Math.cos(way * DEG); z += wide * Math.sin(way * DEG); return out; });
  };
  return { H, DEG, range, both, pick, named, square, equi, right, tall, wall, flat, room, roof, spire, at, plank, sideEqui, sideRight, panel, screen };
};
