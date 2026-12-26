/* What the little toys do: walk, hop, look around, chat, and go in and out where a build is open.
   Only decides; drawing and sound are up to the caller, who hears about them through tell(event). */
window.toyTroupe = (() => {
  const SPEED = { walk: .95, hop: 1.35, turn: 7, fall: 9 }, APART = .86, CHAT = { near: 1.5, line: 1.7, rest: 9 };
  const QUIET = 2.4;                               // seconds between two things said, so they do not all talk at once
  /* name: what others call it. says: its own sound. voice: pitch, and how fast it babbles. gait: hop or waddle. */
  const kin = (name, says, pitch, gait = 'waddle', pace = 1) => ({ name, says, pitch, gait, pace });
  const KIND = {
    duck: kin('Ducky', 'Quack!', 620), mintDuck: kin('Minty', 'Quack quack!', 680), coralDuck: kin('Coral', 'Quack!', 560), blueDuck: kin('Blue', 'Quack!', 500), lilacDuck: kin('Lila', 'Quack quack!', 720), swan: kin('Swan', 'Honk!', 420),
    pig: kin('Piggy', 'Oink oink!', 330), snake: kin('Sssam', 'Hisss!', 760, 'slide', .8), lion: kin('Leo', 'Roar!', 190), monkey: kin('Coco', 'Ooh ooh!', 520, 'hop'), frog: kin('Froggy', 'Ribbit!', 240, 'hop'), hamster: kin('Fluffy', 'Squeak!', 880, 'hop'),
    pony: kin('Pony', 'Neigh!', 380, 'hop', 1.2), bear: kin('Teddy', 'Grrr!', 170), triceratops: kin('Trixie', 'Raaa!', 210), rhino: kin('Rhino', 'Snort!', 180), elephant: kin('Ellie', 'Pawoo!', 300), deer: kin('Dotty', 'Hello!', 470, 'hop', 1.2),
    seaDino: kin('Nessie', 'Blub blub!', 360, 'slide'), rabbit: kin('Bunny', 'Boing!', 780, 'hop', 1.25), squirrel: kin('Nutty', 'Chk chk!', 900, 'hop', 1.2), fox: kin('Foxy', 'Yip yip!', 600), whiteFox: kin('Snowy', 'Yip!', 660), sheep: kin('Woolly', 'Baaa!', 350),
    crestDino: kin('Rocky', 'Toot!', 280), cat: kin('Kitty', 'Meow!', 700), puppy: kin('Puppy', 'Woof woof!', 420, 'hop', 1.1), turtle: kin('Shelly', 'Slow down!', 260, 'waddle', .55), crocodile: kin('Snappy', 'Snap snap!', 220), capybara: kin('Cappy', 'Mmm...', 230, 'waddle', .7),
    snail: kin('Turbo', 'Wait for me!', 540, 'slide', .45), giraffe: kin('Gigi', 'Hello up here!', 320), tRex: kin('Rex', 'RAWR!', 160, 'hop'), longNeck: kin('Dino', 'Mooo!', 200), plateDino: kin('Spike', 'Raaa!', 230), tiger: kin('Tiggy', 'Grrr!', 250, 'hop')
  };
  const LINES = {
    walk: ['Let’s play!', 'La la la!', 'Follow me!', 'Wheee!', 'What a nice day!', 'So many colors!'],
    goIn: ['Let’s go inside!', 'I see a door!', 'Who is in there?'], cameIn: ['Nice house!', 'It’s cozy in here!', 'I’m home!'],
    goOut: ['Let’s go outside!', 'This way out!'], cameOut: ['Hello, sunshine!', 'Fresh air!', 'I’m outside!'],
    shutIn: ['Where is the door?', 'Open the door!', 'Let me out!'], shutOut: ['Knock knock!', 'Can I come in?', 'Open the door!'],
    bump: ['Oops!', 'Whoa!', 'Watch out!'], poke: ['Hee hee!', 'That tickles!', 'Again!', 'Boing!'], lift: ['I’m flying!', 'Wheee!', 'Up, up, up!'], land: ['Ta-da!', 'Here I am!', 'That was fun!'],
    reply: ['Hee hee!', 'Yes, let’s play!', 'You too!', 'Race you!', 'Me too!']
  };
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

  class Toy {
    constructor(kind, at, y) { Object.assign(this, { kind, ...KIND[kind], at, y, up: 0, face: Math.random() * 6.3, squash: 0, lean: 0, stride: Math.random() * 6, path: [], wait: Math.random() * 1.5, jumps: 0, climb: 0, inside: false, chatted: -9, stuck: 0, held: false, wish: null, look: null }); }
    get moving() { return this.path.length > 0; }
    jump(power = 3.2, times = 1) { if (this.up <= 0) { this.climb = power; this.up = .001; } this.jumps = times - 1; this.power = power; }
  }

  class Troupe {
    constructor(ground, kinds, tell, pick = Math.random) {
      this.ground = ground; this.tell = tell; this.pick = pick; this.toys = []; this.time = 0; this.spoke = -9;
      kinds.forEach((kind, i) => {
        /* About half of them start inside, if there is an inside. */
        const at = this.#freeSpot(i % 2 ? { inside: true } : { inside: false }) ?? this.#freeSpot({});
        if (!at) return;
        const toy = new Toy(kind, at, ground.height(...at)); toy.inside = ground.indoors(...at); toy.up = 1.6 + i * .5; this.toys.push(toy);
      });
    }
    #freeSpot(where) { for (let k = 0; k < 12; k++) { const p = this.ground.place(this.pick, where); if (p && this.toys.every(t => Math.hypot(t.at[0] - p[0], t.at[1] - p[1]) > APART)) return p; } return null; }
    #any(list) { return list[Math.floor(this.pick() * list.length)]; }
    #say(toy, words, now) {
      if (!now && this.time - this.spoke < QUIET) return false;
      this.spoke = this.time; toy.squash = .5; this.tell({ kind: 'say', toy, words }); return true;
    }
    /* The tiles have moved. Whoever is in the way hops aside, and everyone looks for a new way. */
    changed(ground) {
      this.ground = ground;
      for (const t of this.toys) {
        if (t.held) continue;
        if (!ground.clear(...t.at)) { const p = ground.nearest(...t.at); if (p) { t.path = [p]; t.dodge = true; t.jump(3.4); this.#say(t, this.#any(LINES.bump)); } }
        else if (t.moving && !t.dodge) { const to = t.path.at(-1); t.path = ground.route(t.at, to) ?? []; }
      }
    }
    /* Somewhere to go: often through an open door, otherwise just around. */
    #plan(t) {
      const g = this.ground, room = g.roomOf(...t.at), through = this.pick() < .6 && g.place(this.pick, { room, inside: !t.inside });
      const to = through || g.place(this.pick, { room }); t.wish = through ? !t.inside : null;
      if (!to) { t.wait = 1; return; }
      t.path = g.route(t.at, to) ?? []; t.stuck = 0;
      if (through) this.#say(t, this.#any(t.inside ? LINES.goOut : LINES.goIn));
      else if (this.pick() < .4) {
        /* Shut in, or shut out: the other side exists but cannot be reached. */
        const shut = !g.place(this.pick, { room, inside: !t.inside }) && g.place(this.pick, { inside: !t.inside });
        this.#say(t, shut && this.pick() < .6 ? this.#any(t.inside ? LINES.shutIn : LINES.shutOut) : this.pick() < .5 ? t.says : this.#any(LINES.walk));
      }
    }
    #walk(t, dt) {
      const [x, z] = t.path[0], dx = x - t.at[0], dz = z - t.at[1], far = Math.hypot(dx, dz);
      if (far < .06) { t.path.shift(); t.dodge = false; if (!t.path.length) this.#arrive(t); return; }
      const want = Math.atan2(dx, dz), off = angle(want - t.face); t.face += off * Math.min(1, SPEED.turn * dt);
      const hop = t.gait === 'hop', speed = (hop ? SPEED.hop : SPEED.walk) * t.pace * (t.dodge ? 1.8 : Math.max(.15, Math.cos(off))), go = Math.min(far, speed * dt), next = [t.at[0] + dx / far * go, t.at[1] + dz / far * go];
      const block = t.dodge ? null : this.toys.find(o => o !== t && !o.held && Math.hypot(o.at[0] - next[0], o.at[1] - next[1]) < APART && Math.hypot(o.at[0] - next[0], o.at[1] - next[1]) < Math.hypot(o.at[0] - t.at[0], o.at[1] - t.at[1]));
      if (block) return this.#meet(t, block, dt, [dx / far, dz / far]);
      if (!t.dodge && !this.ground.clear(...next)) { t.path = []; t.wait = .3; return; }
      t.at = next; t.stride += speed * dt * (hop ? 0 : 7.5); t.stuck = Math.max(0, t.stuck - dt);
      if (hop && t.up <= 0) t.jump(1.9);
    }
    /* Somebody is in the way: step around them, or stop for a chat. */
    #meet(t, o, dt, way) {
      t.stuck += dt;
      if (!o.moving && !o.look && !t.look && this.time - Math.max(t.chatted, o.chatted) > CHAT.rest && this.pick() < .5) return this.#chat(t, o);
      const side = Math.sign(way[0] * (o.at[1] - t.at[1]) - way[1] * (o.at[0] - t.at[0])) || 1, next = [t.at[0] + way[1] * side * dt * .8, t.at[1] - way[0] * side * dt * .8];
      if (this.ground.clear(...next) && this.toys.every(p => p === t || Math.hypot(p.at[0] - next[0], p.at[1] - next[1]) > Math.min(APART, Math.hypot(p.at[0] - t.at[0], p.at[1] - t.at[1])))) { t.at = next; t.stride += dt * 6; }
      if (t.stuck > 1.6) { t.path = []; t.wait = this.pick(); t.stuck = 0; }
    }
    #chat(a, b) {
      const lines = [[a, `Hi, ${b.name}!`], [b, this.pick() < .5 ? `Hi, ${a.name}!` : b.says], [a, this.#any(LINES.reply)]];
      for (const [t, o] of [[a, b], [b, a]]) { t.path = []; t.look = o; t.chatted = this.time; t.wait = lines.length * CHAT.line; }
      this.talk = { lines, next: this.time };
    }
    #arrive(t) {
      t.wait = .6 + this.pick() * 2.4;
      if (this.pick() < .35) t.jump(3, 1 + Math.floor(this.pick() * 3));
      const near = this.toys.find(o => o !== t && !o.held && !o.look && !this.talk && Math.hypot(o.at[0] - t.at[0], o.at[1] - t.at[1]) < CHAT.near && this.time - Math.max(t.chatted, o.chatted) > CHAT.rest && this.ground.straight(t.at, t.at));
      if (near) this.#chat(t, near);
    }
    /* Toys never stand in each other. */
    #part(dt) {
      for (const a of this.toys) for (const b of this.toys) {
        if (a === b || a.held || b.held) continue;
        const dx = a.at[0] - b.at[0], dz = a.at[1] - b.at[1], d = Math.hypot(dx, dz) || .01; if (d >= APART - .06) continue;
        const k = Math.min(APART - d, dt * 1.6) / d, next = [a.at[0] + (dx || .01) * k, a.at[1] + dz * k]; if (this.ground.clear(...next)) a.at = next;
      }
    }
    advance(dt) {
      dt = Math.min(dt, .05); this.time += dt;
      if (this.talk && this.time >= this.talk.next) { const line = this.talk.lines.shift(); if (line && !line[0].held) this.#say(...line, true); this.talk.next = this.time + CHAT.line; if (!line) { for (const t of this.toys) t.look = null; this.talk = null; } }
      for (const t of this.toys) {
        if (!t.held) {
          if (t.up > 0) { t.climb -= SPEED.fall * dt; t.up += t.climb * dt; if (t.up <= 0) { t.up = 0; t.squash = Math.min(1, -t.climb / 3.4); t.climb = 0; if (t.jumps > 0) t.jump(t.power, t.jumps); } }
          if (t.look) t.face += angle(Math.atan2(t.look.at[0] - t.at[0], t.look.at[1] - t.at[1]) - t.face) * Math.min(1, SPEED.turn * dt);
          if (t.moving) this.#walk(t, dt); else if ((t.wait -= dt) <= 0 && !t.look) this.#plan(t);
          const y = this.ground.height(...t.at); t.y += (y - t.y) * Math.min(1, dt * 14);
          const inside = this.ground.indoors(...t.at); if (inside !== t.inside) { t.inside = inside; if (t.wish === inside) { t.wish = null; this.#say(t, this.#any(inside ? LINES.cameIn : LINES.cameOut)); } }
        }
        t.squash *= Math.exp(-dt * 9); t.lean += ((t.moving && t.gait === 'waddle' ? Math.sin(t.stride) * .13 : 0) - t.lean) * Math.min(1, dt * 16);
      }
      this.#part(dt);
    }
    /* A finger: tap to make it jump, or carry it somewhere else. */
    poke(t) { t.path = []; t.wait = 1.6; t.jump(3.6, 2); this.#say(t, this.pick() < .5 ? t.says : this.#any(LINES.poke), true); }
    lift(t) { t.held = true; t.path = []; t.look = null; t.up = .9; t.climb = 0; this.#say(t, this.#any(LINES.lift), true); }
    carry(t, at) { t.face += angle(Math.atan2(at[0] - t.at[0], at[1] - t.at[1]) - t.face) * Math.min(.2, Math.hypot(at[0] - t.at[0], at[1] - t.at[1]) * 2); t.at = at; }
    put(t) { const p = this.ground.clear(...t.at) ? t.at : this.ground.nearest(...t.at); if (p) t.at = p; t.held = false; t.y = this.ground.height(...t.at); t.inside = this.ground.indoors(...t.at); t.wait = 1.2; this.#say(t, this.#any(LINES.land), true); }
  }
  return { create: (ground, kinds, tell, pick) => new Troupe(ground, kinds, tell, pick), kinds: Object.keys(KIND) };
})();
