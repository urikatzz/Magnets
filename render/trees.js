/* The trees and bushes around the floor. A crown is a few round clumps, each covered with small flat pictures of leaves.
   The leaves take their light from the roundness of the crown and not from the flat picture, so the whole looks soft.
   Every shape is made once and drawn many times, which keeps the meadow light enough for a phone. */
window.sunnyTrees = (G, sun) => {
  const GROUND = -.42, UP = new G.Vector3(0, 1, 0);
  const TINTS = ['#86bd45', '#96c44c', '#74ad42', '#a3c955', '#68a04c', '#8db944'];
  /* Always the same meadow: numbers that look random but never change. */
  const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (roll, a, b) => a + roll() * (b - a), vec = (x, y, z) => new G.Vector3(x, y, z);
  const direction = roll => { const y = between(roll, -1, 1), a = roll() * Math.PI * 2, r = Math.sqrt(1 - y * y); return vec(Math.cos(a) * r, y, Math.sin(a) * r); };

  /* Directions that lie evenly around a ball, so no clump has a bald spot. */
  const spread = (i, count) => { const y = 1 - 2 * (i + .5) / count, a = i * 2.39996, r = Math.sqrt(1 - y * y); return vec(Math.cos(a) * r, y, Math.sin(a) * r); };

  /* ---------- Shapes: collects points with a normal, a picture position and a shade ---------- */
  class Shape {
    constructor() { this.position = []; this.normal = []; this.uv = []; this.color = []; this.index = []; }
    point(p, n, [u, v], c) { this.position.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.uv.push(u, v); this.color.push(c.r, c.g, c.b); return this.position.length / 3 - 1; }
    /* A ball that sits inside the leaves, so nobody looks right through the tree. */
    ball(at, r, color) {
      const ball = new G.SphereGeometry(1, 10, 7), q = ball.attributes.position, from = this.position.length / 3;
      for (let i = 0; i < q.count; i++) { const n = vec(q.getX(i), q.getY(i), q.getZ(i)); this.point(n.clone().multiplyScalar(r).add(at), n, [0, 0], color); }
      for (const i of ball.index.array) this.index.push(from + i);
      ball.dispose();
    }
    /* A branch along some points, r thick at each. */
    branch(line, radii, color, sides = 7) {
      const from = this.position.length / 3;
      line.forEach((p, i) => {
        const along = line[Math.min(i + 1, line.length - 1)].clone().sub(line[Math.max(i - 1, 0)]).normalize(), x = vec(1, 0, 0).addScaledVector(along, -along.x).normalize(), z = along.clone().cross(x);
        for (let k = 0; k <= sides; k++) { const a = k / sides * Math.PI * 2, n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)); this.point(p.clone().addScaledVector(n, radii[i]), n, [0, 0], color); }
        if (i) for (let k = 0; k < sides; k++) { const a = from + i * (sides + 1) + k, b = a - sides - 1; this.index.push(b, b + 1, a, a, b + 1, a + 1); }
      });
    }
    /* One picture of leaves. facing: where the picture looks. light: where the light thinks it looks. */
    leaves(at, facing, light, size, turn, color) {
      const x = Math.abs(facing.y) > .95 ? vec(1, 0, 0) : UP.clone().cross(facing).normalize(), y = facing.clone().cross(x).normalize(), c = Math.cos(turn), s = Math.sin(turn);
      const [a, b, d, e] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
        const out = x.clone().multiplyScalar(u * c - v * s).addScaledVector(y, u * s + v * c);
        return this.point(at.clone().addScaledVector(out, size), light.clone().addScaledVector(out, .3).normalize(), [(u + 1) / 2, (v + 1) / 2], color);
      });
      this.index.push(a, b, d, a, d, e);
    }
    done() {
      const g = new G.BufferGeometry();
      for (const [name, wide] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(name, new G.Float32BufferAttribute(this[name], wide));
      return g.setIndex(this.index);
    }
  }

  /* ---------- Plants, about 1 high ---------- */
  const BARK = new G.Color('#7a5a40'), INSIDE = new G.Color('#456b24');
  /* clumps: [x, y, z, r]. Clumps low in the crown and leaves on their undersides are darker. */
  const crown = (roll, solid, leafy, clumps, { cards, size }) => {
    const balls = clumps.map(([x, y, z, r]) => ({ at: vec(x, y, z), r })), low = Math.min(...balls.map(b => b.at.y - b.r)), high = Math.max(...balls.map(b => b.at.y + b.r));
    const middle = balls.reduce((sum, b) => sum.add(b.at), vec(0, 0, 0)).divideScalar(balls.length);
    for (const ball of balls) {
      solid.ball(ball.at, ball.r * .7, INSIDE);
      for (let i = 0; i < cards; i++) {
        const out = spread(i, cards), at = ball.at.clone().addScaledVector(out, ball.r * between(roll, .78, 1.02));
        if (balls.some(b => b !== ball && b.at.distanceTo(at) < b.r * .78)) continue;  // hidden inside the next clump
        const light = out.clone().multiplyScalar(.7).addScaledVector(at.clone().sub(middle).normalize(), .5).addScaledVector(UP, .2).normalize();
        const shade = (.5 + .32 * (at.y - low) / (high - low) + .2 * (out.y * .5 + .5)) * between(roll, .88, 1.12);
        leafy.leaves(at, out.clone().addScaledVector(direction(roll), .8).normalize(), light, size * between(roll, .8, 1.2), roll() * 6.3, new G.Color(shade, shade, shade * .95));
      }
    }
  };
  /* limbs: how many clumps, from the first on, get a branch of their own. fork: how high the trunk splits. */
  const tree = (seed, clumps, { limbs, fork, thick, cards, size }) => {
    const roll = dice(seed), solid = new Shape(), leafy = new Shape(), top = vec(between(roll, -.03, .03), fork, between(roll, -.03, .03));
    solid.branch([vec(0, -.02, 0), vec(0, .04, 0), vec(top.x * .3, fork * .5, top.z * .3), top], [thick * 1.9, thick * 1.2, thick, thick * .85], BARK);
    for (const [x, y, z] of clumps.slice(0, limbs)) { const end = vec(x, y, z), bend = top.clone().lerp(end, .5); bend.y -= .03; solid.branch([top.clone().setY(fork - .03), bend, end], [thick * .7, thick * .45, thick * .2], BARK, 5); }
    crown(roll, solid, leafy, clumps, { cards, size });
    return { solid: solid.done(), leafy: leafy.done(), wide: Math.max(...clumps.map(([x, , z, r]) => Math.hypot(x, z) + r)), high: clumps[0][1] };
  };
  const bush = (seed, clumps) => {
    const roll = dice(seed), solid = new Shape(), leafy = new Shape();
    crown(roll, solid, leafy, clumps, { cards: 34, size: .2 });
    return { solid: solid.done(), leafy: leafy.done(), wide: 1.15, high: .3 };
  };
  const PLANTS = {
    oak: tree(3, [[-.25, .6, .06, .19], [.25, .62, -.05, .19], [.03, .58, .25, .18], [-.04, .63, -.25, .18], [0, .77, 0, .23], [-.17, .77, -.12, .16], [.18, .79, .1, .16]], { limbs: 4, fork: .38, thick: .032, cards: 52, size: .085 }),
    maple: tree(8, [[-.14, .54, .1, .18], [.15, .56, .07, .18], [.01, .55, -.17, .18], [-.07, .72, -.03, .19], [.09, .73, .04, .17], [0, .87, 0, .13]], { limbs: 3, fork: .32, thick: .026, cards: 52, size: .08 }),
    poplar: tree(21, [[.02, .32, .01, .11], [-.02, .46, 0, .125], [.02, .6, .02, .12], [-.01, .74, -.01, .1], [0, .87, 0, .075]], { limbs: 1, fork: .24, thick: .02, cards: 52, size: .06 }),
    bush: bush(5, [[-.75, .26, .05, .36], [-.25, .36, -.08, .44], [.3, .33, .08, .42], [.78, .24, -.04, .34]])
  };

  /* ---------- Pictures ---------- */
  const draw = (side, paint) => { const c = document.createElement('canvas'); c.width = c.height = side; paint(c.getContext('2d', { willReadFrequently: true }), side); return c; };
  /* A bunch of leaves, the ones on top lighter. What is empty keeps a leaf's colour, or the leaves would get dark rims from afar. */
  const leafPicture = () => {
    const side = 256, roll = dice(77), pixels = draw(side, x => {
      for (let i = 0; i < 95; i++) {
        const a = roll() * 6.3, d = Math.sqrt(roll()) * 96, long = between(roll, 19, 28), light = 58 + 34 * i / 95 + roll() * 8;
        x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(a + between(roll, -.9, .9));
        x.fillStyle = `hsl(0 0% ${light}%)`; x.beginPath(); x.moveTo(-long, 0); x.quadraticCurveTo(-long * .1, -long * .62, long, 0); x.quadraticCurveTo(-long * .1, long * .62, -long, 0); x.fill();
        x.restore();
      }
    }).getContext('2d').getImageData(0, 0, side, side).data;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] < 128) pixels[i] = pixels[i + 1] = pixels[i + 2] = 190;
    const t = new G.DataTexture(new Uint8Array(pixels.buffer), side, side);
    t.colorSpace = G.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = G.LinearMipmapLinearFilter; t.magFilter = G.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };
  const shadowPicture = () => new G.CanvasTexture(draw(128, x => { const g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.55, '#ffffffb0'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));

  /* ---------- Materials ---------- */
  const wood = new G.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const foliage = new G.MeshStandardMaterial({ map: leafPicture(), vertexColors: true, roughness: 1, side: G.DoubleSide, alphaTest: .4, alphaToCoverage: true, envMapIntensity: .8 });
  foliage.onBeforeCompile = q => {
    q.fragmentShader = q.fragmentShader
      /* From afar small pictures lose their leaves. Give back what is lost. Some sun also shines through every leaf. */
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 s=vMapUv*256.;vec2 a=dFdx(s),b=dFdy(s);diffuseColor.a=min(1.,diffuseColor.a*(1.+max(0.,.5*log2(max(dot(a,a),dot(b,b))))*.25)); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.2,.22,.08);')
      /* Both sides of a picture get the light of the crown. */
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  const shade = new G.MeshBasicMaterial({ color: '#16240a', map: shadowPicture(), transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  /* ---------- The meadow ---------- */
  const plan = () => {
    const roll = dice(11), spots = [], add = (kind, a, d, size, wide = 1) => spots.push({ kind, x: Math.cos(a) * d, z: Math.sin(a) * d, size, wide, turn: kind === 'bush' ? Math.PI / 2 - a + between(roll, -.4, .4) : roll() * 6.3, tint: TINTS[Math.floor(roll() * TINTS.length)] });
    const ring = (count, near, far, [small, big]) => {
      for (let i = 0; i < count; i++) {
        const a = (i + between(roll, -.3, .3)) / count * Math.PI * 2, d = between(roll, near, far);
        if (i % 3 === 0) add('bush', a, d, between(roll, 2.6, 3.8), 1.25);
        else add(['oak', 'maple', 'oak', 'poplar', 'maple'][Math.floor(roll() * 5)], a, d, between(roll, small, big), between(roll, .95, 1.15));
      }
    };
    ring(33, 60, 92, [9, 14]);
    ring(45, 105, 165, [11, 17]);  // a second row further off, so the meadow does not end in a bare line
    return spots;
  };

  const meadow = new G.Group(), spots = plan(), place = new G.Matrix4(), color = new G.Color();
  const many = (geometry, material, count) => { const m = new G.InstancedMesh(geometry, material, count); m.frustumCulled = false; meadow.add(m); return m; };
  for (const [kind, plant] of Object.entries(PLANTS)) {
    const mine = spots.filter(s => s.kind === kind), solid = many(plant.solid, wood, mine.length), leafy = many(plant.leafy, foliage, mine.length);
    mine.forEach((s, i) => {
      place.compose(vec(s.x, GROUND, s.z), new G.Quaternion().setFromAxisAngle(UP, s.turn), vec(s.size * s.wide, s.size, s.size * s.wide));
      solid.setMatrixAt(i, place); leafy.setMatrixAt(i, place); leafy.setColorAt(i, color.set(s.tint));
    });
  }
  /* The real shadows only reach the floor, so every plant lies on a soft dark spot, pushed away from the sun. */
  const flat = new G.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shadows = many(flat, shade, spots.length);
  spots.forEach((s, i) => {
    const { wide, high } = PLANTS[s.kind], r = wide * s.size * s.wide * 1.15, away = high * s.size / sun.y * .6;
    shadows.setMatrixAt(i, place.compose(vec(s.x - sun.x * away, GROUND + .03, s.z - sun.z * away), new G.Quaternion().setFromAxisAngle(UP, Math.atan2(sun.x, sun.z)), vec(r, 1, r + away)));
  });
  return meadow;
};
