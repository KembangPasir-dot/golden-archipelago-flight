// Golden Archipelago — game logic: flight model, three mission kinds
// (food-aid drops, rescues, base strikes), dynamic weather with tornado
// and turbulence, SAM evasion, landing grades, career + feats.
import { AIRCRAFT, SORTIES, WEATHERS } from './data.js';
import { buildWorld, islandAt, groundHeight } from './world.js';
import { drawScene, angDiff } from './render.js';
import { drawTitle, drawPlanes, drawGarage, drawHelp, drawEnd } from './screens.js';
import { initAudio, setEngine, toggleMute, sfx } from './audio.js';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const world = buildWorld(Number(params.get('seed') || 7));

const career = loadCareer();
function loadCareer() {
  const base = { score: 0, sorties: 0, crates: 0, rescues: 0, targets: 0, bestGrade: '—',
                 done: {}, feats: {}, rank: 'Cadet', planesFlown: {} };
  try { return { ...base, ...JSON.parse(localStorage.getItem('golden-archipelago-v1') || '{}') }; }
  catch (e) { return base; }
}
function saveCareer() {
  career.rank = career.score > 30000 ? 'Legend of the Isles' : career.score > 18000 ? 'Archipelago Hero'
    : career.score > 9000 ? 'Ace Pilot' : career.score > 3500 ? 'Captain' : career.score > 1000 ? 'Pilot' : 'Cadet';
  try { localStorage.setItem('golden-archipelago-v1', JSON.stringify(career)); } catch (e) { /* private mode */ }
}
function feat(i) { if (!career.feats[i]) { career.feats[i] = true; saveCareer(); } }

const ui = { screen: 'title', sortieIdx: 0, planeIdx: 3, refits: [10], time: 0, career, end: null };
let buttons = [];
const keys = {};
let mouse = { down: false, x: 0, y: 0, dx: 0, dy: 0 };

let st = null;
function freshState() {
  return {
    world, time: 0, camMode: 'chase', weather: 'golden', weatherDef: WEATHERS.golden,
    plane: { x: 0, y: -1600, z: 240, heading: 0, pitch: 0, roll: 0, speed: 52, throttle: 0.62, gear: false, flaps: 0, vz: 0 },
    aircraft: AIRCRAFT[ui.planeIdx], hull: 100, hullMax: 100, score: 0,
    cratesLeft: 8, missilesLeft: 8, crates: [], missiles: [], enemyMissiles: [],
    explosions: [], particles: [], objective: null, sortieName: '', stageLabel: '', progressLabel: '',
    rings: [], ringIdx: 0,
    tornado: { x: 2600, y: -2600, active: false, vx: 4, vy: 3 },
    tornadoNear: false, turbulence: 0, stall: false, samInbound: false,
    message: '', messageUntil: 0, dropPredictor: null, paused: false,
  };
}
st = freshState();

let mission = null; // {sortieIdx|null, stages, stageIdx, need, got, targets:[], sites:[], villages:[], home, free, startScore, damageTaken}
function refit(i) { return ui.refits.includes(i); }

function startFlight(sortieIdx) {
  const ac = AIRCRAFT[ui.planeIdx];
  st = freshState();
  st.aircraft = ac;
  st.hullMax = ac.hull + (refit(0) ? 25 : 0);
  st.hull = st.hullMax;
  st.cratesLeft = ac.cargo + (refit(2) ? 4 : 0);
  st.missilesLeft = ac.missiles + (refit(3) ? 4 : 0);
  career.planesFlown[ac.id] = true;
  if (Object.keys(career.planesFlown).length >= 4) feat(16);
  const sortie = sortieIdx == null ? null : SORTIES[sortieIdx];
  const homeIdx = sortie ? world.islands.findIndex(i => i.name === sortie.island) : 0;
  const home = world.islands[Math.max(0, homeIdx)];
  st.weather = sortie ? sortie.weather : 'golden';
  st.weatherDef = WEATHERS[st.weather];
  // Start airborne south of home island, heading in over the coast.
  st.plane.x = home.x - 260; st.plane.y = home.y - home.r - 950;
  st.plane.z = 235; st.plane.heading = 0.12; st.plane.speed = ac.maxSpeed * 0.62;
  mission = {
    sortieIdx, free: !sortie, home, stageIdx: 0, got: 0, need: 0,
    stages: sortie ? sortie.stages : [{ kind: 'free', label: 'Free flight — explore the archipelago' }],
    villages: [], sites: [], targets: [], damageTaken: 0, weatherTimer: 50, samTimer: 3,
    landedAt: 0, pickupTimer: 0, finished: false,
  };
  st.sortieName = sortie ? `Sortie ${sortieIdx + 1}: ${sortie.name}` : 'Free Flight';
  if (st.weather === 'tornado') {
    st.tornado = { x: home.x + 650, y: home.y + 250, active: true, vx: -3.5, vy: 2.2 };
  }
  setupStage();
  st.hideHud = false;
  ui.screen = 'fly';
  feat(0);
  say(sortie ? 'Good hunting, pilot!' : 'Free flight — Esc for menu', 3.4);
}
function say(msg, secs = 3) { st.message = msg; st.messageUntil = st.time + secs; }

