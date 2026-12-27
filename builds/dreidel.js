/* The dreidel: which tiles it is made of, and how it spins, wobbles and falls on a side.
   Only works things out. Drawing, sound and words are up to the caller.
   It stands on its point at [0, 0, 0]: a pyramid on its head, a body of 2 x 2 tiles on each side, a lid and a handle. */
window.magnetDreidel = (() => {
  const PI = Math.PI, DEG = PI / 180;
  const HALF = 2, LOW = 2 * Math.SQRT2, HIGH = LOW + 4, TOP = HIGH + 2;   // half the width of the body, where it begins and ends, the end of the handle
  /* Counted to the left around the body, the way Hebrew is read. rule: what it means in the game. */
  const LETTERS = [
    { sign: 'נ', name: 'Nun', rule: 'nothing happens.', colors: ['blue', 'blue'] },
    { sign: 'ג', name: 'Gimel', rule: 'you win everything!', colors: ['red', 'orange'] },
    { sign: 'ה', name: 'Hey', rule: 'you win half.', colors: ['green', 'green'] },
    { sign: 'פ', name: 'Pey', rule: 'put one in.', colors: ['yellow', 'yellow'], dark: true }
  ];

  /* ---------- Tiles. Shapes and colours are all in the box of the real set. ---------- */
  const tiles = thru => {
    /* Points of one side: x to the right as seen from outside, k quarter turns to the left. */
    const side = k => ([x, y, z]) => { for (let i = 0; i < k; i++) [x, z] = [-z, x]; return [x, y, z]; };
    const sides = LETTERS.flatMap(({ sign, dark, colors: [body, tip] }, k) => {
      const at = side(k), put = (t, c, ...corners) => thru(t, c, ...corners.map(at));
      const point = [0, 0, 0], l = [-1, LOW / 2, 1], r = [1, LOW / 2, 1], L = [-HALF, LOW, HALF], M = [0, LOW, HALF], R = [HALF, LOW, HALF];
      const squares = [0, 1].flatMap(down => [0, 1].map(right => {
        const x = 2 * right - 2, y = HIGH - 2 * down;
        /* Every square has its own quarter of the letter printed on it. */
        return { ...put('sq', body, [x, y, HALF], [x + 2, y, HALF], [x + 2, y - 2, HALF]), ink: { sign, right, down, dark } };
      }));
      return [put('equi', tip, point, l, r), put('equi', tip, M, r, l), put('equi', tip, l, L, M), put('equi', tip, r, M, R), ...squares];
    });
    const lid = [[-1, -1, 'blue'], [1, -1, 'red'], [-1, 1, 'red'], [1, 1, 'blue']].map(([x, z, c]) => thru('panes', c, [x - 1, HIGH, z - 1], [x + 1, HIGH, z - 1], [x + 1, HIGH, z + 1]));
    /* The handle stands on the seams of the lid, where it has edges to hold on to. */
    const handle = [0, 1, 2, 3].map(k => { const at = side(k); return thru('half', k % 2 ? 'yellow' : 'purple', ...[[0, TOP, 0], [1, TOP, 0], [1, HIGH, 0]].map(at)); });
    return [...sides, ...lid, ...handle];
  };

  /* ---------- Standing, leaning and lying ----------
     round: how far it has turned about its own axis. lean: how far it leans, towards the direction way. at: [x, z] of its point when it stands. */
  const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), towards = a => [Math.sin(a), 0, Math.cos(a)];
  const about = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];
  const EDGE = Math.hypot(HALF, LOW), LEANT = Math.acos(HALF / EDGE);   // from the point to the edge of the body, and how far it leans when that edge touches the floor
  const CORNERS = [[0, 0, 0], ...[-1, 1].flatMap(x => [-1, 1].flatMap(z => [[HALF * x, LOW, HALF * z], [HALF * x, HIGH, HALF * z]])), ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [x, TOP, z])];
  const LYING = { lean: PI / 2, middle: EDGE - LOW + TOP / 2 };          // middle: from its point's old place to the middle of what lies there
  function mover({ round, lean, way, at }) {
    const turn = v => { const [x, y, z] = about(v, round - way); return about([x, y * Math.cos(lean) - z * Math.sin(lean), y * Math.sin(lean) + z * Math.cos(lean)], way); };
    let from = [at[0], 0, at[1]];
    /* From here on it tips over the edge of the body, and the point comes off the floor. */
    if (lean > LEANT) from = add(add(from, towards(way), EDGE), turn(add([0, LOW, 0], about(towards(way), -round), HALF)), -1);
    const lift = Math.max(0, ...CORNERS.map(c => -(from[1] + turn(c)[1])));
    from = [from[0], from[1] + lift, from[2]];
    return { turn, tile: m => [add(from, turn(m[0])), turn(m[1]), turn(m[2])] };
  }

  /* ---------- One spin. All times in seconds. ---------- */
  const TIME = { rise: .7, spin: 4.2, fall: .75, rock: .5 }, TURNS = 13, SWAYS = 4, SWAY = .3;
  const mix = (a, b, k) => a + (b - a) * k, part = (t, from, long) => Math.min(1, Math.max(0, (t - from) / long)), soft = k => k * k * (3 - 2 * k);
  const STANDING = { round: 0, lean: 0, way: 0, at: [0, 0] };
  /* from: how it stands or lies now. eye: the direction it is looked at from. letter: which one ends on top, upright for the eye. */
  function spin({ from = STANDING, eye, letter }) {
    const lies = from.lean > .01, start = lies ? TIME.rise : 0, tips = start + TIME.spin, lands = tips + TIME.fall, ends = lands + TIME.rock;
    /* It falls away from the eye, so the side that looked at the eye ends on top. */
    const way = eye + PI, near = (to, now) => to + 2 * PI * Math.round((now - to) / (2 * PI)), round = near(eye + letter * PI / 2, from.round) + 2 * PI * TURNS;
    const sway = way - 2 * PI * SWAYS;
    const pose = t => {
      if (t < start) return { ...from, lean: from.lean * (1 - soft(t / start)) };
      const k = part(t, start, TIME.spin + TIME.fall * .7), s = part(t, start, TIME.spin), slow = 1 - (1 - k) ** 2;
      const q = part(t, tips, TIME.fall), rocks = part(t, lands, TIME.rock), circle = .5 * Math.sin(PI * s), a = sway + s * 9;
      return {
        round: mix(from.round, round, slow * soft(Math.min(1, k * 6 + .3)) ** .5), way: mix(sway, way, s),
        lean: q ? mix(SWAY, LYING.lean, q ** 2.4) - (rocks ? Math.abs(Math.sin(rocks * PI * 2)) * (1 - rocks) * 7 * DEG : 0) : .03 * Math.min(1, s * 12) + (SWAY - .03) * s ** 2.2,
        at: [from.at[0] + Math.sin(a) * circle, from.at[1] + Math.cos(a) * circle]
      };
    };
    /* down: from standing, 0, to lying, 1. to: where the middle of it lies then, seen from its point. */
    return { pose, lands, ends, letter, to: [0, 2].map(i => towards(way)[i] * LYING.middle), down: t => part(t, tips, TIME.fall) - (lies ? soft(part(t, 0, TIME.rise)) - 1 : 0) };
  }
  return { LETTERS, STANDING, tiles, mover, spin };
})();
