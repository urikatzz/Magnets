/* 3D builds made after building videos, and a few big ones of our own (castle, race track, ship, launch, train, dinosaurs), tile by tile in the order you would build them.
   Where a video uses a tile that is not in the box (long right triangles, mini triangles), the nearest tiles that fit stand in. */
window.videoBuilds = ({ thru, v3, shapes }) => {
  const { H, DEG, range, both, pick, named, square, equi, right, tall, wall, flat, room, roof, at, plank, sideEqui, sideRight } = shapes;
  const UPRIGHT = 2 + H;  // from the middle of a wheel to its rim

  const spinningTop = () => {
    const rim = k => [2 * Math.cos(60 * k * DEG), 0, 2 * Math.sin(60 * k * DEG)], tip = [0, Math.sqrt(3.2 ** 2 - 3), 0];
    return [...range(6).map(k => equi('orange', [0, 0, 0], rim(k), rim(k + 1))),
      ...['red', 'yellow', 'blue', 'purple', 'red', 'green'].map((c, k) => tall(c, tip, rim(k), rim(k + 1)))];
  };

  const court = () => {
    const rows = ['ppppp', 'pgggp', 'pgggp', 'rrrrr'], color = { p: 'purple', g: 'green', r: 'red' };
    return [...rows.flatMap((row, j) => [...row].map((c, i) => flat(color[c], 2 * i - 4, 0, 2 * j - 3))),
      ...range(3).flatMap(k => [...room(0, 2 * k, -3, ['blue', 'blue', 'blue', 'blue']), flat('blue', 0, 2 * k + 2, -3)]),
      ...[-3, 1].map(x => wall('yellow', [x, -2], [x + 2, -2], 4)), ...[-3, -1, 1].map(x => wall('yellow', [x, -2], [x + 2, -2], 6)),
      ...both(s => right('blue', [s, 6, -2], [s, 8, -2], [s, 6, -4])), ...both(s => right('blue', [s, 6, -2], [s, 4, -2], [s, 6, 0])), flat('panes blue', 0, 6, -1)];
  };

  const lanes = () => {
    const xs = [-2, 0, 2], slope = [[2, 0], [1, H], [0, 2 * H]], end = 2 * H;  // slope: [height, z]
    const strip = (spec, x, [y, z], [v, w]) => square(spec, [x - 1, y, z], [x + 1, y, z], [x + 1, v, w]);
    return [...xs.map((x, i) => wall(['orange', 'green', 'yellow'][i], [x - 1, -2], [x + 1, -2])),
      wall('orange', [-3, -2], [-3, 0]), wall('yellow', [3, -2], [3, 0]), ...xs.map((x, i) => flat(['orange', 'green', 'yellow'][i], x, 2, -1)),
      ...both(s => equi(s > 0 ? 'yellow' : 'orange', [3 * s, 1, H], [3 * s, 2, 0], [3 * s, 0, 0])),
      ...xs.map((x, i) => strip(['orange', 'green', 'yellow'][i], x, slope[0], slope[1])), ...xs.map((x, i) => strip(['purple', 'blue', 'yellow'][i], x, slope[1], slope[2])),
      ...xs.map(x => flat('red', x, 0, end + 1)), ...[-3, -1, 1, 3].map(x => wall('red', [x, end], [x, end + 2])), ...xs.map((x, i) => flat(['red', 'red', 'purple'][i], x, 2, end + 1)),
      ...xs.map((x, i) => equi(['orange', 'green', 'yellow'][i], [x, 2 - H, end + 2], [x - 1, 2, end + 2], [x + 1, 2, end + 2]))];
  };

  /* Under each ramp runs a shelf with a gap at its far end, where the car drops to the next ramp. The shelves also keep the wall square. */
  const rainbowRace = () => {
    const rows = ['red', 'orange', 'yellow', 'green', 'blue'];
    const ramp = (s, y, c, d) => {
      const [top, half, low] = [0, 1, 2].map(k => [s * (4 - k * H), y - k]), board = (p, q) => square(d, [...p, 2], [...p, 0], [...q, 0]);
      return [...[3, 1, -1].map(x => flat(c, s * x, y - 2, 1)), equi(c, [...half, 2], [...top, 2], [s * 4, y - 2, 2]), board(top, half), board(half, low)];
    };
    const gates = (c, xs, y) => xs.map(x => wall('slots ' + c, [x, 0], [x, 2], y));  // they hold up the lowest shelf
    /* The side walls reach out to the front, so the wall does not lean over. Nothing stands in the way of a car. */
    const feet = both(s => [...range(2).map(j => wall(rows[j], [4 * s, 2], [4 * s, 4], 2 * j)), right(rows[2], [4 * s, 4, 2], [4 * s, 6, 2], [4 * s, 4, 4])]);
    const row = j => [...[-4, -2, 0, 2].map(x => wall(rows[j], [x, 0], [x + 2, 0], 2 * j)), ...both(s => wall(rows[j], [4 * s, 0], [4 * s, 2], 2 * j))];
    return [...[-3, -1, 1, 3].map(x => flat('red', x, 0, 1)), ...row(0), ...gates('red', [-2, 0, 2], 0), ...row(1), ...feet, ...ramp(1, 4, 'purple', 'red'), ...row(2), ...ramp(-1, 6, 'yellow', 'orange'),
      ...row(3), ...ramp(1, 8, 'green', 'blue'), ...row(4), ...ramp(-1, 10, 'blue', 'purple')];
  };

  /* Four towers, each one storey lower than the one before, with a ramp from every tower to the next. The last ramp ends in a finish gate.
     Cars take the bends by themselves; the battlements keep them on the road. */
  const raceMountain = () => {
    const far = 1 + H, way = [[1, 0], [0, 1], [-1, 0], [-1, 0]], shades = ['purple', 'blue', 'green', 'yellow'], ramps = [['blue', 'purple'], ['green', 'blue'], ['yellow', 'green'], ['orange', 'yellow']];
    const doors = [3, 1, 0, 0];  // the side of every tower that is open on the ground floor
    const spots = [[-far, -far], [far, -far], [far, far], [-far, far]], quarter = [[-1, 1], [1, 1], [1, -1], [-1, -1]];   // quarter: the corners of a tower: front, right, back, left
    const rail = (c, [x, z], y, k, spec = 'castle') => { const [a, b] = [quarter[k], quarter[(k + 1) % 4]].map(q => [x + q[0], z + q[1]]); return spec === 'castle' ? thru('castle', c, [a[0], y + 1, a[1]], [b[0], y + 1, b[1]], [b[0], y, b[1]]) : wall(spec + ' ' + c, a, b, y); };
    const tower = i => { const [x, z] = spots[i], y = 8 - 2 * i; return [...range(4 - i).flatMap(j => room(x, 2 * j, z, range(4).map(k => !j && k === doors[i] ? null : j && (j + k) % 2 ? 'panes ' + (i % 2 ? 'blue' : 'red') : shades[i]))), ...range(3 - i).map(j => flat('yellow', x, 2 * j + 2, z)), flat('red', x, y, z)]; };
    /* A ramp is two tiles long and goes down one storey; a triangle on each side holds up its upper half. */
    const ramp = i => {
      const [x, z] = spots[i], [dx, dz] = way[i], y = 8 - 2 * i, [c, d] = ramps[i], put = (out, side, high) => [x + dx * out - dz * side, high, z + dz * out + dx * side];
      return [...range(2).map(k => square(k ? d : c, put(1 + k * H, 1, y - k), put(1 + k * H, -1, y - k), put(1 + (k + 1) * H, -1, y - k - 1))),
        ...both(s => equi(d, put(1 + H, s, y - 1), put(1, s, y), put(1, s, y - 2)))];
    };
    const end = -far - 1 - 2 * H, gate = [wall('red', [end - 2, far + 1], [end, far + 1]), wall('red', [end - 2, far - 1], [end, far - 1]), flat('red', end - 1, 0, far), flat('orange', end - 1, 2, far),
      thru('castle', 'purple', [end - 2, 3, far - 1], [end - 2, 3, far + 1], [end - 2, 2, far + 1]), ...both(s => thru('castle', 'orange', [end - 2, 3, far + s], [end, 3, far + s], [end, 2, far + s]))];
    const rails = [rail('blue', spots[0], 8, 3, 'panes'), ...[0, 2].map(k => rail('orange', spots[0], 8, k)), ...[1, 2].map(k => rail('purple', spots[1], 6, k)), ...[0, 1].map(k => rail('orange', spots[2], 4, k)), ...[0, 2].map(k => rail('purple', spots[3], 2, k))];
    return [...range(4).flatMap(tower), ...range(4).flatMap(ramp), ...gate, ...rails];
  };

  const marbleTower = () => {
    const far = 1 + H;
    /* A wedge that sticks out of a room, and the cup on it that catches the marble. */
    const wedge = (s, y, c) => [...both(z => sideEqui(c, z, [s, y], [s, y + 2], [s * far, y + 1])), plank(c, [s, y], [s * far, y + 1])];
    const cup = (s, y, c, d) => [...both(z => sideEqui(c, z, [s, y + 2], [s * far, y + 1], [s * far, y + 3])), plank(d, [s * far, y + 3], [s * far, y + 1])];
    const cube = (y, c) => room(0, y, 0, [c, c, c, c]);
    return [...range(9).map(k => flat('red', 2 * (k % 3) - 2, 0, 2 * Math.floor(k / 3) - 2)),
      ...cube(0, 'orange'), ...wedge(-1, 0, 'orange'), ...cube(2, 'green'), ...wedge(1, 2, 'green'),
      ...cube(4, 'yellow'), ...wedge(-1, 4, 'yellow'), ...cube(6, 'purple'), ...wedge(1, 6, 'purple'),
      ...cup(-1, 0, 'red', 'blue'), ...cup(1, 2, 'green', 'purple'), ...cup(-1, 4, 'green', 'purple'),
      ...['orange', 'green', 'red', 'green'].map((c, i) => { const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]], [a, b] = [q[i], q[(i + 1) % 4]]; return tall(c, [0, 8 + Math.sqrt(3.2 ** 2 - 1), 0], [b[0], 8, b[1]], [a[0], 8, a[1]]); })];
  };

  const elephant = () => {
    const drop = 4, run = Math.sqrt(36 - drop * drop), along = [-run / 6, -drop / 6], over = [-drop / 6, run / 6];
    const foot = k => [2 * k * along[0], 4 + 2 * k * along[1]], crest = k => { const [x, y] = foot(k); return [x + along[0] + H * over[0], y + along[1] + H * over[1]]; };
    const pool = -run - 2 - H, rim = k => [pool + 2 * Math.cos((30 + 60 * k) * DEG), 2 * Math.sin((30 + 60 * k) * DEG)], low = ([x, z]) => [x, 0, z];
    return [...room(1, 0, 0, ['red', 'red', 'red', 'red']), ...room(5, 0, 0, ['green', 'green', 'green', 'green']), flat('red', 3, 2, 0),
      ...both(z => [wall('red', [0, z], [2, z], 2), wall('orange', [2, z], [4, z], 2), wall('red', [4, z], [6, z], 2)]), wall('blue', [0, -1], [0, 1], 2), wall('purple', [6, -1], [6, 1], 2),
      ...[1, 3, 5].map(x => flat('blue', x, 4, 0)),
      ...both(z => [sideRight('orange', z, [4, 4], [2, 4], [4, 6]), sideRight('yellow', z, [4, 4], [6, 4], [4, 6]), sideRight('purple', z, [2, 6], [2, 4], [4, 6])]), flat('purple', 3, 6, 0),
      ...both(z => wall(z > 0 ? 'panes blue' : 'blue', [0, z], [2, z], 4)), flat('blue', 1, 6, 0),
      ...range(3).map(k => plank(['yellow', 'blue', 'red'][k], foot(k), foot(k + 1))),
      ...both(z => [...range(3).map(k => sideEqui(['yellow', 'blue', 'purple'][k], z, foot(k), foot(k + 1), crest(k))), ...range(2).map(k => sideEqui(['green', 'red'][k], z, crest(k), crest(k + 1), foot(k + 1)))]),
      flat('yellow', -run - 1, 0, 0), ...range(6).map(k => equi('red', [pool, 0, 0], low(rim(k)), low(rim(k + 1)))), ...range(5).map(k => wall(['red', 'blue', 'blue', 'blue', 'red'][k], rim(k), rim(k + 1)))];
  };

  const boat = () => {
    const top = i => [2 * i - 1, H], low = i => [2 * i, 0], bow = [-.5 - Math.SQRT2 * H / 2, H / 2 - Math.SQRT2 / 2, 0], edge = [[0, 0, 1], [0, 0, -1], [-1, H, -1], [-1, H, 1]];
    return [flat('blue', 1, 0, 0), flat('blue', 3, 0, 0), plank('blue', [5, H], [4, 0]),
      ...both(z => [...range(2).map(i => sideEqui(z > 0 ? 'blue' : 'green', z, low(i), low(i + 1), top(i + 1))), ...range(3).map(i => sideEqui(z > 0 ? 'green' : 'blue', z, top(i), top(i + 1), low(i)))]),
      ...['purple', 'yellow', 'green', 'yellow'].map((c, i) => equi(c, bow, edge[i], edge[(i + 1) % 4])),
      ...[0, 2, 4].map(x => flat('green', x, H, 0)), ...room(2, H, 0, ['panes blue', 'blue', 'panes blue', 'blue']), ...roof(2, H + 2, 0, ['red', 'red', 'red', 'red'])];
  };

  const ballTrack = () => {
    const step = k => [2 - k * H, k], hill = k => [8 - (2 - k) * H, 2 + k], tip = [2 - H, 3], corner = [2, 2];
    return [...both(z => wall('red', [2, z], [4, z])), flat('red', 3, 2, 0), ...both(z => [4, 6].map(x => wall('red', [x, z], [x + 2, z]))), flat('red', 5, 2, 0), flat('red', 7, 2, 0),
      plank('yellow', hill(2), [hill(2)[0], 2]), ...both(z => sideEqui('yellow', z, hill(1), hill(2), [hill(2)[0], 2])), plank('red', hill(1), hill(2)), plank('red', hill(0), hill(1)),
      plank('purple', step(2), [step(2)[0], 0]), ...both(z => sideEqui('purple', z, step(1), step(2), [step(2)[0], 0])), plank('red', step(0), step(1)), plank('red', step(1), step(2)),
      ...both(z => [sideEqui('orange', z, step(0), step(1), corner), sideEqui('orange', z, step(1), corner, tip), sideEqui('orange', z, step(1), step(2), tip)]), plank('orange', corner, tip), plank('green', tip, step(2)),
      ...both(z => wall('green', [8, z], [10, z])), wall('green', [10, -1], [10, 1]), ...both(z => sideRight('green', z, [8, 2], [10, 2], [8, 4]))];
  };

  /* A hexagon with squares on its sides and triangles between them. Places are [u, v] in its plane. */
  const rosette = (() => {
    const turn = (r, a) => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)], inner = k => turn(2, 60 * k), plus = (a, b) => [a[0] + b[0], a[1] + b[1]];
    const outer = (k, side) => plus(inner(k), turn(2, 60 * side + 30));  // corner k, pushed out by the square on that side
    return { inner, outer,
      middle: (place, colors) => range(6).map(k => equi(pick(colors, k), place([0, 0]), place(inner(k)), place(inner(k + 1)))),
      squares: (place, specs) => range(6).map(k => square(pick(specs, k), place(outer(k, k)), place(outer(k + 1, k)), place(inner(k + 1)))),
      gaps: (place, colors) => range(6).map(k => equi(pick(colors, k), place(inner(k)), place(outer(k, k - 1)), place(outer(k, k)))) };
  })();

  const ferrisWheel = () => {
    const { inner, outer } = rosette, disc = z => ([u, v]) => [u, v + UPRIGHT, z], across = (c, p, q) => square(c, disc(1)(p), disc(-1)(p), disc(-1)(q));
    const out = [UPRIGHT - 1, 1], end = [UPRIGHT - 1 + H, 0], x = end[0];
    return [...rosette.middle(disc(-1), ['red']), ...rosette.squares(disc(-1), ['red']), ...rosette.gaps(disc(-1), ['orange']),
      ...[0, 2, 4].map(k => across('purple', [0, 0], inner(k))), ...range(6).flatMap(k => [across('blue', inner(k), outer(k, k - 1)), across('blue', inner(k), outer(k, k))]),
      ...rosette.middle(disc(1), ['blue', 'blue', 'blue', 'green', 'green', 'green']), ...rosette.squares(disc(1), ['green', 'green', 'green', 'green', 'green', 'yellow']), ...rosette.gaps(disc(1), ['yellow']),
      plank('purple', out, end), ...range(3).map(i => flat('red', x + 1 + 2 * i, 0, 0)), ...both(z => range(3).map(i => wall('red', [x + 2 * i, z], [x + 2 * i + 2, z]))), wall('red', [x + 6, -1], [x + 6, 1]),
      ...both(z => sideEqui('purple', z, out, end, [x, 2]))];
  };

  const garage = () => {
    const { inner, outer } = rosette, floor = y => ([u, v]) => [u, y, v];
    const deck = (y, a, b) => [...rosette.squares(floor(y), a), ...rosette.gaps(floor(y), b)];
    const walls = (y, a, b) => range(6).flatMap(k => [wall(pick(a, k), inner(k), inner(k + 1), y), wall(pick(b, k), inner(k), outer(k, k), y)]);
    return [...deck(0, ['green', 'yellow', 'orange', 'yellow', 'green', 'green'], ['red', 'yellow', 'purple', 'green', 'red', 'blue']), ...walls(0, ['green', 'blue', 'green', 'blue'], ['green', 'orange', 'purple', 'blue', 'green', 'orange']),
      ...deck(2, ['orange', 'green', 'purple', 'orange', 'green', 'yellow'], ['yellow', 'orange', 'orange', 'yellow', 'green', 'orange']), ...walls(2, ['green', 'orange', 'blue', 'green'], ['green', 'orange', 'yellow', 'orange', 'green', 'orange']),
      ...deck(4, ['red', 'orange', 'blue', 'green', 'orange', 'orange'], ['green', 'red', 'purple', 'red', 'green', 'yellow']),
      ...room(0, 4, H + 1, ['red', 'red', 'red', 'red']), ...roof(0, 6, H + 1, ['blue', 'blue', 'blue', 'blue'])];
  };

  const spiralStairs = () => {
    const color = [['red', 'orange', 'red'], ['purple', 'blue', 'purple'], ['yellow', 'purple', 'yellow']], pole = [6, 1], spoke = k => [6 + 2 * Math.sin(60 * k * DEG), 1 - 2 * Math.cos(60 * k * DEG)];
    const high = [4, 3, 2, 1], shade = ['orange', 'purple', 'yellow', 'blue'], lids = ['green', 'red', 'purple', 'orange'];
    const straight = range(3).flatMap(j => [wall(['orange', 'blue', 'purple'][j], [2 * j, -1], [2 * j, 1], 2 * j),
      ...range(3 - j).flatMap(i => both(z => wall(color[j][i], [2 * (i + j), z], [2 * (i + j) + 2, z], 2 * j))), wall('blue', [6, -1], [6, 1], 2 * j), flat(['red', 'blue', 'purple'][j], 2 * j + 1, 2 * j + 2, 0)]);
    return [...straight, wall('blue', [6, -1], [6, 1], 6),
      ...range(4).flatMap(k => [...range(high[k]).map(j => wall(pick(['green', 'blue', 'red', 'orange'], k), pole, spoke(k + 1), 2 * j)), ...range(high[k]).map(j => wall(k ? shade[(k + j) % 4] : 'blue', spoke(k), spoke(k + 1), 2 * j)),
        equi(lids[k], [pole[0], 2 * high[k], pole[1]], ...[spoke(k), spoke(k + 1)].map(([x, z]) => [x, 2 * high[k], z]))])];
  };

  const christmasTree = () => {
    const ray = (k, r, y) => [r * Math.cos((60 * k + 30) * DEG), y, r * Math.sin((60 * k + 30) * DEG)], six = f => range(6).map(f);
    const fin = (spec, y, from, to) => six(k => square(spec, ray(k, from, y + 2), ray(k, to, y + 2), ray(k, to, y))), branch = (c, y, r) => six(k => right(c, ray(k, r, y), ray(k, r + 2, y), ray(k, r, y + 2)));
    return [...six(k => { const [a, b] = [ray(k, 2, 0), ray(k + 1, 2, 0)]; return wall('orange', [a[0], a[2]], [b[0], b[2]]); }), ...six(k => equi('yellow', [0, 2, 0], ray(k, 2, 2), ray(k + 1, 2, 2))),
      ...fin('green', 2, 0, 2), ...fin('green', 4, 0, 2), ...fin('half yellow', 2, 2, 3), ...branch('yellow', 2, 3), ...branch('purple', 4, 2), ...fin('half blue', 6, 0, 1), ...branch('purple', 6, 1), ...branch('purple', 8, 0)];
  };

  const cottage = () => [...room(0, 0, 0, ['red', 'red', 'red', 'red']), ...roof(0, 2, 0, ['orange', 'orange', 'orange', 'orange'])];

  const rainbow = () => {
    const legs = both(s => room(s * -(H + 1), 0, 0, range(4).map(() => s > 0 ? 'red' : 'purple')));
    const point = (s, x, y) => [-s * x, y];  // s = 1 is the left half
    const half = (s, tri, c) => { const foot = point(s, H, 2), out = point(s, H + 1, 2 + H), next = point(s, 1, 3 + H), key = [0, 3];
      return [...both(z => sideEqui(tri, z, foot, point(s, H + 2, 2), out)), ...both(z => square(c, at(out, z), at(next, z), at(key, z))), plank(c, out, next)]; };
    return [...legs, ...half(1, 'orange', 'yellow'), ...half(-1, 'blue', 'blue'), ...both(z => sideEqui('green', z, [0, 3], [-1, 3 + H], [1, 3 + H])), plank('green', [-1, 3 + H], [1, 3 + H])];
  };

  const bridge = () => [...room(-3, 0, 0, range(4).map(() => 'red')), ...roof(-3, 2, 0, range(4).map(() => 'orange')), ...room(3, 0, 0, range(4).map(() => 'purple')), ...roof(3, 2, 0, range(4).map(() => 'blue')),
    ...both(z => both(s => sideRight('red', z, [2 * s, 2], [2 * s, 0], [0, 2]))), flat('yellow', -1, 2, 0), flat('yellow', 1, 2, 0),
    ...both(z => [-2, 0].map(x => thru('castle', (x < 0) === (z > 0) ? 'orange' : 'blue', [x, 3, z], [x + 2, 3, z], [x + 2, 2, z])))];

  const robot = () => {
    const tip = s => [s * (1 + H), 0], leg = s => range(2).flatMap(j => { const c = j ? 'yellow' : 'orange'; return [wall('yellow', [s, -1], [s, 1], 2 * j), wall(c, [s, 1], tip(s), 2 * j), wall(c, [s, -1], tip(s), 2 * j)]; });
    /* A foot lies on the floor in front of the leg. */
    const foot = s => equi('yellow', [tip(s)[0], 0, 2], [s, 0, 1], [tip(s)[0], 0, 0]);
    return [...both(s => [...leg(s), foot(s), equi('yellow', [tip(s)[0], 4, 0], [s, 4, 1], [s, 4, -1])]), flat('orange', 0, 4, 0),
      ...room(0, 4, 0, range(4).map(() => 'red')), ...room(0, 6, 0, range(4).map(() => 'red')), ...both(s => [...both(z => sideRight('orange', z, [s, 8], [s, 6], [3 * s, 8])), flat('red', 2 * s, 8, 0)]),
      ...room(0, 8, 0, ['panes blue', 'blue', 'blue', 'blue']), flat('blue', 0, 10, 0), ...both(s => sideRight('blue', 1, [s, 8], [3 * s, 8], [s, 10])),
      ...both(s => tall(s > 0 ? 'green' : 'yellow', [3 * s, 8 - 3.2, 0], [3 * s, 8, 1], [3 * s, 8, -1]))];
  };

  /* Four towers around a court, with a walk along the top of the walls, a keep in the middle, and doors for whoever lives there. */
  const royalCastle = () => {
    const front = 4, back = 6, sides = [-2, 0, 2], shades = ['yellow', 'orange', 'yellow'];  // front, back: how high the towers are
    /* One side of the castle: its walls, the battlements on them, and the walk behind. place(along, out) is a spot on the floor. */
    const side = (place, gate) => sides.flatMap((k, i) => {
      const a = place(k - 1, 5), b = place(k + 1, 5), [x, z] = place(k, 4), top = ([u, v], y) => [u, y, v];
      return [...(gate && !k ? [] : [wall(shades[i], a, b)]), flat(i % 2 ? 'green' : 'blue', x, 2, z), thru('castle', i % 2 ? 'orange' : 'purple', top(a, 3), top(b, 3), top(b, 2))];
    });
    /* A tower has a door to the court on its ground floor, and windows on the outside higher up. */
    const tower = (x, z, tall, c) => {
      const doorway = z > 0 ? 2 : 0, outside = [z > 0 ? 0 : 2, x > 0 ? 1 : 3];
      return [...range(tall / 2).flatMap(j => room(x, 2 * j, z, range(4).map(k => !j && k === doorway ? null : j && outside.includes(k) ? 'panes ' + c : c))), ...roof(x, tall, z, ['red', 'red', 'red', 'red'])];
    };
    const spire = ['red', 'orange', 'red', 'orange'].map((c, i) => { const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]], [a, b] = [q[i], q[(i + 1) % 4]]; return tall(c, [0, 6 + Math.sqrt(3.2 ** 2 - 1), 0], [b[0], 6, b[1]], [a[0], 6, a[1]]); });
    return [...[0, 2, 4, 6].map(z => flat('red', 0, 0, z)),
      ...room(0, 0, 0, [null, 'purple', 'purple', 'purple']), flat('green', 0, 2, 0), ...room(0, 2, 0, ['panes blue', 'blue', null, 'blue']), flat('green', 0, 4, 0), ...room(0, 4, 0, ['panes purple', 'purple', 'panes purple', 'purple']), ...spire,
      ...both(s => [...tower(4 * s, 4, front, 'blue'), ...tower(4 * s, -4, back, 'blue')]),
      ...side((k, out) => [k, out], true), ...side((k, out) => [out, -k]), ...side((k, out) => [-k, -out]), ...side((k, out) => [-out, k]),
      flat('orange', 0, 2, -2)];
  };

  /* The hull is 4 wide and ends in a point: a triangle with sides of 4, which four small ones fill. The hold has a door. */
  const pirateShip = () => {
    const tip = -5 - 2 * H, rail = (c, a, b, y) => thru('castle', c, [a[0], y + 1, a[1]], [b[0], y + 1, b[1]], [b[0], y, b[1]]), along = [-4, -2, 0, 2, 4];
    const bow = s => [[-5, 2 * s], [-5 - H, s], [tip, 0]], bows = f => both(s => range(2).map(i => f(bow(s)[i], bow(s)[i + 1])));
    const deck = [...along.flatMap((x, i) => both(s => flat((i + (s > 0)) % 2 ? 'orange' : 'yellow', x, 2, s))),
      ...both(s => equi('yellow', [-5, 2, 2 * s], [-5, 2, 0], [-5 - H, 2, s])), equi('orange', [-5, 2, 0], [-5 - H, 2, 1], [-5 - H, 2, -1]), equi('yellow', [tip, 2, 0], [-5 - H, 2, 1], [-5 - H, 2, -1])];
    /* A mast stands on two narrow tiles with a fin behind them, so there is a way past it on both sides of the deck. */
    const mast = (x, [low, high], top) => [wall('purple', [x, 0], [x + 2, 0], 2), ...both(s => wall('half purple', [x, 0], [x, s], 2)), wall('purple', [x, 0], [x + 2, 0], 4),
      ...both(s => wall(low, [x, 0], [x, 2 * s], 4)), ...(high ? [...both(s => wall(high, [x, 0], [x, 2 * s], 6)), wall('purple', [x, 0], [x + 2, 0], 6)] : []),
      ...both(s => right(top, [x, high ? 8 : 6, 0], [x, high ? 8 : 6, 2 * s], [x, high ? 10 : 8, 0]))];
    return [...both(s => along.flatMap((x, i) => s > 0 && !x ? [] : [wall(i % 2 ? 'panes red' : 'red', [x - 1, 2 * s], [x + 1, 2 * s])])), ...both(s => wall('red', [5, 0], [5, 2 * s])), ...bows((a, b) => wall('red', a, b)), ...both(s => wall('orange', [s, 0], [s, 2])),
      flat('green', 0, 0, 1), flat('green', 0, 0, 3), ...deck, ...both(s => along.slice(0, 4).map((x, i) => rail(i % 2 ? 'orange' : 'blue', [x - 1, 2 * s], [x + 1, 2 * s], 2))), ...bows((a, b) => rail('blue', a, b, 2)),
      ...both(s => wall('panes blue', [3, 2 * s], [5, 2 * s], 2)), ...both(s => wall('panes blue', [5, 0], [5, 2 * s], 2)), wall('blue', [3, 0], [3, 2], 2), ...both(s => flat('green', 4, 4, s)),
      ...both(s => rail('orange', [3, 2 * s], [5, 2 * s], 4)), ...both(s => rail('orange', [5, 0], [5, 2 * s], 4)), ...mast(-1, ['red', 'yellow'], 'red'), ...mast(-5, ['yellow'], 'red')];
  };

  /* A rocket with six sides and a floor on every level, next to a launch tower with bridges to its doors. */
  const rocketLaunch = () => {
    const corner = (k, r = 2) => [r * Math.cos((60 * k - 30) * DEG), r * Math.sin((60 * k - 30) * DEG)], up = ([x, z], y) => [x, y, z], levels = [0, 2, 4, 6], x = H + 3, tip = 8 + Math.sqrt(3.2 ** 2 + 1 - 4);
    const colors = ['blue', 'yellow', 'blue', 'red'], doors = [0, 2, 6];   // side 0 looks at the tower
    const deck = y => range(6).map(k => equi(k % 2 ? 'green' : 'yellow', [0, y, 0], up(corner(k), y), up(corner(k + 1), y)));
    return [...levels.flatMap((y, j) => [...(y ? deck(y) : []), ...range(6).flatMap(k => !k && doors.includes(y) ? [] : [wall((j % 2 && k % 2 ? 'panes ' : '') + colors[j], corner(k), corner(k + 1), y)])]),
      ...range(6).map(k => tall(k % 2 ? 'orange' : 'red', [0, tip, 0], up(corner(k), 8), up(corner(k + 1), 8))),
      ...[2, 3, 4, 5].map(k => right('orange', up(corner(k), 0), up(corner(k, 4), 0), up(corner(k), 2))),
      ...levels.flatMap((y, j) => [...room(x, y, 0, j ? ['slots purple', 'purple', 'slots purple', null] : [null, 'purple', 'purple', 'purple']), flat('green', x, y + 2, 0)]),
      ...[2, 6].map(y => flat('orange', H + 1, y, 0)), ...roof(x, 8, 0, ['blue', 'blue', 'blue', 'blue'])];
  };

  /* An engine with a six-sided boiler, a cab with a coal wagon, and a coach. You can walk from the last door right into the boiler. */
  const steamTrain = () => {
    const deck = H;  // the floor of every wagon lies on wheels that are half a hexagon
    const wheels = (x, z) => both(s => [[[x, H], [x + 2, H], [x + 1, 0]], [[x + 1, 0], [x + 3, 0], [x + 2, H]], [[x + 2, H], [x + 4, H], [x + 3, 0]]].map((t, i) => sideEqui(i % 2 ? 'orange' : 'red', s * z, ...t)));
    /* The big wheels stand outside and hold on to the widest edge of the boiler. */
    const rim = k => [1 + 2 * Math.cos(60 * k * DEG), H + 2 * Math.sin(60 * k * DEG)], bigWheels = both(s => range(6).map(k => sideEqui(k % 2 ? 'orange' : 'red', 2 * s, [1, H], rim(k), rim(k + 1))));
    /* A floor or a roof, 4 long and 4 wide: squares in the middle, narrow tiles at the sides. */
    const across = (y, xs, mid, edge) => xs.flatMap(x => [flat(mid, x + 1, y, 0), ...both(s => square('half ' + edge, [x, y, s], [x, y, 2 * s], [x + 2, y, 2 * s]))]);
    /* Narrow walls beside a doorway at x. */
    const jambs = (c, x, y) => both(s => wall('half ' + c, [x, s], [x, 2 * s], y));
    const wagon = (x, c, floor) => [...wheels(x, 2), ...[[[x, H], [x + 1, 0]], [[x + 4, H], [x + 3, 0]]].flatMap(([p, q]) => [plank(c, p, q), ...both(s => square('half ' + c, at(p, s), at(p, 2 * s), at(q, 2 * s)))]), ...across(deck, [x, x + 2], floor, floor === 'green' ? 'yellow' : 'purple')];
    const ring = [[-1, H], [-2, 2 * H], [-1, 3 * H], [1, 3 * H], [2, 2 * H], [1, H]], spot = (x, [z, y]) => [x, y, z];
    const boiler = [...[0, 2].flatMap(x => range(5).map(k => square(k === 2 ? 'blue' : x ? 'green' : 'blue', spot(x, ring[k]), spot(x + 2, ring[k]), spot(x + 2, ring[k + 1])))),
      ...range(6).map(k => equi(k % 2 ? 'yellow' : 'orange', [0, 2 * H, 0], spot(0, ring[k]), spot(0, ring[(k + 1) % 6])))];
    const crown = (c, x, y) => { const q = [[x - 1, 1], [x + 1, 1], [x + 1, -1], [x - 1, -1]]; return range(4).map(i => { const [a, b] = [q[i], q[(i + 1) % 4]]; return thru('castle', c, [a[0], y + 1, a[1]], [b[0], y + 1, b[1]], [b[0], y, b[1]]); }); };
    const sides = (spec, x, y) => both(s => wall(spec, [x, 2 * s], [x + 2, 2 * s], y));
    return [...wheels(0, 1), plank('purple', [0, H], [1, 0]), plank('purple', [4, H], [3, 0]), plank('orange', [0, H], [-1, 0]), flat('green', 1, deck, 0), flat('green', 3, deck, 0),
      ...boiler, ...bigWheels, ...room(1, 3 * H, 0, ['purple', 'purple', 'purple', 'purple']), ...crown('orange', 1, 3 * H + 2), ...roof(3, 3 * H, 0, ['yellow', 'orange', 'yellow', 'orange']),
      ...wagon(4, 'purple', 'green'), ...sides('green', 4, deck), ...jambs('yellow', 4, deck), ...jambs('yellow', 6, deck), ...sides('panes blue', 4, deck + 2), ...jambs('yellow', 4, deck + 2), ...jambs('yellow', 6, deck + 2), wall('green', [6, -1], [6, 1], deck + 2),
      ...across(deck + 4, [4], 'red', 'red'), ...sides('blue', 6, deck), ...jambs('purple', 8, deck),
      flat('orange', 9, deck, 0),
      ...wagon(10, 'purple', 'yellow'), ...[10, 12].flatMap(x => sides(x > 10 ? 'panes blue' : 'panes yellow', x, deck)), ...jambs('yellow', 10, deck), ...jambs('yellow', 14, deck), wall('green', [14, -1], [14, 1], deck),
      ...across(deck + 2, [10, 12], 'green', 'purple'), ...both(s => [10, 12].map(x => thru('castle', 'orange', [x, deck + 3, 2 * s], [x + 2, deck + 3, 2 * s], [x + 2, deck + 2, 2 * s])))];
  };

  /* A long-necked dinosaur with a tail to slide down, a way through under its belly, and its baby in front. Both are side views, 2 wide. */
  const dinosaurs = () => {
    const face = (f) => both(z => f(z)), top = 6 + H, run = Math.sqrt(36 - 16), slide = k => [-3 - k * run / 3, 4 - k * 4 / 3], spike = k => { const [x, y] = slide(k); return [x - run / 6 - H * 2 / 3, y - 2 / 3 + H * run / 6]; };
    /* One piece of neck leans forward (s = -1: to the left): two triangles on each side, a tile in front and one behind. */
    const lean = (x, y, a, b, c, s = 1) => [...face(z => [sideEqui(a, z, [x, y], [x + 2 * s, y], [x + s, y + H]), sideEqui(b, z, [x + 2 * s, y], [x + s, y + H], [x + 3 * s, y + H])]), plank(c, [x, y], [x + s, y + H]), plank(c, [x + 2 * s, y], [x + 3 * s, y + H])];
    const plates = (c, x, y) => face(z => sideEqui(c, z, [x, y], [x + 2, y], [x + 1, y + H]));
    const parent = [...room(-2, 0, 0, ['green', 'green', 'green', 'green']), ...room(2, 0, 0, ['green', 'green', 'green', 'green']), ...[-2, 0, 2].map(x => flat('yellow', x, 2, 0)),
      ...[-3, -1, 1].flatMap((x, i) => face(z => wall(i === 1 ? 'yellow' : 'green', [x, z], [x + 2, z], 2))), wall('green', [-3, -1], [-3, 1], 2), wall('green', [3, -1], [3, 1], 2), ...[-2, 0, 2].map(x => flat('green', x, 4, 0)),
      ...range(3).map(k => plank(['green', 'yellow', 'green'][k], slide(k), slide(k + 1))), ...face(z => range(3).map(k => sideEqui(['orange', 'red', 'orange'][k], z, slide(k), slide(k + 1), spike(k)))), ...face(z => range(2).map(k => sideEqui('green', z, spike(k), spike(k + 1), slide(k + 1)))), equi('green', [slide(3)[0], 0, 1], [slide(3)[0], 0, -1], [slide(3)[0] - H, 0, 0]),
      ...room(0, 4, 0, ['green', 'green', 'green', 'green']), ...face(z => sideRight('green', z, [-1, 4], [-3, 4], [-1, 6])), flat('yellow', 0, 6, 0), ...plates('red', -1, 6),
      ...lean(1, 4, 'green', 'yellow', 'green'), flat('green', 3, 4 + H, 0), ...room(3, 4 + H, 0, ['yellow', 'green', 'yellow', 'green']), flat('green', 3, top, 0),
      ...room(3, top, 0, ['panes blue', null, 'panes blue', 'green']), flat('green', 3, top + 2, 0), flat('red', 5, top, 0), ...face(z => sideRight('green', z, [4, top], [6, top], [4, top + 2])), ...plates('orange', 2, top + 2)];
    const x = 11, chin = 2 + H;  // the baby looks up at its parent
    const baby = [...room(x, 0, 0, ['blue', 'blue', 'blue', 'blue']), flat('blue', x, 2, 0), ...face(z => sideRight('blue', z, [x + 1, 0], [x + 3, 0], [x + 1, 2])),
      ...lean(x + 1, 2, 'blue', 'yellow', 'blue', -1), flat('red', x - 1, chin, 0), ...face(z => sideRight('blue', z, [x, chin], [x - 2, chin], [x, chin + 2])), plank('purple', [x, chin], [x, chin + 2])];
    return [...parent, ...baby];
  };

  const build = (id, name, ps, more) => ({ id, name, d3: 1, ps, ...more });
  return [
    build('dreidel', 'Dreidel', window.magnetDreidel.tiles(thru), { a: .45, e: .3, spins: 1, note: 'A real one falls over, so hold it by the point.' }),
    build('royal', 'Royal Castle', royalCastle(), { a: .42, e: .42 }),
    build('mountain', 'Race Mountain', raceMountain(), { a: -.8, e: .36, race: 1 }),
    build('train', 'Steam Train', steamTrain(), { a: -.4, e: .26 }), build('dinos', 'Dinosaur Family', dinosaurs(), { a: .35, e: .22 }),
    build('ship', 'Pirate Ship', pirateShip(), { a: -.55, e: .36 }), build('launch', 'Rocket Launch', rocketLaunch(), { a: .5, e: .22 }),
    build('tree', 'Christmas Tree', christmasTree(), { a: .3, e: .24 }), build('robot3', 'Big Robot', robot(), { a: .4, e: .2 }), build('garage', 'Car Garage', garage(), { a: .55, e: .45 }),
    build('elephant', 'Elephant Slide', elephant(), { a: -.3, e: .3 }), build('wheel', 'Ferris Wheel Slide', ferrisWheel(), { a: .45, e: .25 }), build('stairs', 'Spiral Stairs', spiralStairs(), { a: .1, e: .45 }),
    build('rainbow3', 'Rainbow', rainbow(), { a: .3, e: .28 }), build('bridge', 'Castle Bridge', bridge(), { a: .35, e: .35 }), build('boat3', 'Tugboat', boat(), { a: -.5, e: .3 }),
    build('court', 'Basketball Court', court(), { a: .4, e: .4 }), build('marble', 'Marble Tower', marbleTower(), { a: .3, e: .22 }), build('race', 'Rainbow Race Wall', rainbowRace(), { a: .25, e: .2, race: 1, img: 'thumbs/race.webp?v=4' }),
    build('lanes', 'Triple Race Track', lanes(), { a: .6, e: .5, race: 1 }), build('track', 'U-Turn Ball Track', ballTrack(), { a: .2, e: .35 }), build('top3', 'Spinning Top', spinningTop(), { a: .3, e: .35 }), build('cottage', 'Simple House', cottage())
  ];
};