// Ring Course: a bonus slalom mode beside the campaign — twelve
// glowing target rings strung over the islands. The campaign's
// aid-drop / rescue / strike sorties stay the heart of the game;
// this is the pure-flying time trial.
function startRingCourse() {
  startFlight(null);
  mission.ringCourse = true;
  mission.ringTimer = 0;
  const home = mission.home;
  st.sortieName = 'Ring Course — 12 Gates';
  st.stageLabel = 'Thread every glowing ring in order';
  st.rings = [];
  let x = st.plane.x, y = st.plane.y, heading = st.plane.heading;
  for (let i = 0; i < 12; i++) {
    heading += [0, 0.42, -0.55, 0.3, -0.38, 0.62, -0.3, 0.45, -0.6, 0.35, -0.25, 0.15][i];
    const leg = 780 + (i % 3) * 160;
    x += Math.sin(heading) * leg;
    y += Math.cos(heading) * leg;
    st.rings.push({
      x, y, z: 215 + Math.sin(i * 1.7) * 85,
      r: 58 - Math.min(18, i * 1.6), done: false,
    });
  }
  st.ringIdx = 0;
  setObjective(st.rings[0], 'Ring 1 of 12');
  st.progressLabel = 'RING 1/12 · thread the gold ring';
  say('Ring Course — thread the gold ring!', 3.6);
}

function updateRings(dt) {
  if (!mission || !mission.ringCourse || mission.finished) return;
  mission.ringTimer += dt;
  const ring = st.rings[st.ringIdx];
  if (!ring) return;
  const p = st.plane;
  const d = Math.hypot(p.x - ring.x, p.y - ring.y, (p.z - ring.z) * 1.15);
  if (d < ring.r) {
    ring.done = true;
    st.ringIdx++;
    const centred = d < ring.r * 0.38;
    addScore(centred ? 220 : 140, centred ? 'Dead centre! ★' : 'Ring cleared!');
    sfx.good();
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      st.particles.push({
        x: ring.x + Math.cos(a) * ring.r * 0.7, y: ring.y, z: ring.z + Math.sin(a) * ring.r * 0.7,
        vx: Math.cos(a) * 26, vy: 6, vz: Math.sin(a) * 26, life: 0.9,
      });
    }
    if (st.ringIdx >= st.rings.length) {
      const secs = Math.round(mission.ringTimer);
      addScore(Math.max(0, 900 - secs * 3), `Course complete in ${secs}s!`);
      st.objective = null;
      st.progressLabel = `RING COURSE COMPLETE · ${secs}s`;
      mission.finished = true;
      career.score += st.score; saveCareer();
      ui.end = {
        win: true, grade: secs < 150 ? 'S' : secs < 210 ? 'A' : 'B',
        title: 'Ring Course — 12 Gates',
        lines: [`All 12 rings threaded in ${secs} seconds`,
                `Score ${st.score.toLocaleString()}`,
                'Campaign sorties await, pilot!'],
      };
      ui.screen = 'end';
      return;
    }
    setObjective(st.rings[st.ringIdx], `Ring ${st.ringIdx + 1} of 12`);
    st.progressLabel = `RING ${st.ringIdx + 1}/12 · ${Math.round(mission.ringTimer)}s`;
  }
}

function setupStage() {
  const stage = mission.stages[mission.stageIdx];
  mission.got = 0;
  mission.need = stage.n || 1;
  st.stageLabel = stage.label;
  const isl = mission.home.idx;
  if (stage.kind === 'drop') {
    mission.villages = world.villages.filter(v => v.island === isl).slice(0, Math.max(stage.n, 1));
    st.cratesLeft = Math.max(st.cratesLeft, stage.n + 2);
    setObjective(mission.villages[0], 'Aid village');
  } else if (stage.kind === 'rescue') {
    mission.sites = world.rescues.filter(r => r.island === isl).slice(0, stage.n);
    setObjective(mission.sites[0], 'Rescue site');
  } else if (stage.kind === 'strike') {
    const base = world.bases[isl];
    base.targets.forEach(t => { t.alive = true; t.hp = t.kind === 'sam' ? 2 : 1; });
    mission.targets = base.targets.slice(0, Math.max(stage.n, 3));
    mission.need = mission.targets.length;
    setObjective(mission.targets[0], 'Enemy base');
  } else if (stage.kind === 'land') {
    setObjective(mission.home.runway, 'Runway — ' + mission.home.name);
  } else {
    st.objective = null;
  }
  updateProgress();
}
function setObjective(pt, label) {
  st.objective = pt ? { x: pt.x, y: pt.y, label } : null;
}
function updateProgress() {
  const stage = mission.stages[mission.stageIdx];
  st.progressLabel = mission.free ? 'B drop · X missile · C camera · Esc menu'
    : `Stage ${mission.stageIdx + 1}/${mission.stages.length} · ${stage.kind.toUpperCase()} ${mission.got}/${mission.need} · Weather ${st.weatherDef.label}`;
}
function advanceStage() {
  mission.stageIdx++;
  if (mission.stageIdx >= mission.stages.length) { finishSortie(true); return; }
  sfx.good();
  say('Stage complete — next objective!', 3.2);
  setupStage();
}
function finishSortie(win, reason = '') {
  if (mission.finished) return;
  mission.finished = true;
  const sortie = mission.sortieIdx == null ? null : SORTIES[mission.sortieIdx];
  let bonus = 0;
  if (win && sortie) {
    bonus = sortie.reward + Math.round(st.hull * 2);
    if (mission.damageTaken === 0) { bonus += 250; feat(14); }
    career.done[mission.sortieIdx] = true;
    if (mission.sortieIdx >= 5) feat(17);
    if (mission.sortieIdx === 11) { feat(18); feat(19); }
    feat(15);
  }
  const total = st.score + bonus;
  career.score += total;
  career.sorties++;
  const grade = mission.landingGrade || null;
  if (grade && (career.bestGrade === '—' || grade < career.bestGrade)) career.bestGrade = grade;
  saveCareer();
  ui.end = {
    win, grade, title: sortie ? sortie.name : 'Free Flight',
    lines: win
      ? [`Mission score ${st.score.toLocaleString()}  +  reward & hull bonus ${bonus.toLocaleString()}`,
         `Total +${total.toLocaleString()} · Career ${career.score.toLocaleString()} · ${career.rank}`,
         mission.damageTaken === 0 ? 'Flawless — no damage taken! ★' : `Hull remaining ${Math.max(0, Math.round(st.hull))}%`]
      : [reason || 'Your aircraft is down.', `Score kept: ${st.score.toLocaleString()} · Career ${career.score.toLocaleString()}`],
  };
  ui.screen = 'end';
  if (win) sfx.win(); else sfx.boom();
  setEngine(0, 0, false);
}

