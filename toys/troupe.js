/* What the little toys do: walk, hop, look around, chat, go in and out where a build is open, and jump from storey to storey.
   Cars do all that too, but what they like best is a ramp: they jump to the top of it and race down.
   Only decides; drawing, sound and real physics are up to the caller, who hears about things through tell(event). */
window.toyTroupe = (() => {
  const SPEED = { walk: .95, hop: 1.35, turn: 7, fall: 9 }, APART = .86;
  /* love: how often a car would rather race than do something else. ready: seconds at the start. gap: how far the one before must be, back: how fast it backs up,
     turbo: how much faster after a tap. patience: seconds it waits behind somebody before it honks, and before it squeezes past. queue: seconds it waits for its turn at most, hurry: how much faster it goes to the start, last: the seconds that count as the finish. */
  const RACE = { love: .85, ready: .9, gap: 1.7, back: .8, turbo: 1.5, patience: [.8, 2.4], queue: 14, hurry: 1.5, last: 2.2, frames: 30 };
  /* Who talks when, in seconds: between two things said by anyone, by the same toy, between two chats of one toy, and between two calls to everybody. */
  const TALK = { quiet: .75, own: 4, chatter: 1.15, line: 1.75, rest: 5, near: 1.7, chats: 3, call: 24 };
  /* name: what others call it. says: its own sounds and thoughts. voice: pitch. gait: hop, waddle or slide. */
  const kin = (name, says, pitch, gait = 'waddle', pace = 1) => ({ name, says, pitch, gait, pace });
  const wheels = (...a) => ({ ...kin(...a), drives: true });
  const KIND = {
    duck: kin('Ducky', ['Quack!', 'Is there a pond?', 'I love puddles!'], 620), mintDuck: kin('Minty', ['Quack quack!', 'I smell like mint!'], 680), coralDuck: kin('Coral', ['Quack!', 'Waddle waddle!'], 560), blueDuck: kin('Blue', ['Quack!', 'Blue is the best color!'], 500), lilacDuck: kin('Lila', ['Quack quack!', 'I feel fancy today!'], 720), swan: kin('Swan', ['Honk!', 'Look how elegant I am!'], 420),
    pig: kin('Piggy', ['Oink oink!', 'Is there any mud?', 'Snack time?'], 330), snake: kin('Sssam', ['Hisss!', 'Sssuper day!', 'No legsss, no problem!'], 760, 'slide', .8), lion: kin('Leo', ['Roar!', 'I am the king!', 'Do you like my hair?'], 190), monkey: kin('Coco', ['Ooh ooh!', 'Banana?', 'I can climb anything!'], 520, 'hop'), frog: kin('Froggy', ['Ribbit!', 'I’m the best jumper!', 'Boing boing!'], 240, 'hop'), hamster: kin('Fluffy', ['Squeak!', 'My cheeks are full!', 'I’m so fluffy!'], 880, 'hop'),
    pony: kin('Pony', ['Neigh!', 'Gallop, gallop!', 'Want a ride?'], 380, 'hop', 1.2), bear: kin('Teddy', ['Grrr!', 'Bear hug?', 'I want honey!'], 170), triceratops: kin('Trixie', ['Raaa!', 'Three horns, see?'], 210), rhino: kin('Rhino', ['Snort!', 'Careful, I’m pointy!'], 180), elephant: kin('Ellie', ['Pawoo!', 'I never forget a friend!', 'Splash!'], 300), deer: kin('Dotty', ['Hello!', 'Count my spots!', 'Tippy toes!'], 470, 'hop', 1.2),
    seaDino: kin('Nessie', ['Blub blub!', 'Where is the lake?'], 360, 'slide'), rabbit: kin('Bunny', ['Boing!', 'Hop hop hop!', 'Any carrots?'], 780, 'hop', 1.25), squirrel: kin('Nutty', ['Chk chk!', 'I hid a nut here!', 'Where is my nut?'], 900, 'hop', 1.2), fox: kin('Foxy', ['Yip yip!', 'I have a clever plan!'], 600), whiteFox: kin('Snowy', ['Yip!', 'Will it snow?'], 660), sheep: kin('Woolly', ['Baaa!', 'My coat is so warm!', 'Counting myself: one!'], 350),
    crestDino: kin('Rocky', ['Toot!', 'Listen to my horn!'], 280), cat: kin('Kitty', ['Meow!', 'Purrr...', 'Nap time soon?'], 700), puppy: kin('Puppy', ['Woof woof!', 'Throw the ball!', 'Best day ever!'], 420, 'hop', 1.1), turtle: kin('Shelly', ['Slow down!', 'I’m going fast!', 'My house is on my back!'], 260, 'waddle', .55), crocodile: kin('Snappy', ['Snap snap!', 'See my big smile?'], 220), capybara: kin('Cappy', ['Mmm...', 'So relaxing...', 'No rush.'], 230, 'waddle', .7),
    snail: kin('Turbo', ['Wait for me!', 'Vroom vroom!', 'I’m nearly there!'], 540, 'slide', .45), giraffe: kin('Gigi', ['Hello up here!', 'I can see far away!', 'How is it down there?'], 320), tRex: kin('Rex', ['RAWR!', 'My arms are too short!', 'High five? Oh.'], 160, 'hop'), longNeck: kin('Dino', ['Mooo!', 'Leaves, please!'], 200), plateDino: kin('Spike', ['Raaa!', 'Do you like my plates?'], 230), tiger: kin('Tiggy', ['Grrr!', 'Stripes are cool!'], 250, 'hop'),
    penguin: kin('Pip', ['Brrr!', 'Is it cold enough?', 'Slip and slide!'], 560), panda: kin('Bamboo', ['Munch munch!', 'Roly poly!'], 260), koala: kin('Kiki', ['Yaaawn...', 'Hug the wall!'], 340, 'waddle', .7), bee: kin('Buzzy', ['Bzzz!', 'I smell flowers!', 'Bzz-bzz-busy!'], 820, 'hop', 1.2), ladybug: kin('Dot', ['Bip bip!', 'I bring good luck!'], 860), octopus: kin('Octo', ['Blup!', 'Eight arms, eight hugs!'], 480, 'slide', .9),
    crab: kin('Pinchy', ['Click clack!', 'Snip snap!', 'Sideways is best!'], 600), owl: kin('Hoot', ['Hoo hoo!', 'Who? Who?', 'I’m very wise.'], 390), cow: kin('Daisy', ['Moo!', 'Is there any grass?', 'Milkshake?'], 210), hedgehog: kin('Prickle', ['Sniff sniff!', 'Careful, I tickle!'], 740), whale: kin('Wally', ['Wooo-ooo!', 'Splish splash!', 'I’m a tiny whale!'], 180, 'slide', .8), parrot: kin('Polly', ['Squawk!', 'Hello! Hello!', 'Polly wants a cracker!'], 800, 'hop'),
    robot: kin('Bolt', ['Beep boop!', 'I am not a toaster!', 'Magnets! My favorite!', 'Bzzt! Hello, human!'], 440), car: wheels('Zoomy', ['Beep beep!', 'Vroom!', 'Where can I park?'], 300, 'slide', 1.6), bus: wheels('Gus', ['All aboard!', 'Next stop: the castle!', 'Honk honk!'], 220, 'slide', 1.1), train: kin('Choo', ['Choo choo!', 'Chugga chugga!', 'Tickets, please!'], 270, 'slide', 1.2), plane: kin('Jet', ['Neeeow!', 'Ready for takeoff!', 'Fasten your seat belt!'], 510, 'slide', 1.5), rocket: kin('Blasty', ['Three, two, one!', 'To the moon!', 'Whoosh!'], 580, 'hop', 1.2),
    alien: kin('Zorp', ['Zip zorp!', 'Take me to your builder!', 'Nice planet!'], 920, 'slide'), snowman: kin('Frosty', ['Brrr, lovely!', 'Is it warm in here?', 'Do you want a carrot?'], 310, 'hop', .8), astronaut: kin('Nova', ['Houston, hello!', 'One small step!', 'I came from the moon!'], 490, 'hop', .8), gingerbread: kin('Ginger', ['Don’t eat me!', 'I’m so sweet!', 'You can’t catch me!'], 640, 'hop', 1.2), ghost: kin('Boo', ['Boo!', 'Did I scare you?', 'Woooo!'], 370, 'slide', .8),
    dragon: kin('Ember', ['Rawr! Puff!', 'I only breathe bubbles!', 'I guard this castle!'], 200), babyUnicorn: kin('Sparkle', ['Sparkle, sparkle!', 'I’m magic!', 'Have you seen the big one?'], 690, 'hop', 1.2), star: kin('Twinkle', ['Twinkle, twinkle!', 'Make a wish!', 'I fell from the sky!'], 840, 'hop'), mushroom: kin('Morel', ['I’m a fun guy!', 'I love the rain!'], 340), cactus: kin('Needles', ['Free hugs? No?', 'I need no water!'], 290, 'hop', .7),
    chick: kin('Peep', ['Peep peep!', 'Where is Mama?', 'I’m brand new!'], 940, 'hop'), mouse: kin('Cheddar', ['Eek!', 'Is that cheese?', 'Shh! Is the cat here?'], 960, 'waddle', 1.3), zebra: kin('Ziggy', ['Neigh-hee!', 'Black with white? White with black?'], 400, 'hop', 1.2), flamingo: kin('Rosie', ['I can stand on one leg!', 'Pink is the best!'], 540), butterfly: kin('Flutter', ['Flap flap!', 'I was a caterpillar!', 'So light!'], 890, 'hop'), bat: kin('Echo', ['Eee! Eee!', 'I sleep upside down!', 'Echo... echo...'], 910, 'hop'),
    dolphin: kin('Finn', ['Eh-eh-eh!', 'Let’s do a flip!', 'Splash!'], 870, 'slide'), fish: kin('Bubbles', ['Blub!', 'I’m a fish out of water!', 'Bubble, bubble!'], 730, 'slide', .8),
    racer: wheels('Flash', ['Vrooom!', 'I’m number one!', 'Eat my dust!'], 350, 'slide', 1.9), police: wheels('Chief', ['Wee-oo, wee-oo!', 'Not too fast, please!', 'All safe here!'], 520, 'slide', 1.7), taxi: wheels('Tax', ['Taxi, taxi!', 'Where to?', 'Hop in!'], 380, 'slide', 1.6),
    fireTruck: wheels('Blaze', ['Nee-naw, nee-naw!', 'Is there a fire?', 'Ladder up!'], 410, 'slide', 1.4), ambulance: wheels('Doc', ['Nee-noo, nee-noo!', 'Who needs a bandage?', 'Get well soon!'], 560, 'slide', 1.6), doubleBus: wheels('Duke', ['Upstairs is the best!', 'Ding ding!', 'Next stop: the bridge!'], 200, 'slide', 1.1),
    garbageTruck: wheels('Scoop', ['Any rubbish today?', 'Crunch, crunch!', 'Keep it clean!'], 180, 'slide', 1.1), towTruck: wheels('Hook', ['Need a tow?', 'I never let go!', 'Beep beep!'], 240, 'slide', 1.3), tanker: wheels('Glug', ['Glug, glug!', 'Fill it up!', 'Slosh, slosh!'], 210, 'slide', 1.2),
    iceCreamVan: wheels('Sundae', ['Ding-a-ling!', 'Ice cream for everyone!', 'One scoop or two?'], 780, 'slide', 1.3), digger: wheels('Dusty', ['Dig, dig, dig!', 'Where is the sand?', 'Heavy load!'], 170, 'slide', 1.2)
  };
  const LINES = {
    walk: ['Let’s play!', 'La la la!', 'Follow me!', 'Wheee!', 'What a nice day!', 'So many colors!', 'I’m exploring!', 'What’s over there?', 'Left, right, left, right!', 'Who built this? Wow!', 'I love magnets!', 'Click, click, click!', 'Where is everybody?', 'Tra la la!', 'I’m on an adventure!'],
    still: ['Hmm...', 'I’m thinking!', 'Just resting!', 'Look at me!', 'This is my favorite spot!', 'Can you see me?', 'Let’s build more!', 'I want to dance!', 'Hello, you!', 'What shall we do?', 'It’s so pretty here!', 'Tap me!'],
    inside: ['Hello-o-o! An echo!', 'This is my room!', 'I can see through the walls!', 'Let’s have a tea party!', 'Shh, I’m hiding!', 'So cozy!', 'Everything looks colorful in here!'],
    high: ['I can see everything!', 'We’re so high up!', 'Hello down there!', 'I’m the king of the castle!', 'Don’t look down!', 'What a view!', 'Top floor!', 'I can touch the clouds!'],
    goIn: ['Let’s go inside!', 'I see a door!', 'Who is in there?', 'In we go!'], cameIn: ['Nice house!', 'It’s cozy in here!', 'I’m home!', 'Hello? Anybody home?'],
    goOut: ['Let’s go outside!', 'This way out!', 'Bye-bye, house!'], cameOut: ['Hello, sunshine!', 'Fresh air!', 'I’m outside!', 'Freedom!'],
    goUp: ['I’m going up!', 'Watch me jump!', 'Three, two, one...', 'Super jump!'], cameUp: ['I made it!', 'Ta-da!', 'So high!', 'Look at me up here!'],
    goDown: ['Down I go!', 'Look out below!', 'Geronimo!'], cameDown: ['Phew!', 'That was fun!', 'Again, again!', 'Perfect landing!'],
    shutIn: ['Where is the door?', 'Open the door!', 'Let me out!', 'We need a door here!', 'Pull off a wall!'], shutOut: ['Knock knock!', 'Can I come in?', 'Open the door!', 'Is anybody home?'],
    bump: ['Oops!', 'Whoa!', 'Watch out!', 'Hey, that moved!'], poke: ['Hee hee!', 'That tickles!', 'Again!', 'Boing!', 'You found me!', 'Hi there!'],
    lift: ['I’m flying!', 'Wheee!', 'Up, up, up!', 'Where are we going?', 'I’m a rocket!', 'Hold me tight!'], land: ['Here I am!', 'Nice spot!', 'Thank you!', 'What a ride!'],
    toRace: ['Race time!', 'To the start!', 'Who is faster?', 'My engine is warm!'], ready: ['Three, two, one, go!', 'Ready, steady, go!', 'Engines on!', 'Catch me if you can!'], race: ['Vrooom!', 'Zoom, zoom!', 'Wheee!', 'So fast!', 'Beep beep!'],
    finish: ['I won!', 'Finish line!', 'What a race!', 'Again, again!'], back: ['Beep, beep, backing up!', 'Back to the start!'], queue: ['Honk honk!', 'Excuse me!', 'Coming through!'],
    fall: ['Aaaah!', 'Whoaaa!', 'Where did the floor go?', 'Uh-oh!'], hit: ['Ouch!', 'Bonk!', 'Hey!', 'I’m rolling!'], up: ['I’m okay!', 'Phew!', 'Do it again!', 'So dizzy...', 'That was wild!', 'Ta-da!']
  };
  /* Little conversations: one line each in turn. {me} is who speaks, {you} the other. */
  const CHATS = [
    ['Hi, {you}!', 'Hi, {you}!', 'Want to play?', 'Yes, yes, yes!'], ['Hi, {you}!', 'Oh, hello!', 'I like your color!', 'Thank you!'], ['Knock knock!', 'Who’s there?', 'It’s me, {me}!', 'Hee hee!'],
    ['Race you!', 'I’m faster!', 'No, I am!'], ['Have you seen {else}?', 'Over there, I think!', 'Thanks, {you}!'], ['What are you doing?', 'I’m building a castle!', 'Can I help?', 'Of course!'],
    ['Are you hungry?', 'Always!', 'Me too!'], ['Let’s be best friends!', 'We already are!', 'Hooray!'], ['Psst! A secret!', 'Tell me!', 'Tiles are magnets!', 'Wow!'],
    ['Can you jump?', 'Watch this!', 'Amazing!'], ['I’m bigger than you!', 'No, I’m bigger!', 'We’re both big!'], ['Do you live here?', 'Yes, upstairs!', 'So fancy!'],
    ['What’s your name?', 'I’m {me}!', 'I’m {me}! Nice to meet you!'], ['Hide and seek?', 'You count!', 'One, two, three...'], ['It’s your birthday?', 'No, it’s every day!', 'Cake for everyone!'],
    ['Do you hear that?', 'Click!', 'It’s the magnets!'], ['Tag! You’re it!', 'Hey! No fair!', 'Hee hee hee!'], ['Which color is best?', 'Rainbow!', 'Good answer!'],
    ['I’m a bit scared.', 'Take my hand!', 'Better now!'], ['Tell me a joke!', 'What do you call a magnet?', 'What?', 'Very attractive!'], ['Where to now?', 'Follow me!', 'Okay, {you}!'],
    ['Good night!', 'But it’s daytime!', 'Oh! Good morning!'], ['You’re so cute!', 'No, you are!', 'Aww!'], ['Shall we go inside?', 'Is there a door?', 'Let’s look!']
  ];
  /* Now and then one of them calls, and everybody does something. */
  const CALLS = [['Everybody jump!', 'Boing!', t => t.jump(3.6, 3)], ['Who wants to play?', 'Me!', t => t.jump(3)], ['Dance party!', 'Woo-hoo!', t => { t.dance = 3.2; }], ['Say hello!', 'Hello!', t => t.jump(2.6)]];
  const angle = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let born = 0;

  class Toy {
    /* storey: what it stands on. y: how high its feet are when it stands. up: how far above that it is in a jump. */
    constructor(kind, at, storey) { Object.assign(this, { id: ++born, kind, ...KIND[kind], at, storey, y: storey.height(...at), up: 0, size: 1, face: Math.random() * 6.3, squash: 0, lean: 0, stride: Math.random() * 6, path: [], wait: Math.random() * 1.5, jumps: 0, climb: 0, dance: 0, inside: storey.indoors(...at), chatted: -9, spoke: -9, stuck: 0, held: false, loose: false, fly: null, ride: null, nose: 0, rolled: 0, leap: null, wish: null, look: null }); }
    get moving() { return this.path.length > 0; }
    /* Free to do what it likes: not in the hand, not tumbling about, not in the air between two storeys, not in a race. */
    get free() { return !this.held && !this.loose && !this.fly && !this.ride; }
    /* Where it is, or will land. */
    get spot() { return this.fly ? this.fly.to : this.at; }
    get level() { return this.fly ? this.fly.y1 : this.y; }
    jump(power = 3.2, times = 1) { if (this.fly || this.ride) return; if (this.up <= 0) { this.climb = power; this.up = .001; } this.jumps = times - 1; this.power = power; }
  }

  class Troupe {
    constructor(ground, kinds, tell, pick = Math.random) {
      this.ground = ground; this.tell = tell; this.pick = pick; this.toys = []; this.time = 0; this.spoke = -9; this.chats = []; this.called = 0; this.chattered = 0; this.later = [];
      this.add(kinds);
    }
    /* Let more of them out, spread over the whole build: some around it, some inside, and some on every storey. Returns the new ones. */
    add(kinds) {
      const g = this.ground, homes = [{ s: g.floor, inside: true }, ...g.storeys.slice(1).map(s => ({ s, inside: null })), { s: g.floor, inside: false }], fresh = [];
      for (const kind of kinds) {
        /* The first cars stand at the start of the roads already. */
        const road = KIND[kind].drives && g.roads.find(r => this.#ready(r));
        if (road) { const toy = new Toy(kind, [...road.at], g.under(...road.at, road.y)); toy.size = -.12 * fresh.length; this.toys.push(toy); fresh.push(toy); this.#ride(toy, road, road); continue; }
        /* The place with the fewest toys for its size comes first, but the floor around the build may hold more of them. */
        const load = h => { const n = this.toys.filter(t => h.s.upper ? Math.abs(t.level - h.s.y) < .4 : !t.storey.upper && t.inside === h.inside).length; return (n + 1) / (h.s.upper ? 1 + Math.min(1.2, h.s.open.length / 160) : h.inside ? 1.3 : 2.4) + this.pick() * .2; };
        /* Where there is something to race on, no car should sit in a closed room: they wait outside. */
        const from = KIND[kind].drives && g.roads.length ? homes.slice(-1) : homes;
        for (const h of from.map(h => [load(h), h]).sort((a, b) => a[0] - b[0]).map(q => q[1])) {
          const at = this.#freeSpot(h.s, h.inside); if (!at) continue;
          const toy = new Toy(kind, at, h.s); toy.size = -.12 * fresh.length; this.toys.push(toy); fresh.push(toy); break;
        }
      }
      return fresh;
    }
    /* Some of them go home. Whoever was talking with them stops. */
    remove(toys) {
      const gone = new Set(toys);
      this.toys = this.toys.filter(t => !gone.has(t));
      this.chats = this.chats.filter(c => !gone.has(c.a) && !gone.has(c.b));
      for (const t of this.toys) if (gone.has(t.look)) { t.look = null; t.wait = 0; }
      /* What they were still about to say or do is off. */
      for (const t of toys) t.held = true;
    }
    #level(a, b) { return Math.abs(a.level - b.level) < 1; }
    #freeSpot(storey, inside) { for (let k = 0; k < 14; k++) { const p = inside === null ? storey.any(this.pick) : storey.place(this.pick, { inside }); if (p && this.#vacant(p, storey.y)) return p; } return null; }
    #vacant(p, y, but) { return this.toys.every(t => t === but || t.held || Math.abs(t.level - y) > 1 || far(t.spot, p) > APART); }
    #any(list) { return list[Math.floor(this.pick() * list.length)]; }
    #say(toy, words, now) {
      if (!now && (this.time - this.spoke < TALK.quiet || this.time - toy.spoke < TALK.own)) return false;
      this.spoke = toy.spoke = this.time; toy.squash = Math.max(toy.squash, .5); this.tell({ kind: 'say', toy, words }); return true;
    }
    /* Something that fits where a toy is right now. */
    #thought(t) {
      const k = this.pick();
      if (k < .3) return this.#any(t.says);
      if (t.storey.upper && k < .65) return this.#any(LINES.high);
      if (t.inside && k < .65) return this.#any(LINES.inside);
      return this.#any(t.moving ? LINES.walk : LINES.still);
    }
    /* The tiles have moved. Whoever is in the way hops aside, whoever lost the floor falls, and everyone looks for a new way. */
    changed(ground) {
      this.ground = ground;
      for (const t of this.toys) {
        if (t.fly) { t.fly.s = ground.under(...t.fly.to, t.fly.y1); t.fly.road = this.#still(t.fly.road); continue; }
        /* On a road: from here on it goes wherever the road goes now. */
        if (t.ride) { const f = t.ride.frames[Math.round(t.ride.k)]; this.#ride(t, { at: t.at, y: t.y, way: f.way, speed: f.go * RACE.frames }, this.#still(t.ride.road), 0); continue; }
        if (!t.free) continue;
        const s = ground.under(...t.at, t.y), y = s.height(...t.at); t.leap = null;
        if (y < t.y - .4) { t.path = []; t.storey = s; if (t.up <= 0) t.climb = 0; t.up += t.y - y; t.y = y; t.fell = true; this.#say(t, this.#any(LINES.fall), true); this.tell({ kind: 'fall', toy: t }); if (t.loose) continue; }
        t.storey = s;
        if (!s.clear(...t.at)) { if (!t.dodge || !t.moving) this.#aside(t); }
        /* Its way is still free most of the time; only if not, it looks for a new one. */
        else if (t.moving && !t.dodge && ![t.at, ...t.path].every((p, i, way) => !i || s.straight(way[i - 1], p))) t.path = s.route(t.at, t.path.at(-1)) ?? [];
      }
    }
    /* To the closest place with room: a quick step, or a jump if it is far or behind a wall. */
    #aside(t, words = LINES.bump) {
      const p = t.storey.nearest(...t.at), s = p ? t.storey : this.ground.floor, to = p ?? s.nearest(...t.at); if (!to) return;
      this.#say(t, this.#any(words)); t.path = [];
      if (p && far(p, t.at) < 1.1 && !s.between(t.at, p)) { t.path = [p]; t.dodge = true; t.jump(3.4); }
      else this.#launch(t, to, s, 1.6);
    }
    /* A jump that ends on another storey, or over something. It goes up beside the edge, across at the top, and down. */
    #launch(t, to, s, over = .5, road = null) {
      const y0 = t.y + Math.max(0, t.up), y1 = road ? road.y : s.height(...to), top = Math.max(y0, y1) + over, rise = Math.sqrt(2 * (top - y0) / SPEED.fall), drop = Math.sqrt(2 * (top - y1) / SPEED.fall), across = Math.min(rise, drop);
      t.fly = { from: [...t.at], to, s, y0, y1, top, rise, time: 0, start: rise - across, across: Math.max(.1, 2 * across), end: rise + drop, wall: t.storey !== s, road }; t.up = 0; t.climb = 0; t.path = []; t.leap = null; t.dodge = false; t.squash = .8;
    }
    #soar(t, dt) {
      const f = t.fly; f.time += dt;
      const k = Math.max(0, Math.min(1, (f.time - f.start) / f.across)); t.at = [f.from[0] + (f.to[0] - f.from[0]) * k, f.from[1] + (f.to[1] - f.from[1]) * k];
      t.y = f.top - SPEED.fall / 2 * (f.time - f.rise) ** 2; t.face += angle(Math.atan2(f.to[0] - f.from[0], f.to[1] - f.from[1]) - t.face) * Math.min(1, dt * SPEED.turn);
      if (f.time < f.end) return;
      const was = t.storey; t.fly = null; t.at = [...f.to];
      if (f.road) { t.squash = 1; t.y = f.y1; return this.#ride(t, f.road, f.road); }
      t.storey = this.ground.under(...f.to, f.y1); const y = t.storey.height(...f.to); t.up = Math.max(0, f.y1 - y); t.y = y; t.squash = 1; t.wait = .8 + this.pick() * 2;
      t.inside = t.storey.indoors(...t.at);
      if (was.y !== t.storey.y) this.#say(t, this.#any(t.storey.y > was.y ? LINES.cameUp : LINES.cameDown), true);
      /* The tiles may have moved while it was in the air. */
      if (!t.storey.clear(...t.at)) this.#aside(t);
    }
    /* Somewhere to go: another storey, through an open door, or just around. */
    #plan(t) {
      const s = t.storey, room = s.roomOf(...t.at); t.stuck = 0; t.wish = null;
      /* Off the map, such as far out on the floor after the build got smaller: back onto it first. */
      if (!s.clear(...t.at)) return this.#aside(t, LINES.walk);
      if (t.drives && this.pick() < RACE.love && this.#race(t)) return;
      if (this.pick() < .45 && this.#climb(t)) return;
      const through = this.pick() < .6 && s.place(this.pick, { room, inside: !t.inside }), to = through || s.any(this.pick, room);
      if (!to) { t.wait = 1; return; }
      if (through) t.wish = !t.inside;
      t.path = s.route(t.at, to) ?? [];
      if (through) this.#say(t, this.#any(t.inside ? LINES.goOut : LINES.goIn));
      else if (this.pick() < .3) {
        /* Shut in, or shut out: the other side exists but cannot be reached. */
        const shut = !s.place(this.pick, { room, inside: !t.inside }) && s.place(this.pick, { inside: !t.inside });
        this.#say(t, shut ? this.#any(t.inside ? LINES.shutIn : LINES.shutOut) : this.#thought(t));
      }
    }
    /* Plan a jump to another storey, rather to an empty one. The last one on a storey stays, so none is left empty for long. */
    #climb(t) {
      const g = this.ground, count = s => this.toys.filter(o => Math.abs(o.level - s.y) < .4).length; if (g.storeys.length < 2 || t.storey.upper && count(t.storey) < 2) return false;
      const others = g.storeys.filter(s => s !== t.storey).map(s => [(s.upper ? count(s) : 1) + this.pick() * 1.5, s]).sort((a, b) => a[0] - b[0]);
      for (const [, s] of others.slice(0, 2)) {
        const way = g.leap(this.pick, t.storey, t.at, s); if (!way) continue;
        const path = t.storey.route(t.at, way.start); if (!path) continue;
        t.path = path; t.leap = { to: way.end, s }; this.#say(t, this.#any(s.y > t.storey.y ? LINES.goUp : LINES.goDown)); return true;
      }
      return false;
    }
    /* ---------- Racing: toys/roads.js works out a whole ride as pictures, 30 for every second, and here it is played like a film. ---------- */
    /* The same road after the tiles have moved, or null. */
    #still(road) { return road && (this.ground.roads.find(r => far(r.at, road.at) < .3 && Math.abs(r.y - road.y) < .3) ?? null); }
    /* May the next one start? Where cars have to come back the same way, only one at a time. */
    #ready(road, but) { return this.toys.every(o => o === but || o.fly?.road !== road && (o.ride?.road !== road || !road.closed && far(o.at, road.at) > RACE.gap) && (o.held || Math.abs(o.level - road.y) > .8 || far(o.at, road.at) > APART)); }
    /* To the start of a road that is free. */
    #race(t) {
      const all = this.ground.roads, free = all.filter(r => this.#ready(r, t)); if (!all.length) return false;
      const road = this.#any(free.length ? free : all), jump = this.ground.vault(this.pick, t.storey, t.at, road), path = jump && t.storey.route(t.at, jump.from); if (!path) return false;
      t.path = path; t.leap = { road, over: jump.over, since: this.time }; this.#say(t, this.#any(LINES.toRace)); return true;
    }
    /* from: where it is, how high, which way it looks and how fast it goes. road: which one it is on, if it is one with a start. */
    #ride(t, from, road = null, hold = RACE.ready) {
      const { frames, closed } = this.ground.drive(from); t.path = []; t.leap = t.look = t.wish = null; t.up = t.climb = t.jumps = t.dance = 0; t.fell = t.dodge = false; t.ride = null;
      if (!frames.length) { t.storey = this.ground.under(...t.at, t.y); return this.#aside(t); }
      t.ride = { frames, closed, road, hold, k: 0, pace: 1, stuck: 0, turbo: 0, back: false, told: !hold }; t.face = hold ? Math.atan2(...frames[0].way) : t.face;
    }
    /* Somebody on the piece of road right ahead. */
    #ahead(t, { frames, k, back }) {
      for (const j of [5, 10, 16, 22]) {
        const f = frames[Math.round(k) + (back ? -j : j)]; if (!f) return null;
        const o = this.toys.find(o => o !== t && !o.held && !o.fly && o.size > 0 && Math.abs(o.y - f.y) < .6 && far(o.at, f.at) < APART * .8 && far(o.at, f.at) < far(o.at, t.at)); if (o) return o;
      }
      return null;
    }
    #drive(t, dt) {
      const r = t.ride, now = r.frames[Math.round(r.k)];
      if (r.hold > 0) { r.hold -= dt; if (!r.told) { r.told = true; this.#say(t, this.#any(LINES[r.k ? 'back' : 'ready']), true); } this.#pose(t, now, dt); return; }
      const [honk, squeeze] = RACE.patience, other = now.air ? null : this.#ahead(t, r);
      /* The finish is taken: then the race ends right here. */
      if (other && !r.closed && now.y < .3 && r.frames.at(-1).y < .3 && r.frames.length - r.k < RACE.last * RACE.frames) return this.#finish(t);
      if (other && r.stuck < squeeze) {
        r.stuck += dt; r.pace = Math.max(0, r.pace - dt * 6);
        if (r.stuck > honk && !r.honked) { r.honked = true; this.#say(t, this.#any(LINES.queue), true); if (other.free) this.#aside(other); }
      } else { r.pace = Math.min(1, r.pace + dt * 3); if (!other) { r.stuck = 0; r.honked = false; } }
      r.turbo = Math.max(0, r.turbo - dt);
      const was = Math.floor(r.k), rate = r.pace * (r.back ? RACE.back : r.turbo > 0 && !now.air ? RACE.turbo : 1), end = r.frames.length - 1;
      r.k = Math.max(0, Math.min(end, r.k + (r.back ? -1 : 1) * rate * dt * RACE.frames));
      const i = Math.floor(r.k), a = r.frames[i], b = r.frames[Math.min(end, i + 1)], q = r.k - i;
      t.at = a.at.map((v, n) => v + (b.at[n] - v) * q); t.y = a.y + (b.y - a.y) * q; t.rolled += (r.back ? -1 : 1) * a.go * rate * dt * RACE.frames;
      for (let n = was + 1; n <= i; n++) if (r.frames[n].lands) t.squash = 1;
      this.#pose(t, a, dt); if (this.pick() < dt * .25) this.#say(t, this.#any(LINES.race));
      if (r.back ? r.k <= 0 : r.k >= end) this.#finish(t);
    }
    /* It looks where it goes, and lies on the road as the road leans. */
    #pose(t, { way: [x, z], up: [a, b, c] }, dt) {
      const soft = k => Math.min(1, dt * k); t.face += angle(Math.atan2(x, z) - t.face) * soft(10);
      const s = Math.sin(t.face), q = Math.cos(t.face); t.nose += (Math.atan((a * s + c * q) / b) - t.nose) * soft(12); t.bank = -Math.atan((a * q - c * s) / b);
    }
    #finish(t) {
      const r = t.ride;
      /* No way out down here: back up in reverse, and down once more, unless somebody else is waiting for a turn. */
      if (r.closed && !(r.back && r.road && this.toys.some(o => o.leap?.road === r.road))) { r.back = !r.back; r.hold = RACE.ready; r.told = false; r.pace = r.stuck = 0; return; }
      t.ride = null; t.storey = this.ground.under(...t.at, t.y); t.inside = t.storey.indoors(...t.at); t.wait = .2 + this.pick() * .6;
      this.#say(t, this.#any(LINES.finish), this.pick() < .6);
      if (!t.storey.clear(...t.at)) this.#aside(t);
    }
    /* Put down on a ramp, or left lying on one. */
    onRamp(t, [x, y, z]) { return !!t.drives && this.ground.slopes(x, z, y); }
    #walk(t, dt) {
      const [x, z] = t.path[0], dx = x - t.at[0], dz = z - t.at[1], left = Math.hypot(dx, dz);
      if (left < .06) { t.path.shift(); t.dodge = false; if (!t.path.length) this.#arrive(t); return; }
      const want = Math.atan2(dx, dz), off = angle(want - t.face); t.face += off * Math.min(1, SPEED.turn * dt);
      const hop = t.gait === 'hop', speed = (hop ? SPEED.hop : SPEED.walk) * t.pace * (t.leap?.road ? RACE.hurry : 1) * (t.dodge ? 1.8 : Math.max(.15, Math.cos(off))), go = Math.min(left, speed * dt), next = [t.at[0] + dx / left * go, t.at[1] + dz / left * go];
      const block = t.dodge ? null : this.toys.find(o => o !== t && !o.held && this.#level(o, t) && far(o.spot, next) < APART && far(o.spot, next) < far(o.spot, t.at));
      if (block) return this.#meet(t, block, dt, [dx / left, dz / left]);
      if (!t.dodge && !t.storey.clear(...next)) { t.path = []; t.leap = null; t.wait = .3; return; }
      t.at = next; t.stride += speed * dt * (hop ? 0 : 7.5); t.rolled += go; t.stuck = Math.max(0, t.stuck - dt);
      if (hop && t.up <= 0) t.jump(1.9);
    }
    #canChat(t) { return t.free && !t.look && !t.leap && this.time - t.chatted > TALK.rest; }
    /* Somebody is in the way: step around them, or stop for a chat. */
    #meet(t, o, dt, way) {
      t.stuck += dt;
      if (!o.moving && this.#canChat(t) && this.#canChat(o) && this.chats.length < TALK.chats && this.pick() < .7) return this.#chat(t, o);
      const side = Math.sign(way[0] * (o.at[1] - t.at[1]) - way[1] * (o.at[0] - t.at[0])) || 1, next = [t.at[0] + way[1] * side * dt * .8, t.at[1] - way[0] * side * dt * .8];
      if (t.storey.clear(...next) && this.toys.every(p => p === t || !this.#level(p, t) || far(p.at, next) > Math.min(APART, far(p.at, t.at)))) { t.at = next; t.stride += dt * 6; }
      if (t.stuck > 1.6) { t.path = []; t.leap = null; t.wait = this.pick(); t.stuck = 0; }
    }
    #chat(a, b) {
      const other = this.toys.filter(t => t !== a && t !== b), third = other.length ? this.#any(other).name : 'Teddy', script = this.#any(CHATS);
      const lines = script.map((words, i) => { const [me, you] = i % 2 ? [b, a] : [a, b]; return [me, words.replace('{you}', you.name).replace('{me}', me.name).replace('{else}', third)]; });
      for (const [t, o] of [[a, b], [b, a]]) { t.path = []; t.look = o; t.chatted = this.time + lines.length * TALK.line; t.wait = lines.length * TALK.line + this.pick(); }
      this.chats.push({ a, b, lines, next: this.time });
    }
    #talk() {
      this.chats = this.chats.filter(c => {
        if (!c.a.free || !c.b.free) c.lines = [];
        else if (this.time < c.next) return true;
        const line = c.lines.shift(); if (line) { this.#say(...line, true); c.next = this.time + TALK.line; return true; }
        c.a.look = c.b.look = null; return false;
      });
      this.later = this.later.filter(([time, what]) => this.time < time || (what(), false));
      if (this.time - this.called > TALK.call && this.toys.length > 2) {
        this.called = this.time; const [call, answer, act] = this.#any(CALLS), free = this.toys.filter(t => t.free && !t.look); if (!free.length) return;
        const who = this.#any(free); this.#say(who, call, true); act(who);
        free.filter(t => t !== who).forEach((t, i) => this.later.push([this.time + .7 + i * .12 + this.pick() * .3, () => { if (!t.free) return; t.path = []; t.leap = null; t.wait = 2; act(t); if (i < 4) this.#say(t, answer, true); }])); return;
      }
      /* There is always somebody with something to say. */
      if (this.time - this.chattered > TALK.chatter) { this.chattered = this.time; const quiet = this.toys.filter(t => t.free && !t.look && this.time - t.spoke > TALK.own); if (quiet.length) { const t = this.#any(quiet); this.#say(t, this.#thought(t)); } }
    }
    #arrive(t) {
      if (t.leap?.road) {
        const { road, over, since } = t.leap;
        if (this.#ready(road, t)) return this.#launch(t, road.at, this.ground.under(...road.at, road.y), over, road);
        /* Not its turn yet: it stays here and looks again, but not for ever. */
        if (this.time - since < RACE.queue) t.path = [[...t.at]]; else { t.leap = null; t.wait = this.pick(); }
        return;
      }
      if (t.leap) { const { to, s } = t.leap; t.leap = null; if (this.#vacant(to, s.y, t)) return this.#launch(t, to, s); }
      t.wait = .5 + this.pick() * 2.2;
      if (this.pick() < .35) t.jump(3, 1 + Math.floor(this.pick() * 3));
      const near = this.chats.length < TALK.chats && this.#canChat(t) && this.toys.find(o => o !== t && this.#canChat(o) && this.#level(o, t) && far(o.at, t.at) < TALK.near && !t.storey.between(t.at, o.at));
      if (near) this.#chat(t, near);
    }
    /* Toys never stand in each other. */
    #part(dt) {
      for (const a of this.toys) for (const b of this.toys) {
        if (a === b || !a.free || !b.free || !this.#level(a, b)) continue;
        const dx = a.at[0] - b.at[0], dz = a.at[1] - b.at[1], d = Math.hypot(dx, dz) || .01; if (d >= APART - .06) continue;
        const k = Math.min(APART - d, dt * 1.6) / d, next = [a.at[0] + (dx || .01) * k, a.at[1] + dz * k]; if (a.storey.clear(...next)) a.at = next;
      }
    }
    advance(dt) {
      dt = Math.min(dt, .05); this.time += dt; this.#talk();
      for (const t of this.toys) {
        /* A new one pops up out of the floor, one after the other. */
        if (t.size < 1) { const small = t.size <= 0; t.size = Math.min(1, t.size + dt * 3); if (t.size <= 0) continue; if (small) { if (!t.ride) t.jump(3); this.tell({ kind: 'pop', toy: t }); } }
        if (t.fly) this.#soar(t, dt);
        else if (t.ride) this.#drive(t, dt);
        else if (t.free) {
          if (t.up > 0) { t.climb -= SPEED.fall * dt; t.up += t.climb * dt; if (t.up <= 0) { t.up = 0; t.squash = Math.min(1, -t.climb / 3.4); t.climb = 0; if (t.fell) { t.fell = false; t.wait = 1; this.#say(t, this.#any(LINES.up), true); } if (t.jumps > 0) t.jump(t.power, t.jumps); } }
          if (t.look) t.face += angle(Math.atan2(t.look.at[0] - t.at[0], t.look.at[1] - t.at[1]) - t.face) * Math.min(1, SPEED.turn * dt);
          if (t.dance > 0) { t.dance -= dt; t.face += dt * 6; if (t.up <= 0) t.jump(1.8); }
          if (t.moving) this.#walk(t, dt); else if ((t.wait -= dt) <= 0 && !t.look && t.up <= 0) this.#plan(t);
          if (!t.fly) {
            const y = t.storey.height(...t.at); t.y += (y - t.y) * Math.min(1, dt * 14);
            const inside = t.storey.indoors(...t.at); if (inside !== t.inside) { t.inside = inside; if (t.wish === inside) { t.wish = null; this.#say(t, this.#any(inside ? LINES.cameIn : LINES.cameOut), true); } }
          }
        }
        t.squash *= Math.exp(-dt * 9); t.lean += ((t.ride ? t.bank ?? 0 : t.free && t.moving && t.gait === 'waddle' ? Math.sin(t.stride) * .13 : 0) - t.lean) * Math.min(1, dt * 16); if (!t.ride) t.nose *= Math.exp(-dt * 9);
      }
      this.#part(dt);
    }
    #stop(t) { t.path = []; t.look = t.fly = t.ride = t.leap = t.wish = null; t.dodge = t.fell = false; t.climb = t.dance = t.jumps = 0; }
    /* A finger: tap to make it jump, or pick it up. A car in a race goes faster. */
    poke(t) { if (t.ride) { t.ride.turbo = 1.4; t.squash = .6; this.#say(t, this.#any(LINES.race), true); return; } if (!t.free) return; t.path = []; t.leap = null; t.wait = 1.6; t.jump(3.6, 2); this.#say(t, this.pick() < .5 ? this.#any(t.says) : this.#any(LINES.poke), true); }
    lift(t) { this.#stop(t); t.held = true; t.up = 0; this.#say(t, this.#any(LINES.lift), true); }
    /* From now on real physics moves it, until it is handed back. why: 'hit', 'fall', or nothing when the hand has it. */
    loosen(t, why) { this.#stop(t); t.loose = true; t.up = 0; if (why) this.#say(t, this.#any(LINES[why]), why === 'hit'); }
    /* It came to rest here: it gets up, and hops to a place with room if it has to. gently: it was put down on its feet. */
    rise(t, [x, y, z], gently) {
      t.loose = t.held = false; t.at = [x, z]; if (this.onRamp(t, [x, y, z])) { t.y = y; return this.#ride(t, { at: t.at, y }, null, .25); }
      t.storey = this.ground.under(x, z, y + .3); t.y = y; t.up = 0;
      const s = t.storey, p = s.clear(x, z) && this.#vacant([x, z], s.y, t) ? [x, z] : s.nearest(x, z), at = p ?? this.ground.floor.nearest(x, z);
      this.#launch(t, at, p ? s : this.ground.floor, p && far(at, [x, z]) < 1 && !s.between([x, z], at) ? .35 : 2.2); this.#say(t, this.#any(gently ? LINES.land : LINES.up), true);
    }
  }
  return { create: (ground, kinds, tell, pick) => new Troupe(ground, kinds, tell, pick), kinds: Object.keys(KIND), cars: Object.keys(KIND).filter(k => KIND[k].drives) };
})();
