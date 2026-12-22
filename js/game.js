// Game rules. Time is kept in seconds, and each section of the tune is faster than the last.
const SECTIONS = [[40, 96], [40, 108], [40, 120], [30, 132]]; // [seconds, beats per minute]
const LENGTH = 150, PERFECT = 0.075, GOOD = 0.16;
const JARS = ['patti', 'cheeni', 'doodh', 'masala'], JAR_X = [98, 246, 394, 542];
const GLASS_X = [150, 330, 510];
const BOIL_ZONE = [0.8, 0.97], BOIL_PERFECT = 0.87, BOIL_BEATS = 3.25;
const ORDERS = [
  { id: 'adrak', crush: 'ginger', jars: ['patti', 'cheeni', 'doodh'] },
  { id: 'kadak', crush: 'elaichi', jars: ['patti', 'patti', 'doodh'] },
  { id: 'meethi', crush: 'elaichi', jars: ['patti', 'cheeni', 'cheeni', 'doodh'] },
  { id: 'masala', crush: 'ginger', jars: ['masala', 'patti', 'cheeni', 'doodh'] },
  { id: 'malai', crush: 'elaichi', jars: ['patti', 'doodh', 'doodh', 'cheeni'] },
  { id: 'pheeki', crush: 'ginger', jars: ['masala', 'patti', 'doodh'] },
];