// ---- actions -------------------------------------------------------------
function dropCrate() {
  if (st.cratesLeft <= 0) { say('No crates left!', 2); sfx.bad(); return; }
  st.cratesLeft--;
  const p = st.plane;
  st.crates.push({ x: p.x, y: p.y, z: p.z - 4, vx: Math.sin(p.heading) * p.speed * 0.92,
                   vy: Math.cos(p.heading) * p.speed * 0.92, vz: p.vz - 2 });
  sfx.drop();
}
function fireMissile() {
  if (st.missilesLeft <= 0) { say('No missiles left!', 2); sfx.bad(); return; }
  st.missilesLeft--;
  const p = st.plane;
  st.missiles.push({ x: p.x + Math.sin(p.heading) * 18, y: p.y + Math.cos(p.heading) * 18, z: p.z - 3,
                     heading: p.heading, speed: p.speed + 55, vz: p.vz, life: 14, enemy: false });
  sfx.fire();
}
function explode(x, y, z, r = 46) {
  st.explosions.push({ x, y, z, r, life: 0.85 });
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, sp = 8 + Math.random() * 30;
    st.particles.push({ x, y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: Math.random() * 26,
                        life: 0.7 + Math.random() * 0.8, size: 4 + Math.random() * 6,
                        color: ['#ffd23f', '#ff8c42', '#e4572e', '#5a5a5a'][i % 4] });
  }
  sfx.boom();
}
function addScore(n, why) {
  st.score += Math.round(n * (refit(17) ? 1.1 : 1));
  if (why) say(why + `  +${Math.round(n)}`, 2.6);
}

