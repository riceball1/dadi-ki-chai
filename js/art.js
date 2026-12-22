// Drawing only. The kitchen lives in a 640 x 1000 box ("core") that is scaled to fit;
// anything outside the box is extra wall and counter for wide or tall screens.
const C = {
  wall: '#0b4f57', wallLight: '#12646c', wallDark: '#073a42', cream: '#fff1d0', ink: '#2b1430', gold: '#f7b51d', goldDark: '#c9820f',
  red: '#c92a2a', redDark: '#9a1c28', pink: '#e8437f', pinkDark: '#b72a63', skin: '#b9733f', skinDark: '#98572c',
  steel: '#c9d3d6', steelDark: '#8b9ca3', steelLight: '#eef5f5', wood: '#6b2b22', woodDark: '#481a1c',
  milk: '#fff8e8', tea: '#8a3f17', chai: '#c9793a', foam: '#f3c892', leaf: '#5d8f34', ginger: '#d9a85a', clay: '#b9522b',
};
const TAU = Math.PI * 2;
const CORE_W = 640, CORE_H = 1000, TABLE_Y = 540, FRONT_Y = 800;

const Art = {
  c: null, view: { s: 1, ox: 0, oy: 0, w: 0, h: 0, l: 0, r: 640, t: 0, b: 1000 }, back: null,

  resize(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const s = Math.min(w / CORE_W, h / CORE_H), ox = (w - CORE_W * s) / 2, oy = (h - CORE_H * s) * 0.42;
    this.view = { s, ox, oy, dpr, l: -ox / s, r: (w - ox) / s, t: -oy / s, b: (h - oy) / s };
    this.c = canvas.getContext('2d');
    this.back = document.createElement('canvas');
    this.back.width = canvas.width; this.back.height = canvas.height;
    const main = this.c;
    this.c = this.back.getContext('2d');
    this.toCore(); this.room();
    this.c = main;
  },
  toCore() { const v = this.view; this.c.setTransform(v.s * v.dpr, 0, 0, v.s * v.dpr, v.ox * v.dpr, v.oy * v.dpr); },
  begin(shake) {
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.drawImage(this.back, 0, 0);
    this.toCore();
    if (shake) this.c.translate(Math.sin(shake * 60) * shake * 14, 0);
  },

  // --- small helpers
  fill(col, p) { this.c.fillStyle = col; this.c.fill(p); },
  line(col, w, p) { const c = this.c; c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(p); },
  rect(col, x, y, w, h, r = 0) { const p = new Path2D(); p.roundRect(x, y, w, h, r); this.fill(col, p); return p; },
  ell(col, x, y, rx, ry = rx, rot = 0) { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); this.fill(col, p); return p; },
  path(d) { return new Path2D(d); },
  text(str, x, y, size, col, o = {}) {
    const c = this.c;
    c.font = `${o.body ? '700 ' : ''}${size}px ${o.body ? 'Baloo' : 'Yatra'}, Baloo, sans-serif`;
    c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
    if (o.max) { const w = c.measureText(str).width; if (w > o.max) c.font = c.font.replace(/[\d.]+px/, `${size * o.max / w}px`); }
    if (o.edge) { c.strokeStyle = o.edge; c.lineWidth = size * 0.22; c.lineJoin = 'round'; c.strokeText(str, x, y); }
    c.fillStyle = col; c.fillText(str, x, y);
  },
  at(x, y, fn, sx = 1, sy = sx, rot = 0) { const c = this.c; c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); fn(); c.restore(); },
  clip(p, fn) { this.c.save(); this.c.clip(p); fn(); this.c.restore(); },
  grad(x0, y0, x1, y1, ...stops) { const g = this.c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; },

  // --- the still room, painted once per resize
  room() {
    const { l, r, t, b } = this.view, c = this.c, W = r - l;
    this.rect(this.grad(0, t, 0, TABLE_Y, C.wallDark, C.wall, C.wallLight), l, t, W, TABLE_Y - t);
    // block-printed motif
    for (let row = 0, y = t + 30; y < TABLE_Y; y += 64, row++)
      for (let x = 320 - Math.ceil(W / 80) * 80 + (row % 2) * 40; x < r + 40; x += 80)
        this.at(x, y, () => { for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); this.ell('#1c747b66', 0, -9, 4, 8); } this.ell('#f7b51d44', 0, 0, 3); });
    this.jharokha();
    if (l < -190) { this.shelf(-330, 270); this.shelf(-330, 440); this.pots(-330, 270, 0); this.pots(-330, 440, 1); }
    if (r > 830) { this.shelf(730, 270); this.shelf(730, 440); this.pots(730, 270, 1); this.pots(730, 440, 0); }
    if (l < -420) { this.shelf(-690, 355); this.pots(-690, 355, 0); }
    if (r > 1060) { this.shelf(1090, 355); this.pots(1090, 355, 1); }
    // counter top with a printed runner
    this.rect(this.grad(0, TABLE_Y, 0, FRONT_Y, C.redDark, C.red), l, TABLE_Y, W, FRONT_Y - TABLE_Y);
    this.rect('#2b143055', l, TABLE_Y, W, 9);
    this.rect(C.gold, l, FRONT_Y - 18, W, 18);
    for (let x = 320 - Math.ceil(W / 60) * 30; x < r + 30; x += 30) this.fill(C.pinkDark, this.path(`M${x} ${FRONT_Y - 18}l15 14 15-14z`));
    for (let x = 320 - Math.ceil(W / 100) * 50; x < r + 50; x += 50) { this.ell('#ffffff14', x, 566, 7, 4); this.ell('#ffffff14', x + 25, 776 - 12, 8, 5); }
    // wooden front with a recessed shelf for finished glasses
    this.rect(this.grad(0, FRONT_Y, 0, b, C.wood, C.woodDark), l, FRONT_Y, W, Math.max(0, b - FRONT_Y) + 40);
    for (let x = 320 - Math.ceil(W / 160) * 80; x < r; x += 80) this.rect('#2b143040', x, FRONT_Y, 3, b - FRONT_Y + 40);
    this.rect(C.goldDark, 14, 862, 612, 124, 12);
    this.rect('#2a0f18', 22, 870, 596, 108, 7);
    this.rect(C.wood, 22, 968, 596, 10);
    this.garland(l, r, Math.max(t, t + 0));
  },
  jharokha() {
    const o = 'M20 552V280Q20 236 62 226Q88 160 190 128Q292 160 318 226Q360 236 360 280V552Z';
    const p = this.path(o), frame = this.path('M0 552V276Q2 224 50 212Q80 138 190 104Q300 138 330 212Q378 224 380 276V552Z');
    this.fill(C.gold, frame);
    this.line(C.goldDark, 4, this.path('M9 552V278Q10 230 56 219Q84 149 190 115Q296 149 324 219Q370 230 371 278V552'));
    this.clip(p, () => {
      this.rect(this.grad(0, 110, 0, 520, '#f2648c', '#fb9a6b', '#ffd98a'), 0, 100, 380, 460);
      this.ell('#fff3c4', 292, 268, 34);
      // far palace, near rooftops
      this.fill('#e77f7d', this.path('M20 470V360h26v-26q14-26 28 0v26h20v-50q22-40 44 0v50h104v-50q22-40 44 0v50h20v-26q14-26 28 0v26h30v110z'));
      this.fill('#c4567a', this.path('M10 560V430h50v-24h46v40h170v-52h48v30h50v136z'));
      for (let x = 40; x < 350; x += 26) this.fill('#f3a07f', this.path(`M${x} 398v-14q6-10 12 0v14z`));
      this.fill(C.gold, this.path('M62 250l15-20 15 20-15 22z')); this.line('#fff1d0', 1.5, this.path('M77 272q14 40-6 90'));
      this.fill(C.wall, this.path('M118 206l12-15 11 16-12 17z')); this.line('#fff1d0', 1.5, this.path('M129 224q-6 40 20 70'));
    });
  },
  garland(l, r, t) {
    const n = Math.ceil((r - l) / 160), w = (r - l) / n;
    for (let i = 0; i < n; i++) for (let k = 0; k <= 12; k++) {
      const u = k / 12, x = l + (i + u) * w, y = t + 2 + Math.sin(u * Math.PI) * 22;
      this.ell(k % 2 ? '#f0801c' : C.gold, x, y, 9); this.ell('#ffffff33', x - 2, y - 3, 4);
    }
  },
  shelf(x, y) { this.rect('#042a3055', x - 128, y + 12, 262, 12, 4); this.rect(C.wood, x - 130, y, 260, 14, 4); this.rect('#8f4030', x - 130, y, 260, 5, 4); },
  pots(x, y, kind) {
    const brass = (px, w, h) => {
      const p = this.path(`M${px - w * .55} ${y - h}Q${px - w * 1.15} ${y - h * .45} ${px - w * .6} ${y}H${px + w * .6}Q${px + w * 1.15} ${y - h * .45} ${px + w * .55} ${y - h}Z`);
      this.fill(C.goldDark, p); this.clip(p, () => { this.ell(C.gold, px - w * .3, y - h * .5, w * .75, h * .8); this.ell('#ffe08a', px - w * .5, y - h * .6, w * .12, h * .25); });
      this.rect(C.gold, px - w * .75, y - h - 8, w * 1.5, 10, 5);
    };
    if (kind) { brass(x - 75, 34, 62); brass(x + 5, 26, 44); this.at(x + 80, y, () => this.jar('masala', 0.62)); }
    else { this.at(x - 78, y, () => this.jar('patti', 0.62)); this.at(x - 8, y, () => this.jar('cheeni', 0.62)); brass(x + 74, 36, 70); }
  },

  // --- Dadi. mood: calm, happy, shocked. beat: 0 to 1 within the current beat.
  dadi(mood, beat, now, arm) {
    const c = this.c, bob = Math.sin(beat * TAU) * 4, blink = now % 3.7 < 0.12;
    c.save();
    c.beginPath(); c.rect(this.view.l, this.view.t, this.view.r - this.view.l, TABLE_Y - this.view.t); c.clip();
    this.at(190, 330 + bob, () => {
      // sari behind the head, shoulders, blouse
      const sari = this.path('M-92 40Q-104-122 0-124Q104-122 92 40Q160 84 172 260H-172Q-160 84-92 40Z');
      this.fill(C.pink, sari);
      this.clip(sari, () => {
        this.fill(C.pinkDark, this.path('M50-130Q130-90 70 60Q150 120 130 270H190V-130Z'));
        for (let i = 0; i < 14; i++) this.ell('#ffd1df', [-128, -84, -140, 100, 142, 118, -104, 150, -150, 84, -60, 132, -120, -160][i], [150, 118, 196, 128, 170, 208, 206, 226, 236, 92, 96, 128, 104, 160][i], 4);
      });
      this.fill(C.gold, this.path('M-46 84Q0 128 46 84L58 260H-58Z'));
      this.fill(C.skin, this.path('M-30 50H30V92Q0 122-30 92Z')); this.fill(C.skinDark, this.path('M-30 62Q0 96 30 62V78Q0 106-30 78Z'));
      this.line(C.gold, 11, this.path('M-88 38Q-98-112 0-114Q98-112 88 38Q96 96 66 226'));
      this.line(C.red, 3, this.path('M-88 38Q-98-112 0-114Q98-112 88 38Q96 96 66 226'));
      // hair and face
      this.fill('#d9d4dc', this.path('M-74 6Q-82-98 0-100Q82-98 74 6Q60-40 0-72Q-60-40-74 6Z'));
      this.line('#aaa2b3', 2.5, this.path('M0-99V-72M-30-92Q-52-66-62-30M30-92Q52-66 62-30M-14-97Q-30-76-44-50M14-97Q30-76 44-50'));
      const face = this.path('M-70-8Q-62-52 0-76Q62-52 70-8Q72 40 40 64Q0 86-40 64Q-72 40-70-8Z');
      this.fill(C.skin, face);
      this.clip(face, () => {
        this.fill(C.skinDark, this.path('M38-70Q58 10 26 90H90V-70Z'));
        this.ell('#d9714c88', -44, 26, 15, 11); this.ell('#d9714c88', 44, 26, 15, 11);
      });
      this.ell(C.gold, -72, 24, 6); this.ell(C.gold, 72, 24, 6); this.ell(C.gold, -72, 36, 4); this.ell(C.gold, 72, 36, 4);
      this.ell(C.red, 0, -44, 7);
      // eyes behind round glasses
      const up = mood === 'shocked' ? -14 : mood === 'happy' ? -7 : 0;
      this.line('#c9c2cc', 5, this.path(`M-46 ${-27 + up}Q-30 ${-38 + up}-14 ${-28 + up}M46 ${-27 + up}Q30 ${-38 + up} 14 ${-28 + up}`));
      for (const s of [-1, 1]) {
        this.ell('#ffffff44', s * 30, -4, 22);
        if (mood === 'happy' || blink) this.line(C.ink, 4.5, this.path(`M${s * 30 - 11} ${mood === 'happy' ? 0 : -3}Q${s * 30} ${mood === 'happy' ? -15 : 2} ${s * 30 + 11} ${mood === 'happy' ? 0 : -3}`));
        else { const k = mood === 'shocked' ? 13 : 10; this.ell('#fff', s * 30, -4, k + 2, k); this.ell(C.ink, s * 30 + 2, -2, 6); this.ell('#fff', s * 30, -5, 2); }
        this.line(C.goldDark, 3.5, this.path(`M${s * 30 - 22}-4a22 22 0 1 0 44 0a22 22 0 1 0-44 0`));
      }
      this.line(C.goldDark, 3.5, this.path('M-8-6Q0-12 8-6'));
      this.line(C.skinDark, 4, this.path('M-5 4Q-13 20-3 22Q5 24 9 19')); this.ell('#ffe08a', -10, 18, 3);
      this.line(C.skinDark, 2.5, this.path('M-34 24Q-42 34-36 46M34 24Q42 34 36 46'));
      if (mood === 'happy') { const m = this.path('M-26 34Q0 42 26 34Q22 62 0 62Q-22 62-26 34Z'); this.fill('#5e1626', m); this.clip(m, () => { this.rect('#fff', -14, 30, 28, 13, 3); this.ell(C.pink, 0, 62, 13, 8); }); }
      else if (mood === 'shocked') this.ell('#5e1626', 0, 46, 10, 13);
      else this.line('#5e1626', 4.5, this.path('M-20 40Q0 54 22 38'));
    });
    c.restore();
    if (!arm) return;
    // arm resting on the counter with her own glass
    const lift = mood === 'happy' ? -34 : 0;
    this.at(0, 0, () => {
      this.ell('#2b143044', 316, 566, 26, 7);
      this.line(C.pinkDark, 46, this.path(`M326 ${512 + bob}Q334 540 322 ${548 + lift * .4}`));
      this.line(C.skin, 27, this.path(`M326 ${538 + lift * .4}Q326 ${556 + lift} 310 ${548 + lift}`));
      this.at(300, 562 + lift, () => this.glass(1, 0.52));
      this.line(C.skinDark, 8, this.path(`M312 ${532 + lift}h-20M312 ${542 + lift}h-22M311 ${552 + lift}h-19`));
      this.line(C.gold, 5, this.path(`M314 ${566 + lift * .7}q12-8 24-2`));
    });
  },

  bubble(x, y, w, h, tx, ty) {
    const c = this.c;
    c.fillStyle = C.ink; c.beginPath(); c.roundRect(x - 4, y - 4, w + 8, h + 8, 22); c.fill();
    c.beginPath(); c.moveTo(x + 8, y + h - 50); c.lineTo(tx - 6, ty); c.lineTo(x + 40, y + h + 3); c.fill();
    c.fillStyle = C.cream; c.beginPath(); c.moveTo(x + 6, y + h - 40); c.lineTo(tx + 4, ty - 2); c.lineTo(x + 32, y + h - 2); c.fill();
    c.beginPath(); c.roundRect(x, y, w, h, 18); c.fill();
  },

  // --- ingredients and vessels. Origin is the middle of the base.
  icon(kind, size) {
    this.at(0, 0, () => {
      if (kind === 'patti') { // two leaves and a bud
        this.line('#3f6b22', 3, this.path('M0 18V-4'));
        for (const m of [-1, 1]) { const p = this.path(`M0 8Q${m * 4}-10 ${m * 20}-9Q${m * 17} 9 0 8Z`); this.fill(m < 0 ? '#6fa53c' : C.leaf, p); this.line('#3f6b22', 1.5, this.path(`M0 8L${m * 14}-4`)); }
        this.fill('#8cbf4f', this.path('M0 0Q-8-10 0-20Q8-10 0 0Z'));
      }
      if (kind === 'cheeni') for (const [x, y, w] of [[-16, -12, 19], [1, -3, 16]]) { this.line('#6d8f9c', 3, this.rect('#fff', x, y, w, w, 3)); this.rect('#d5e5ea', x + w * .65, y + 1, w * .35 - 1, w - 2, 2); }
      if (kind === 'doodh') { const p = this.path('M0-19Q-17 4-13 10A14 14 0 0 0 13 10Q17 4 0-19Z'); this.fill('#fff', p); this.line('#3d8fb0', 3.5, p); this.line('#bfdde8', 3, this.path('M7 8q-2 6-7 7')); }
      if (kind === 'masala') { this.at(0, 1, () => { for (let i = 0; i < 8; i++) { this.c.rotate(TAU / 8); this.ell('#8c4a1c', 0, -10, 4.5, 9); this.ell('#e09a3e', 0, -11, 1.8, 4); } this.ell('#5c2b12', 0, 0, 4); }); }
      if (kind === 'ginger') this.gingerRoot();
      if (kind === 'elaichi') for (const [x, y, a] of [[-8, 4, .6], [8, 5, -.5], [0, -8, .1]]) { this.ell('#7fa83e', x, y, 6, 12, a); this.ell('#a9cb62', x - 1, y, 2, 9, a); }
    }, size / 40);
  },
  gingerRoot() {
    const p = this.path('M-18 8Q-22-4-10-6Q-10-20 0-16Q6-14 5-7Q18-14 20-3Q21 6 10 6Q8 18-2 14Q-12 18-18 8Z');
    this.fill(C.ginger, p); this.line('#a97732', 1.6, this.path('M-13 3q6 3 11 0M-4-9q4 2 6 0M8-1q5 2 8-1M-2 9q4 1 7-1'));
  },
  jar(kind, s = 1, lift = 0) {
    this.at(0, -lift, () => {
      const col = { patti: '#4a2413', cheeni: '#ffffff', doodh: '#fff8e8', masala: '#c9702a' }[kind];
      const lid = { patti: C.leaf, cheeni: C.pink, doodh: '#3d8fb0', masala: '#f0801c' }[kind];
      const body = this.path('M-44-92Q-50-86-50-74V-14Q-50 0-36 0H36Q50 0 50-14V-74Q50-86 44-92Z');
      this.fill('#d6ebea', body);
      this.clip(body, () => { this.rect(col, -44, -70, 88, 66, 8); this.rect('#2b143022', 22, -100, 40, 110); this.rect('#ffffff99', -40, -84, 8, 70, 4); });
      this.rect(lid, -46, -112, 92, 24, 6); this.rect('#ffffff44', -46, -112, 92, 7, 5);
      this.ell(C.cream, 0, -38, 27); this.at(0, -38, () => this.icon(kind, 38));
    }, s);
  },
  glass(level, s = 1, hot = false) {
    this.at(0, 0, () => {
      const p = this.path('M-34-104H34L25-4Q24 0 20 0H-20Q-24 0-25-4Z');
      this.fill('#e4f3f044', p);
      this.clip(p, () => {
        const y = -4 - 88 * level;
        if (level > 0.02) { this.rect(C.chai, -40, y, 80, 100); this.rect(C.foam, -40, y, 80, 9); this.rect('#2b143022', 10, y, 40, 100); }
        for (const x of [-18, 0, 18]) this.line('#ffffff40', 3, this.path(`M${x} -98L${x * .74} -4`));
        this.rect('#ffffff80', -27, -96, 6, 80, 3);
      });
      this.line(hot ? C.gold : '#f4fffc', 4, p);
    }, s);
  },
  mortar(progress, hit, kind) {
    this.ell('#2b143055', 330, 752, 128, 20);
    const y = -70 + Math.min(1, hit) * 62;
    const inside = this.path('M212 634a108 24 0 1 0 216 0a108 24 0 1 0-216 0');
    this.fill(this.grad(200, 0, 440, 0, '#8d7d94', '#6d5f78', '#4c4058'), this.path('M206 630Q210 744 276 748H364Q430 744 434 630Z'));
    this.ell('#a394aa', 320, 632, 116, 28); this.fill('#3a2f45', inside);
    this.clip(this.path('M212 400H428V634A108 24 0 0 1 212 634Z'), () => {
      const n = 6;
      for (let i = 0; i < n; i++) this.at(258 + i * 25, 640 + (i % 2) * 6, () => {
        if (i / n >= progress) this.icon(kind, 38);
        else { this.ell(kind === 'ginger' ? C.ginger : '#7fa83e', 0, 4, 18, 6); this.ell(kind === 'ginger' ? '#f0cf8c' : '#b4d06f', -5, 1, 5, 3); }
      });
      this.at(326, 640 + y, () => {
        this.fill(this.grad(-30, 0, 30, 0, '#b3a5ba', '#7c6d87'), this.path('M-15-170Q0-182 15-170L20-60Q38-24 28-6Q0 14-28-6Q-38-24-20-60Z'));
        this.rect('#ffffff44', -9, -160, 5, 96, 3);
      }, 1, 1, 0.08);
    });
    this.line('#a394aa', 6, this.path('M212 636a108 24 0 0 0 216 0'));
    for (let x = 236; x < 420; x += 28) this.fill(C.gold, this.path(`M${x} 692l8-9 8 9-8 9z`));
  },
  // Cutaway saucepan so the level stays readable. level 1 is the rim.
  pan(level, colour, flame, now, target) {
    const x = 320, top = 604, bot = 716;
    this.ell('#2b143055', x, 758, 140, 18);
    this.rect('#3b3242', x - 104, 738, 208, 18, 8); this.rect('#5a4e63', x - 84, 728, 168, 12, 5);
    if (flame > 0) for (let i = -3; i <= 3; i++) { const h = (16 + 20 * flame) * (0.8 + 0.2 * Math.sin(now * 17 + i * 2)); this.fill('#3e8fe0', this.path(`M${x + i * 24 - 9} 732q9 ${-h * 2} 18 0z`)); this.fill('#ffcf4a', this.path(`M${x + i * 24 - 4} 732q4 ${-h} 8 0z`)); }
    this.rect('#2a2230', x + 108, 622, 128, 18, 9); this.rect('#594c62', x + 112, 624, 118, 6, 3);
    this.rect(C.steelDark, x - 122, top - 10, 244, bot - top + 14, 16);
    this.rect(this.grad(x - 122, 0, x + 122, 0, C.steelLight, C.steel, C.steelDark), x - 118, top - 10, 236, bot - top + 8, 14);
    const inner = this.rect('#473a45', x - 104, top, 208, bot - top - 8, 8);
    const ly = bot - 12 - level * (bot - top - 14);
    this.clip(inner, () => {
      this.rect(colour, x - 110, ly, 220, 140);
      if (flame > 0) for (let i = 0; i < 9; i++) { const u = (now * 0.9 + i * 0.37) % 1; this.ell('#ffffff33', x - 90 + (i * 67) % 180, bot - 10 - u * (bot - ly - 12), 4 + i % 3 * 2); }
    });
    if (level > 0.3) for (let i = 0; i < 9; i++) this.ell(i % 2 ? C.foam : '#ffdcae', x - 88 + i * 22, ly + Math.sin(now * 9 + i) * 2 * (flame > 0), 15, 6 + level * 5);
    if (level > 1) for (const s of [-1, 1]) this.line(C.foam, 16, this.path(`M${x + s * 100} ${top}q${s * 26} 0 ${s * 24} 40v40`));
    if (target) {
      const ty = v => bot - 12 - v * (bot - top - 14);
      this.rect('#9be25a88', x - 104, ty(target[1]), 208, ty(target[0]) - ty(target[1]));
      this.fill(C.gold, this.path(`M${x - 126} ${ty((target[0] + target[1]) / 2)}l-26-13v26z`));
    }
  },
  kettle(x, y, tilt) {
    this.at(x, y, () => {
      this.fill(C.steelDark, this.path('M-34 20Q-84 10-96-34L-82-38Q-66-6-30-8Z'));
      this.line('#3b3242', 11, this.path('M-34-42Q0-112 52-40'));
      const p = this.path('M-46-34H46Q74 34 48 46H-48Q-74 34-46-34Z');
      this.fill(this.grad(-60, 0, 60, 0, C.steelLight, C.steel, C.steelDark), p);
      this.rect('#ffffff99', -42, -18, 9, 46, 5);
      this.rect(C.pink, -58, 14, 116, 11); for (let i = -50; i < 55; i += 15) this.ell(C.gold, i, 19.5, 3);
      this.ell(C.steelDark, 0, -36, 46, 9); this.ell(C.steelLight, 0, -40, 40, 8); this.ell('#3b3242', 0, -51, 8);
    }, 1, 1, -tilt);
  },
  ring(x, y, r, phase, hot) {
    const c = this.c;
    c.globalAlpha = 0.95; this.line(hot ? C.gold : C.cream, 5, this.circle(x, y, r));
    c.globalAlpha = 0.25 + phase * 0.75; this.line(C.gold, 5, this.circle(x, y, r * (1.75 - 0.75 * phase)));
    c.globalAlpha = 1;
  },
  circle(x, y, r) { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; },
  // Finished glasses fill the shelf under the counter, 22 to a row.
  served(n) {
    const shown = n > 66 ? 44 + ((n - 1) % 22) + 1 : n;
    for (let i = 0; i < shown; i++) { const row = Math.floor(i / 22); this.at(42 + (i % 22) * 26.500 + (row % 2) * 4, 968 - row * 32, () => this.glass(1, 0.29)); }
  },
};
