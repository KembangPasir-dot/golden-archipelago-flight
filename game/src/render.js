// Golden-hour renderer: perspective-projected archipelago on a 2D canvas.
// Sky, sun, clouds, sea sparkle, islands, towns, mountains, runways,
// enemy bases, tornado, rain, the aircraft (chase + cockpit), full HUD.
import { islandAt } from './world.js';

const TAU = Math.PI * 2;
export function angDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
export function compass(heading) {
  const deg = ((heading * 180 / Math.PI) % 360 + 360) % 360;
  return { deg, label: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8] };
}

function makeProjector(W, H, plane, camMode) {
  const f = { x: Math.sin(plane.heading), y: Math.cos(plane.heading) };
  const r = { x: Math.cos(plane.heading), y: -Math.sin(plane.heading) };
  const camBack = camMode === 'cockpit' ? 0 : 46;
  const camZ = plane.z + (camMode === 'cockpit' ? 4 : 13);
  const focal = H * 1.05;
  const horizon = H * (camMode === 'cockpit' ? 0.46 : 0.40) + plane.pitch * H * 0.55;
  return function project(x, y, z = 0) {
    const dx = x - plane.x, dy = y - plane.y;
    const ahead = dx * f.x + dy * f.y + camBack;
    const side = dx * r.x + dy * r.y;
    if (ahead < 6) return null;
    const s = focal / ahead;
    return { x: W / 2 + side * s, y: horizon + (camZ - z) * s, s, ahead, side };
  };
}

function poly(ctx, pts, fill) {
  if (pts.length < 3) return;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function drawSky(ctx, W, H, st) {
  const dark = st.weatherDef.dark;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (dark > 0.35) { g.addColorStop(0, '#2e3a5c'); g.addColorStop(0.45, '#7a5a7e'); g.addColorStop(0.62, '#e08a5a'); }
  else { g.addColorStop(0, '#2b5ea7'); g.addColorStop(0.32, '#7fb2e0'); g.addColorStop(0.52, '#ffd98a'); g.addColorStop(0.62, '#ffb26b'); }
  g.addColorStop(0.63, '#ff9e5e'); g.addColorStop(1, '#1d6f8e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun low over the sea, azimuth fixed in the world so turning moves it.
  const rel = angDiff(-0.52, st.plane.heading);
  if (Math.abs(rel) < 1.5) {
    const sx = W / 2 + Math.tan(rel) * W * 0.62;
    const sy = H * 0.40 + st.plane.pitch * H * 0.55 - H * 0.10;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.42);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)'); glow.addColorStop(0.18, 'rgba(255,190,90,0.55)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(sx, sy, H * 0.052, 0, TAU); ctx.fillStyle = '#fff3c4'; ctx.fill();
    // Sun glitter path on the water
    ctx.save(); ctx.globalAlpha = 0.5;
    for (let i = 0; i < 46; i++) {
      const yy = H * 0.47 + (i / 46) * H * 0.5;
      const wdt = 14 + i * 3.4, off = Math.sin(i * 12.9 + st.time * 2.2) * (8 + i * 0.7);
      ctx.fillStyle = i % 2 ? '#ffd98a' : '#ffb26b';
      ctx.fillRect(sx - wdt / 2 + off, yy, wdt, 2.6);
    }
    ctx.restore();
  }
  // Sea base below horizon
  const horizon = H * 0.40 + st.plane.pitch * H * 0.55;
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, dark > 0.3 ? '#31597a' : '#2e8fb5');
  sea.addColorStop(0.4, dark > 0.3 ? '#1f4460' : '#17779e');
  sea.addColorStop(1, '#0d4f73');
  ctx.fillStyle = sea; ctx.fillRect(0, Math.max(0, horizon), W, H);
}

function drawSeaSparkle(ctx, W, H, st, project) {
  ctx.save();
  for (let i = 0; i < 240; i++) {
    const gx = Math.floor(st.plane.x / 160) * 160 + ((i * 733) % 3200) - 1600;
    const gy = Math.floor(st.plane.y / 160) * 160 + ((i * 389) % 3200) - 1600;
    const p = project(gx, gy, 0);
    if (!p || p.x < -40 || p.x > W + 40 || p.y < 0 || p.y > H) continue;
    const wdt = Math.max(2, 26 * p.s);
    ctx.globalAlpha = 0.16 + 0.2 * Math.abs(Math.sin(st.time * 1.7 + i));
    ctx.fillStyle = '#cdeffd';
    ctx.fillRect(p.x - wdt / 2, p.y, wdt, Math.max(1, 1.6 * p.s));
  }
  ctx.restore();
}