// ---- per-frame update ----------------------------------------------------
function update(dt) {
  ui.time += dt;
  st.time += dt;
  const p = st.plane, ac = st.aircraft;
  // Clouds + boats always drift
  for (const c of world.clouds) { c.x += c.drift * dt; if (c.x > 3800) c.x = -3800; }
  for (const b of world.boats) {
    b.x += Math.sin(b.heading) * b.speed * dt; b.y += Math.cos(b.heading) * b.speed * dt;
    if (Math.abs(b.x) > 3400 || Math.abs(b.y) > 3400) b.heading += Math.PI;
  }
  if (ui.screen !== 'fly') { demoFlight(dt); updateFx(dt); return; }
  if (st.paused) return;

  // Weather evolves mid-mission
  mission.weatherTimer -= dt;
  if (mission.weatherTimer <= 0 && !mission.free) {
    mission.weatherTimer = 55 + Math.random() * 30;
    const seq = ['golden', 'breeze', 'overcast', 'rain', 'crosswind'];
    if (st.weather !== 'tornado' && Math.random() < 0.6) {
      st.weather = seq[Math.floor(Math.random() * seq.length)];
      st.weatherDef = WEATHERS[st.weather];
      say('Weather shifting: ' + st.weatherDef.label, 3.4);
      updateProgress();
    }
  }
  // Tornado wanders and drags the aircraft
  let tornadoPull = 0;
  if (st.tornado.active) {
    const t = st.tornado;
    t.x += t.vx * dt; t.y += t.vy * dt;
    if (Math.hypot(t.x - mission.home.x, t.y - mission.home.y) > 1500) { t.vx *= -1; t.vy *= -1; }
    const d = Math.hypot(p.x - t.x, p.y - t.y);
    st.tornadoNear = d < 620;
    if (d < 900) tornadoPull = Math.max(0, 1 - d / 900);
    if (d < 260) {
      p.heading += dt * 1.5 * (1 - d / 260);
      p.z += Math.sin(st.time * 7) * dt * 26;
      damage(dt * 7, 'Tornado debris!');
      feat(4);
    }
  } else st.tornadoNear = false;

  // Turbulence: weather + gusts + tornado + mountain lee
  const gust = 0.5 + 0.5 * Math.sin(st.time * 2.3) * Math.sin(st.time * 0.71 + 2);
  let turb = st.weatherDef.turb * (0.45 + gust) + tornadoPull * 0.85;
  const isl = islandAt(world, p.x, p.y);
  if (isl && p.z < isl.mountain.h + 130) turb += 0.22;
  if (refit(4)) turb *= 0.55;
  st.turbulence = Math.max(0, Math.min(1, turb));
  if (st.turbulence > 0.55) feat(3);
  if (st.weather === 'rain') feat(9);

  // Controls
  const boost = (keys.ShiftLeft || keys.ShiftRight) && refit(12) ? 1.35 : 1;
  if (keys.KeyW) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (keys.KeyS) p.throttle = Math.max(0, p.throttle - dt * 0.55);
  let pitchIn = (keys.ArrowUp ? -1 : 0) + (keys.ArrowDown ? 1 : 0);
  let rollIn = (keys.ArrowLeft ? -1 : 0) + (keys.ArrowRight ? 1 : 0);
  if (mouse.down && ui.screen === 'fly') { rollIn += mouse.dx * 0.004; pitchIn += mouse.dy * 0.004; }
  mouse.dx = 0; mouse.dy = 0;
  p.roll += ((Math.max(-1, Math.min(1, rollIn)) * 0.95) - p.roll) * Math.min(1, dt * 4.2);
  p.pitch += ((Math.max(-1, Math.min(1, pitchIn)) * 0.42) - p.pitch) * Math.min(1, dt * 3.4);
  // Turbulence throws the nose and wings around
  p.roll += Math.sin(st.time * 11.3) * st.turbulence * dt * 1.15;
  p.pitch += Math.sin(st.time * 9.1 + 1.7) * st.turbulence * dt * 0.5;
  const yaw = (keys.KeyA ? -1 : 0) + (keys.KeyD ? 1 : 0);
  const turnRate = ac.turn * (refit(13) ? 1.15 : 1);
  const airborne = p.z > groundHeight(world, p.x, p.y) + 3;
  if (airborne || p.speed > 24) p.heading += (Math.sin(p.roll) * 0.62 * turnRate + yaw * 0.22) * dt * Math.min(1, p.speed / 34);

  // Speed / climb / stall
  const maxSp = ac.maxSpeed * (refit(1) ? 1.08 : 1) * boost;
  const targetSpeed = p.throttle * maxSp - p.pitch * 34 - p.flaps * 5 - (p.gear ? 4 : 0);
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.55);
  const stallSpeed = (ac.jet ? 34 : 24) - p.flaps * 4 - (refit(5) ? 4 : 0);
  st.stall = airborne && p.speed < stallSpeed;
  const climb = ac.climb * (refit(6) ? 1.12 : 1);
  let vzTarget = p.pitch * climb * 2.6 * Math.min(1.25, p.speed / 46);
  if (st.stall) vzTarget = -13;
  p.vz += (vzTarget - p.vz) * Math.min(1, dt * 2.6);
  p.z += p.vz * dt;
  // Wind drift (crosswind crab is real)
  const windA = 1.1, windSp = st.weatherDef.wind;
  p.x += (Math.sin(p.heading) * p.speed + Math.sin(windA) * windSp) * dt;
  p.y += (Math.cos(p.heading) * p.speed + Math.cos(windA) * windSp) * dt;
  if (Math.abs(p.x) > 3900 || Math.abs(p.y) > 3900) { say('Turning back to the archipelago…', 2.4); p.heading += dt * 0.8; }
  p.z = Math.min(p.z, 950);

  handleGround(dt, airborne);
  updateStores(dt);
  updateSams(dt);
  updateMission(dt);
  updateRings(dt);
  updateFx(dt);
  // Drop predictor: simulate the crate arc
  st.dropPredictor = null;
  if (p.z > 24) {
    let cx = p.x, cy = p.y, cz = p.z - 4;
    let cvx = Math.sin(p.heading) * p.speed * 0.92, cvy = Math.cos(p.heading) * p.speed * 0.92, cvz = p.vz - 2;
    for (let i = 0; i < 90 && cz > 1; i++) {
      const step = 0.16;
      cvz = Math.max(cvz - 22 * step, -11);
      cvx *= 0.985; cvy *= 0.985;
      cx += cvx * step; cy += cvy * step; cz += cvz * step;
    }
    st.dropPredictor = { x: cx, y: cy };
  }
  setEngine(p.throttle, p.speed, true);
}

function damage(amount, why) {
  if (mission.finished) return;
  st.hull -= amount;
  mission.damageTaken += amount;
  if (why && amount > 2) say(why, 2.2);
  if (st.hull <= 0) { explode(st.plane.x, st.plane.y, Math.max(6, st.plane.z), 70); finishSortie(false, 'Your aircraft broke up. The archipelago mourns.'); }
}