const $ = id => document.getElementById(id);
const canvas = $('scene');
const store = {
  get(k, d) { try { return localStorage.getItem('chai.' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('chai.' + k, v); } catch { /* private mode */ } },
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let lang = store.get('lang', (navigator.language || '').startsWith('hi') ? 'hi' : 'en');
let T = STRINGS[lang] || STRINGS.en;
let mode = 'menu', G = null, last = performance.now(), cups = 2;

// --- beat maths
function beatAt(t) {
  if (t < 0) return t * SECTIONS[0][1] / 60;
  let b = 0;
  for (const [i, [len, bpm]] of SECTIONS.entries()) {
    if (t <= len || i === SECTIONS.length - 1) return b + t * bpm / 60;
    t -= len; b += len * bpm / 60;
  }
}
function timeAt(b) {
  if (b < 0) return b * 60 / SECTIONS[0][1];
  let t = 0;
  for (const [i, [len, bpm]] of SECTIONS.entries()) {
    const n = len * bpm / 60;
    if (b <= n || i === SECTIONS.length - 1) return t + b * 60 / bpm;
    b -= n; t += len;
  }
}

// --- one round
// Practice is one batch with the clock stopped. It runs far below zero, where the beat is steady.
const PRACTICE_BEAT = -1024;
const NEVER = -1e9;
function newGame(practice = false) {
  const b = practice ? PRACTICE_BEAT : 0;
  return {
    practice, from: timeAt(b), t: timeAt(b - 4), step: (b - 4) * 2, cups: 0, pts: 0, streak: 0, longest: 0, perfects: 0, batch: 0, order: null, lastOrder: null,
    stage: null, mood: 'calm', moodT: 0, pops: [], bits: [], shake: 0, hit: 0, used: null,
  };
}
const running = () => G.t >= G.from && G.t < LENGTH;
const mult = () => Math.min(4, 1 + Math.floor(G.streak / 8));

function nextOrder() {
  const pool = G.batch ? ORDERS.filter(o => o !== G.lastOrder) : [ORDERS[0]];
  G.order = G.lastOrder = pool[Math.floor(Math.random() * pool.length)];
  G.batch++;
  setStage('crush');
}
function endPractice() {
  // Count in the real round without dropping a beat.
  const b = beatAt(G.t);
  G = newGame();
  G.t = timeAt(-4 + b - Math.floor(b)); G.step = Math.floor(beatAt(G.t + 0.12) * 2) + 1;
  G.mood = 'happy'; G.moodT = G.t + 1.5;
}
function setStage(name) {
  Sound.simmer(false);
  G.stage = name; G.since = G.t; G.used = null;
  if (name === 'crush') G.power = 0;
  if (name === 'add') { G.added = 0; G.lock = NEVER; G.jarHit = [NEVER, NEVER, NEVER, NEVER]; }
  if (name === 'boil') { G.boiled = 0; G.holding = false; G.lock = NEVER; }
  if (name === 'pour') { G.first = Math.ceil(beatAt(G.t) + 1); G.glasses = [0, 0, 0]; G.fill = [0, 0, 0]; G.next = 0; }
}
const boilLevel = () => 0.42 + 0.58 * (G.boiled / BOIL_BEATS) ** 1.3;

function pop(text, x, y, col) { G.pops.push({ text, x, y, col, t: G.t }); }
function burst(x, y, col, n = 8) {
  if (calm) return;
  for (let i = 0; i < n; i++) G.bits.push({ x, y, col, vx: (Math.random() - 0.5) * 420, vy: -120 - Math.random() * 320, r: 3 + Math.random() * 5, t: G.t });
}
const pick = a => a[Math.floor(Math.random() * a.length)];

// result: 'perfect', 'good' or 'miss'
function score(result, x, y, text) {
  if (result === 'miss') {
    G.streak = 0; G.mood = 'shocked'; G.moodT = G.t + 0.7;
    if (!calm) G.shake = 0.3;
    Sound.play('miss'); pop(text || pick(T.miss), x, y, '#ffb3a0');
    return;
  }
  const before = mult();
  G.streak++; G.longest = Math.max(G.longest, G.streak);
  G.pts += (result === 'perfect' ? 100 : 50) * mult();
  if (result === 'perfect') { G.perfects++; Sound.play('perfect'); }
  if (result === 'perfect' || mult() > before) { G.mood = 'happy'; G.moodT = G.t + 0.9; }
  pop(mult() > before ? `x${mult()}!` : text || pick(result === 'perfect' ? T.perfect : T.good), x, y, result === 'perfect' ? C.gold : C.cream);
}
function judge() {
  const beat = Math.round(beatAt(G.t)), off = Math.abs(timeAt(beat) - G.t);
  return { beat, result: off <= PERFECT ? 'perfect' : off <= GOOD ? 'good' : 'miss' };
}

// --- input: one action for tap or Space, plus choosing a jar
function press(x) {
  if (mode !== 'play' || !running()) return;
  if (G.stage === 'crush') {
    const j = judge(), again = G.used === j.beat;
    G.used = j.beat; G.hit = 1; Sound.play('thud');
    // On the beat fills the mortar about six times faster than mashing.
    if (again || j.result === 'miss') { G.power += 5; G.streak = 0; }
    else { G.power += j.result === 'perfect' ? 34 : 26; score(j.result, 480, 600); }
    burst(320, 630, G.order.crush === 'ginger' ? C.ginger : '#a9cb62', 6);
    if (G.power >= 100) setStage('add');
  } else if (G.stage === 'add') {
    if (x !== undefined) chooseJar(JAR_X.reduce((b, jx, i) => Math.abs(jx - x) < Math.abs(JAR_X[b] - x) ? i : b, 0));
  } else if (G.stage === 'boil') {
    if (G.t >= G.lock && !G.holding) { G.holding = true; Sound.simmer(true); }
  } else if (G.stage === 'pour') {
    const j = judge(), i = j.beat - G.first;
    if (i < 0 || i > 2 || G.glasses[i]) return;
    if (j.result === 'miss') { G.glasses[i] = -1; score('miss', GLASS_X[i], 600); burst(GLASS_X[i], 760, C.chai, 12); Sound.play('spill'); }
    else { G.glasses[i] = 1; G.cups++; score(j.result, GLASS_X[i], 590); Sound.play('pour'); }
  }
}
function chooseJar(i) {
  if (mode !== 'play' || G.stage !== 'add' || G.t < G.lock) return;
  G.jarHit[i] = G.t;
  if (JARS[i] !== G.order.jars[G.added]) { G.lock = G.t + 0.6; score('miss', JAR_X[i], 600); return; }
  G.added++; Sound.play('jar'); burst(320, 600, JARS[i] === 'patti' ? '#7a3f1f' : '#ffffff', 7);
  if (G.added === G.order.jars.length) {
    // Quick hands earn a perfect: roughly 0.6 seconds a jar.
    const fast = G.t - G.since < 0.35 + 0.6 * G.order.jars.length;
    score(fast ? 'perfect' : 'good', 320, 560);
    setStage('boil');
  }
}
function release() {
  if (!G || !G.holding) return;
  G.holding = false; Sound.simmer(false);
  const v = boilLevel();
  if (v >= BOIL_ZONE[0]) { score(v >= BOIL_PERFECT ? 'perfect' : 'good', 320, 560); setStage('pour'); }
  else pop(T.early, 320, 560, C.cream);
}

// --- per frame
function update(dt) {
  G.t += dt;
  const beat = beatAt(G.t);
  // Queue tabla and strings slightly ahead so they land exactly on the beat.
  while (timeAt(G.step / 2) < G.t + 0.12) {
    const at = timeAt(G.step / 2);
    if (at < LENGTH) Sound.step(((G.step % 64) + 64) % 64, at - G.t, G.t > 40);
    G.step++;
  }
  if (!G.stage && G.t >= G.from) nextOrder();
  G.hit = Math.max(0, G.hit - dt * 7); G.shake = Math.max(0, G.shake - dt);
  if (G.mood !== 'calm' && G.t > G.moodT) G.mood = 'calm';
  if (G.stage === 'boil') {
    const db = beat - beatAt(G.t - dt);
    if (G.holding) {
      G.boiled += db;
      if (boilLevel() > 1.02) {
        G.holding = false; G.lock = G.t + 0.9; score('miss', 320, 560, T.boilOver);
        G.boiled = 1.2; Sound.simmer(false); Sound.play('spill'); burst(320, 610, C.foam, 22);
      }
    } else G.boiled = Math.max(0, G.boiled - db * 0.5);
  }
  if (G.stage === 'pour') {
    for (let i = 0; i < 3; i++) {
      if (G.glasses[i] > 0) G.fill[i] = Math.min(1, G.fill[i] + dt * 5);
      if (!G.glasses[i] && G.t > timeAt(G.first + i) + GOOD) { G.glasses[i] = -1; score('miss', GLASS_X[i], 600); }
    }
    if (beat > G.first + 2.45 && G.glasses.every(Boolean)) {
      Sound.play('done');
      if (G.practice && G.cups) endPractice(); else nextOrder();
    }
  }
  if (G.t >= LENGTH + 0.8) finish();
}

function draw(now) {
  const t = now / 1000, live = G && mode !== 'menu';
  const beat = live ? beatAt(G.t) : t * 1.4, phase = ((beat % 1) + 1) % 1;
  Art.begin(live ? G.shake : 0);
  Art.dadi(live ? G.mood : 'happy', calm ? 0 : phase, t, !live || mode === 'over');
  if (!live) { Art.bubble(392, 236, 220, 96, 316, 352); Art.text(T.hello, 502, 286, 40, C.ink, { max: 190 }); idle(t); return; }

  if (mode === 'over') return;
  // speech bubble: the order, or the count-in
  Art.bubble(384, 180, 244, 142, 318, 340);
  if (G.practice) Art.text(T.practice, 506, 154, 25, C.cream, { body: true, max: 250 });
  if (G.t < G.from) Art.text(G.practice ? T.tryIt : G.t < timeAt(-2) ? T.ready : T.go, 506, 252, 46, C.ink, { max: 220 });
  else if (G.t >= LENGTH) Art.text(T.timeUp, 506, 252, 60, C.ink, { max: 220 });
  else if (G.order) {
    Art.text(T.orders[G.order.id], 506, 214, 32, C.ink, { max: 220 });
    const list = G.order.jars, n = list.length, done = G.stage === 'add' ? G.added : G.stage === 'crush' ? 0 : n;
    list.forEach((k, i) => Art.at(506 + (i - (n - 1) / 2) * 55, 274, () => {
      if (G.stage === 'add' && i === done) Art.ell(C.gold, 0, 0, 27);
      Art.c.globalAlpha = i < done ? 0.3 : 1; Art.icon(k, 40); Art.c.globalAlpha = 1;
      if (i < done) Art.line(C.leaf, 6, Art.path('M-11 0l8 9 15-19'));
    }));
  }

  const hot = phase < 0.12 || phase > 0.88, playing = G.t < LENGTH;
  if (G.stage === 'crush') {
    Art.mortar(G.power / 100, G.hit, G.order.crush);
    Art.ring(320, 640, 128, phase, hot);
  } else if (G.stage === 'add') {
    Art.at(66, 30, () => { Art.pan(0.42 + 0.1 * G.added / 4, panColour(), 0.3, t); }, 0.8);
    JARS.forEach((k, i) => {
      const age = G.t - G.jarHit[i], wrong = G.t < G.lock && age < 0.6;
      Art.ell('#2b143055', JAR_X[i], 776, 58, 9);
      Art.at(JAR_X[i] + (wrong ? Math.sin(G.t * 60) * 5 : 0), 776, () => Art.jar(k, 1.12, Math.max(0, 1 - age * 5) * 30));
      // The first batch points at the right jar.
      if ((G.practice || G.batch === 1) && k === G.order.jars[G.added]) Art.fill(C.gold, Art.path(`M${JAR_X[i]} ${640 + phase * 8}l-20-28h40z`));
    });
  } else if (G.stage === 'boil') {
    Art.pan(G.t < G.lock ? 1.05 : boilLevel(), panColour(), G.holding ? 1 : 0.15, t, BOIL_ZONE);
  } else if (G.stage === 'pour') {
    const u = Math.max(-0.7, Math.min(2.6, beat - G.first)), kx = GLASS_X[0] + 180 * u;
    GLASS_X.forEach((x, i) => {
      Art.ell('#2b143055', x, 768, 42, 8);
      Art.at(x, 768, () => Art.glass(G.fill[i], 0.95, playing && !G.glasses[i] && Math.round(beat - G.first) === i));
      if (G.glasses[i] < 0) { Art.ell('#c9793acc', x + 14, 772, 54, 9); }
      else if (G.glasses[i] > 0 && G.fill[i] < 1) Art.line(C.chai, 9, Art.path(`M${x} 610V760`));
    });
    const now2 = G.glasses.findIndex((g, i) => g > 0 && G.fill[i] < 1);
    Art.kettle(kx + 92, 596, now2 >= 0 ? 0.3 : 0.05);
    const i = G.glasses.findIndex(g => !g);
    if (i >= 0) Art.ring(GLASS_X[i], 716, 62, Math.max(0, Math.min(1, 1 - (G.first + i - beat))), hot);
  }

  Art.served(G.cups);
  if (G.stage && playing) Art.text(T.prompt[G.stage], 320, 832, 27, C.cream, { body: true, max: 600 });
  for (const b of G.bits) {
    const a = G.t - b.t; Art.c.globalAlpha = Math.max(0, 1 - a / 0.7);
    Art.ell(b.col, b.x + b.vx * a, b.y + b.vy * a + 700 * a * a, b.r);
  }
  for (const p of G.pops) {
    const a = G.t - p.t; Art.c.globalAlpha = Math.min(1, (0.8 - a) * 4);
    Art.text(p.text, Math.max(90, Math.min(550, p.x)), p.y - (calm ? 0 : a * 50), 46 * Math.min(1, 0.6 + a * 5), p.col, { edge: C.ink });
  }
  Art.c.globalAlpha = 1;
  G.bits = G.bits.filter(b => G.t - b.t < 0.7); G.pops = G.pops.filter(p => G.t - p.t < 0.8);
}
function panColour() {
  const got = G.stage === 'add' ? G.order.jars.slice(0, G.added) : G.order.jars;
  return got.includes('doodh') ? C.chai : got.includes('patti') ? C.tea : '#b98f5a';
}
// Menu still life: glasses on the counter behind the title panel.
function idle(t) {
  Art.kettle(452, 610, calm ? 0.05 : 0.05 + Math.sin(t * 1.4) * 0.03);
  [70, 146, 222].forEach(x => { Art.ell('#2b143055', x, 660, 36, 8); Art.at(x, 660, () => Art.glass(1, 0.8)); });
  for (let i = 0; i < 6; i++) { const u = calm ? 0.4 : (t * 0.35 + i / 3) % 1; Art.c.globalAlpha = 0.5 * Math.sin(u * Math.PI); Art.line(C.cream, 5, Art.path(`M${70 + (i % 3) * 76} ${566 - u * 50}q-10-12 0-24t0-24`)); }
  Art.c.globalAlpha = 1;
}
function hud() {
  const left = Math.ceil(Math.max(0, Math.min(LENGTH, LENGTH - G.t)));
  $('cups').textContent = G.cups;
  $('clock').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  $('pts').textContent = G.pts; $('mult').textContent = `x${mult()}`;
  $('mult').className = mult() > 1 ? 'hot' : '';
  $('hud').classList.toggle('low', left <= 10);
  document.querySelector('#bar i').style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - G.t / LENGTH))})`;
}
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (mode === 'play') { update(dt); hud(); }
  draw(now);
  requestAnimationFrame(frame);
}
// Bring the game clock up to the moment of a tap, so judging doesn't wait for a frame.
function catchUp() { if (mode === 'play') { const now = performance.now(); update(Math.max(0, Math.min(0.25, (now - last) / 1000))); last = now; } }

// --- screens
function show(m) {
  mode = m; document.body.className = m;
  $('paused').hidden = m !== 'pause'; $('over').hidden = m !== 'over';
}
function start(practice) {
  Sound.unlock(); G = newGame(practice); store.set('played', 1);
  last = performance.now(); show('play'); canvas.focus();
}
function pause() { if (mode !== 'play') return; if (G.holding) { G.holding = false; Sound.simmer(false); } show('pause'); $('resumeBtn').focus(); }
function resume() { Sound.unlock(); last = performance.now(); show('play'); canvas.focus(); }
function finish() {
  Sound.simmer(false);
  const best = +store.get('best', 0), isBest = G.cups > best;
  if (isBest) store.set('best', G.cups);
  G.isBest = isBest; G.mood = G.cups >= 12 ? 'happy' : 'calm'; G.stage = null;
  show('over'); words(); $('againBtn').focus({ preventScroll: true });
}
function words() {
  T = STRINGS[lang]; document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
  document.querySelectorAll('[data-label]').forEach(e => { e.setAttribute('aria-label', T[e.dataset.label]); });
  document.querySelectorAll('.soundBtn').forEach(e => { e.textContent = Sound.muted ? T.soundOff : T.soundOn; });
  const best = +store.get('best', 0);
  $('bestLine').textContent = best ? T.best(best) : ''; $('bestLine').hidden = !best;
  if (mode === 'over') {
    const rank = T.ranks.filter(r => G.cups >= r[0]).pop();
    $('rank').textContent = rank[1]; $('rankLine').textContent = rank[2]; $('finalCups').textContent = G.cups;
    $('detail').textContent = `${G.isBest ? T.newBest : T.best(best)} ${T.detail(G.pts, G.perfects, G.longest)}`;
  }
  $('howSteps').replaceChildren(...T.how.map(([a, b]) => { const li = document.createElement('li'), s = document.createElement('b'); s.textContent = a; li.append(s, ' ' + b); return li; }));
  $('serves').textContent = T.serves(cups);
  $('ingredients').replaceChildren(...T.ingredients.map(([name, q, unit]) => {
    const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('b');
    s.textContent = name; b.textContent = `${q * cups} ${unit === 'pods' && cups === 1 ? 'pod' : unit}`; li.append(s, b); return li;
  }));
  $('steps').replaceChildren(...T.steps.map(s => { const li = document.createElement('li'); li.textContent = s; return li; }));
}
async function share() {
  const text = T.shareText(G.cups), url = location.protocol.startsWith('http') ? location.href.split(/[?#]/)[0] : '';
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text, url }); return; } }
  catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`.trim()); $('shareBtn').textContent = T.copied; setTimeout(words, 1500); } catch { $('rankLine').textContent = text; }
}