function drawIsland(ctx, W, H, st, project, isl) {
  const dist = Math.hypot(isl.x - st.plane.x, isl.y - st.plane.y);
  if (dist > 5200) return;
  const sand = [], green = [], deep = [];
  for (const pt of isl.pts) {
    const p = project(pt.x, pt.y, 0); if (p) sand.push(p);
    const gx = isl.x + (pt.x - isl.x) * 0.86, gy = isl.y + (pt.y - isl.y) * 0.86;
    const q = project(gx, gy, 4); if (q) green.push(q);
    const dx2 = isl.x + (pt.x - isl.x) * 0.6, dy2 = isl.y + (pt.y - isl.y) * 0.6;
    const d2 = project(dx2, dy2, 9); if (d2) deep.push(d2);
  }
  poly(ctx, sand, '#f6d68a');
  poly(ctx, green, '#4fae5c');
  poly(ctx, deep, '#2f8f4e');
  // Mountain cone with lit and shaded faces + pale summit
  const m = isl.mountain;
  if (m.h > 40) {
    const apex = project(m.x, m.y, m.h);
    if (apex) {
      for (let i = 0; i < 10; i++) {
        const a1 = (i / 10) * TAU, a2 = ((i + 1) / 10) * TAU;
        const b1 = project(m.x + Math.cos(a1) * m.r, m.y + Math.sin(a1) * m.r, 0);
        const b2 = project(m.x + Math.cos(a2) * m.r, m.y + Math.sin(a2) * m.r, 0);
        if (!b1 || !b2) continue;
        const lit = 0.5 + 0.5 * Math.cos(a1 - 2.55);
        poly(ctx, [apex, b1, b2], `rgb(${90 + lit * 90},${105 + lit * 70},${80 + lit * 40})`);
      }
      const cap = project(m.x, m.y, m.h * 0.82);
      if (cap) { ctx.beginPath(); ctx.ellipse(cap.x, cap.y, Math.max(2, m.r * 0.16 * cap.s), Math.max(1.5, m.r * 0.05 * cap.s), 0, 0, TAU); ctx.fillStyle = 'rgba(255,244,220,0.9)'; ctx.fill(); }
    }
  }
  if (dist > 3400) return;
  // Runway with threshold stripes, centreline and edge lights
  const rw = isl.runway;
  const fx = Math.sin(rw.heading), fy = Math.cos(rw.heading);
  const rx = Math.cos(rw.heading), ry = -Math.sin(rw.heading);
  const corner = (a, b) => project(rw.x + fx * a + rx * b, rw.y + fy * a + ry * b, 1.5);
  const c = [corner(-rw.len / 2, -rw.wid / 2), corner(rw.len / 2, -rw.wid / 2), corner(rw.len / 2, rw.wid / 2), corner(-rw.len / 2, rw.wid / 2)];
  if (c.every(Boolean)) {
    poly(ctx, c, '#3d4451');
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = Math.max(1, 2.2 * c[1].s);
    ctx.beginPath();
    for (let i = -4; i <= 4; i++) {
      const p1 = corner(i * rw.len / 10, 0), p2 = corner(i * rw.len / 10 + rw.len / 18, 0);
      if (p1 && p2) { ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); }
    }
    ctx.stroke();
    ctx.fillStyle = '#ffe66d';
    for (let i = -5; i <= 5; i++) for (const side of [-1, 1]) {
      const p = corner(i * rw.len / 11, side * rw.wid * 0.62);
      if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, 2.4 * p.s), 0, TAU); ctx.fill(); }
    }
  }
  // Coastal town: sunlit houses with roofs and lit windows
  const houses = [...isl.town].sort((a, b) => Math.hypot(b.x - st.plane.x, b.y - st.plane.y) - Math.hypot(a.x - st.plane.x, a.y - st.plane.y));
  for (const hse of houses) {
    const base = project(hse.x, hse.y, 2);
    if (!base || base.x < -60 || base.x > W + 60) continue;
    const wdt = Math.max(2, hse.w * base.s), hgt = Math.max(2, hse.h * base.s);
    ctx.fillStyle = 'rgba(60,30,20,0.25)'; ctx.fillRect(base.x - wdt / 2 + 3, base.y - 2, wdt, 3);
    ctx.fillStyle = hse.c; ctx.fillRect(base.x - wdt / 2, base.y - hgt, wdt, hgt);
    ctx.fillStyle = '#b5522f';
    ctx.beginPath(); ctx.moveTo(base.x - wdt * 0.62, base.y - hgt); ctx.lineTo(base.x, base.y - hgt - wdt * 0.34);
    ctx.lineTo(base.x + wdt * 0.62, base.y - hgt); ctx.closePath(); ctx.fill();
    if (wdt > 9) {
      ctx.fillStyle = '#ffe9a3';
      for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++)
        if ((wx + wy + Math.floor(hse.x)) % 2 === 0)
          ctx.fillRect(base.x - wdt / 2 + 3 + wx * wdt / 3, base.y - hgt + 4 + wy * hgt / 3.4, Math.max(1.5, wdt / 7), Math.max(1.5, hgt / 8));
    }
  }
  // Palm / pine canopy dots
  for (const t of isl.trees) {
    const p = project(t.x, t.y, 8);
    if (!p || p.x < -30 || p.x > W + 30) continue;
    const rad = Math.max(1.4, t.s * p.s);
    ctx.fillStyle = '#6d4c2f'; ctx.fillRect(p.x - 1, p.y, 2, rad * 0.9);
    ctx.beginPath(); ctx.arc(p.x, p.y - rad * 0.4, rad, 0, TAU);
    ctx.fillStyle = 'rgba(27,110,52,0.92)'; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x - rad * 0.3, p.y - rad * 0.7, rad * 0.55, 0, TAU);
    ctx.fillStyle = 'rgba(74,175,84,0.9)'; ctx.fill();
  }
  if (isl.lighthouse) {
    const p = project(isl.lighthouse.x, isl.lighthouse.y, 0);
    if (p) {
      const hgt = Math.max(6, 46 * p.s), wdt = Math.max(3, 9 * p.s);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#e63946'; ctx.fillRect(p.x - wdt / 2, p.y - hgt + i * hgt / 4, wdt, hgt / 4); }
      const beam = 0.5 + 0.5 * Math.sin(st.time * 1.4 + isl.idx);
      ctx.save(); ctx.globalAlpha = 0.25 + beam * 0.4; ctx.fillStyle = '#fff7ae';
      const beamLen = Math.min(280, 950 * p.s);
      ctx.beginPath(); ctx.moveTo(p.x, p.y - hgt); ctx.lineTo(p.x + beamLen, p.y - hgt + beamLen * 0.16);
      ctx.lineTo(p.x + beamLen, p.y - hgt - beamLen * 0.06); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(p.x, p.y - hgt, Math.max(2, 4 * p.s), 0, TAU); ctx.fillStyle = '#fff7ae'; ctx.fill();
    }
  }
}