function handleGround(dt, wasAirborne) {
  const p = st.plane;
  const gh = groundHeight(world, p.x, p.y);
  const onIsland = !!islandAt(world, p.x, p.y);
  const surfaceZ = onIsland ? Math.max(2, gh) : 1.2;
  if (p.z > surfaceZ + 1.5) { mission.wasAirborne = true; return; }
  // Touchdown moment
  if (mission.wasAirborne && p.speed > 12) {
    mission.wasAirborne = false;
    const rw = nearestRunway(p.x, p.y);
    const onRunway = rw && rw.dist < 60;
    const onWater = !onIsland;
    let grade = null, dmg = 0;
    const descent = -p.vz;
    if (onWater && !st.aircraft.seaplane) { dmg = 55; say('Ditched! This aircraft has no floats!', 3.4); }
    else if (!p.gear && onRunway) { dmg = 30; say('Belly landing — gear was up!', 3.4); }
    else if (descent > 11 || p.speed > 78) { dmg = 34; say('Heavy impact!', 3); }
    else if (descent > 7.5) { dmg = 14; say('Firm touchdown.', 2.6); }
    if (refit(7) && onWater) dmg *= 0.5;
    if (refit(16)) dmg *= 0.55;
    if (dmg > 0) damage(dmg);
    else {
      grade = descent < 2.2 && p.speed < 46 ? 'S' : descent < 3.6 ? 'A' : descent < 5.5 ? 'B' : 'C';
      mission.landingGrade = grade;
      addScore(grade === 'S' ? 300 : grade === 'A' ? 200 : 120,
               (onWater ? 'Water landing' : onRunway ? 'Runway landing' : 'Beach landing') + ` — grade ${grade}!`);
      if (grade === 'S') feat(7);
      if (onWater) feat(2);
      if (st.weather === 'crosswind') feat(8);
      sfx.good();
    }
    mission.touchdown = { onRunway, onWater, time: st.time };
  }
  p.z = surfaceZ + 1.2;
  if (p.vz < 0) p.vz = 0;
  // Rolling: drag, steering, take-off when fast + nose up
  if (p.speed > 0) p.speed = Math.max(0, p.speed - dt * (p.throttle > 0.75 ? 2.2 : 11));
  if (p.throttle > 0.72 && p.pitch > 0.14 && p.speed > 30) {
    p.z += dt * 9; p.vz = 6; mission.wasAirborne = true;
    say('Airborne again!', 1.8);
  }
}
function nearestRunway(x, y) {
  let best = null;
  for (const isl of world.islands) {
    const rw = isl.runway;
    const fx = Math.sin(rw.heading), fy = Math.cos(rw.heading);
    const along = (x - rw.x) * fx + (y - rw.y) * fy;
    const across = Math.abs((x - rw.x) * Math.cos(rw.heading) - (y - rw.y) * Math.sin(rw.heading));
    if (Math.abs(along) < rw.len / 2 + 30 && across < 90) {
      const dist = across;
      if (!best || dist < best.dist) best = { isl, rw, dist, along };
    }
  }
  return best;
}
const isLanded = () => st.plane.z <= groundHeight(world, st.plane.x, st.plane.y) + 4 && st.plane.speed < 13;

