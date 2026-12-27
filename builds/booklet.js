/* The models from the booklet that comes with the real set: 8 flat ones and 33 in 3D.
   The booklet shows each from one side only, so the far sides are filled in the way they most likely are.
   Everything stands by itself, also with Physics on: flat fronts have walls behind them, and roofs have sides.
   It also has a car base with wheels. That is not a tile here, so castle tops with their teeth down stand in for the wheels. */
window.booklet = (() => {
  const H = Math.sqrt(3);

  /* ---------- Flat: x to the right, y down ---------- */
  const flat = ({ T, B }) => {
    /* A tile whose first two corners lie at a and b. */
    const pin = (t, c, a, b) => {
      const { poly: [p, q], o } = T[t], r = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]), u = p[0] - o[0], v = p[1] - o[1];
      return { t, c, x: a[0] - u * Math.cos(r) + v * Math.sin(r), y: a[1] - u * Math.sin(r) - v * Math.cos(r), r: r * 180 / Math.PI };
    };
    const go = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k];
    const make = (id, name, fx, list, more = []) => { const b = B(id, name, fx, list); b.ps.push(...more); return b; };

    const s = Math.SQRT1_2;
    const turtle = make('bk-turtle', 'Turtle', 'rock', `right blue 270 0 0/sq yellow 0 2 0/right blue 0 4 0/sq red 0 0 2/sq green 0 2 2/sq blue 0 4 2/right red 180 0 4/sq red 0 2 4/right red 90 4 4/equi red 90 6 2/
      equi red 270 ${-H} 2/equi yellow 210 ${-H} 1/equi blue 150 ${-2 * H} 1/equi purple 90 ${-2 * H} 2/equi green 30 ${-2 * H} 3/equi orange 330 ${-H} 3/
      right red 225 .293 -1.121/right red 45 4.293 -1.121/right blue 225 .293 4.293/right blue 45 4.293 4.293`);

    const back = 2 * H, hip = -2 - H, crown = hip - 3.2, side = 2 / Math.hypot(1, 3.2);
    const camel = make('bk-camel', 'Camel', 'hop', `sq blue 0 0 0/sq green 0 0 -2/equi blue 0 0 ${hip}/equi blue 180 -1 ${hip}/tall yellow 0 -1 ${crown}/
      sq yellow 0 ${back} 0/sq red 0 ${back} -2/equi red 0 ${back} ${hip}/equi blue 180 ${back + 1} ${hip}`, [
      pin('right', 'blue', [1 + H, hip - 1], [2, -2]), pin('right', 'red', [back, -2], [1 + H, hip - 1]), pin('equi', 'red', [0, crown], [-side, crown + 3.2 * side])]);

    const peak = [2, -2 - 2 * H], long = Math.hypot(1, 3.2), low = [peak[0] - long / 2, peak[1] + long * H / 2], wide = 2 * Math.atan(1 / 3.2);
    const far = [peak[0] + long * Math.cos(2 * Math.PI / 3 + wide), peak[1] + long * Math.sin(2 * Math.PI / 3 + wide)], e = [(low[0] - far[0]) / 2, (low[1] - far[1]) / 2], n = [-e[1], e[0]];
    const elephant = make('bk-elephant', 'Little Elephant', 'rock', `half purple 90 0 0/half purple 90 2 0/sq red 0 0 -2/sq blue 0 2 -2/equi purple 0 0 ${-2 - H}/equi green 180 1 ${-2 - H}/equi red 0 2 ${-2 - H}/equi orange 0 1 ${-2 - 2 * H}`, [
      pin('tall', 'yellow', peak, low), pin('half', 'red', far, go(far, e)), pin('half', 'yellow', go(far, n, 2), go(go(far, n, 2), e))]);

    const rim = k => [2 * Math.sin(k * Math.PI / 3), -2 * Math.cos(k * Math.PI / 3)];
    const star = make('bk-star', 'Pinwheel Star', 'spin', 'equi yellow 0 0 0', ['yellow', 'green', 'red', 'orange', 'blue', 'purple'].flatMap((c, k) => {
      const a = rim(k), b = rim(k + 1), out = [b[1] - a[1], a[0] - b[0]];
      return [pin('equi', c, [0, 0], a), pin('right', k % 2 ? 'blue' : 'red', go(a, out), b)];
    }));
    star.ps.shift();

    /* A block of four with two round tops, standing on its corner. */
    const tip = ([x, y]) => [(x + y) * s, (y - x) * s], on = (t, c, a, b) => pin(t, c, tip(a), tip(b));
    const heart = make('bk-heart', 'Heart', 'hop', 'sq red 0 0 0', [on('sq', 'red', [0, 0], [2, 0]), on('sq', 'green', [2, 0], [4, 0]), on('sq', 'blue', [0, 2], [2, 2]), on('sq', 'yellow', [2, 2], [4, 2]),
      on('equi', 'red', [1, -H], [2, 0]), on('equi', 'red', [2, 0], [1, -H]), on('equi', 'blue', [3, -H], [4, 0]), on('equi', 'red', [4 + H, 1], [4, 2]), on('equi', 'blue', [4, 2], [4 + H, 1]), on('equi', 'blue', [4 + H, 3], [4, 4])]);
    heart.ps.shift();

    return [
      make('bk-robot', 'Block Robot', 'dance', 'sq yellow 0 4 0/sq yellow 0 0 2/sq blue 0 2 2/sq red 0 4 2/sq green 0 6 2/sq green 0 8 2/sq red 0 2 4/sq blue 0 4 4/sq yellow 0 6 4/sq red 0 4 6/sq green 0 2 8/sq yellow 0 6 8/sq blue 0 2 10/sq red 0 6 10'),
      turtle, camel, elephant, star, heart,
      make('bk-one', 'Number One', 'hop', 'right red 270 0 0/sq blue 0 2 0/sq green 0 2 2/sq yellow 0 2 4/sq red 0 0 6/sq red 0 2 6/sq yellow 0 4 6'),
      make('bk-letter', 'Letter A', 'hop', 'right red 270 0 0/sq blue 0 2 0/right red 0 4 0/sq red 0 0 2/sq yellow 0 4 2/sq red 0 0 4/sq green 0 2 4/sq yellow 0 4 4/sq blue 0 0 6/sq green 0 4 6')
    ];
  };

  /* ---------- 3D ---------- */
  const solid = ({ thru, v3, shapes }) => {
    const { DEG, range, both, square, equi, right, tall, wall, flat: lay, room, roof, spire, at, plank, sideEqui, sideRight, panel, screen } = shapes;
    const S = Math.SQRT2, four = c => [c, c, c, c];
    const quad = (c, z, p, q, r) => square(c, at(p, z), at(q, z), at(r, z));                       // a square seen from the side
    const slat = (c, p, q) => thru('half', c, at(p, 1), at(q, 1), at(q, -1));                       // half as long as a plank
    /* A tile on the edge a-b ([x, z] points) at height y that leans deg away from upright, towards out. */
    const lean = (t, c, a, b, y, [ox, oz], deg, high = t === 'castle' ? 1 : 2) => {
      const k = Math.sin(deg * DEG) * high, u = Math.cos(deg * DEG) * high, up = p => [p[0] + ox * k, y + u, p[1] + oz * k];
      return thru(t, c, up(a), up(b), [b[0], y, b[1]]);
    };
    /* Everything built so far, moved or turned about the upright line through 0. */
    const move = (ps, [x, y, z], turn = 0) => {
      const c = Math.cos(turn * DEG), s = Math.sin(turn * DEG), way = v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
      return ps.map(p => ({ ...p, m: [v3.add(way(p.m[0]), [x, y, z]), way(p.m[1]), way(p.m[2])] }));
    };
    /* The car base: 4 long, 2 wide, its top at height 1. */
    const base = () => [...both(s => [-2, 0].map(x => thru('castle', 'orange', [x + 2, 0, s], [x, 0, s], [x, 1, s]))), ...both(s => [thru('castle', 'orange', [2 * s, 0, 1], [2 * s, 0, -1], [2 * s, 1, -1])]), lay('orange', -1, 1, 0), lay('orange', 1, 1, 0)];
    /* A pyramid with sides of 4, four triangles on each. */
    const bigRoof = (y, colors) => range(4).flatMap(k => {
      const turn = ([x, h, z]) => { for (let i = 0; i < k; i++) [x, z] = [-z, x]; return [x, y + h, z]; }, put = (c, ...p) => equi(c, ...p.map(turn)), c = i => colors[(i + k) % colors.length];
      const tip = [0, 2 * S, 0], l = [-1, S, 1], r = [1, S, 1], L = [-2, 0, 2], M = [0, 0, 2], R = [2, 0, 2];
      return [put(c(0), l, M, L), put(c(1), M, l, r), put(c(2), r, R, M), put(c(3), tip, r, l)];
    });
    /* What keeps a flat front from falling over. Magnets fold like a hinge, so a wall needs tiles that stand square to it.
       fin: a wall straight back from the front at x, one colour for every level. slab: a tile from the front to the back, seen from the side it runs from p to q. */
    const fin = (x, specs, y = 0, z = 0) => specs.map((c, i) => wall(c, [x, z], [x, z - 2], y + 2 * i));
    const slab = (c, p, q, z = 0) => square(c, at(p, z), at(p, z - 2), at(q, z - 2));
    /* The two sloping sides behind a gable that is n wide at the bottom, one colour for every row. */
    const slopes = (x, y, n, colors, z = 0) => colors.flatMap((c, j) => [slab(c, [x + j, y + j * H], [x + j + 1, y + (j + 1) * H], z), slab(c, [x + 2 * n - j, y + j * H], [x + 2 * n - j - 1, y + (j + 1) * H], z)]);
    /* A pointed top that cannot fall over: two tall tiles that lean on each other, one at the front and one on the side s. */
    const peak = (c, x, y, z, s) => { const tip = [x, y + Math.sqrt(3.2 ** 2 - 1), z - 1]; return [tall(c, tip, [x + 1, y, z], [x - 1, y, z]), tall(c, tip, [x + s, y, z - 1 - s], [x + s, y, z - 1 + s])]; };
    /* A pointed front of triangles, n at the bottom, given row by row. */
    const gable = (x, y, rows) => rows.map((row, j) => row.split(' ').map((c, i) => `equi ${c} ${i % 2 ? 180 : 0} ${x + j + i} ${y + j * H}`).join('/')).join('/');
    /* Four L shapes around a window, 4 by 4. */
    const framed = (x, y, [tl, tr, bl, br], middle) => `ell ${bl} 90 ${x} ${y}/ell ${br} 0 ${x + 2} ${y}/ell ${tl} 180 ${x} ${y + 2}/ell ${tr} 270 ${x + 2} ${y + 2}/${middle} 0 ${x + 1} ${y + 1}`;

    /* ----- Page 2 ----- */
    const windmill = () => {
      const p = (x, y) => [x * S, 4 + S + y * S], sail = z => [[-1, 1, 1], [-2, 0, 0], [0, 0, 2]].map(([x, y]) => quad('green', z, p(x, y), p(x + 1, y + 1), p(x + 2, y)));
      return [...room(0, 0, 0, four('blue')), ...room(0, 2, 0, four('red')), ...room(2, 0, 0, ['yellow', 'yellow', 'yellow', null]), lay('yellow', 2, 2, 0), lay('blue', 0, 2, 0), lay('red', 0, 4, 0),
        ...both(z => [right('blue', at(p(0, 0), z), at(p(-1, -1), z), at(p(1, -1), z)), ...sail(z)]), plank('green', p(-1, 1), p(0, 2)), plank('green', p(0, 2), p(1, 1)), plank('blue', p(-1, -1), p(0, 0)), plank('blue', p(0, 0), p(1, -1)),
        sideRight('blue', 1, p(-1, 1), p(-2, 2), p(0, 2)), sideRight('red', 1, p(1, 1), p(2, 2), p(2, 0)), plank('red', p(1, 1), p(2, 2)), sideRight('red', 1, p(-1, -1), p(-2, -2), p(-2, 0))];
    };
    /* The body is a square on its corner, 2 thick, and so is the tail, but smaller. A yellow square joins them, and three fins below stand on the floor. */
    const goldfish = () => {
      const p = (x, h) => [x * S, (h + 2) * S], cells = [[0, 0, 'yellow'], [-1, 1, 'yellow'], [1, 1, 'orange'], [0, 2, 'orange'], [2, 0, 'yellow']];
      const fin = (c, x, h, up) => sideRight(c[0], 1, p(x, h), p(x - 1, h + up), p(x + 1, h + up)), other = (c, x, h, up) => sideRight(c[1], -1, p(x, h), p(x - 1, h + up), p(x + 1, h + up));
      const fins = (c, ...where) => [fin(c, ...where), other(c, ...where)], a = p(-1, 1), b = p(0, 2), tip = [(a[0] + b[0] - 3.2 * S) / 2, (a[1] + b[1] + 3.2 * S) / 2];
      return [...both(z => cells.map(([x, h, c]) => quad(c, z, p(x, h - 2), p(x + 1, h - 1), p(x, h)))),
        plank('yellow', p(0, -2), p(-1, -1)), plank('red', p(0, -2), p(1, -1)), plank('orange', a, b), plank('blue', b, p(1, 1)),
        ...both(z => sideEqui(z > 0 ? 'red' : 'purple', z, [-1.5 * S - H * S / 2, 2.5 * S + H * S / 2], p(-2, 0), a)), ...both(z => tall(z > 0 ? 'orange' : 'yellow', at(tip, z), at(a, z), at(b, z))),
        ...fins(['blue', 'red'], 1, -1, -1), ...fins(['red', 'orange'], 3, -1, -1), ...fins(['red', 'blue'], -1, -1, -1), ...fins(['yellow', 'yellow'], 2, 0, 1), ...both(z => quad('green', z, p(2, 0), p(3, 1), p(4, 0))), ...fins(['red', 'orange'], 4, 0, 1), ...fins(['orange', 'purple'], 4, 0, -1), plank('green', p(3, -1), p(4, 0))];
    };
    const camper = () => [...base(), ...room(-1, 1, 0, ['green', null, 'green', 'purple']), ...room(-1, 3, 0, ['orange', 'red', 'orange', 'yellow']), lay('yellow', -1, 5, 0),
      ...both(z => panel(`half red 90 0 1/panes ${z > 0 ? 'red' : 'blue'} 0 0 2`, { at: [0, z] })), ...panel('half purple 90 -1 1/slots green 90 -1 2', { at: [2, 0], way: 90 }), lay('green', 1, 4, 0), slat('orange', [2, 2], [2 + S / 2, 2 - S / 2])];
    const bus = () => [...base(), wall('panes blue', [-2, 1], [0, 1], 1), wall('panes red', [0, 1], [2, 1], 1), wall('green', [-2, -1], [0, -1], 1), wall('yellow', [0, -1], [2, -1], 1),
      wall('green', [-2, -1], [-2, 1], 1), wall('blue', [2, 1], [2, -1], 1), ...[0, 2].map(x => wall('red', [x, 1], [x, 3], 1)), lay('yellow', -1, 3, 0), lay('yellow', 1, 3, 0), lean('castle', 'purple', [2, 1], [2, -1], 1, [1, 0], 20)];
    const whale = () => {
      const top = [7, 2 + H], end = [6 + H, 1], far = [7 + H, 1 + H], fluke = 4 + H, back = [7 + H, 3 + H];
      return [...[['orange', 1], ['blue', 3], ['red', 5]].flatMap(([c, x]) => both(z => wall(c, [x - 1, z], [x + 1, z]))), lay('red', 1, 2, 0), lay('green', 3, 2, 0), lay('yellow', 5, 2, 0),
        ...both(z => sideEqui('green', z, [-H, 1], [0, 2], [0, 0])), plank('green', [0, 2], [-H, 1]), plank('blue', [0, 0], [-H, 1]),
        ...both(z => sideEqui('blue', z, end, [6, 0], [6, 2])), plank('red', [6, 0], end), ...both(z => quad(z > 0 ? 'orange' : 'yellow', z, [6, 2], top, far)), plank('yellow', [6, 2], top), plank('orange', end, far),
        plank('blue', top, [7, fluke]), ...both(z => [sideEqui('yellow', z, top, back, far), sideEqui('blue', z, [7, fluke], back, top)]), slat('blue', [7 + H - 1, 1], [7 + H - 1, 0]), plank('orange', far, back), plank('blue', back, [7, fluke]), right('red', [7, 2 + H, 1], [7, 2 + H, 3], [7, fluke, 1]), right('blue', [7, 2 + H, -1], [7, 2 + H, -3], [7, fluke, -1]),
        ...both(z => lay('red', 3, 0, 2 * z)), ...both(z => right('red', [4, 0, 3 * z], [2, 0, 3 * z], [4, 0, 5 * z]))];
    };
    const motorBoat = () => [...['red', 'green', 'blue', 'orange'].flatMap((c, i) => both(z => wall(c, [2 * i, z], [2 * i + 2, z]))), ...both(z => [sideRight('red', z, [0, 2], [-2, 2], [0, 0]), sideRight('blue', z, [8, 2], [10, 2], [8, 0])]),
      wall('red', [0, -1], [0, 1]), wall('blue', [8, 1], [8, -1]), lay('yellow', -1, 2, 0), lay('red', 9, 2, 0),
      ...both(z => panel('right red 270 0 2/panes red 0 2 2/panes red 0 4 2/right red 0 6 2', { at: [0, z] })), lay('yellow', 3, 4, 0), lay('yellow', 5, 4, 0), lay('blue', 1, 2, 0), lay('blue', 7, 2, 0), wall('blue', [2, -1], [2, 1], 2), wall('blue', [6, 1], [6, -1], 2)];

    /* ----- Page 3 ----- */
    const cornerCastle = () => [...room(1, 0, -1, ['yellow', 'green', 'yellow', 'red']), ...room(1, 2, -1, ['blue', 'purple', 'blue', 'green']), ...spire(1, 4, -1, 'yellow'),
      ...panel('sq yellow 0 0 0/sq red 0 0 2/equi purple 0 0 4/sq red 0 2 0/sq green 0 2 2/equi orange 0 2 4', { at: [2, -2] }), ...panel('sq red 0 0 0/sq blue 0 0 2/right red 0 2 0', { at: [6, -2], way: 90 }),
      ...panel('sq red 0 0 0/equi green 0 0 2', { at: [-H, 1], way: -30 }), lay('yellow', 1, 0, 1), lay('blue', 3, 0, 1), lay('purple', 5, 0, 1), lay('blue', 3, 0, -1), lay('green', 5, 0, -1)];
    const castleYard = () => [...panel('sq blue 0 0 0/right blue 270 0 2', { at: [0, -2] }), ...room(3, 0, -1, ['blue', 'red', 'blue', 'green']), ...roof(3, 2, -1, ['orange', 'red', 'orange', 'red']),
      ...room(5, 0, 1, ['green', 'yellow', 'green', 'red']), ...room(5, 2, 1, ['blue', 'yellow', 'blue', 'yellow']), ...spire(5, 4, 1, 'yellow'), ...panel('sq yellow 0 0 0', { at: [6, 2], way: 30 }),
      lay('red', 1, 0, -1), lay('red', 1, 0, 1), lay('green', 3, 0, 1), lay('yellow', -1, 0, -1), right('blue', [-2, 0, -2], [-4, 0, -2], [-2, 0, 0]), right('green', [0, 0, 2], [0, 0, 0], [-2, 0, 2]), right('purple', [4, 0, 2], [2, 0, 2], [4, 0, 4])];
    const tallDog = () => [...room(1, 0, 0, ['red', null, 'red', 'purple']), ...room(3, 0, 0, ['green', 'green', 'green', 'purple']), ...room(1, 2, 0, ['orange', null, 'yellow', 'orange']), ...room(3, 2, 0, ['blue', 'blue', 'blue', 'purple']),
      ...room(3, 4, 0, ['slots yellow', null, 'slots yellow', 'yellow']), ...room(5, 4, 0, ['green', 'blue', 'green', null]), lay('yellow', 1, 4, 0), lay('blue', 5, 4, 0), lay('yellow', 3, 6, 0), lay('green', 5, 6, 0),
      ...both(z => [sideRight(z > 0 ? 'red' : 'blue', z, [0, 0], [-2, 0], [0, 2]), sideRight(z > 0 ? 'red' : 'blue', z, [4, 0], [6, 0], [4, 2]), sideEqui('purple', z, [3, 6 + H], [4, 6], [2, 6])]), sideRight('orange', 1, [0, 4], [2, 4], [0, 6])];
    const puppy = () => [...room(1, 0, 0, ['green', 'yellow', 'blue', 'yellow']), ...room(1, 2, 0, ['blue', 'blue', 'blue', 'panes red']), lay('red', 1, 4, 0), ...room(3, 0, 0, ['yellow', 'yellow', 'yellow', null]), lay('yellow', 3, 2, 0),
      ...both(z => [sideRight(z > 0 ? 'blue' : 'red', z, [0, 0], [-2, 0], [0, 2]), sideRight('blue', z, [4, 0], [6, 0], [4, 2])]), sideRight('red', 1, [4, 2], [2, 2], [4, 4]),
      equi('red', [1, 4 - H * Math.cos(15 * DEG), 1 + H * Math.sin(15 * DEG)], [2, 4, 1], [0, 4, 1]), lean('castle', 'purple', [0, -1], [0, 1], 2, [-1, 0], 25)];
    const townHouse = () => [...panel(`sq yellow 0 2 0/sq green 0 4 0/slots yellow 90 0 2/sq blue 0 2 2/slots green 90 4 2/${gable(0, 4, ['blue red red blue blue', 'blue red red', 'yellow'])}`),
      ...panel('sq red 0 0 0/panes red 0 0 2/equi blue 0 0 4', { at: [0, -2], way: 90 }), ...panel('sq orange 0 0 0/sq blue 0 0 2/equi red 0 0 4', { at: [6, -2], way: 90 }), ...panel('panes purple 0 0 0', { at: [0, 0], way: 60 }),
      ...slopes(0, 4, 3, ['blue', 'red', 'yellow']), ...panel(gable(0, 4, ['blue red red blue blue', 'blue red red', 'yellow']), { at: [0, -2] }), ...panel('panes blue 0 0 0/slots yellow 90 2 0/panes green 0 4 0/slots green 90 0 2/panes red 0 2 2/slots yellow 90 4 2', { at: [0, -2] }), ...panel('castle orange 0 0 0/castle blue 0 2 0/castle blue 0 4 0', { at: [0, 2] }), ...panel('half red 90 0 0', { at: [0, 0], way: 90 }), ...panel('half orange 90 0 0', { at: [6, 0], way: 90 })];
    const twinRocket = () => [...both(z => panel(`tall orange 0 -2 0/tall yellow 180 -1 0/tall orange 0 0 0/panes red 0 -2 3.2/panes red 0 0 3.2/sq orange 0 -2 5.2/sq purple 0 0 5.2/right blue 270 -2 7.2/right orange 0 0 7.2/
        right blue 270 -6 0/sq ${z > 0 ? 'red' : 'blue'} 0 -4 0/slots green 90 2 0/right red 0 4 0`, { at: [0, z] })), ...both(s => [square(s > 0 ? 'orange' : 'blue', [2 * s, 7.2, 1], [2 * s, 7.2, -1], [(2 - S) * s, 7.2 + S, -1])]), ...peak('orange', -3, 2, 1, -1), ...peak('yellow', 3, 2, 1, 1),
      ...[-2, 2].flatMap(x => [wall('red', [x, -1], [x, 1], 3.2), wall(x > 0 ? 'purple' : 'green', [x, -1], [x, 1], 5.2)]), wall('blue', [-4, -1], [-4, 1]), wall('purple', [4, -1], [4, 1]), ...[-1, 1].map(x => lay('red', x, 3.2, 0)), lay('purple', -3, 2, 0), lay('green', 3, 2, 0), wall('red', [-2, -1], [-2, 1]), wall('green', [2, -1], [2, 1]), ...both(s => plank('yellow', [0, 0], [s * 2 / Math.hypot(1, 3.2), 6.4 / Math.hypot(1, 3.2)]))];

    /* ----- Page 4 ----- */
    const castleGate = () => {
      const tent = (x, c, d) => [lay('blue', x + 1, 6, -1), square(c, [x, 6, 0], [x + 1, 6 + H, 0], [x + 1, 6 + H, -2]), square(d, [x + 2, 6, 0], [x + 1, 6 + H, 0], [x + 1, 6 + H, -2])];
      return [...panel('sq blue 0 0 0/sq green 0 0 2/sq yellow 0 0 4/sq blue 0 2 2/panes blue 0 2 4/castle purple 0 2 6/sq yellow 0 4 0/sq green 0 4 2/sq red 0 4 4'), ...tent(0, 'green', 'purple'), ...tent(4, 'purple', 'yellow'),
        ...panel('sq red 0 0 0/slots yellow 90 0 2/right red 270 0 4', { at: [-1, H], way: -60 }), ...panel('sq red 0 0 0/slots green 90 0 2/right blue 0 0 4', { at: [6, 0], way: 60 }),
        ...fin(2, ['panes blue', 'green', 'panes yellow']), ...fin(4, ['panes yellow', 'panes red', 'panes blue']), ...panel('half red 90 0 0/half blue 90 0 1/slots green 90 0 2/sq yellow 0 0 4/half yellow 90 4 0/half purple 90 4 1/slots yellow 90 4 2/sq green 0 4 4', { at: [0, -2] })];
    };
    const archBridge = () => {
      const a = [1, 2 + H], b = [2, 2], c = [2 + H, 3], d = [1 + H, 3 + H], e = [3 + H, 3 + H], f = [3 + 2 * H, 2 + H], g = [2 + 2 * H, 2], x = 3 + 2 * H;
      return [...room(1, 0, 0, ['red', 'purple', 'red', 'yellow']), ...room(x, 0, 0, ['orange', 'yellow', 'red', 'blue']), ...both(z => [sideEqui('red', z, a, b, [0, 2]), quad('yellow', z, a, d, c), sideEqui('blue', z, c, d, e), quad('green', z, e, f, g), sideEqui('purple', z, f, [x + 1, 2], g)]),
        plank('blue', [0, 2], a), plank('purple', a, d), plank('orange', d, e), plank('orange', e, f), plank('red', f, [x + 1, 2]), plank('yellow', b, c), plank('green', c, g)];
    };
    const tank = () => {
      const y = S, out = (x, z) => [x, 0, z];
      const skirt = both(s => [['orange', 'yellow', 'purple'], ['red', 'orange', 'blue']][s > 0 ? 0 : 1].map((c, i) => { const x = 2 * i - 3; return square(c, [x, y, s], [x + 2, y, s], [x + 2, 0, s * (1 + S)]); }));
      const ends = both(s => square(s > 0 ? 'blue' : 'red', [3 * s, y, -1], [3 * s, y, 1], [s * (3 + S), 0, 1]));
      const corners = both(s => both(t => equi(s * t > 0 ? 'blue' : 'green', [3 * s, y, t], out(s * (3 + S), t), out(3 * s, t * (1 + S)))));
      return [lay('green', -2, y, 0), lay('slots green', 0, y, 0), lay('yellow', 2, y, 0), ...skirt, ...ends, ...corners, ...room(0, y, 0, four('panes red')), lay('blue', 0, y + 2, 0), tall('yellow', [2.2, y + 2.13, 0], [-1, y + 2.13, -1], [-1, y + 2.13, 1])];
    };
    const monster = () => {
      const up = (z, h) => [z, 2 + h * H], x1 = (x, [z, y]) => [x, y, z], A = [1, 2], B = [0, 2 + H], C = [-1, 2 + 2 * H], D = [-2, 2 + H], E = [-3, 2], M = [-1, 2];
      const slope = (c, p, q) => square(c, x1(-1, p), x1(1, p), x1(1, q));
      return [...room(0, 0, 0, ['green', 'purple', null, 'blue']), ...room(0, 0, -2, [null, 'blue', 'red', 'blue']), ...both(s => [['red', A, B, M], ['purple', B, D, M], ['orange', M, D, E], ['blue', C, D, B]].map(([c, ...p]) => equi(c, ...p.map(q => x1(s, q))))),
        slope('purple', A, B), slope('yellow', B, C), slope('orange', C, D), slope('red', D, E),
        /* The arms hold on to the upright edges of the body: on a slanted edge they would swing down. The legs stand in front of them. */
        ...both(s => [right(s > 0 ? 'red' : 'blue', [s, 2, 1], [3 * s, 2, 1], [s, 0, 1]), tall('yellow', [2 * s, 3.2, 1.4], [2 * s + 1, 0, 1.4], [2 * s - 1, 0, 1.4]), lay(s > 0 ? 'yellow' : 'green', 2 * s, 0, 2.4)])];
    };
    /* Like a house of cards: four tents, then three, two and one. */
    const cardTower = () => {
      const rows = [[['green', 'blue', 'red', 'green'], ['yellow', 'blue', 'yellow', 'green', 'yellow', 'green', 'red', 'blue']], [['blue', 'red', 'orange'], ['yellow', 'green', 'panes red', 'blue', 'blue', 'red']], [['yellow', 'green'], ['slots green', 'slots yellow', 'slots yellow', 'slots green']], [['red'], []]];
      return [...rows.flatMap(([floor, cards], j) => [...floor.map((c, i) => lay(c, j + 2 * i + 1, j * H, 0)), ...cards.map((c, i) => { const x = j + 2 * Math.floor(i / 2); return plank(c, [x + (i % 2 ? 2 : 0), j * H], [x + 1, (j + 1) * H]); })]),
        ...both(s => tall('yellow', [4, 3 * H + Math.sqrt(3.2 ** 2 - 1), 0], [4 + s, 3 * H, s], [4 + s, 3 * H, -s]))];
    };
    const windowCastle = () => [...fin(-1, ['green', 'yellow', 'yellow', 'yellow']), ...fin(3, ['green', 'purple', 'purple', 'green']), ...slopes(-1, 8, 2, ['blue', 'red']), ...screen([-6, -H], [[0, 'right blue 270 0 0/sq red 0 2 0/panes blue 0 2 2/castle purple 0 2 4', 4], [60, 'sq blue 0 0 0/sq orange 0 0 2/equi red 0 0 4'],
      [0, `sq green 0 0 0/slots green 90 2 0/${framed(0, 2, ['yellow', 'purple', 'purple', 'yellow'], 'panes red')}/slots yellow 90 0 6/sq green 0 2 6/${gable(0, 8, ['red blue blue', 'red'])}`, 4],
      [-60, 'sq green 0 0 0/sq red 0 0 2/sq blue 0 0 4/equi red 0 0 6'], [0, 'sq yellow 0 0 0/half purple 90 0 2/equi blue 0 0 3/panes blue 0 2 0', 4]]), ...move([...fin(4, ['yellow']), ...peak('yellow', 3, 2, 0, 1)], [4, 0, -H])];

    /* ----- Page 5 ----- */
    const openCastle = () => [...[[-28, 0, 0, 6, 7, 'blue'], [28, 8, 1, 2, 1, 'orange']].flatMap(([way, far, i, seam, x, c]) => move([...fin(seam, i ? ['green', 'red', 'green'] : ['blue', 'yellow', 'red']), ...panel(`castle ${c} 0 0 6`, { at: [seam, 0], way: -90 }), ...peak('yellow', x, 6, 0, i ? 1 : -1)], [far * Math.cos(28 * DEG), 0, -far * Math.sin(28 * DEG)], way)),
      ...screen([0, 0], [[-28, 'panes red 0 0 0/right blue 270 0 2/sq green 0 2 0/slots green 90 2 2/equi red 0 2 4/sq blue 0 4 0/sq yellow 0 4 2/sq red 0 4 4/castle blue 0 4 6/sq red 0 6 0/panes blue 0 6 2/sq yellow 0 6 4', 8],
      [28, 'sq green 0 0 0/panes blue 0 0 2/sq green 0 0 4/slots yellow 90 2 0/sq red 0 2 2/sq purple 0 2 4/castle orange 0 2 6/sq blue 0 4 0/sq yellow 0 4 2/equi purple 0 4 4/sq red 0 6 0/right red 0 6 2', 8]])];
    const longCastle = () => [...room(1, 0, -1, ['red', null, 'orange', 'red']), ...room(1, 2, -1, ['yellow', null, 'yellow', 'orange']), ...room(1, 4, -1, ['green', 'orange', 'yellow', 'green']), ...room(1, 6, -1, four(null)),
      ...panel('castle purple 0 0 6'), ...panel('castle purple 0 0 6', { at: [0, -2], way: 90 }), ...panel('castle blue 0 0 6', { at: [2, -2], way: 90 }),
      ...panel('slots green 90 2 0/sq yellow 0 2 2/tall yellow 0 2 4/sq blue 0 4 0/panes red 0 4 2/equi red 0 4 4/sq red 0 6 0/slots yellow 90 6 2/equi blue 0 6 4'), ...['blue', 'red', 'green', 'orange'].map((c, i) => lay(c, 2 * i + 1, 0, 1)),
      ...panel('panes blue 0 0 0/equi blue 0 0 2', { at: [8, -2], way: 90 }), lay('green', 9, 0, -1), lay('blue', 9, 0, -3), right('purple', [8, 0, 0], [10, 0, 0], [8, 0, 2])];
    const fortress = () => [
      ...[[1, ['slots green', 'yellow', 'slots yellow', 'blue'], 'purple', 'red'], [11, ['slots yellow', 'red', 'slots green', 'green'], 'red', 'blue']].flatMap(([x, fronts, sides, top]) => [...fronts.flatMap((c, j) => room(x, 2 * j, 1, [c, j % 2 ? 'blue' : sides, j % 2 ? 'orange' : 'yellow', j % 2 ? 'green' : sides])), ...roof(x, 8, 1, four(top))]),
      ...panel(`sq blue 0 2 0/sq green 0 4 0/sq yellow 0 6 0/sq red 0 8 0/sq red 0 2 2/sq yellow 0 2 4/tall yellow 0 2 6/${framed(4, 2, ['yellow', 'purple', 'yellow', 'purple'], 'panes red')}/sq green 0 8 2/sq blue 0 8 4/tall yellow 0 8 6/
        slots green 90 4 6/slots yellow 90 6 6/half red 90 4 8/half purple 90 6 8/right red 270 4 9/right red 0 6 9`), ...panel('castle purple 0 2 0/castle blue 0 8 0', { at: [0, 2] }),
      ...[[4, 'yellow'], [8, 'purple']].flatMap(([x, c]) => [...fin(x, [c, c, c, 'green']), ...panel(`half ${c} 90 0 8`, { at: [x, 0], way: -90 })]), lay('red', 5, 9, -1), lay('red', 7, 9, -1), right('red', [6, 9, 0], [6, 11, 0], [6, 9, -2])];
    const van = () => [...base(), ...room(-1, 1, 0, four('orange')), lay('blue', -1, 3, 0), ...both(z => panel('half red 90 0 1', { at: [0, z] })), ...panel('half blue 90 -1 1', { at: [2, 0], way: 90 }), lay('green', 1, 2, 0)];
    const grandCastle = () => [...[0, 4].flatMap(d => { const x = 4 * Math.cos(35 * DEG) + d, z = 2 - 4 * Math.sin(35 * DEG); return [...fin(x, ['orange', 'green', 'purple', 'panes red', 'yellow'], 0, z), ...panel('half red 90 0 10', { at: [x, z], way: -90 })]; }), ...move([...fin(0, ['yellow', 'purple', 'yellow']), ...peak('yellow', 1, 6, 0, -1)], [0, 0, 2], -35), ...move([...fin(4, ['yellow', 'blue', 'orange']), ...peak('orange', 3, 6, 0, 1)], [4 * Math.cos(35 * DEG) + 4, 0, 2 - 4 * Math.sin(35 * DEG)], 35), ...[1, 3].map(d => lay('red', 4 * Math.cos(35 * DEG) + d, 11, 1 - 4 * Math.sin(35 * DEG))),
      ...screen([0, 2], [[-35, 'sq yellow 0 0 0/sq orange 0 0 2/sq yellow 0 0 4/sq purple 0 2 0/panes blue 0 2 2/sq red 0 2 4/tall orange 0 2 6', 4],
        [0, 'sq orange 0 0 0/sq red 0 2 0/sq green 0 0 2/sq blue 0 2 2/sq purple 0 0 4/sq red 0 2 4/panes red 0 0 6/panes red 0 2 6/sq yellow 0 0 8/sq orange 0 2 8/half yellow 90 0 10/half red 90 2 10/castle blue 0 0 11/castle orange 0 2 11', 4],
        [35, 'sq green 0 0 0/panes blue 0 0 2/sq yellow 0 0 4/tall yellow 0 0 6/sq yellow 0 2 0/sq blue 0 2 2/sq orange 0 2 4', 4]]),
      ...move([...room(0, 0, 0, ['purple', 'blue', 'purple', 'blue']), ...room(0, 2, 0, four('blue')), ...roof(0, 4, 0, four('purple'))], [-3, 0, 4]), ...move([...room(0, 0, 0, four('purple')), ...room(0, 2, 0, four('red')), ...roof(0, 4, 0, four('green'))], [13.55, 0, 4]),
      ...['red', 'purple'].map((c, i) => lay(c, 4 * Math.cos(35 * DEG) + 1 + 2 * i, 0, 3 - 4 * Math.sin(35 * DEG))), ...['green', 'blue'].map((c, i) => lay(c, 4 * Math.cos(35 * DEG) + 1 + 2 * i, 0, 5 - 4 * Math.sin(35 * DEG))), ...move(van(), [-1, 0, 8.5], 20)];
    const village = () => {
      const hut = (walls, top) => [...room(0, 0, 0, walls), ...roof(0, 2, 0, top)];
      return [...panel(`panes orange 0 0 0/sq red 0 2 0/panes blue 0 0 2/slots green 90 2 2/${gable(0, 4, ['green blue red', 'purple'])}`), ...panel(`sq red 0 0 0/sq orange 0 2 0/sq yellow 0 0 2/sq blue 0 2 2/${gable(0, 4, ['green blue red', 'purple'])}`, { at: [0, -2] }),
        wall('blue', [0, -2], [0, 0]), wall('purple', [0, -2], [0, 0], 2), square('yellow', [0, 4, 0], [1, 4 + H, 0], [1, 4 + H, -2]), square('yellow', [1, 4 + H, 0], [2, 4 + 2 * H, 0], [2, 4 + 2 * H, -2]), square('red', [4, 4, 0], [3, 4 + H, 0], [3, 4 + H, -2]), square('red', [3, 4 + H, 0], [2, 4 + 2 * H, 0], [2, 4 + 2 * H, -2]),
        ...room(5, 0, -1, ['panes purple', 'purple', 'blue', 'red']), ...room(5, 2, -1, ['orange', 'yellow', 'orange', 'yellow']), ...room(5, 4, -1, ['panes blue', 'purple', 'blue', 'purple']), ...room(5, 6, -1, ['blue', 'blue', 'blue', 'yellow']), ...roof(5, 8, -1, ['purple', 'purple', 'yellow', 'yellow']),
        ...move(hut(['slots red', 'red', 'orange', 'yellow'], four('red')), [3, 0, 5]), ...move(hut(['panes purple', 'purple', 'red', 'purple'], four('yellow')), [9, 0, 5]), ...move(hut(['green', 'green', 'green', 'blue'], four('orange')), [9, 0, -1]),
        ...panel('half yellow 90 0 0/half purple 90 0 1/equi orange 0 0 2', { at: [-2, 0] }), ...panel('castle blue 0 0 0', { at: [6, 0] }), lay('yellow', 5, 0, 3), lay('blue', 7, 0, 3), right('blue', [6, 0, 4], [6, 0, 6], [8, 0, 4])];
    };
    const cityWall = () => [...screen([-H, -1], [[30, 'sq red 0 0 0/right orange 270 0 2'], [0, `sq purple 0 0 0/sq green 0 2 0/right purple 180 4 0/right red 0 4 0/right yellow 90 6 0/right red 270 6 0/sq orange 0 8 0/sq yellow 0 10 0/
        sq orange 0 0 2/slots purple 90 2 2/sq purple 0 4 2/sq green 0 6 2/sq blue 0 8 2/panes yellow 0 10 2/castle orange 0 0 4/equi orange 0 0 5/panes blue 0 2 4/sq red 0 4 4/panes orange 0 6 4/slots blue 90 8 4/castle blue 0 10 4/equi blue 0 10 5/
        half yellow 90 2 6/half red 90 4 6/sq orange 0 6 6/ell yellow 90 8 6`, 12], [-30, 'sq blue 0 0 0/right orange 0 0 2'], [-60, `equi red 270 0 0/equi blue 90 0 1`]]),
      ...fin(2, ['purple', 'orange', 'blue']), ...fin(6, ['purple', 'red', 'orange', 'orange']), ...fin(8, ['orange', 'green', 'orange', 'orange']), ...fin(12, ['yellow', 'yellow']), lay('orange', 7, 8, -1), ...peak('yellow', 7, 8, 0, 1)];

    /* ----- Page 6 ----- */
    const fireStation = () => {
      const floor = (y, c) => range(4).flatMap(k => move(panel(`${c[k % c.length]} 0 -2 0/${c[(k + 1) % c.length]} 0 0 0`, { at: [0, 2], y }), [0, 0, 0], 90 * k)), front = 8;
      return [...floor(0, ['sq green', 'sq blue']), ...floor(2, ['panes red', 'panes blue']), ...floor(4, ['slots green', 'slots yellow']), ...bigRoof(6, ['red', 'blue', 'orange', 'red']),
        ...['red', 'blue', 'green'].flatMap((c, j) => room(9, 2 * j, 1, [c, ['purple', 'yellow', 'red'][j], c, c])), ...roof(9, 6, 1, ['orange', 'yellow', 'orange', 'yellow']),
        ...panel(['purple', 'blue', 'purple', 'blue', 'orange'].map((c, i) => `castle ${c} 0 ${2 * i} 0`).join('/'), { at: [-2, front] }), ...panel('half purple 90 0 0/half yellow 90 2 0/half purple 90 4 0', { at: [-2, 2], way: 90 }), ...panel('half orange 90 0 0/half yellow 90 2 0/half red 90 4 0', { at: [8, 2], way: 90 }),
        ...move([...base(), ...room(-1, 1, 0, ['red', null, 'red', 'green']), ...room(1, 1, 0, ['purple', 'green', 'purple', null]), lay('blue', -1, 3, 0), lay('yellow', 1, 3, 0)], [3, 0, 5])];
    };
    const goblet = () => {
      const y = 6, r = 6 + H, around = f => range(4).flatMap(k => move(f(k), [0, 0, 0], 90 * k)), z = 2;
      return [...['blue', 'green', 'red'].flatMap((c, j) => [...room(0, 2 * j, 0, four(c)), lay(c, 0, 2 * j + 2, 0)]), ...both(z => both(s => sideRight('blue', z, [s, 0], [3 * s, 0], [s, 2]))), ...both(s => both(q => equi('green', [s * (1 + H), 3, q], [s, 4, q], [s, 2, q]))), ...[-1, 1].flatMap(x => [-1, 1].map(q => lay('yellow', x, r, q))),
        ...around(k => [square(['orange', 'panes red', 'yellow', 'blue'][k], [-1, r, z], [1, r, z], [1, y, 1])]),
        ...around(k => panel([['sq red', 'sq blue'], ['panes blue', 'sq orange'], ['sq green', 'panes red'], ['sq yellow', 'panes orange']][k].map((c, i) => `${c} 0 ${2 * i - 2} 0${(i + k) % 2 ? '' : `/equi purple 0 ${2 * i - 2} 2`}`).join('/'), { at: [0, z], y: r })),
        ...[0, 180].flatMap(turn => move(peak('yellow', 1, r + 2, z, 1), [0, 0, 0], turn))];
    };
    const spaceTower = () => {
      const fins = (y, l, r) => both(z => [sideRight(l, z, [-1, y + 2], [-3, y + 2], [-1, y]), sideRight(r, z, [1, y + 2], [3, y + 2], [1, y])]);
      return [...['blue', 'green', 'red', 'orange', 'red'].flatMap((c, j) => [...room(0, 2 * j, 0, [c, j === 4 ? 'blue' : c, c, c]), lay(c, 0, 2 * j + 2, 0)]), ...fins(2, 'red', 'blue'), ...fins(6, 'blue', 'red'), ...spire(0, 10, 0, 'yellow'),
        ...move([...room(0, 0, 0, ['panes red', 'red', 'red', 'orange']), ...both(z => [...panel('half purple 90 -1 2', { at: [0, z] }), equi(z > 0 ? 'red' : 'orange', [0, 3 + S, 0], [1, 3, z], [-1, 3, z])]), ...both(s => panel('half purple 90 -1 2', { at: [s, 0], way: 90 })), ...both(z => [sideRight('red', z, [-1, 2], [-3, 2], [-1, 0]), sideRight('blue', z, [1, 2], [3, 2], [1, 0])]), lay('purple', 0, 2, 0)], [5, 0, 3]),
        ...both(z => sideEqui(z > 0 ? 'yellow' : 'green', z, [-2, H], [-1, 0], [-3, 0])), plank('green', [-3, 0], [-2, H]), plank('yellow', [-1, 0], [-2, H])];
    };
    const palace = () => {
      const balcony = [['blue', 0, 4], ['purple', 6, 4], ['blue', 2, 6], ['purple', 4, 6]].map(([c, x, y]) => lean('castle', c, [x, 0], [x + 2, 0], y, [0, 1], 20));
      return [...panel(`sq red 0 -4 0/equi orange 0 -4 2/sq green 0 -2 0/panes blue 0 -2 2/sq green 0 0 0/sq blue 0 2 0/panes red 0 4 0/sq red 0 6 0/slots green 90 0 2/sq green 0 2 2/sq blue 0 4 2/sq yellow 0 6 2/
        sq yellow 0 0 4/panes red 0 2 4/panes blue 0 4 4/sq red 0 6 4/sq blue 0 8 0/panes blue 0 8 2/${gable(0, 6, ['red blue yellow green green purple blue', 'blue red green yellow orange', 'green blue red', 'purple'])}`), ...balcony, ...fin(0, ['green', 'slots green', 'yellow']), ...fin(4, ['blue', 'green', 'panes red']), ...fin(8, ['red', 'yellow', 'red']), ...panel(`${['green', 'blue', 'red', 'green'].map((c, i) => `sq ${c} 0 ${2 * i} 0`).join('/')}/slots green 90 0 2/sq blue 0 2 2/sq red 0 4 2/slots yellow 90 6 2/panes blue 0 0 4/sq yellow 0 2 4/sq green 0 4 4/panes red 0 6 4/${gable(0, 6, ['red blue yellow green green purple blue', 'blue red green yellow orange', 'green blue red', 'purple'])}`, { at: [0, -2] }),
        ...peak('yellow', -1, 4, 0, 1), ...peak('yellow', 9, 4, 0, -1), ...slopes(0, 6, 4, ['red', 'blue', 'green', 'purple']),
        right('red', [0, 0, 0], [0, 0, 2], [0, 2, 0]), right('blue', [8, 0, 0], [8, 0, 2], [8, 2, 0]), ...panel('sq blue 0 0 0', { at: [4, 0], way: 90 }), ...panel('half orange 90 0 0', { at: [4, 2] }),
        ...move([...base(), ...both(z => panel(`right ${z > 0 ? 'blue' : 'red'} 270 -2 1/right purple 0 0 1`, { at: [0, z] })), ...room(1, 1, 0, [null, 'orange', null, null]), lay('blue', 1, 3, 0), ...both(z => panel('right orange 180 0 1', { at: [0, z] })), ...both(z => panel(`equi ${z > 0 ? 'orange' : 'yellow'} 0 0 3`, { at: [0, z] }))], [11, 0, 4.5], 12)];
    };

    /* ----- The cover ----- */
    const storybook = () => [...panel(`right red 270 -2 0/sq green 0 0 0/sq red 0 0 2/equi red 0 0 4/sq yellow 0 2 0/sq blue 0 2 2/sq yellow 0 2 4/panes red 0 4 0/sq red 0 4 2/panes red 0 4 4/castle purple 0 4 6/
        sq red 0 6 2/sq green 0 8 2/sq green 0 6 4/slots yellow 90 8 4/sq red 0 10 0/sq blue 0 10 2/sq yellow 0 10 4/slots green 90 6 6/sq blue 0 8 6/panes blue 0 10 6/${gable(6, 8, ['blue green orange purple yellow', 'yellow red blue'])}/
        sq green 0 12 0/sq yellow 0 12 2/sq blue 0 12 4/sq blue 0 14 0/sq red 0 14 2/slots green 90 14 4/${gable(12, 6, ['green blue orange yellow', 'purple red green', 'orange'])}`),
      ...panel(framed(6, 0, ['orange', 'purple', 'yellow', 'purple'], 'slots yellow'), { at: [0, 2] }), ...[[6, 'blue'], [10, 'red']].flatMap(([x, c]) => panel(`sq ${c} 0 0 0/sq ${c} 0 0 2`, { at: [x, 0], way: 90 })), lay('orange', 7, 4, 1), lay('purple', 9, 4, 1),
      ...fin(2, ['red', 'red']), ...fin(4, ['yellow', 'blue', 'yellow']), ...fin(6, ['red', 'red', 'green', 'slots green']), ...fin(10, ['green', 'blue', 'slots yellow', 'blue']), ...fin(12, ['red', 'blue', 'yellow', 'panes blue']), ...fin(16, ['blue', 'red', 'slots green']),
      ...slopes(6, 8, 3, ['blue', 'yellow']), lay('red', 9, 8 + 2 * H, -1), ...panel(`${['green', 'red', 'yellow', 'blue', 'red'].map((c, i) => `sq ${c} 0 ${2 * i} 0`).join('/')}/${['blue', 'yellow', 'green', 'red', 'blue'].map((c, i) => `sq ${c} 0 ${2 * i} 2`).join('/')}/panes blue 0 0 6/sq green 0 2 6/slots green 90 4 6/sq yellow 0 0 4/sq blue 0 2 4/slots yellow 90 4 4/sq red 0 6 4/sq green 0 8 4/${gable(0, 8, ['blue green orange purple yellow', 'yellow red blue'])}/${gable(6, 6, ['green blue orange yellow', 'purple red green', 'orange'])}`, { at: [6, -2] }), ...peak('yellow', 9, 8 + 2 * H, 0, 1), ...peak('yellow', 3, 6, 0, 1),
      ...[[12, 13, 'green'], [16, 17, 'yellow']].map(([a, b, c]) => slab(c, [a, 6], [b, 6 + H])), ...slopes(13, 6 + H, 2, ['purple', 'orange'])];
    const table = () => {
      const rim = k => [2 * Math.cos(60 * k * DEG), 2, 2 * Math.sin(60 * k * DEG)];
      return [...room(0, 0, 0, ['red', 'purple', 'red', 'yellow']), ...['orange', 'purple', 'blue', 'orange', 'yellow', 'blue'].map((k, i) => equi(k, [0, 2, 0], rim(i), rim(i + 1)))];
    };
    const pickup = () => [...base(), ...both(z => panel('sq orange 0 -2 1', { at: [0, z] })), wall('panes blue', [-2, -1], [-2, 1], 1), wall('purple', [0, -1], [0, 1], 1), ...both(z => panel(`castle ${z > 0 ? 'orange' : 'blue'} 0 0 1`, { at: [0, z] })), ...panel('castle orange 0 -1 1', { at: [2, 0], way: 90 })];
    const street = () => [...['green', 'blue', 'green'].flatMap((c, j) => room(1, 2 * j, 1, [c, j === 1 ? 'blue' : 'green', 'yellow', j === 1 ? 'orange' : 'yellow'])), ...roof(1, 6, 1, ['purple', 'orange', 'purple', 'red']),
      ...panel(`sq red 0 2 0/right blue 0 4 0/right red 180 4 0/right red 90 6 0/right blue 270 6 0/sq red 0 8 0/right red 180 2 2/right blue 0 2 2/sq green 0 4 2/sq green 0 6 2/right red 90 8 2/right blue 270 8 2/sq blue 0 2 4/sq yellow 0 4 4/sq yellow 0 6 4/sq blue 0 8 4/
        ${gable(2, 6, ['blue green yellow'])}/${gable(6, 6, ['green red blue'])}`), slab('blue', [2, 6], [3, 6 + H], 2), slab('blue', [10, 6], [9, 6 + H], 2),
      ...[['blue', 'green'], ['panes blue', 'panes red'], ['slots green', 'slots yellow']].flatMap(([a, b], j) => [...room(11, 2 * j, 1, [a, null, a, a]), ...room(13, 2 * j, 1, [b, b, b, null])]),
      ...roof(11, 6, 1, ['purple', 'orange', 'yellow', 'purple']), ...roof(13, 6, 1, ['blue', 'orange', 'purple', 'yellow']),
      ...move([...base(), ...both(z => panel(`equi ${z > 0 ? 'blue' : 'red'} 0 -2 1/half orange 90 0 1/half orange 0 0 2`, { at: [0, z] })), plank('green', [-2, 1], [-1, 1 + H]), plank('green', [0, 1], [-1, 1 + H]), wall('orange', [0, 1], [0, -1], 2), lay('orange', 1, 2, 0), ...panel('half orange 90 -1 1', { at: [2, 0], way: 90 })], [6, 0, 5])];
    const starRocket = () => {
      const h = Math.sqrt(2 * S), low = k => [[1, 1], [-1, 1], [-1, -1], [1, -1]][k % 4], high = k => [[S, 0], [0, S], [-S, 0], [0, -S]][k % 4], y = 2 + h, tip = [0, y + Math.sqrt(3.2 ** 2 - 1), 0], v = ([x, z], q) => [x, q, z];
      return [...room(0, 0, 0, four('blue')), ...range(4).flatMap(k => [equi(['green', 'purple', 'green', 'yellow'][k], v(high(k + 1), y), v(low(k), 2), v(low(k + 1), 2)), equi(['red', 'purple', 'orange', 'red'][k], v(low(k), 2), v(high(k + 1), y), v(high(k), y)), tall('yellow', tip, v(high(k), y), v(high(k + 1), y))]),
        ...both(z => both(s => sideRight('blue', z, [s, 0], [3 * s, 0], [s, 2])))];
    };

    const build = (id, name, ps, more) => ({ id: 'bk-' + id, name, d3: 1, ps, ...more });
    return [
      build('windmill', 'Windmill', windmill(), { a: .25, e: .2 }), build('goldfish', 'Goldfish', goldfish(), { a: .2, e: .2 }), build('camper', 'Camper Van', camper(), { a: .45, e: .3 }), build('bus', 'School Bus', bus(), { a: .4, e: .3 }),
      build('whale', 'Whale', whale(), { a: -.45, e: .35 }), build('motorboat', 'Motor Boat', motorBoat(), { a: -.35, e: .3 }), build('corner', 'Corner Castle', cornerCastle(), { a: -.3, e: .3 }), build('yard', 'Castle Yard', castleYard(), { a: -.2, e: .4 }),
      build('talldog', 'Tall Dog', tallDog(), { a: .4, e: .22 }), build('puppy', 'Puppy', puppy(), { a: -.45, e: .25 }), build('townhouse', 'Town House', townHouse(), { a: -.3, e: .2 }), build('twinrocket', 'Twin Rocket', twinRocket(), { a: .2, e: .16 }),
      build('gate', 'Castle Gate', castleGate(), { a: .1, e: .2 }), build('arch', 'Arch Bridge', archBridge(), { a: -.35, e: .25 }), build('tank', 'Tank', tank(), { a: .5, e: .42 }), build('monster', 'Friendly Monster', monster(), { a: -.4, e: .3 }),
      build('cards', 'Card Tower', cardTower(), { a: -.25, e: .2 }), build('window', 'Window Castle', windowCastle(), { a: .1, e: .18 }), build('open', 'Open Castle', openCastle(), { a: .05, e: .22 }), build('long', 'Long Castle', longCastle(), { a: .2, e: .28 }),
      build('fortress', 'Fortress', fortress(), { a: .12, e: .2 }), build('grand', 'Grand Castle', grandCastle(), { a: .05, e: .28 }), build('village', 'Little Village', village(), { a: .3, e: .32 }), build('citywall', 'City Wall', cityWall(), { a: .1, e: .16 }),
      build('firestation', 'Fire Station', fireStation(), { a: .3, e: .32 }), build('goblet', 'Magic Tower', goblet(), { a: .4, e: .16 }), build('spacetower', 'Space Tower', spaceTower(), { a: .25, e: .2 }), build('palace', 'Palace', palace(), { a: .12, e: .2 }),
      build('storybook', 'Storybook Castle', storybook(), { a: .1, e: .18 }), build('table', 'Garden Table', table(), { a: .4, e: .35 }), build('pickup', 'Pickup Truck', pickup(), { a: -.5, e: .4 }), build('street', 'Busy Street', street(), { a: -.12, e: .24 }), build('starrocket', 'Star Rocket', starRocket(), { a: .2, e: .2 })
    ];
  };
  return { flat, solid };
})();
