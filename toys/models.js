/* The little animals: what each one looks like. Every toy is made of round shapes, melted into one mesh,
   so a whole group of them stays light enough for a phone. They look along +z and stand on y = 0. */
window.toyModels = G => {
  const SIZE = { round: .43, tall: .92, giraffe: 1.2 };   // no toy is wider (from its middle) or taller than this
  const BLACK = '#15121a', WHITE = '#ffffff', PI = Math.PI;

  /* ---------- Clay: collects shapes with a colour on every point ---------- */
  class Clay {
    constructor() { this.points = []; this.normals = []; this.colors = []; this.faces = []; }
    /* paint is one colour, or two: [below, above], flowing into each other. */
    add(shape, paint, matrix) {
      shape.applyMatrix4(matrix);
      const p = shape.attributes.position, n = shape.attributes.normal, from = this.points.length / 3, [low, high] = [].concat(paint, paint).slice(0, 2).map(c => new G.Color(c)), mix = new G.Color();
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox;
      for (let i = 0; i < p.count; i++) {
        this.points.push(p.getX(i), p.getY(i), p.getZ(i));
        this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
        const k = (p.getY(i) - min.y) / (max.y - min.y || 1), s = Math.min(1, Math.max(0, (k - .25) / .5));
        mix.lerpColors(low, high, s * s * (3 - 2 * s));
        this.colors.push(mix.r, mix.g, mix.b);
      }
      for (const i of shape.index.array) this.faces.push(from + i);
      shape.dispose();
      return this;
    }
    static place(x, y, z, turn = [0, 0, 0], size = [1, 1, 1]) {
      return new G.Matrix4().compose(new G.Vector3(x, y, z), new G.Quaternion().setFromEuler(new G.Euler(...turn)), new G.Vector3(...size));
    }
    ball(paint, x, y, z, a, b = a, c = a, turn) { return this.add(new G.SphereGeometry(1, a > .12 ? 26 : 12, a > .12 ? 18 : 9), paint, Clay.place(x, y, z, turn, [a, b, c])); }
    cone(paint, x, y, z, r, h, turn) { return this.add(new G.ConeGeometry(r, h, 14, 1), paint, Clay.place(x, y, z, turn)); }
    /* A soft tube through some points, getting thinner or thicker on the way, with round ends. */
    tube(paint, line, from, to = from) {
      const path = new G.CatmullRomCurve3(line.map(v => new G.Vector3(...v))), steps = Math.max(14, line.length * 2), around = 12, { normals: N, binormals: B } = path.computeFrenetFrames(steps);
      const at = [], out = [], index = [];
      for (let i = 0; i <= steps; i++) {
        const c = path.getPointAt(i / steps), r = from + (to - from) * i / steps;
        for (let j = 0; j <= around; j++) {
          const a = j / around * 2 * PI, d = N[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(B[i], Math.sin(a));
          at.push(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r); out.push(d.x, d.y, d.z);
          if (i < steps && j < around) { const k = i * (around + 1) + j; index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1); }
        }
      }
      const shape = new G.BufferGeometry();
      shape.setAttribute('position', new G.Float32BufferAttribute(at, 3)); shape.setAttribute('normal', new G.Float32BufferAttribute(out, 3)); shape.setIndex(index);
      this.add(shape, paint, new G.Matrix4());
      const [first, last] = [line[0], line.at(-1)], [below, above] = [].concat(paint, paint);
      return this.ball(first[1] < last[1] ? below : above, ...first, from).ball(first[1] < last[1] ? above : below, ...last, to);
    }
    both(make) { make(1); make(-1); return this; }

    /* ---------- Faces and limbs. A head is { x, y, z, r: [wide, tall, deep] } ---------- */
    head(paint, h) { return this.ball(paint, 0, h.y, h.z, ...h.r); }
    static on(h, side, up, out = 1) {
      const c = Math.cos(up); return [h.r[0] * Math.sin(side) * c * out, h.y + h.r[1] * Math.sin(up) * out, h.z + h.r[2] * Math.cos(side) * c * out];
    }
    eyes(h, { side = .5, up = .12, r = .042, white = 0, iris } = {}) {
      return this.both(s => {
        const [x, y, z] = Clay.on(h, s * side, up, white ? 1.02 : .985);
        if (white) this.ball(WHITE, x, y, z, white);
        const f = white ? white * .72 : 0, dx = Math.sin(s * side) * f, dz = Math.cos(side) * f;
        this.ball(iris || BLACK, x + dx, y, z + dz, r, r * 1.12, r);
        if (iris) this.ball(BLACK, x + dx * 1.25, y, z + dz + r * .55, r * .6);
        this.ball(WHITE, x + dx + r * .3, y + r * .45, z + dz + r * .82, r * .3);
      });
    }
    /* Smiling closed eyes: little arches. */
    smiling(h, { side = .45, up = .12, w = .06 } = {}) {
      return this.both(s => { const [x, y, z] = Clay.on(h, s * side, up, 1.0); this.tube(BLACK, [[x - w, y - w * .3, z], [x, y + w * .5, z + .012], [x + w, y - w * .3, z]], .013); });
    }
    nose(paint, h, up = -.08, r = .035, out = 1) { const [x, y, z] = Clay.on(h, 0, up, out); return this.ball(paint, x, y, z, r * 1.2, r, r); }
    cheeks(paint, h, side = .85, up = -.2, r = .05) { return this.both(s => { const [x, y, z] = Clay.on(h, s * side, up, .95); this.ball(paint, x, y, z, r, r * .7, r * .8); }); }
    roundEars(paint, inner, h, { side = .8, up = .75, r = .1 } = {}) {
      return this.both(s => { const x = Math.sin(s * side) * h.r[0], y = h.y + Math.sin(up) * h.r[1] * 1.12; this.ball(paint, x, y, h.z, r, r, r * .6).ball(inner, x, y, h.z + r * .42, r * .6, r * .6, r * .3); });
    }
    pointedEars(paint, inner, h, { x = .6, r = .1, tall = .24, tilt = .35 } = {}) {
      return this.both(s => { const at = [s * x * h.r[0], h.y + h.r[1] * .95]; this.cone(paint, ...at, h.z, r, tall, [0, 0, -s * tilt]).cone(inner, at[0], at[1] - .01, h.z + r * .42, r * .55, tall * .7, [.08, 0, -s * tilt]); });
    }
    legs(paint, { x = .17, front = .2, back = -.24, r = .1, tall = .2, toes } = {}) {
      return this.both(s => { for (const z of [front, back]) { this.tube(paint, [[s * x, r, z], [s * x, tall, z]], r, r * .95); if (toes) for (const t of [-1, 0, 1]) this.ball(toes, s * x + t * r * .5, r * .45, z + r * .85, r * .28); } });
    }
    mesh(tallest) {
      const g = new G.BufferGeometry(), set = (name, a) => g.setAttribute(name, new G.Float32BufferAttribute(a, 3));
      set('position', this.points); set('normal', this.normals); set('color', this.colors); g.setIndex(this.faces);
      /* The middle of the toy goes to the middle of its place, so long animals do not have to be tiny. */
      let round = 0, tall = 0, back = 1e9, front = -1e9;
      for (let i = 2; i < this.points.length; i += 3) { back = Math.min(back, this.points[i]); front = Math.max(front, this.points[i]); }
      g.translate(0, 0, -(back + front) / 2);
      for (let i = 2; i < this.points.length; i += 3) this.points[i] -= (back + front) / 2;
      for (let i = 0; i < this.points.length; i += 3) { round = Math.max(round, Math.hypot(this.points[i], this.points[i + 2])); tall = Math.max(tall, this.points[i + 1]); }
      g.scale(...Array(3).fill(Math.min(SIZE.round / round, tallest / tall)));
      g.computeBoundingBox();
      return g;
    }
  }

  /* ---------- Bodies that several animals share ---------- */
  const head = (y, z, a, b = a, c = a) => ({ y, z, r: [a, b, c] });
  /* A chubby animal that is one big round shape. */
  const chubby = (c, paint, foot = paint) => { const h = head(.44, 0, .46, .44, .42); c.head(paint, h).both(s => c.ball(foot, s * .2, .07, .26, .12, .08, .13)); return h; };
  /* Sitting up, with a big head. */
  const sitting = (c, paint, belly, h = head(.72, .06, .3, .28, .28)) => {
    c.ball(paint, 0, .3, -.02, .27, .31, .26).ball(belly, 0, .3, .1, .2, .25, .17).both(s => c.ball(paint, s * .22, .15, .06, .13, .15, .18).ball(paint, s * .15, .06, .23, .085, .06, .12).tube(paint, [[s * .17, .42, .14], [s * .11, .2, .25]], .07, .06));
    c.head(paint, h); return h;
  };
  /* On four legs. */
  const standing = (c, paint, h = head(.68, .3, .26, .25, .25), leg = {}) => { c.ball(paint, 0, .4, -.06, .27, .26, .38).legs([].concat(paint)[0], leg).tube(paint, [[0, .45, .15], [0, h.y - .04, h.z - .05]], .19, .17); c.head(paint, h); return h; };
  const bird = (c, paint, beak, h = head(.7, .17, .23)) => {
    c.ball(paint, 0, .29, -.05, .3, .27, .36).tube(paint, [[0, .34, -.3], [0, .5, -.42]], .15, .06).tube(paint, [[0, .42, .12], [0, h.y - .1, h.z - .02]], .2, .17)
      .both(s => c.ball(paint, s * .25, .34, -.1, .08, .12, .21, [.35, 0, 0]));
    c.head(paint, h); const [, y, z] = Clay.on(h, 0, -.12);
    c.ball(beak, 0, y + .015, z + .06, .1, .035, .13, [-.18, 0, 0]).ball(beak, 0, y - .03, z + .04, .075, .025, .09, [.2, 0, 0]);
    c.eyes(h, { side: .78, up: .2, r: .04 }); return h;
  };
  const duck = color => c => { bird(c, color, '#f2542d'); };
  /* Long-necked dinosaurs. */
  const longNeck = (c, body, light, neck) => {
    c.ball(body, 0, .36, -.1, .27, .26, .36).ball(light, 0, .3, -.06, .25, .22, .33).legs(light, { x: .16, front: .1, back: -.28, r: .1, tall: .2 });
    c.tube(neck, [[0, .38, .12], [0, .6, .32], [0, .9, .3]], .19, .12).tube(body, [[0, .36, -.38], [0, .3, -.6], [0, .42, -.78]], .16, .03);
    const h = head(.95, .36, .16, .145, .2); c.head(neck, h); c.eyes(h, { side: .85, up: .3, r: .034 }); return h;
  };
  /* Dinosaurs on two legs. */
  const upright = (c, body, light, h = head(.82, .14, .25, .22, .28)) => {
    c.ball(body, 0, .36, -.08, .28, .33, .28).ball(light, 0, .36, .05, .22, .28, .2).both(s => c.ball(body, s * .2, .18, 0, .13, .18, .18).ball(light, s * .19, .06, .15, .1, .065, .16).tube(light, [[s * .22, .5, .1], [s * .17, .42, .27]], .055, .05));
    c.tube(body, [[0, .28, -.28], [0, .16, -.5], [0, .2, -.7]], .17, .03).tube(body, [[0, .5, -.02], [0, h.y - .05, h.z - .06]], .22, .19); c.head(body, h); return h;
  };

  /* ---------- The animals ---------- */
  const ANIMALS = {
    duck: duck('#f7c31b'), mintDuck: duck('#a5e0dc'), coralDuck: duck('#ff8373'), blueDuck: duck('#1f63ae'), lilacDuck: duck('#d5b5ea'),
    swan(c) {
      const w = '#fbfbf7'; c.ball(w, 0, .28, -.08, .28, .25, .4).both(s => c.ball(w, s * .23, .38, -.16, .09, .18, .3, [.4, 0, 0])).tube(w, [[0, .34, .16], [0, .6, .34], [0, .85, .2], [0, .98, .24]], .13, .085);
      const h = head(1, .28, .12, .11, .15); c.head(w, h).eyes(h, { side: .85, up: .2, r: .026 }).cone('#f6a321', 0, .97, .48, .05, .18, [PI / 2, 0, 0]).ball(BLACK, 0, 1, .41, .035);
    },
    pig(c) {
      const p = '#f8bcb0', h = standing(c, p, head(.62, .28, .27, .25, .24)); c.eyes(h, { side: .62, up: .15 }).both(s => c.cone(p, s * .2, .88, .26, .11, .24, [.5, 0, -s * .5]).ball('#c9617c', s * .03, .56, .585, .016));
      c.ball('#ee8fa3', 0, .56, .52, .095, .08, .06).tube(p, [[0, .5, -.42], [.06, .56, -.48], [-.03, .6, -.47], [.02, .65, -.5]], .025, .015);
    },
    snake(c) {
      const g = '#1fa53a', d = '#128a2c'; for (const [y, r, t] of [[.1, .32, .1], [.26, .22, .09]]) { const q = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 2 * PI; q.push([Math.sin(a) * r, y, Math.cos(a) * r]); } c.tube(y > .2 ? g : d, q, t); }
      c.tube(g, [[-.2, .1, -.3], [-.38, .22, -.24], [-.42, .4, -.2]], .08, .025).tube(g, [[0, .28, -.12], [0, .5, -.1], [0, .74, .04]], .11, .1); const h = head(.84, .1, .19, .16, .2); c.head(g, h).eyes(h, { side: .6, up: .3, r: .04 }).tube('#d8304a', [[0, .78, .28], [0, .75, .37]], .016, .012);
    },
    lion(c) {
      const y = '#f4b347', m = '#6e1f16', h = standing(c, y, head(.68, .3, .24)); for (let i = 0; i < 13; i++) { const a = i / 13 * 2 * PI; c.ball(m, Math.sin(a) * .25, h.y + Math.cos(a) * .25, h.z - .06, .115, .115, .12); }
      c.roundEars(y, m, h, { r: .075, up: .85 }).eyes(h, { side: .45, up: .1 }).both(s => c.ball('#fff3dc', s * .045, .61, .52, .06, .05, .045)).ball(m, 0, .66, .55, .035, .026, .025).tube(y, [[0, .45, -.4], [0, .5, -.54], [0, .4, -.62]], .035).ball(m, 0, .38, -.64, .07);
    },
    monkey(c) {
      const o = '#f2a416', h = chubby(c, o); c.roundEars(o, '#ffe2a0', h, { r: .12, up: .62, side: 1.05 }).both(s => c.ball('#fff0d2', s * .11, .55, .33, .13, .13, .1)).ball('#fff0d2', 0, .42, .355, .18, .11, .09).smiling({ ...h, z: .035 }, { side: .27, up: .27, w: .05 }).tube('#8a4b20', [[-.07, .41, .447], [0, .385, .455], [.07, .41, .447]], .012);
    },
    frog(c) {
      const g = '#4cb748', h = sitting(c, g, '#a9dd8f', head(.66, .06, .33, .23, .29)); c.both(s => { c.ball(g, s * .19, .88, .1, .12); c.ball(WHITE, s * .2, .9, .165, .09).ball('#1e6fd0', s * .205, .9, .235, .045).ball(BLACK, s * .207, .9, .268, .024); }).tube('#1d6b28', [[-.2, .63, .3], [0, .58, .353], [.2, .63, .3]], .013);
    },
    hamster(c) {
      const h = chubby(c, ['#ffffff', '#f6c483'], '#fff'); c.pointedEars('#f6c483', '#ffd9cf', h, { x: .66, r: .12, tall: .22, tilt: .5 }).eyes(h, { side: .5, up: .16, r: .055, iris: '#2d6fd2' }).nose('#f58d8d', h, .06, .032).cheeks('#ffc2bd', h, .8, -.05, .07).ball('#f6c483', .1, .16, -.42, .1);
    },
    pony(c) {
      const b = '#5b3a31', d = '#3d251f', h = standing(c, b, head(.74, .28, .22, .24, .23)); c.ball('#f0a04b', 0, .66, .48, .12, .1, .1).both(s => c.ball(BLACK, s * .045, .68, .575, .014).ball(b, s * .16, .98, .24, .05, .11, .04)).eyes(h, { side: .7, up: .15 });
      for (let i = 0; i < 6; i++) c.ball(d, (i % 2 - .5) * .07, .98 - i * .075, .3 - i * .1, .1, .09, .1); c.ball(d, 0, .44, -.47, .11, .13, .1);
    },
    bear(c) {
      const b = '#94643a', h = chubby(c, b); c.roundEars(b, '#f1c9a0', h, { r: .125 }).eyes(h, { side: .36, up: .2 }).ball('#f3d9b6', 0, .45, .415, .085, .07, .05).ball(BLACK, 0, .475, .46, .03, .022, .02);
    },
    triceratops(c) {
      const g = ['#c9c4a0', '#80838d'], h = standing(c, g, head(.52, .3, .23, .2, .28), { toes: WHITE }); c.ball('#80838d', 0, .66, .12, .33, .3, .1, [-.35, 0, 0]).eyes(h, { side: .75, up: .3 }).both(s => c.cone(WHITE, s * .13, .77, .36, .05, .2, [.45, 0, -s * .15])).cone(WHITE, 0, .62, .57, .045, .14, [.5, 0, 0]).tube('#80838d', [[0, .42, -.38], [0, .3, -.6]], .13, .03);
      for (let i = 0; i < 7; i++) { const a = (i - 3) * .42; c.ball('#a6a8b0', Math.sin(a) * .33, .66 + Math.cos(a) * .28, .1 - Math.cos(a) * .09, .045); }
    },
    rhino(c) {
      const g = '#b9bccb', h = sitting(c, g, '#cfd1dc'); c.eyes(h, { side: .55, up: .12 }).cone(WHITE, 0, .78, .37, .08, .24, [.45, 0, 0]).ball('#e5606a', 0, .56, .3, .03).both(s => c.cone(g, s * .2, 1.0, .04, .075, .2, [0, 0, -s * .3]).ball('#e6e7ee', s * .16, .07, .345, .055, .05, .025));
    },
    elephant(c) {
      const b = '#83c5f3', h = standing(c, b, head(.66, .2, .27, .27, .25), { x: .16, r: .12 }); c.both(s => c.ball(b, s * .3, .68, .1, .19, .23, .06, [0, -s * .5, 0]).ball('#b7e0fb', s * .315, .67, .135, .13, .17, .04, [0, -s * .5, 0])).eyes(h, { side: .6, up: .1 }).tube(b, [[0, .62, .4], [0, .56, .6], [0, .76, .72], [0, 1.02, .66]], .1, .055);
    },
    deer(c) {
      const t = '#d9a566', h = standing(c, ['#fbf1e2', t], head(.76, .26, .2, .2, .21), { r: .075, tall: .28 }); c.ball('#fff4e4', 0, .7, .4, .1, .08, .1).ball(BLACK, 0, .735, .5, .03, .024, .02).eyes(h, { side: .62, up: .15 }).both(s => c.ball(t, s * .24, .86, .2, .12, .05, .05, [0, 0, s * .5]).tube('#b88550', [[s * .08, .93, .24], [s * .13, 1.08, .2], [s * .2, 1.18, .22]], .026, .018).tube('#b88550', [[s * .12, 1.06, .2], [s * .06, 1.15, .24]], .02, .014)).ball('#fff', 0, .5, -.43, .07);
      for (const [x, y, z] of [[.16, .6, -.1], [-.14, .62, -.2], [.1, .6, -.28], [-.18, .55, -.02]]) c.ball('#fff', x, y, z, .03);
    },
    seaDino(c) {
      const b = '#6fb9ec', l = '#c7e8fb'; c.ball([l, b], 0, .26, -.06, .29, .23, .4).both(s => c.ball(b, s * .34, .1, .14, .2, .05, .11, [0, s * .5, -s * .25]).ball(b, s * .27, .08, -.32, .15, .045, .09, [0, s * .8, -s * .2])).tube(b, [[0, .3, .2], [0, .52, .36], [0, .76, .3]], .15, .1).tube(b, [[0, .24, -.36], [0, .24, -.62]], .13, .02); const h = head(.86, .34, .17, .15, .18); c.head(b, h).eyes(h, { side: .62, up: .15, r: .034 });
    },
    rabbit(c) { const w = '#fafafa', h = sitting(c, w, w, head(.66, .08, .26, .24, .25)); c.eyes(h, { side: .6, up: .15 }).nose('#f79aae', h, -.02, .028).both(s => c.ball(w, s * .13, 1.05, .02, .075, .23, .05, [-.1, 0, -s * .22]).ball('#f9a9bb', s * .135, 1.05, .06, .045, .18, .025, [-.1, 0, -s * .22])).ball(w, 0, .16, -.28, .1); },
    squirrel(c) {
      const r = '#cf5a2b', l = '#f7d8c1', h = sitting(c, r, l, head(.7, .1, .24, .22, .23)); c.tube(r, [[0, .16, -.24], [0, .45, -.42], [0, .85, -.34], [0, 1.02, -.46]], .12, .16).both(s => c.ball(l, s * .11, .64, .235, .1, .09, .08)).pointedEars(r, l, h, { r: .075, tall: .2, tilt: .3 }).eyes(h, { side: .5, up: .12 }).nose(BLACK, h, -.05, .025, 1.1).ball('#4b2a1c', 0, .4, .33, .07, .08, .065);
    },
    fox(c) { const o = '#ea5426', h = sitting(c, o, '#f47a49'); c.pointedEars(o, '#ffe9e0', h, { r: .115, tall: .3 }).both(s => c.ball('#ffd9c9', s * .12, .64, .25, .11, .09, .08)).eyes(h, { side: .5, up: .12 }).nose(BLACK, h, -.08, .028, 1.1).tube(o, [[.08, .12, -.24], [.3, .3, -.36], [.3, .6, -.32]], .11, .09).ball('#fff1ea', .3, .66, -.32, .085); },
    whiteFox(c) { const w = '#f7f8fb', h = sitting(c, w, w); c.pointedEars(w, '#ffd2d2', h, { r: .115, tall: .3 }).smiling(h, { side: .45, up: .1 }).nose(BLACK, h, -.08, .026, 1.02).tube(w, [[.1, .1, -.22], [.34, .13, -.14], [.4, .14, .12]], .11, .1).ball('#ffdcd6', .4, .14, .2, .08); },
    sheep(c) {
      const w = '#fbfaf5'; c.legs('#f3e3d3', { r: .08, tall: .2 }).ball(w, 0, .44, -.08, .28, .26, .36); const curls = (cx, cy, cz, a, b, d, n) => { for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), t = i * 2.4; c.ball(w, cx + Math.cos(t) * q * a, cy + y * b, cz + Math.sin(t) * q * d, .075); } };
      curls(0, .44, -.08, .27, .25, .35, 60); const h = head(.7, .3, .2, .2, .18); c.head(w, h); curls(0, .74, .24, .2, .19, .16, 30); c.ball('#f6bfa6', 0, .69, .4, .135, .15, .09); c.both(s => c.ball(BLACK, s * .062, .73, .482, .024).ball(w, s * .24, .78, .24, .1, .05, .05, [0, 0, -s * .4])).ball(BLACK, 0, .67, .492, .022, .016, .014).ball(w, 0, .5, -.46, .09);
    },
    crestDino(c) { const h = upright(c, ['#ffd76b', '#ff9d1c'], '#ffe9a8', head(.8, .14, .21, .19, .24)); c.ball('#ffe9a8', 0, .75, .38, .13, .08, .13).tube('#ef4f78', [[0, .84, .36], [0, 1.02, .24], [0, 1.0, -.02], [0, .82, -.2]], .05, .045).eyes(h, { side: .75, up: .2 }); },
    cat(c) { const o = '#ffa40f', h = sitting(c, o, '#ffc04c'); c.pointedEars(o, '#ffd9a0', h, { r: .13, tall: .28 }).eyes(h, { side: .48, up: .02 }).nose('#f77f92', h, -.12, .024).tube(o, [[-.1, .1, -.24], [-.3, .12, -.2], [-.38, .2, 0]], .055, .045); },
    puppy(c) { const t = '#f1cd8b', h = standing(c, t, head(.66, .3, .26, .24, .23)); c.pointedEars(t, '#fbe5bd', h, { r: .1, tall: .19, tilt: .5 }).ball('#fae6c4', 0, .6, .5, .11, .085, .07).ball(BLACK, 0, .635, .56, .034, .026, .022).smiling(h, { side: .5, up: .14 }).tube(t, [[0, .56, -.4], [0, .78, -.48], [0, .82, -.34], [0, .7, -.34]], .07, .055); },
    turtle(c) {
      const g = '#c9c78e', s0 = '#8e3a22'; c.ball(s0, 0, .3, -.08, .36, .26, .4).ball('#d9cf95', 0, .2, -.08, .37, .09, .41).legs(g, { x: .27, front: .18, back: -.32, r: .09, tall: .12 }); for (const [x, z] of [[0, -.08], [.17, .06], [-.17, .06], [.17, -.24], [-.17, -.24], [0, .16], [0, -.33]]) { const y = .3 + .26 * Math.sqrt(Math.max(0, 1 - (x / .36) ** 2 - ((z + .08) / .4) ** 2)); c.ball('#a94b2d', x, y - .012, z, .085, .03, .085, [(z + .08) * 1.6, 0, -x * 1.8]); }
      c.tube(g, [[0, .24, .25], [0, .38, .44]], .1, .09); const h = head(.44, .5, .14, .125, .16); c.head(g, h).eyes(h, { side: .8, up: .25, r: .03 }).tube(g, [[0, .16, -.46], [0, .14, -.58]], .05, .015);
    },
    crocodile(c) {
      const g = '#b4df7f', d = '#8cc65a'; c.ball(g, 0, .25, -.12, .27, .19, .42).both(s => { for (const z of [.12, -.36]) c.tube(g, [[s * .22, .18, z], [s * .32, .07, z + .08]], .085, .075); }).tube(g, [[0, .24, -.42], [0, .18, -.74], [0, .14, -1.0]], .19, .03).ball(g, 0, .28, .3, .23, .15, .24).ball(g, 0, .24, .58, .16, .1, .25);
      for (let i = 0; i < 6; i++) c.both(s => c.ball(d, s * .1, .43 - Math.max(0, i - 2) * .055, .12 - i * .17, .042)); c.both(s => c.ball(WHITE, s * .12, .46, .34, .095).ball(BLACK, s * .13, .475, .42, .042).ball(BLACK, s * .05, .34, .76, .018)).tube('#5f9a3a', [[-.13, .2, .68], [0, .19, .815], [.13, .2, .68]], .01);
    },
    capybara(c) { const b = '#a86f3c', h = chubby(c, b, '#6c4221'); c.roundEars(b, '#5f3a1f', h, { r: .065, side: .8, up: .95 }).ball('#8a5730', 0, .5, .37, .17, .15, .12).ball('#3b2415', 0, .55, .475, .075, .05, .03).both(s => c.tube(BLACK, [[s * .2, .63, .345], [s * .29, .62, .3]], .016)).tube('#3b2415', [[-.05, .42, .478], [0, .45, .49], [.05, .42, .478]], .01); },
    snail(c) {
      const s0 = '#ead5cc', b = '#5d463f'; c.tube(s0, [[0, .09, -.44], [0, .12, 0], [0, .16, .24]], .07, .15).tube(s0, [[0, .18, .22], [0, .42, .3]], .15, .13); const h = head(.56, .32, .2, .19, .18); c.head(s0, h).eyes(h, { side: .55, up: .1 }).nose('#f0a69c', h, -.08, .03).both(s => c.tube(s0, [[s * .08, .7, .3], [s * .13, .86, .32]], .03).ball(s0, s * .13, .88, .32, .05));
      c.ball(b, 0, .43, -.14, .14, .28, .28).both(s => { const coil = []; for (let i = 0; i <= 30; i++) { const a = i / 30 * 4.6 * PI + 2.4, r = .27 * (1 - i / 33); coil.push([s * (.05 + i * .0045), .43 + Math.sin(a) * r, -.14 + Math.cos(a) * r]); } c.tube('#7d6157', coil, .055, .03); });
    },
    giraffe(c) {
      const y = '#ffcb12', d = '#7a2f16'; c.ball(y, 0, .4, -.05, .2, .2, .27).legs(y, { x: .12, front: .12, back: -.2, r: .075, tall: .3 }).tube(y, [[0, .44, .1], [0, .8, .2], [0, 1.16, .2]], .14, .1); const h = head(1.25, .28, .15, .15, .2); c.head(y, h).eyes(h, { side: .8, up: .15, r: .03 }).both(s => c.tube(y, [[s * .07, 1.36, .22], [s * .08, 1.47, .2]], .022).ball(d, s * .08, 1.49, .2, .042).ball(y, s * .19, 1.31, .2, .08, .04, .04, [0, 0, s * .4]).ball(BLACK, s * .04, 1.23, .475, .012));
      for (const [x, yy, z] of [[.175, .45, .02], [-.17, .47, -.1], [.18, .36, -.18], [-.18, .34, .04], [.115, .66, .14], [-.115, .72, .2], [.1, .9, .2], [-.09, 1.0, .19], [0, .56, .29], [0, .84, .325]]) c.ball(d, x, yy, z, .042, .05, .04);
    },
    tRex(c) { const h = upright(c, ['#ffd9a3', '#f4671c'], '#fde3b8'); c.ball(['#fde3b8', '#f4671c'], 0, .77, .33, .2, .13, .19).eyes(h, { side: .8, up: .3, r: .045 }).tube('#a5431a', [[-.15, .74, .42], [0, .715, .515], [.15, .74, .42]], .01).both(s => c.ball(BLACK, s * .05, .83, .485, .014)); },
    longNeck(c) { longNeck(c, '#4fb53f', '#c4e88f', ['#8fd267', '#b5e289']); },
    plateDino(c) { longNeck(c, '#ff8a3c', '#ffd9a6', ['#ffcf97', '#ffe0b5']); for (let i = 0; i < 6; i++) c.ball('#f2641d', 0, .6 - Math.abs(i - 2) * .035, .12 - i * .1, .045, .085, .06); },
    tiger(c) { const y = '#f5b91e', s0 = '#7a3515', h = chubby(c, y); c.roundEars(y, '#ffe07a', h, { r: .12 }).eyes(h, { side: .34, up: .18 }).both(s => c.ball(WHITE, s * .045, .45, .42, .06, .045, .04)).ball(BLACK, 0, .49, .455, .03, .022, .02).both(s => { for (const u of [.02, -.14]) { const [x, yy, z] = Clay.on(h, s * 1.05, u, .99); c.ball(s0, x, yy, z, .035, .02, .075, [0, s * .45, 0]); } }).tube(y, [[.16, .12, -.34], [.32, .14, -.38]], .08, .075); for (const u of [.75, .98, 1.2]) { const [, yy, z] = Clay.on(h, 0, u, .995); c.ball(s0, 0, yy, z, .11 - (u - .75) * .06, .02, .024, [-u, 0, 0]); } },
    penguin(c) {
      const n = '#26365c', o = '#ff9a2b', h = head(.74, .02, .29, .26, .27); c.ball(n, 0, .36, -.02, .32, .37, .29).ball(WHITE, 0, .33, .08, .25, .31, .23).both(s => c.ball(o, s * .15, .04, .2, .12, .045, .16).ball(n, s * .34, .4, 0, .06, .22, .12, [0, 0, s * .4]));
      c.head(n, h).both(s => c.ball(WHITE, s * .1, .73, .17, .13, .14, .13)).eyes(h, { side: .42, up: .08 }).cone(o, 0, .69, .35, .06, .15, [PI / 2, 0, 0]);
    },
    panda(c) {
      const w = '#fbfbf8', k = '#24222b', h = sitting(c, w, w); c.roundEars(k, k, h, { r: .1 }).both(s => { const [x, y, z] = Clay.on(h, s * .45, .08, .93); c.ball(k, x, y, z, .075, .09, .05, [0, 0, s * .5]).ball(WHITE, x * 1.02, y + .015, z + .045, .03).tube(k, [[s * .2, .44, .12], [s * .13, .22, .28]], .08, .07).ball(k, s * .17, .07, .28, .1, .08, .13); }).nose(k, h, -.1, .03, 1.02);
    },
    koala(c) {
      const g = '#9aa5b5', h = sitting(c, g, '#e9edf2'); c.both(s => c.ball(g, s * .31, .88, .03, .15, .15, .08).ball('#f3cdd6', s * .31, .87, .09, .1, .1, .05)).eyes(h, { side: .5, up: .1 }).ball('#3a3944', 0, .72, .345, .055, .085, .045);
    },
    bee(c) {
      const y = '#ffc91f', k = '#2b2420', h = head(.46, .26, .25, .24, .22); c.ball(y, 0, .42, -.12, .29, .28, .36); for (const z of [-.02, -.2, -.36]) { const q = Math.sqrt(Math.max(.05, 1 - ((z + .12) / .36) ** 2)), ring = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 2 * PI; ring.push([Math.sin(a) * .275 * q, .42 + Math.cos(a) * .265 * q, z]); } c.tube(k, ring, .035); }
      c.head(y, h).eyes(h, { side: .5, up: .1 }).cheeks('#ff9d5c', h).both(s => c.ball('#dff3ff', s * .2, .78, -.12, .2, .04, .13, [0, s * .4, s * .55]).tube(k, [[s * .08, .66, .3], [s * .12, .82, .34]], .016).ball(k, s * .12, .84, .34, .035).ball(k, s * .14, .1, .05, .06, .09, .07)).cone(k, 0, .4, -.5, .05, .12, [-PI / 2, 0, 0]);
    },
    ladybug(c) {
      const r = '#e02b2b', k = '#211c22', h = head(.33, .32, .2, .19, .17); c.ball(r, 0, .3, -.06, .36, .3, .37).ball(k, 0, .14, -.04, .36, .11, .38).tube(k, [[0, .5, .2], [0, .61, -.06], [0, .47, -.34]], .014); for (const [x, z] of [[.18, .04], [.23, -.2], [.1, -.26]]) c.both(s => { const y = .3 + .3 * Math.sqrt(Math.max(0, 1 - (x / .36) ** 2 - ((z + .06) / .37) ** 2)); c.ball(k, s * x, y - .015, z, .06, .03, .06, [z * 1.3, 0, -s * x * 2]); });
      c.head(k, h).eyes(h, { side: .5, up: .2, r: .034, white: .062 }).both(s => c.tube(k, [[s * .07, .48, .34], [s * .13, .6, .4]], .014).ball(k, s * .13, .62, .4, .032));
    },
    octopus(c) {
      const p = '#b36be0', l = '#dcb4f5', h = head(.6, 0, .33, .34, .31); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 2 * PI, x = Math.sin(a), z = Math.cos(a); c.tube(p, [[x * .15, .32, z * .15], [x * .3, .1, z * .3], [x * .42, .07, z * .42], [x * .47, .14, z * .47]], .09, .045); }
      c.head(p, h).eyes(h, { side: .38, up: -.02, r: .05, white: .085 }).cheeks('#f59ac4', h, .75, -.3, .05).tube('#5d2b80', [[-.06, .47, .285], [0, .445, .3], [.06, .47, .285]], .012); for (const [a, u] of [[.9, .7], [-.6, .9], [2.6, .5], [-2.4, .8]]) c.ball(l, ...Clay.on(h, a, u, .97), .045);
    },
    crab(c) {
      const r = '#f0503a', d = '#c93522'; c.ball([d, r], 0, .27, 0, .36, .2, .27).both(s => { for (const z of [.12, 0, -.13]) c.tube(d, [[s * .26, .22, z], [s * .4, .22, z * 1.4], [s * .44, .05, z * 1.6]], .045, .03); c.tube(r, [[s * .27, .3, .16], [s * .42, .38, .26], [s * .38, .52, .3]], .055, .05).ball(r, s * .38, .62, .3, .11, .13, .08).cone(WHITE, s * .38, .73, .3, .035, .12, [PI, 0, 0]).tube(r, [[s * .1, .42, .12], [s * .11, .58, .14]], .03).ball(WHITE, s * .11, .62, .15, .075).ball(BLACK, s * .11, .625, .205, .038); }).tube('#7d1c10', [[-.09, .26, .262], [0, .22, .275], [.09, .26, .262]], .013);
    },
    owl(c) {
      const b = '#8a5a34', l = '#f0d5a6', h = head(.68, .02, .31, .26, .27); c.ball(b, 0, .36, -.02, .31, .36, .28).ball(l, 0, .32, .08, .23, .28, .22).both(s => c.ball('#6b4326', s * .3, .36, -.02, .07, .24, .16, [.15, 0, s * .15]).ball('#f6a321', s * .11, .035, .2, .08, .035, .1)); c.head(b, h).pointedEars(b, l, h, { x: .72, r: .08, tall: .2, tilt: .3 });
      c.both(s => c.ball(l, s * .12, .7, .2, .13, .13, .09).ball(WHITE, s * .12, .71, .245, .09, .09, .05).ball('#f6a321', s * .12, .71, .275, .06, .06, .03).ball(BLACK, s * .12, .71, .295, .036, .036, .02)).cone('#f6a321', 0, .62, .32, .045, .12, [PI * .85, 0, 0]);
    },
    cow(c) {
      const w = '#fdfbf6', k = '#2d2a30', h = standing(c, w, head(.68, .3, .25, .24, .23), { toes: k }); c.ball('#f7b7b2', 0, .6, .47, .16, .11, .1).both(s => c.ball('#b8606a', s * .055, .62, .565, .02).ball(w, s * .3, .76, .24, .12, .055, .05, [0, 0, -s * .3]).cone('#e8d9b8', s * .13, .95, .26, .045, .16, [0, 0, -s * .3])).eyes(h, { side: .6, up: .18 }).ball(k, ...Clay.on(h, .55, .3, .9), .1, .11, .06, [0, .5, 0]).ball('#ffd23a', 0, .42, .37, .06);
      for (const [a, u, q] of [[1.4, .35, .13], [-1.7, .1, .15], [2.6, .7, .12], [-.9, .8, .11]]) { const [x, y, z] = Clay.on({ y: .4, z: -.06, r: [.27, .26, .38] }, a, u, .9); c.ball(k, x, y, z, q * .75, q * .7, q); } c.tube(w, [[0, .5, -.4], [0, .42, -.52], [0, .26, -.52]], .03, .02).ball(k, 0, .23, -.52, .05); c.eyes(h, { side: .6, up: .18 });
    },
    hedgehog(c) {
      const b = '#7a5236', l = '#f3d7b2', h = head(.32, .26, .2, .19, .22); c.ball(b, 0, .34, -.1, .32, .3, .36); for (let i = 0; i < 70; i++) { const y = 1 - 1.5 * (i + .5) / 70, q = Math.sqrt(1 - y * y), t = i * 2.4, d = [Math.cos(t) * q, y, Math.sin(t) * q]; if (d[2] > .75) continue; c.cone(i % 3 ? '#5b3a24' : '#a87a52', d[0] * .35, .34 + d[1] * .33, -.1 + d[2] * .39, .045, .15, [Math.atan2(Math.hypot(d[0], d[2]), d[1]) * Math.cos(Math.atan2(d[0], d[2])), 0, -Math.atan2(Math.hypot(d[0], d[2]), d[1]) * Math.sin(Math.atan2(d[0], d[2]))]); }
      c.head(l, h).ball(l, 0, .3, .46, .08, .07, .1).ball(BLACK, 0, .32, .56, .04).eyes(h, { side: .5, up: .22 }).roundEars(l, '#e8b48f', h, { r: .06, side: 1, up: .8 }).both(s => c.ball(l, s * .16, .05, .14, .08, .05, .1).ball(l, s * .16, .05, -.24, .08, .05, .1));
    },
    whale(c) {
      const b = '#3f86d8', l = '#dcefff', h = head(.42, .02, .37, .34, .42); c.head(b, h).ball(l, 0, .3, .08, .32, .24, .37).eyes(h, { side: .85, up: .05, r: .045 }).both(s => c.ball(b, s * .4, .24, -.02, .18, .05, .11, [0, s * .4, -s * .5]).ball(b, s * .15, .72, -.6, .18, .05, .11, [.3, -s * .5, s * .3])).tube(b, [[0, .42, -.3], [0, .44, -.5], [0, .68, -.58]], .19, .07).tube('#a9dcff', [[0, .76, 0], [0, .9, 0]], .03, .025).both(s => c.tube('#a9dcff', [[0, .9, 0], [s * .08, .99, 0], [s * .16, .92, 0]], .028, .035)).tube('#23548f', [[-.14, .33, .43], [0, .29, .462], [.14, .33, .43]], .012);
    },
    parrot(c) {
      const h = bird(c, ['#2b9b46', '#e8322f'], '#ffd23a', head(.72, .13, .23)); c.both(s => c.ball('#2f73d8', s * .29, .36, -.12, .07, .13, .25, [.5, 0, 0]).ball('#ffd23a', s * .3, .43, -.02, .06, .07, .11, [.4, 0, 0]).ball(WHITE, s * .15, .74, .26, .075, .075, .05)).eyes(h, { side: .74, up: .16, r: .042 }).tube('#2f73d8', [[0, .3, -.34], [0, .18, -.62]], .08, .04).tube('#e8322f', [[0, .93, .1], [0, 1.04, .02], [0, 1.02, -.08]], .045, .02);
    }
  };

  const vinyl = new G.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: .8 }), made = {};
  return {
    kinds: Object.keys(ANIMALS), material: vinyl,
    /* A new toy; toys of the same kind share their shape. */
    make(kind) {
      if (!made[kind]) { const clay = new Clay(); ANIMALS[kind](clay); made[kind] = clay.mesh(SIZE[kind] ?? SIZE.tall); }
      const mesh = new G.Mesh(made[kind], vinyl);
      mesh.castShadow = mesh.receiveShadow = true;
      return { mesh, tall: made[kind].boundingBox.max.y };
    }
  };
};