function drawTargets(ctx, W, H, st, project) {
  // Aid villages: glowing ring + tents + banner
  for (const v of st.world.villages) {
    const p = project(v.x, v.y, 2);
    if (!p || p.x < -120 || p.x > W + 120) continue;
    const rad = Math.max(4, v.r * p.s * 0.62);
    ctx.save(); ctx.globalAlpha = 0.75 + 0.25 * Math.sin(st.time * 3);
    ctx.strokeStyle = '#37e08b'; ctx.lineWidth = Math.max(2, 3.4 * p.s);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rad, rad * 0.34, 0, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(p.x - rad * 0.3, p.y); ctx.lineTo(p.x, p.y - rad * 0.5); ctx.lineTo(p.x + rad * 0.3, p.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e63946'; ctx.fillRect(p.x - 1, p.y - rad * 0.72, Math.max(6, rad * 0.34), Math.max(3, rad * 0.18));
  }
  // Rescue sites: boat / camp with flare
  for (const r of st.world.rescues) {
    const p = project(r.x, r.y, 2);
    if (!p || p.x < -100 || p.x > W + 100) continue;
    const s = Math.max(3, 30 * p.s);
    ctx.fillStyle = '#8d5524'; ctx.beginPath();
    ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y); ctx.lineTo(p.x + s * 0.6, p.y + s * 0.34); ctx.lineTo(p.x - s * 0.6, p.y + s * 0.34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 1.5); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x + s * 0.8, p.y); ctx.closePath(); ctx.fill();
    const fl = (st.time * 0.7 + r.x * 0.01) % 1;
    ctx.beginPath(); ctx.arc(p.x, p.y - s * (1 + fl * 2.4), Math.max(2, 5 * p.s * (1 - fl * 0.5)), 0, TAU);
    ctx.fillStyle = 'rgba(255,90,60,0.95)'; ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, s * 1.5, s * 0.5, 0, 0, TAU); ctx.stroke();
  }
  // Enemy base: bunkers, depots, SAM launchers
  for (const base of st.world.bases) {
    for (const t of base.targets) {
      const p = project(t.x, t.y, 2);
      if (!p || p.x < -80 || p.x > W + 80) continue;
      const s = Math.max(3, 26 * p.s);
      if (!t.alive) {
        ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 1.1, s * 0.4, 0, 0, TAU); ctx.fill();
        ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#555';
        ctx.beginPath(); ctx.arc(p.x + Math.sin(st.time + t.x) * 3, p.y - s * 1.2, s * 0.55, 0, TAU); ctx.fill(); ctx.restore();
        continue;
      }
      if (t.kind === 'sam') {
        ctx.fillStyle = '#4a5d23'; ctx.fillRect(p.x - s * 0.8, p.y - s * 0.4, s * 1.6, s * 0.4);
        ctx.save(); ctx.translate(p.x, p.y - s * 0.4); ctx.rotate(-0.7);
        ctx.fillStyle = '#6b7f3a'; ctx.fillRect(0, -s * 0.16, s * 1.5, s * 0.32);
        ctx.fillStyle = '#d9d9d9'; ctx.beginPath(); ctx.moveTo(s * 1.5, -s * 0.16); ctx.lineTo(s * 1.85, 0); ctx.lineTo(s * 1.5, s * 0.16); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillStyle = (Math.sin(st.time * 5) > 0 ? '#ff2e2e' : '#7a1010');
        ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.95, Math.max(1.6, s * 0.12), 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = t.kind === 'depot' ? '#7f5539' : '#606c38';
        ctx.fillRect(p.x - s, p.y - s * 0.85, s * 2, s * 0.85);
        ctx.fillStyle = '#3f4a1e';
        ctx.beginPath(); ctx.moveTo(p.x - s * 1.15, p.y - s * 0.85); ctx.lineTo(p.x, p.y - s * 1.35); ctx.lineTo(p.x + s * 1.15, p.y - s * 0.85); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe9a3'; ctx.fillRect(p.x - s * 0.5, p.y - s * 0.55, s * 0.34, s * 0.3); ctx.fillRect(p.x + s * 0.2, p.y - s * 0.55, s * 0.34, s * 0.3);
      }
      ctx.strokeStyle = 'rgba(255,60,60,0.85)'; ctx.lineWidth = Math.max(1.4, 2 * p.s);
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, s * 1.45, s * 0.48, 0, 0, TAU); ctx.stroke();
    }
  }
  // Boats with wakes
  for (const b of st.world.boats) {
    const p = project(b.x, b.y, 1);
    if (!p || p.x < -60 || p.x > W + 60) continue;
    const s = Math.max(2, 18 * p.s);
    ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = Math.max(1, 2 * p.s);
    ctx.beginPath(); ctx.moveTo(p.x - s * 2.6, p.y + s * 0.5); ctx.lineTo(p.x, p.y); ctx.lineTo(p.x - s * 2.6, p.y - s * 0.1); ctx.stroke(); ctx.restore();
    ctx.fillStyle = b.c; ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s * 1.3, p.y); ctx.lineTo(p.x + s * 0.7, p.y + s * 0.4); ctx.lineTo(p.x - s * 0.6, p.y + s * 0.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - s * 0.3, p.y - s * 0.55, s * 0.7, s * 0.55);
  }
}