function updateStores(dt) {
  const p = st.plane;
  for (const c of st.crates) {
    c.vz = Math.max(c.vz - 22 * dt, -11);
    c.vx *= (1 - dt * 0.35); c.vy *= (1 - dt * 0.35);
    c.x += (c.vx + Math.sin(1.1) * st.weatherDef.wind * 0.5) * dt;
    c.y += (c.vy + Math.cos(1.1) * st.weatherDef.wind * 0.5) * dt;
    c.z += c.vz * dt;
    if (c.z <= Math.max(1.5, groundHeight(world, c.x, c.y))) {
      c.done = true;
      let hit = null;
      for (const v of world.villages) if (Math.hypot(c.x - v.x, c.y - v.y) < v.r) hit = v;
      if (hit) {
        career.crates++; feat(12); if (career.crates >= 25) feat(12);
        const perfect = Math.hypot(c.x - hit.x, c.y - hit.y) < 34;
        addScore(perfect ? 260 : 160, perfect ? 'PERFECT drop — village cheers!' : 'Aid delivered to ' + hit.name);
        if (perfect) feat(1);
        sfx.good();
        burst(c.x, c.y, 8, '#37e08b');
        const stage = mission.stages[mission.stageIdx];
        if (stage.kind === 'drop' && mission.villages.includes(hit)) {
          mission.got++;
          mission.villages = mission.villages.filter(v => v !== hit);
          if (mission.villages[0]) setObjective(mission.villages[0], 'Aid village');
          updateProgress();
          if (mission.got >= mission.need) advanceStage();
        }
      } else {
        say(islandAt(world, c.x, c.y) ? 'Crate missed the village…' : 'Crate splashed into the sea…', 2.6);
        sfx.bad(); burst(c.x, c.y, 4, '#cdeffd');
      }
      saveCareer();
    }
  }
  st.crates = st.crates.filter(c => !c.done);
  // Player missiles home to the nearest living target ahead
  for (const m of st.missiles) {
    m.life -= dt;
    let tgt = null, bestD = 1500;
    for (const base of world.bases) for (const t of base.targets) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - m.x, t.y - m.y);
      if (d < bestD) { bestD = d; tgt = t; }
    }
    if (tgt) {
      const want = Math.atan2(tgt.x - m.x, tgt.y - m.y);
      m.heading += Math.max(-1.7 * dt, Math.min(1.7 * dt, angDiff(want, m.heading)));
      m.vz += ((2 - m.z) * 0.06 - m.vz) * dt * 2.2;
    }
    m.speed = Math.min(m.speed + dt * 60, 190);
    m.x += Math.sin(m.heading) * m.speed * dt;
    m.y += Math.cos(m.heading) * m.speed * dt;
    m.z += m.vz * dt;
    if (m.z <= 2 || m.life <= 0) {
      m.done = true;
      explode(m.x, m.y, Math.max(4, m.z), 52);
      for (const base of world.bases) for (const t of base.targets) {
        if (t.alive && Math.hypot(t.x - m.x, t.y - m.y) < 74) {
          t.hp--;
          if (t.hp <= 0) {
            t.alive = false;
            career.targets++; if (career.targets >= 25) feat(13);
            addScore(t.kind === 'sam' ? 240 : 170, (t.kind === 'sam' ? 'SAM post destroyed!' : 'Target destroyed!'));
            feat(5); saveCareer();
            const stage = mission.stages[mission.stageIdx];
            if (stage.kind === 'strike' && mission.targets.includes(t)) {
              mission.got++;
              const next = mission.targets.find(q => q.alive);
              if (next) setObjective(next, 'Enemy base');
              updateProgress();
              if (mission.got >= mission.need) advanceStage();
            }
          } else say('Target hit — one more!', 2.2);
        }
      }
    }
  }
  st.missiles = st.missiles.filter(m => !m.done);
}
function burst(x, y, z, color) {
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * Math.PI * 2;
    st.particles.push({ x, y, z, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, vz: 9 + Math.random() * 12,
                        life: 0.8, size: 4, color });
  }
}

function updateSams(dt) {
  const p = st.plane;
  mission.samTimer -= dt;
  if (mission.samTimer <= 0) {
    mission.samTimer = 3.6 + Math.random() * 2;
    for (const base of world.bases) for (const t of base.targets) {
      if (t.alive && t.kind === 'sam' && Math.hypot(t.x - p.x, t.y - p.y) < 720 && p.z > 26 && p.z < 460) {
        st.enemyMissiles.push({ x: t.x, y: t.y, z: 8, heading: Math.atan2(p.x - t.x, p.y - t.y),
                                speed: 62, vz: 26, life: 9, enemy: true });
        say('SAM launch!', 2); sfx.alarm();
        break;
      }
    }
  }
  st.samInbound = st.enemyMissiles.length > 0;
  for (const m of st.enemyMissiles) {
    m.life -= dt;
    const want = Math.atan2(p.x - m.x, p.y - m.y);
    const turn = 0.92; // limited turn: a hard bank shakes it off
    m.heading += Math.max(-turn * dt, Math.min(turn * dt, angDiff(want, m.heading)));
    m.vz += ((p.z - m.z) * 0.12 - m.vz) * dt * 1.8;
    m.speed = Math.min(m.speed + dt * 42, 132);
    m.x += Math.sin(m.heading) * m.speed * dt;
    m.y += Math.cos(m.heading) * m.speed * dt;
    m.z += m.vz * dt;
    const d = Math.hypot(p.x - m.x, p.y - m.y, (p.z - m.z) * 0.8);
    if (d < 26) {
      m.done = true;
      explode(m.x, m.y, m.z, 40);
      damage(refit(9) ? 11 : 19, 'SAM hit!');
    } else if (m.life <= 0 || m.z < 1) {
      m.done = true;
      explode(m.x, m.y, Math.max(3, m.z), 30);
      addScore(90, 'SAM evaded!');
      feat(6);
    }
  }
  st.enemyMissiles = st.enemyMissiles.filter(m => !m.done);
  st.samInbound = st.enemyMissiles.length > 0;
}

