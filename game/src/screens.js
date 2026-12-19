// Menu screens drawn over the live golden-hour scene.
import { AIRCRAFT, SORTIES, REFITS, FEATS, WEATHERS } from './data.js';
import { drawAircraft } from './render.js';

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.save(); ctx.fillStyle = `rgba(10,16,34,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,120,0.65)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
}
function button(ctx, buttons, x, y, w, h, label, action, hot = false) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (hot) { g.addColorStop(0, '#ffb26b'); g.addColorStop(1, '#e4572e'); }
  else { g.addColorStop(0, 'rgba(38,52,82,0.95)'); g.addColorStop(1, 'rgba(18,28,52,0.95)'); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = hot ? '#ffe3ae' : 'rgba(255,210,120,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 17px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
  buttons.push({ x, y, w, h, action });
}
const KIND_ICON = { drop: '🎁 DROP', rescue: '🛟 RESCUE', strike: '💥 STRIKE', land: '🛬 LAND' };

export function drawTitle(ctx, W, H, ui, buttons) {
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(16,8,40,0.66)'); grad.addColorStop(0.55, 'rgba(16,8,40,0.18)');
  grad.addColorStop(1, 'rgba(16,8,40,0.55)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 21px system-ui';
  ctx.fillText('✈  HD GOLDEN-HOUR FLIGHT SIMULATOR', 44, 64);
  ctx.font = '900 74px system-ui';
  ctx.fillStyle = 'rgba(90,30,0,0.55)'; ctx.fillText('GOLDEN', 48, 140);
  ctx.fillStyle = '#ffffff'; ctx.fillText('GOLDEN', 44, 136);
  ctx.fillStyle = 'rgba(90,30,0,0.55)'; ctx.fillText('ARCHIPELAGO', 48, 212);
  const tg = ctx.createLinearGradient(44, 150, 44, 212);
  tg.addColorStop(0, '#ffe9a3'); tg.addColorStop(1, '#ff9f1c');
  ctx.fillStyle = tg; ctx.fillText('ARCHIPELAGO', 44, 208);
  ctx.fillStyle = '#eaf2fb'; ctx.font = 'bold 22px system-ui';
  ctx.fillText('12 Sorties · 18 Stages · 4 Aircraft · 18 Refits · 20 Feats', 46, 250);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 18px system-ui';
  ctx.fillText('+ 12-Gate Ring Course time trial', 46, 276);
  ctx.font = '17px system-ui'; ctx.fillStyle = '#cfe2f5';
  ctx.fillText('Drop food aid, rescue stranded crews, break enemy bases —', 46, 302);
  ctx.fillText('through crosswinds, monsoon rain and tornadoes.', 46, 324);
  // Career strip
  panel(ctx, 44, 330, 470, 86);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 16px system-ui';
  ctx.fillText(`PILOT CAREER — ${ui.career.rank}`, 64, 358);
  ctx.fillStyle = '#eaf2fb'; ctx.font = '15px system-ui';
  ctx.fillText(`Score ${ui.career.score.toLocaleString()} · Sorties flown ${ui.career.sorties} · Best grade ${ui.career.bestGrade}`, 64, 384);
  ctx.fillText(`Crates delivered ${ui.career.crates} · Rescues ${ui.career.rescues} · Targets destroyed ${ui.career.targets}`, 64, 406);
  // Selected aircraft card
  const ac = AIRCRAFT[ui.planeIdx];
  panel(ctx, 44, 434, 470, 118);
  drawAircraft(ctx, 158, 472, 0.5, { roll: 0, throttle: 0.6, gear: true }, ac, ui.time);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px system-ui';
  ctx.fillText(ac.name, 268, 472);
  ctx.fillStyle = '#7ee8fa'; ctx.font = '14px system-ui'; ctx.fillText(ac.role, 268, 494);
  ctx.fillStyle = '#cfe2f5'; ctx.font = '13.5px system-ui';
  ctx.fillText(`Speed ${Math.round(ac.maxSpeed * 1.94)} kt · Cargo ${ac.cargo} · Missiles ${ac.missiles} · Hull ${ac.hull}`, 268, 518);
  ctx.fillText(ac.seaplane ? '✓ Water landings' : 'Runway only — no floats', 268, 540);
  // Campaign list
  panel(ctx, W - 486, 36, 450, 566);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 20px system-ui';
  ctx.fillText('CAMPAIGN — 12 SORTIES', W - 458, 70);
  SORTIES.forEach((s, i) => {
    const y = 84 + i * 41;
    const sel = i === ui.sortieIdx;
    if (sel) { ctx.fillStyle = 'rgba(255,159,28,0.32)'; ctx.beginPath(); ctx.roundRect(W - 470, y, 418, 38, 9); ctx.fill();
               ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = ui.career.done[i] ? '#2eff7a' : '#93a7bd'; ctx.font = 'bold 15px system-ui';
    ctx.fillText(ui.career.done[i] ? '✓' : String(i + 1).padStart(2, '0'), W - 456, y + 25);
    ctx.fillStyle = sel ? '#ffffff' : '#dbe7f5'; ctx.font = (sel ? 'bold ' : '') + '15.5px system-ui';
    ctx.fillText(s.name, W - 420, y + 25);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd23f'; ctx.font = '13px system-ui';
    ctx.fillText('$' + s.reward, W - 66, y + 25); ctx.textAlign = 'left';
    buttons.push({ x: W - 470, y, w: 418, h: 38, action: 'sortie:' + i });
  });
  const s = SORTIES[ui.sortieIdx];
  ctx.fillStyle = '#7ee8fa'; ctx.font = 'bold 14.5px system-ui';
  ctx.fillText(`${s.island} · Weather: ${WEATHERS[s.weather].label} · ${s.stages.length} stages`, W - 458, 592);
  // Bottom buttons
  button(ctx, buttons, 44, H - 92, 230, 58, '▶  FLY SORTIE', 'fly', true);
  button(ctx, buttons, 288, H - 92, 205, 58, '◎ RING COURSE', 'ring');
  button(ctx, buttons, 507, H - 92, 185, 58, 'FREE FLIGHT', 'free');
  button(ctx, buttons, 706, H - 92, 165, 58, 'AIRCRAFT', 'planes');
  button(ctx, buttons, 885, H - 92, 215, 58, 'REFITS & FEATS', 'garage');
  button(ctx, buttons, 1114, H - 92, 122, 58, 'HELP', 'help');
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '13px system-ui';
  ctx.fillText('Enter = fly · ↑↓ choose sortie · C = cockpit/chase in flight', 46, H - 14);
}

export function drawPlanes(ctx, W, H, ui, buttons) {
  ctx.fillStyle = 'rgba(12,8,34,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = '900 42px system-ui';
  ctx.fillText('CHOOSE YOUR AIRCRAFT', W / 2, 72);
  AIRCRAFT.forEach((ac, i) => {
    const x = 36 + i * 308, y = 110, w = 288, h = 470;
    panel(ctx, x, y, w, h, i === ui.planeIdx ? 0.92 : 0.78);
    if (i === ui.planeIdx) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.stroke(); }
    // sky card backdrop
    const g = ctx.createLinearGradient(x, y + 16, x, y + 210);
    g.addColorStop(0, '#7fb2e0'); g.addColorStop(0.7, '#ffd98a'); g.addColorStop(1, '#2e8fb5');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x + 14, y + 14, w - 28, 196, 12); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w - 58, y + 66, 24, 0, Math.PI * 2); ctx.fillStyle = '#fff3c4'; ctx.fill();
    drawAircraft(ctx, x + w / 2, y + 108, 0.66, { roll: Math.sin(ui.time + i) * 0.08, throttle: 0.7, gear: true }, ac, ui.time);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 23px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(ac.name, x + w / 2, y + 248);
    ctx.fillStyle = '#7ee8fa'; ctx.font = '13.5px system-ui'; ctx.fillText(ac.role, x + w / 2, y + 272);
    const stats = [['SPEED', ac.maxSpeed / 120], ['CLIMB', ac.climb / 17], ['TURN', ac.turn / 1.45],
                   ['HULL', ac.hull / 150], ['CARGO', ac.cargo / 12], ['MISSILES', ac.missiles / 12]];
    stats.forEach(([lab, frac], k) => {
      const sy = y + 298 + k * 24;
      ctx.textAlign = 'left'; ctx.fillStyle = '#93a7bd'; ctx.font = 'bold 11.5px system-ui';
      ctx.fillText(lab, x + 24, sy + 4);
      ctx.fillStyle = '#26303f'; ctx.fillRect(x + 104, sy - 6, 158, 10);
      ctx.fillStyle = ac.color; ctx.fillRect(x + 104, sy - 6, 158 * Math.min(1, frac), 10);
    });
    ctx.textAlign = 'center'; ctx.fillStyle = '#cfe2f5'; ctx.font = '13px system-ui';
    wrap(ctx, ac.desc, x + w / 2, y + 452, w - 36, 17);
    buttons.push({ x, y, w, h, action: 'plane:' + i });
  });
  button(ctx, buttons, W / 2 - 130, H - 84, 260, 56, '← BACK', 'back', true);
}

function wrap(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const wd of words) {
    if (ctx.measureText(line + wd).width > maxW) { ctx.fillText(line.trim(), cx, yy); yy += lh; line = ''; }
    line += wd + ' ';
  }
  ctx.fillText(line.trim(), cx, yy);
}

export function drawGarage(ctx, W, H, ui, buttons) {
  ctx.fillStyle = 'rgba(12,8,34,0.78)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = '900 40px system-ui';
  ctx.fillText('REFITS & PILOT FEATS', W / 2, 64);
  panel(ctx, 40, 92, 590, 520);
  ctx.textAlign = 'left'; ctx.fillStyle = '#7ee8fa'; ctx.font = 'bold 19px system-ui';
  ctx.fillText('18 REFITS — click to fit / remove (max 4 fitted)', 64, 128);
  REFITS.forEach(([name, desc], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 60 + col * 288, y = 146 + row * 50;
    const fitted = ui.refits.includes(i);
    ctx.fillStyle = fitted ? 'rgba(255,159,28,0.4)' : 'rgba(38,52,82,0.7)';
    ctx.beginPath(); ctx.roundRect(x, y, 272, 42, 9); ctx.fill();
    if (fitted) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px system-ui';
    ctx.fillText((fitted ? '✓ ' : '') + name, x + 12, y + 19);
    ctx.fillStyle = '#a9c2dc'; ctx.font = '12px system-ui'; ctx.fillText(desc, x + 12, y + 35);
    buttons.push({ x, y, w: 272, h: 42, action: 'refit:' + i });
  });
  panel(ctx, 656, 92, 584, 520);
  ctx.fillStyle = '#7ee8fa'; ctx.font = 'bold 19px system-ui';
  ctx.fillText('20 PILOT FEATS', 680, 128);
  FEATS.forEach((name, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 676 + col * 282, y = 146 + row * 45;
    const got = ui.career.feats[i];
    ctx.fillStyle = got ? 'rgba(46,255,122,0.18)' : 'rgba(38,52,82,0.55)';
    ctx.beginPath(); ctx.roundRect(x, y, 266, 37, 9); ctx.fill();
    ctx.fillStyle = got ? '#2eff7a' : '#5f748e'; ctx.font = 'bold 15px system-ui';
    ctx.fillText(got ? '★' : '☆', x + 10, y + 24);
    ctx.fillStyle = got ? '#ffffff' : '#93a7bd'; ctx.font = '13.5px system-ui';
    ctx.fillText(name, x + 34, y + 24);
  });
  button(ctx, buttons, W / 2 - 130, H - 76, 260, 54, '← BACK', 'back', true);
}

export function drawHelp(ctx, W, H, ui, buttons) {
  ctx.fillStyle = 'rgba(12,8,34,0.8)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 430, 56, 860, 560);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd23f'; ctx.font = '900 38px system-ui';
  ctx.fillText('HOW TO FLY', W / 2, 116);
  const rows = [
    ['W / S or Shift / Ctrl', 'Throttle up / down'],
    ['↑ ↓  (or mouse drag)', 'Pitch — climb and descend'],
    ['← →', 'Bank and turn (A / D = rudder yaw)'],
    ['B or Space', 'Drop food-aid crate (aim with the green predictor)'],
    ['X or mouse click', 'Fire missile at the enemy base ahead'],
    ['G / F', 'Landing gear / flaps (flaps = slower, safer landing)'],
    ['C', 'Cockpit ⇄ chase camera — watch the red TURB lamp!'],
    ['P / M / Esc', 'Pause / mute / back to menu'],
    ['', ''],
    ['🎁 DROP', 'Fly low over the green village ring, drop crates inside it.'],
    ['🛟 RESCUE', 'Land on water or ground beside the flare, stop, then take off.'],
    ['💥 STRIKE', 'Missiles home to red-ringed targets. SAMs shoot back — bank hard!'],
    ['🛬 LAND', 'Gear down, flaps out, gentle descent on the runway for an S grade.'],
    ['🌪 TORNADO', 'Never fly through it: it will drag and shake you apart.'],
  ];
  ctx.font = '16.5px system-ui';
  rows.forEach(([k, v], i) => {
    const y = 158 + i * 32;
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 16px system-ui';
    ctx.fillText(k, W / 2 - 24, y);
    ctx.textAlign = 'left'; ctx.fillStyle = '#eaf2fb'; ctx.font = '16px system-ui';
    ctx.fillText(v, W / 2 + 6, y);
  });
  button(ctx, buttons, W / 2 - 130, H - 84, 260, 56, '← BACK', 'back', true);
}

export function drawEnd(ctx, W, H, ui, buttons) {
  ctx.fillStyle = 'rgba(12,8,34,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 340, 110, 680, 430, 0.9);
  ctx.textAlign = 'center';
  ctx.fillStyle = ui.end.win ? '#2eff7a' : '#ff5a3c'; ctx.font = '900 46px system-ui';
  ctx.fillText(ui.end.win ? 'SORTIE COMPLETE!' : 'SORTIE FAILED', W / 2, 182);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px system-ui';
  ctx.fillText(ui.end.title, W / 2, 220);
  if (ui.end.grade) {
    ctx.beginPath(); ctx.arc(W / 2, 312, 56, 0, Math.PI * 2);
    ctx.fillStyle = ui.end.grade === 'S' ? '#ffd23f' : '#2a9d8f'; ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#3a2400'; ctx.font = '900 62px system-ui';
    ctx.fillText(ui.end.grade, W / 2, 334);
    ctx.fillStyle = '#93a7bd'; ctx.font = '14px system-ui';
    ctx.fillText('LANDING GRADE', W / 2, 392);
  }
  ctx.fillStyle = '#eaf2fb'; ctx.font = '17px system-ui';
  ui.end.lines.forEach((ln, i) => ctx.fillText(ln, W / 2, 428 + i * 27));
  button(ctx, buttons, W / 2 - 300, H - 128, 280, 58, '↻ FLY AGAIN', 'again', true);
  button(ctx, buttons, W / 2 + 20, H - 128, 280, 58, 'MENU', 'back');
}
export { KIND_ICON };