function drawClouds(ctx, W, H, st, project) {
  const dark = st.weatherDef.dark;
  const sorted = [...st.world.clouds].sort((a, b) =>
    Math.hypot(b.x - st.plane.x, b.y - st.plane.y) - Math.hypot(a.x - st.plane.x, a.y - st.plane.y));
  for (const c of sorted) {
    const p = project(c.x, c.y, c.z);
    if (!p || p.x < -320 || p.x > W + 320 || p.y < -160 || p.y > H + 80) continue;
    const rad = Math.min(185, c.s * p.s);
    if (rad < 3) continue;
    ctx.save(); ctx.globalAlpha = 0.72;
    const shade = dark > 0.3 ? '120,118,140' : '255,214,190';
    const top = dark > 0.3 ? '170,168,190' : '255,244,230';
    for (const [ox, oy, rr, col] of [[0, 0, 1, shade], [-0.55, 0.14, 0.68, shade], [0.58, 0.12, 0.72, shade], [-0.2, -0.3, 0.66, top], [0.28, -0.34, 0.6, top]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * rad, p.y + oy * rad * 0.5, rad * rr, rad * rr * 0.42, 0, 0, TAU);
      ctx.fillStyle = `rgba(${col},0.88)`; ctx.fill();
    }
    ctx.restore();
  }
}

function drawTornado(ctx, W, H, st, project) {
  const t = st.tornado;
  if (!t || !t.active) return;
  const base = project(t.x, t.y, 0);
  if (!base) return;
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const frac = i / 26;
    const p = project(t.x + Math.sin(st.time * 2.4 + i * 0.55) * 14 * frac, t.y, frac * 430);
    if (!p) continue;
    const rad = Math.max(3, (16 + frac * frac * 150) * p.s);
    ctx.globalAlpha = 0.34 + frac * 0.3;
    ctx.fillStyle = i % 2 ? '#5a5f73' : '#767c94';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rad, rad * 0.3, Math.sin(st.time * 3 + i) * 0.12, 0, TAU); ctx.fill();
  }
  // Debris spiral
  ctx.globalAlpha = 0.9; ctx.fillStyle = '#3d4050';
  for (let i = 0; i < 40; i++) {
    const a = st.time * 5 + i * 2.4, frac = (i % 13) / 13;
    const p = project(t.x + Math.cos(a) * (30 + frac * 120), t.y + Math.sin(a) * (30 + frac * 120), 12 + frac * 330);
    if (p) ctx.fillRect(p.x, p.y, Math.max(1.5, 5 * p.s), Math.max(1.5, 3 * p.s));
  }
  ctx.restore();
}