function updateMission(dt) {
  if (mission.free || mission.finished) return;
  const stage = mission.stages[mission.stageIdx];
  const p = st.plane;
  if (stage.kind === 'rescue') {
    const site = mission.sites[mission.got];
    if (site && isLanded() && Math.hypot(p.x - site.x, p.y - site.y) < (refit(11) ? 210 : 145)) {
      mission.pickupTimer += dt;
      say('Loading survivors… hold still', 0.4);
      if (mission.pickupTimer > 1.4) {
        mission.pickupTimer = 0;
        mission.got++;
        career.rescues++;
        if (career.rescues >= 5) feat(10);
        if (career.rescues >= 15) feat(11);
        addScore(280, 'Survivors aboard! Take off when ready.');
        sfx.pickup(); saveCareer();
        const next = mission.sites[mission.got];
        if (next) setObjective(next, 'Rescue site');
        updateProgress();
        if (mission.got >= mission.need) advanceStage();
      }
    } else mission.pickupTimer = 0;
  }
  if (stage.kind === 'land') {
    const rw = nearestRunway(p.x, p.y);
    if (isLanded() && rw && rw.isl === mission.home) {
      mission.landedAt += dt;
      if (mission.landedAt > 1.1) { mission.got = 1; advanceStage(); }
    } else mission.landedAt = 0;
  }
  // Out of stores with objectives left = soft fail hint, never a hard lock:
  if (stage.kind === 'drop' && st.cratesLeft <= 0 && st.crates.length === 0 && mission.got < mission.need) {
    say('Out of crates — stage failed, moving on', 3);
    mission.got = mission.need; advanceStage();
  }
  if (stage.kind === 'strike' && st.missilesLeft <= 0 && st.missiles.length === 0 && mission.got < mission.need) {
    say('Out of missiles — stage failed, moving on', 3);
    mission.got = mission.need; advanceStage();
  }
}

function updateFx(dt) {
  for (const e of st.explosions) { e.life -= dt; e.r += dt * 55; }
  st.explosions = st.explosions.filter(e => e.life > 0);
  for (const pt of st.particles) {
    pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; pt.vz -= 18 * dt;
  }
  st.particles = st.particles.filter(pt => pt.life > 0);
}

function demoFlight(dt) {
  const p = st.plane;
  const a = st.time * 0.055 + 2.2;
  p.x = Math.cos(a) * 1500; p.y = Math.sin(a) * 1500;
  p.heading = Math.atan2(-Math.sin(a), Math.cos(a)) + Math.PI;
  p.heading = Math.atan2(Math.cos(a + Math.PI / 2) * -1, 0) * 0 + (a + Math.PI); // tangent, nose into the turn
  p.z = 250 + Math.sin(st.time * 0.4) * 26;
  p.roll = -0.34; p.pitch = 0.03; p.speed = 58; p.throttle = 0.66; p.gear = false; p.vz = 0;
  st.aircraft = AIRCRAFT[ui.planeIdx];
  st.weatherDef = WEATHERS.golden; st.turbulence = 0.04;
  st.hideHud = true;
  st.objective = null; st.sortieName = ''; st.stageLabel = ''; st.progressLabel = '';
  st.score = career.score; st.hull = st.hullMax = AIRCRAFT[ui.planeIdx].hull;
  st.cratesLeft = AIRCRAFT[ui.planeIdx].cargo; st.missilesLeft = AIRCRAFT[ui.planeIdx].missiles;
}

// ---- screenshot scenes ---------------------------------------------------
function setupShot(kind) {
  if (kind === 'title') { ui.screen = 'title'; st.time = 14; demoFlight(0); return; }
  if (kind === 'ring') {
    startRingCourse();
    const p = st.plane;
    const ring = st.rings[0];
    // Chase view, lined up on the gold ring with the next gates beyond.
    p.x = ring.x - Math.sin(0.12) * 430; p.y = ring.y - Math.cos(0.12) * 430;
    p.z = ring.z - 52; p.heading = 0.12; p.speed = 64; p.roll = -0.14; p.pitch = 0.04;
    st.camMode = 'chase';
    st.score = 1980;
    say('Ring 1 ahead — thread the gold ring!', 99);
    st.time = 20;
    return;
  }
  startFlight(kind === 'storm' ? 7 : kind === 'strike' ? 2 : 0);
  const p = st.plane;
  if (kind === 'play') {
    const v = world.villages[0];
    p.x = v.x - 460; p.y = v.y - 1320; p.z = 285; p.heading = 0.1; p.speed = 56; p.roll = -0.16; p.pitch = 0.05;
    st.objective = { x: v.x, y: v.y, label: 'Aid village' };
    st.crates.push({ x: p.x + 210, y: p.y + 430, z: 185, vx: 4, vy: 30, vz: -9 });
    st.score = 1240; say('Aid village ahead — B to drop!', 99);
  } else if (kind === 'storm') {
    const home = mission.home;
    p.x = home.x - 240; p.y = home.y - 1250; p.z = 260; p.heading = 0.08; p.speed = 60; p.roll = 0.22; p.pitch = -0.04;
    st.camMode = 'cockpit';
    st.tornado = { x: p.x + 190, y: p.y + 980, active: true, vx: 0, vy: 0 };
    st.weather = 'tornado'; st.weatherDef = WEATHERS.tornado;
    st.turbulence = 0.92; st.tornadoNear = true; st.score = 2680;
    st.objective = { x: home.x, y: home.y, label: 'Aid village' };
    say('Cockpit lamps RED — turbulence!', 99);
  } else if (kind === 'strike') {
    const base = world.bases[mission.home.idx];
    p.x = base.x - 390; p.y = base.y - 1080; p.z = 255; p.heading = -0.06; p.speed = 74; p.roll = 0.18; p.pitch = -0.1;
    st.objective = { x: base.x, y: base.y, label: 'Enemy base' };
    const t0 = base.targets[0];
    st.explosions.push({ x: t0.x, y: t0.y, z: 22, r: 74, life: 0.8 });
    st.missiles.push({ x: p.x + 30, y: p.y + 360, z: 150, heading: 0, speed: 150, vz: -14, life: 9, enemy: false });
    const sam = base.targets.find(t => t.kind === 'sam');
    if (sam) st.enemyMissiles.push({ x: sam.x + 160, y: sam.y - 260, z: 120, heading: Math.PI, speed: 110, vz: 8, life: 8, enemy: true });
    st.samInbound = true; st.score = 3410;
    say('Missile away — base ahead!', 99);
  }
  st.time = 20;
}
if (SHOT) setupShot(SHOT);