$('startBtn').onclick = () => start(!store.get('played', ''));
$('againBtn').onclick = () => start(false);
$('practiceBtn').onclick = () => { $('howto').close(); start(true); };
$('pauseBtn').onclick = pause; $('resumeBtn').onclick = resume;
$('quitBtn').onclick = $('homeBtn').onclick = () => { G = null; show('menu'); words(); };
$('shareBtn').onclick = share;
$('less').onclick = () => { cups = Math.max(1, cups - 1); words(); };
$('more').onclick = () => { cups = Math.min(12, cups + 1); words(); };
document.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => $(b.dataset.open).showModal(); });
document.querySelectorAll('.langBtn').forEach(b => { b.onclick = () => { lang = lang === 'en' ? 'hi' : 'en'; store.set('lang', lang); words(); }; });
document.querySelectorAll('.soundBtn').forEach(b => { b.onclick = () => { Sound.setMuted(!Sound.muted); store.set('muted', Sound.muted ? 1 : ''); words(); }; });

canvas.addEventListener('pointerdown', e => {
  if (e.button) return;
  e.preventDefault(); canvas.focus(); catchUp();
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  press((e.clientX - Art.view.ox) / Art.view.s);
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { catchUp(); release(); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.repeat) { if (e.code === 'Space' && mode === 'play') e.preventDefault(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); return; }
  if (mode !== 'play' || e.target.closest?.('button')) return;
  catchUp();
  if (e.code === 'Space') { e.preventDefault(); press(); }
  const n = /^(Digit|Numpad)([1-4])$/.exec(e.code); if (n) chooseJar(n[2] - 1);
});
addEventListener('keyup', e => { if (e.code === 'Space' && mode === 'play') { e.preventDefault(); catchUp(); release(); } });
addEventListener('blur', () => pause());
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', () => Art.resize(canvas));

Sound.muted = !!store.get('muted', '');
words(); Art.resize(canvas); requestAnimationFrame(frame);
document.fonts?.load('20px Yatra'); document.fonts?.load('700 20px Baloo');
document.fonts?.load('20px Yatra', 'चाय'); document.fonts?.load('700 20px Baloo', 'चाय');