function drawProjectiles(ctx, W, H, st, project) {
  for (const c of st.crates) {
    const p = project(c.x, c.y, c.z);
    if (!p) continue;
    const s = Math.max(3, 13 * p.s);
    ctx.fillStyle = '#ff8c42'; ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.5, s * 1.25, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.x - s * 1.2, p.y - s * 1.5); ctx.lineTo(p.x, p.y); ctx.moveTo(p.x + s * 1.2, p.y - s * 1.5); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.fillStyle = '#9c6644'; ctx.fillRect(p.x - s * 0.6, p.y, s * 1.2, s);
    ctx.fillStyle = '#e63946'; ctx.fillRect(p.x - s * 0.6, p.y + s * 0.34, s * 1.2, s * 0.3);
  }
  for (const m of [...st.missiles, ...st.enemyMissiles]) {
    const p = project(m.x, m.y, m.z);
    if (!p) continue;
    const s = Math.max(2.5, 10 * p.s);
    ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = '#f2f2f2';
    for (let i = 1; i <= 5; i++) { ctx.beginPath(); ctx.arc(p.x - Math.sin(m.heading) * i * s, p.y + i * s * 0.35, s * 0.32 * i * 0.6, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = m.enemy ? '#ff2e2e' : '#f1fa8c';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 0.34, s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff9f1c'; ctx.beginPath(); ctx.arc(p.x, p.y + s, s * 0.42, 0, TAU); ctx.fill();
  }
  for (const e of st.explosions) {
    const p = project(e.x, e.y, e.z);
    if (!p) continue;
    const rad = Math.max(4, e.r * p.s);
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rad);
    g.addColorStop(0, 'rgba(255,246,190,0.98)'); g.addColorStop(0.4, 'rgba(255,150,50,0.9)');
    g.addColorStop(0.75, 'rgba(220,60,30,0.55)'); g.addColorStop(1, 'rgba(80,40,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(60,55,60,0.28)';
    ctx.beginPath(); ctx.arc(p.x, p.y - rad * 0.8, rad * 0.55, 0, TAU); ctx.fill();
  }
  for (const pt of st.particles) {
    const p = project(pt.x, pt.y, pt.z);
    if (!p) continue;
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(p.x, p.y, Math.max(1.5, pt.size * p.s), Math.max(1.5, pt.size * p.s));
    ctx.globalAlpha = 1;
  }
}

export function drawAircraft(ctx, cx, cy, scale, plane, ac, time, opts = {}) {
  const shake = opts.shake || 0;
  ctx.save();
  ctx.translate(cx + (Math.random() - 0.5) * shake * 14, cy + (Math.random() - 0.5) * shake * 10);
  ctx.rotate(plane.roll * 0.85);
  const s = scale;
  // Wings (swept, sunlit top, shaded underside)
  const wing = (dir) => {
    const g = ctx.createLinearGradient(0, -10 * s, 0, 46 * s);
    g.addColorStop(0, ac.color); g.addColorStop(1, ac.accent);
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(dir * 14 * s, 6 * s); ctx.lineTo(dir * 168 * s, 38 * s); ctx.lineTo(dir * 176 * s, 52 * s);
    ctx.lineTo(dir * 20 * s, 34 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(dir * 150 * s, 43 * s, 17 * s, 5.5 * s, dir * 0.18, 0, TAU); ctx.fill();
    ctx.fillStyle = ac.accent; ctx.font = `bold ${Math.max(8, 15 * s)}px system-ui`;
    ctx.textAlign = 'center'; ctx.fillText('★', dir * 150 * s, 49 * s);
  };
  wing(-1); wing(1);
  // Tailplane + fin
  ctx.fillStyle = ac.accent; ctx.beginPath();
  ctx.moveTo(-58 * s, 74 * s); ctx.lineTo(58 * s, 74 * s); ctx.lineTo(44 * s, 88 * s); ctx.lineTo(-44 * s, 88 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-7 * s, 66 * s); ctx.lineTo(0, 18 * s); ctx.lineTo(9 * s, 66 * s); ctx.closePath();
  ctx.fillStyle = ac.color; ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.max(8, 17 * s)}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText('GA', 1 * s, 58 * s);
  // Fuselage
  const fg = ctx.createLinearGradient(-30 * s, 0, 30 * s, 0);
  fg.addColorStop(0, ac.accent); fg.addColorStop(0.32, ac.color); fg.addColorStop(0.55, '#ffffff'); fg.addColorStop(1, ac.accent);
  ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(0, 18 * s, 27 * s, 76 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = ac.accent; ctx.fillRect(-27 * s, 34 * s, 54 * s, 9 * s);
  // Canopy glass with sun glint
  const cg = ctx.createLinearGradient(-16 * s, -46 * s, 16 * s, 8 * s);
  cg.addColorStop(0, '#bfe9ff'); cg.addColorStop(0.5, '#2b6ea8'); cg.addColorStop(1, '#123a5e');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(0, -22 * s, 16.5 * s, 30 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.ellipse(-6 * s, -36 * s, 5 * s, 12 * s, 0.4, 0, TAU); ctx.fill();
  // Engines / propellers / jet glow
  if (ac.jet) {
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#39424e'; ctx.beginPath(); ctx.ellipse(dir * 74 * s, 40 * s, 13 * s, 24 * s, dir * 0.1, 0, TAU); ctx.fill();
      const fl = 0.7 + plane.throttle * 0.9 + Math.sin(time * 31 + dir) * 0.14;
      const jg = ctx.createRadialGradient(dir * 74 * s, 62 * s, 1, dir * 74 * s, 62 * s, 30 * s * fl);
      jg.addColorStop(0, 'rgba(190,235,255,0.95)'); jg.addColorStop(0.4, 'rgba(90,180,255,0.55)'); jg.addColorStop(1, 'rgba(60,120,255,0)');
      ctx.fillStyle = jg; ctx.beginPath(); ctx.ellipse(dir * 74 * s, (62 + 16 * fl) * s, 9 * s, 26 * s * fl, 0, 0, TAU); ctx.fill();
    }
  } else {
    for (const dir of [-1, 1]) {
      ctx.save(); ctx.globalAlpha = 0.34; ctx.fillStyle = '#e8f4ff';
      ctx.beginPath(); ctx.ellipse(dir * 82 * s, 26 * s, 7 * s, 44 * s, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#39424e'; ctx.beginPath(); ctx.ellipse(dir * 82 * s, 30 * s, 11 * s, 22 * s, dir * 0.08, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(dir * 82 * s, 12 * s, 5 * s, 0, TAU); ctx.fill();
    }
    ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = '#e8f4ff';
    ctx.beginPath(); ctx.ellipse(0, -58 * s, 8 * s, 46 * s, Math.PI / 2, 0, TAU); ctx.fill(); ctx.restore();
  }
  // Floats or gear
  if (ac.seaplane) {
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#f4f1de'; ctx.beginPath(); ctx.ellipse(dir * 34 * s, 52 * s, 9 * s, 46 * s, dir * 0.06, 0, TAU); ctx.fill();
      ctx.fillStyle = ac.accent; ctx.fillRect(dir * 34 * s - 9 * s, 30 * s, 18 * s, 7 * s);
      ctx.strokeStyle = '#39424e'; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(dir * 18 * s, 30 * s); ctx.lineTo(dir * 34 * s, 44 * s); ctx.stroke();
    }
  }
  if (plane.gear) {
    ctx.strokeStyle = '#222'; ctx.lineWidth = 4 * s;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(dir * 20 * s, 40 * s); ctx.lineTo(dir * 30 * s, 66 * s); ctx.stroke();
      ctx.fillStyle = '#16181d'; ctx.beginPath(); ctx.arc(dir * 31 * s, 70 * s, 9 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.arc(dir * 31 * s, 70 * s, 3.6 * s, 0, TAU); ctx.fill();
    }
  }
  // Nav lights
  const blink = Math.sin(time * 4.2) > 0.55;
  ctx.fillStyle = '#ff2e2e'; ctx.beginPath(); ctx.arc(-174 * s, 46 * s, 4.4 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2eff7a'; ctx.beginPath(); ctx.arc(174 * s, 46 * s, 4.4 * s, 0, TAU); ctx.fill();
  if (blink) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 92 * s, 5 * s, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function gauge(ctx, x, y, r, frac, label, value, color) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = '#10141d'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#8fa3b8'; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? '#fff' : '#7d8ea3'; ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.lineTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93); ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); ctx.stroke();
  ctx.fillStyle = '#dfe9f5'; ctx.font = `bold ${Math.max(9, r * 0.3)}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText(value, x, y + r * 0.52);
  ctx.fillStyle = '#93a7bd'; ctx.font = `${Math.max(8, r * 0.24)}px system-ui`;
  ctx.fillText(label, x, y - r * 0.42);
  ctx.restore();
}

function drawCockpit(ctx, W, H, st) {
  const shake = st.turbulence;
  ctx.save();
  ctx.translate((Math.random() - 0.5) * shake * 12, (Math.random() - 0.5) * shake * 9);
  // Nose
  const ng = ctx.createLinearGradient(W / 2 - 90, 0, W / 2 + 90, 0);
  ng.addColorStop(0, st.aircraft.accent); ng.addColorStop(0.5, st.aircraft.color); ng.addColorStop(1, st.aircraft.accent);
  ctx.fillStyle = ng; ctx.beginPath();
  ctx.moveTo(W / 2 - 150, H); ctx.quadraticCurveTo(W / 2 - 44, H * 0.70, W / 2, H * 0.685);
  ctx.quadraticCurveTo(W / 2 + 44, H * 0.70, W / 2 + 150, H); ctx.closePath(); ctx.fill();
  // Dashboard
  const dy = H * 0.76;
  const dg = ctx.createLinearGradient(0, dy, 0, H);
  dg.addColorStop(0, '#2a3140'); dg.addColorStop(1, '#12161f');
  ctx.fillStyle = dg; ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, dy + 40); ctx.quadraticCurveTo(W / 2, dy - 66, W, dy + 40); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,120,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  const p = st.plane;
  gauge(ctx, W * 0.30, H * 0.905, 52, p.speed / 130, 'KNOTS', String(Math.round(p.speed * 1.94)), '#ffd23f');
  gauge(ctx, W * 0.415, H * 0.885, 58, (p.z % 1000) / 1000, 'ALTITUDE', String(Math.round(p.z * 3.28)), '#7ee8fa');
  gauge(ctx, W * 0.545, H * 0.885, 58, ((compass(p.heading).deg % 360) / 360), 'HEADING', compass(p.heading).label + ' ' + Math.round(compass(p.heading).deg) + '°', '#ff9f1c');
  gauge(ctx, W * 0.665, H * 0.905, 52, 0.5 + p.vz / 40, 'VERT SPEED', (p.vz >= 0 ? '+' : '') + Math.round(p.vz * 197), '#2eff7a');
  // Warning light row — RED in turbulence, as briefed
  const lamps = [
    ['TURB', st.turbulence > 0.22], ['STALL', st.stall], ['SAM', st.samInbound],
    ['GEAR', p.gear], ['FLAP', p.flaps > 0], ['HULL', st.hull < 35],
  ];
  lamps.forEach(([label, on], i) => {
    const x = W * 0.36 + i * W * 0.055, y = H * 0.772;
    const red = ['TURB', 'STALL', 'SAM', 'HULL'].includes(label);
    const lit = on;
    ctx.fillStyle = lit ? (red ? '#ff2222' : '#2eff7a') : '#333a47';
    if (lit && red) { ctx.save(); ctx.shadowColor = '#ff2222'; ctx.shadowBlur = 22; }
    ctx.beginPath(); ctx.roundRect(x - 27, y - 13, 54, 26, 6); ctx.fill();
    if (lit && red) ctx.restore();
    ctx.fillStyle = lit ? '#fff' : '#7d8ea3'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(label, x, y + 4);
  });
  // Windshield frame
  ctx.strokeStyle = 'rgba(18,22,31,0.92)'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W * 0.10, 0); ctx.moveTo(W, H); ctx.lineTo(W * 0.90, 0); ctx.stroke();
  ctx.restore();
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.save(); ctx.fillStyle = `rgba(10,16,30,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,120,0.55)'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore();
}

function drawHUD(ctx, W, H, st, project) {
  const p = st.plane;
  ctx.save();
  // Compass tape
  panel(ctx, W / 2 - 190, 12, 380, 40);
  const deg = compass(p.heading).deg;
  ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const val = ((Math.round((deg + d) / 15) * 15) % 360 + 360) % 360;
    const x = W / 2 + (val - deg + (val - deg > 180 ? -360 : val - deg < -180 ? 360 : 0)) * 2.9;
    if (x < W / 2 - 180 || x > W / 2 + 180) continue;
    const lab = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[val] || String(val);
    ctx.fillStyle = val % 90 === 0 ? '#ffd23f' : '#dfe9f5';
    ctx.fillText(lab, x, 38);
  }
  ctx.fillStyle = '#ff9f1c'; ctx.beginPath();
  ctx.moveTo(W / 2 - 7, 12); ctx.lineTo(W / 2 + 7, 12); ctx.lineTo(W / 2, 24); ctx.closePath(); ctx.fill();
  // Mission panel
  panel(ctx, 14, 12, 330, st.objective ? 104 : 66);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 17px system-ui';
  ctx.fillText(st.sortieName, 28, 38);
  ctx.fillStyle = '#eaf2fb'; ctx.font = '14px system-ui';
  ctx.fillText(st.stageLabel, 28, 60);
  if (st.objective) {
    const dist = Math.hypot(st.objective.x - p.x, st.objective.y - p.y);
    ctx.fillStyle = '#7ee8fa'; ctx.font = 'bold 15px system-ui';
    ctx.fillText(`◆ ${st.objective.label} · ${dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m'}`, 28, 86);
    ctx.fillStyle = '#c8d6e8'; ctx.font = '13px system-ui';
    ctx.fillText(st.progressLabel, 28, 106);
  }
  // Score / hull / stores
  panel(ctx, W - 252, 64, 238, 118);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'right';
  ctx.fillText('SCORE ' + st.score.toLocaleString(), W - 28, 92);
  ctx.font = '14px system-ui'; ctx.fillStyle = '#eaf2fb';
  ctx.fillText(`Crates ${st.cratesLeft}   Missiles ${st.missilesLeft}`, W - 28, 116);
  ctx.fillText(`${st.aircraft.name} · ${st.weatherDef.label}`, W - 28, 138);
  ctx.textAlign = 'left'; ctx.fillStyle = '#93a7bd'; ctx.font = '12px system-ui'; ctx.fillText('HULL', W - 238, 162);
  ctx.fillStyle = '#26303f'; ctx.fillRect(W - 196, 152, 168, 11);
  ctx.fillStyle = st.hull > 50 ? '#2eff7a' : st.hull > 25 ? '#ffd23f' : '#ff2e2e';
  ctx.fillRect(W - 196, 152, 168 * Math.max(0, st.hull) / st.hullMax, 11);
  // Speed + altitude tapes (chase view)
  if (st.camMode !== 'cockpit') {
    panel(ctx, 14, H * 0.46, 104, 92);
    ctx.fillStyle = '#93a7bd'; ctx.font = '11px system-ui'; ctx.fillText('SPEED kt', 26, H * 0.46 + 22);
    ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 30px system-ui'; ctx.fillText(String(Math.round(p.speed * 1.94)), 26, H * 0.46 + 56);
    ctx.fillStyle = '#93a7bd'; ctx.font = '11px system-ui'; ctx.fillText('THR ' + Math.round(p.throttle * 100) + '%', 26, H * 0.46 + 78);
    panel(ctx, W - 118, H * 0.46, 104, 92);
    ctx.fillStyle = '#93a7bd'; ctx.font = '11px system-ui'; ctx.fillText('ALTITUDE ft', W - 106, H * 0.46 + 22);
    ctx.fillStyle = '#7ee8fa'; ctx.font = 'bold 30px system-ui'; ctx.fillText(String(Math.round(p.z * 3.28)), W - 106, H * 0.46 + 56);
    ctx.fillStyle = '#93a7bd'; ctx.font = '11px system-ui';
    ctx.fillText((p.vz >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(p.vz * 197)) + ' fpm', W - 106, H * 0.46 + 78);
  }
  // Throttle bar + gear/flap state
  ctx.fillStyle = 'rgba(10,16,30,0.62)'; ctx.beginPath(); ctx.roundRect(14, H - 44, 300, 30, 9); ctx.fill();
  ctx.fillStyle = '#26303f'; ctx.fillRect(86, H - 34, 130, 10);
  ctx.fillStyle = '#ff9f1c'; ctx.fillRect(86, H - 34, 130 * p.throttle, 10);
  ctx.fillStyle = '#eaf2fb'; ctx.font = 'bold 12px system-ui'; ctx.fillText('THROTTLE', 24, H - 25);
  ctx.fillText(`GEAR ${p.gear ? 'DOWN' : 'UP'} · FLAP ${p.flaps}`, 226, H - 25);
  // Objective marker in the world / edge arrow
  if (st.objective) {
    const q = project(st.objective.x, st.objective.y, 26);
    const dist = Math.hypot(st.objective.x - p.x, st.objective.y - p.y);
    if (q && q.x > 30 && q.x < W - 30 && q.y > 60 && q.y < H - 40) {
      const bob = Math.sin(st.time * 3.2) * 6;
      ctx.save(); ctx.translate(q.x, q.y + bob); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2;
      ctx.fillRect(-13, -13, 26, 26); ctx.strokeRect(-13, -13, 26, 26); ctx.restore();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(dist > 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m', q.x, q.y + bob + 34);
      ctx.strokeStyle = 'rgba(255,210,63,0.7)'; ctx.setLineDash([5, 7]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(q.x, q.y + bob + 18); ctx.lineTo(q.x, Math.min(H, q.y + 190)); ctx.stroke(); ctx.setLineDash([]);
    } else {
      const bearing = Math.atan2(st.objective.x - p.x, st.objective.y - p.y);
      const rel = angDiff(bearing, p.heading);
      const ex = W / 2 + Math.sin(rel) * W * 0.42, ey = H * 0.30 - Math.cos(rel) * H * 0.16;
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(rel);
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(14, 12); ctx.lineTo(-14, 12); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  // Minimap
  const mx = W - 92, my = 244, mr = 70;
  ctx.save();
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fillStyle = 'rgba(13,60,90,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,120,0.7)'; ctx.lineWidth = 2; ctx.stroke(); ctx.clip();
  const mapS = mr / 3300;
  for (const isl of st.world.islands) {
    ctx.beginPath(); ctx.arc(mx + (isl.x - p.x) * mapS, my - (isl.y - p.y) * mapS, Math.max(2, isl.r * mapS), 0, TAU);
    ctx.fillStyle = 'rgba(79,174,92,0.9)'; ctx.fill();
  }
  if (st.tornado && st.tornado.active) {
    ctx.beginPath(); ctx.arc(mx + (st.tornado.x - p.x) * mapS, my - (st.tornado.y - p.y) * mapS, 9, 0, TAU);
    ctx.fillStyle = '#c0c6d8'; ctx.fill();
    ctx.fillStyle = '#ff2e2e'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('TORNADO', mx + (st.tornado.x - p.x) * mapS, my - (st.tornado.y - p.y) * mapS - 13);
  }
  if (st.objective) {
    ctx.save(); ctx.translate(mx + (st.objective.x - p.x) * mapS, my - (st.objective.y - p.y) * mapS); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-6, -6, 12, 12); ctx.restore();
  }
  ctx.save(); ctx.translate(mx, my); ctx.rotate(p.heading);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#dfe9f5'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('N', mx, my - mr + 15);
  // Warnings
  const warns = [];
  if (st.tornadoNear) warns.push(['⚠ TORNADO — BREAK AWAY!', '#ff2e2e']);
  else if (st.turbulence > 0.35) warns.push(['TURBULENCE', '#ff5a3c']);
  if (st.stall) warns.push(['STALL — NOSE DOWN, ADD POWER', '#ff2e2e']);
  if (st.samInbound) warns.push(['SAM INBOUND — EVADE!', '#ff2e2e']);
  if (st.message && st.time < st.messageUntil) warns.push([st.message, '#ffd23f']);
  warns.slice(0, 3).forEach(([txt, col], i) => {
    const y = 76 + i * 42;
    ctx.font = 'bold 25px system-ui'; ctx.textAlign = 'center';
    const wdt = ctx.measureText(txt).width + 44;
    panel(ctx, W / 2 - wdt / 2, y - 29, wdt, 40, 0.72);
    ctx.fillStyle = col; ctx.fillText(txt, W / 2, y);
  });
  // Drop predictor
  if (st.dropPredictor) {
    const q = project(st.dropPredictor.x, st.dropPredictor.y, 1);
    if (q && q.y < (st.camMode === 'cockpit' ? H * 0.70 : H)) {
      ctx.strokeStyle = '#37e08b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(q.x, q.y, 17, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(q.x - 24, q.y); ctx.lineTo(q.x + 24, q.y);
      ctx.moveTo(q.x, q.y - 10); ctx.lineTo(q.x, q.y + 10); ctx.stroke();
    }
  }
  ctx.restore();
}

// Ring Course gates: big glowing target rings standing in the sky.
// The next ring burns gold, the ones after it glow cyan, cleared
// rings fade green — a slalom line over the archipelago.
function drawRings(ctx, W, H, st, project) {
  if (!st.rings || !st.rings.length) return;
  const sorted = [...st.rings].sort((a, b) =>
    Math.hypot(b.x - st.plane.x, b.y - st.plane.y) - Math.hypot(a.x - st.plane.x, a.y - st.plane.y));
  for (const ring of sorted) {
    const q = project(ring.x, ring.y, ring.z);
    if (!q) continue;
    const R = Math.max(6, ring.r * q.s);
    if (R < 5 || q.x < -R * 2 || q.x > W + R * 2) continue;
    const isNext = ring === st.rings[st.ringIdx];
    const col = ring.done ? '#37e08b' : isNext ? '#ffd23f' : '#35d3f4';
    ctx.save();
    ctx.globalAlpha = ring.done ? 0.35 : 1;
    ctx.shadowColor = col;
    ctx.shadowBlur = isNext ? 34 : 16;
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(3, R * 0.13);
    ctx.beginPath(); ctx.arc(q.x, q.y, R, 0, TAU); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = Math.max(1.5, R * 0.045);
    ctx.beginPath(); ctx.arc(q.x, q.y, R, 0, TAU); ctx.stroke();
    // chevron studs around the rim, spinning slowly on the next ring
    const spin = isNext ? st.time * 0.9 : 0;
    ctx.fillStyle = col;
    for (let i = 0; i < 8; i++) {
      const a = spin + i * TAU / 8;
      ctx.beginPath();
      ctx.arc(q.x + Math.cos(a) * R, q.y + Math.sin(a) * R, Math.max(2, R * 0.07), 0, TAU);
      ctx.fill();
    }
    if (isNext && R > 26) {
      ctx.font = `900 ${Math.min(34, R * 0.42)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 8;
      ctx.fillText(String(st.ringIdx + 1), q.x, q.y - R - 14);
    }
    ctx.restore();
  }
}

export function drawScene(ctx, W, H, st) {
  drawSky(ctx, W, H, st);
  const project = makeProjector(W, H, st.plane, st.camMode);
  drawSeaSparkle(ctx, W, H, st, project);
  const islands = [...st.world.islands].sort((a, b) =>
    Math.hypot(b.x - st.plane.x, b.y - st.plane.y) - Math.hypot(a.x - st.plane.x, a.y - st.plane.y));
  for (const isl of islands) drawIsland(ctx, W, H, st, project, isl);
  drawTargets(ctx, W, H, st, project);
  drawTornado(ctx, W, H, st, project);
  drawClouds(ctx, W, H, st, project);
  drawRings(ctx, W, H, st, project);
  drawProjectiles(ctx, W, H, st, project);
  // Aircraft shadow on the ground/water
  if (st.camMode !== 'cockpit') {
    const sh = project(st.plane.x, st.plane.y, islandAt(st.world, st.plane.x, st.plane.y) ? 3 : 0);
    if (sh) {
      ctx.save(); ctx.globalAlpha = Math.max(0.06, 0.4 - st.plane.z / 900);
      ctx.fillStyle = '#06283d'; ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, Math.max(8, 60 * sh.s), Math.max(3, 16 * sh.s), 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    drawAircraft(ctx, W / 2, H * 0.635 + st.plane.pitch * 60, 1.06, st.plane, st.aircraft, st.time, { shake: st.turbulence });
  } else {
    drawCockpit(ctx, W, H, st);
  }
  // Rain streaks + occasional lightning
  if (st.weatherDef.rain > 0.05) {
    ctx.save(); ctx.strokeStyle = 'rgba(200,225,255,0.55)'; ctx.lineWidth = 1.6;
    const n = Math.floor(150 * st.weatherDef.rain);
    for (let i = 0; i < n; i++) {
      const x = ((i * 173 + st.time * 620) % (W + 120)) - 60;
      const y = ((i * 291 + st.time * 980) % (H + 80)) - 40;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 30); ctx.stroke();
    }
    ctx.restore();
    if (st.weatherDef.rain > 0.5 && Math.sin(st.time * 0.9) > 0.996) {
      ctx.fillStyle = 'rgba(240,246,255,0.35)'; ctx.fillRect(0, 0, W, H);
    }
  }
  // Turbulence vignette pulse
  if (st.turbulence > 0.3) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, H * 0.78);
    g.addColorStop(0, 'rgba(255,40,30,0)');
    g.addColorStop(1, `rgba(255,40,30,${0.16 + 0.1 * Math.sin(st.time * 8)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (!st.hideHud) drawHUD(ctx, W, H, st, project);
}