// ---- input ---------------------------------------------------------------
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (ui.screen === 'title') {
    if (e.code === 'ArrowDown') ui.sortieIdx = Math.min(SORTIES.length - 1, ui.sortieIdx + 1);
    if (e.code === 'ArrowUp') ui.sortieIdx = Math.max(0, ui.sortieIdx - 1);
    if (e.code === 'Enter') startFlight(ui.sortieIdx);
  } else if (ui.screen === 'fly') {
    if (e.code === 'KeyB' || e.code === 'Space') dropCrate();
    if (e.code === 'KeyX') fireMissile();
    if (e.code === 'KeyG') { st.plane.gear = !st.plane.gear; say('Gear ' + (st.plane.gear ? 'DOWN' : 'UP'), 1.6); sfx.click(); }
    if (e.code === 'KeyF') { st.plane.flaps = (st.plane.flaps + 1) % 3; say('Flaps ' + st.plane.flaps, 1.6); sfx.click(); }
    if (e.code === 'KeyC') { st.camMode = st.camMode === 'chase' ? 'cockpit' : 'chase'; sfx.click(); }
    if (e.code === 'KeyP') st.paused = !st.paused;
    if (e.code === 'KeyM') say(toggleMute() ? 'Muted' : 'Sound on', 1.6);
    if (e.code === 'Escape') { ui.screen = 'title'; setEngine(0, 0, false); }
  } else if (e.code === 'Escape' || e.code === 'Enter') {
    if (ui.screen === 'end' && e.code === 'Enter') startFlight(ui.sortieIdx);
    else ui.screen = 'title';
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
cv.addEventListener('mousedown', (e) => {
  initAudio();
  const pos = canvasPos(e);
  mouse = { down: true, x: pos.x, y: pos.y, dx: 0, dy: 0, screen: ui.screen };
  if (ui.screen !== 'fly') {
    const hit = [...buttons].reverse().find(b => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
    if (hit) handleAction(hit.action);
  }
});
cv.addEventListener('mousemove', (e) => {
  const pos = canvasPos(e);
  if (mouse.down) { mouse.dx += pos.x - mouse.x; mouse.dy += pos.y - mouse.y; }
  mouse.x = pos.x; mouse.y = pos.y;
});
addEventListener('mouseup', (e) => {
  if (mouse.down && mouse.screen === 'fly' && ui.screen === 'fly' && Math.abs(mouse.dx) < 4 && Math.abs(mouse.dy) < 4) fireMissile();
  mouse.down = false;
});
function handleAction(action) {
  sfx.click();
  if (action.startsWith('sortie:')) { ui.sortieIdx = Number(action.slice(7)); return; }
  if (action.startsWith('plane:')) { ui.planeIdx = Number(action.slice(6)); ui.screen = 'title'; return; }
  if (action.startsWith('refit:')) {
    const i = Number(action.slice(6));
    if (ui.refits.includes(i)) ui.refits = ui.refits.filter(r => r !== i);
    else if (ui.refits.length < 4) ui.refits.push(i);
    else say('Max 4 refits fitted', 2);
    return;
  }
  if (action === 'fly') startFlight(ui.sortieIdx);
  else if (action === 'ring') startRingCourse();
  else if (action === 'free') startFlight(null);
  else if (action === 'planes') ui.screen = 'planes';
  else if (action === 'garage') ui.screen = 'garage';
  else if (action === 'help') ui.screen = 'help';
  else if (action === 'again') startFlight(mission && mission.free ? null : ui.sortieIdx);
  else if (action === 'back') ui.screen = 'title';
}

// ---- main loop -----------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) update(dt);
  else { ui.time += dt; st.time += dt; if (ui.screen !== 'fly') demoFlight(0); }
  buttons = [];
  drawScene(ctx, W, H, st);
  if (ui.screen === 'title') drawTitle(ctx, W, H, ui, buttons);
  else if (ui.screen === 'planes') drawPlanes(ctx, W, H, ui, buttons);
  else if (ui.screen === 'garage') drawGarage(ctx, W, H, ui, buttons);
  else if (ui.screen === 'help') drawHelp(ctx, W, H, ui, buttons);
  else if (ui.screen === 'end') drawEnd(ctx, W, H, ui, buttons);
  else if (st.paused) {
    ctx.fillStyle = 'rgba(10,14,28,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 54px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '18px system-ui'; ctx.fillText('P to resume · Esc for menu', W / 2, H / 2 + 42);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
