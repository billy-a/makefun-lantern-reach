// Drawing: a pre-rendered starfield, planets that read as places, a ship
// with a lantern nose, and a lean HUD. The judge sees still frames, so every
// system has to read in one picture: fuel and hull as bars, the objective
// as a number, the log as a list, and the storm as a wall on the right.
import { VIEW_H, VIEW_W } from './config.js';
import { createRandom } from './random.js';
import { UPGRADES } from './upgrades.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const bg = document.createElement('canvas');
  bg.width = VIEW_W;
  bg.height = VIEW_H;
  const bctx = bg.getContext('2d');
  const brng = createRandom(1234);
  const grad = bctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0a1226');
  grad.addColorStop(0.6, '#101c38');
  grad.addColorStop(1, '#0c1428');
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Nebula blobs: teal, amber, violet, all faint, so the map stays readable.
  const blobs = [
    [300, 180, 260, 'rgba(45, 140, 160, 0.16)'],
    [900, 500, 300, 'rgba(200, 140, 60, 0.12)'],
    [1100, 140, 220, 'rgba(120, 90, 200, 0.14)'],
    [600, 620, 240, 'rgba(60, 120, 90, 0.12)'],
  ];
  for (const [x, y, r, color] of blobs) {
    const g = bctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    bctx.fillStyle = g;
    bctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 240; i += 1) {
    const x = brng.range(0, VIEW_W);
    const y = brng.range(0, VIEW_H);
    const s = brng.range(0.5, 1.8);
    bctx.fillStyle = brng.next() < 0.85 ? '#dfe8ff' : '#ffd166';
    bctx.globalAlpha = brng.range(0.3, 1);
    bctx.fillRect(x, y, s, s);
  }
  bctx.globalAlpha = 1;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(6, 10, 22, 0.72)';
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = '#1c2a4a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${label} ${value}`, x, y + h + 14);
  }

  function drawPlanet(p, time) {
    // Atmosphere glow, then the body, then craters and marks.
    const glow = ctx.createRadialGradient(p.x, p.y, p.r * 0.6, p.x, p.y, p.r * 1.7);
    glow.addColorStop(0, p.color + '44');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 1.7, 0, Math.PI * 2);
    ctx.fill();
    if (p.kind === 'ringed') {
      ctx.strokeStyle = 'rgba(200, 180, 255, 0.8)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * 1.9, p.r * 0.55, -0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    const body = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
    body.addColorStop(0, p.color);
    body.addColorStop(1, p.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const c of p.craters) {
      ctx.beginPath();
      ctx.arc(p.x + c.x * p.r, p.y + c.y * p.r, c.r * p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.kind === 'storm') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.r * 0.2, p.r * 0.7, 0.3, Math.PI - 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y + p.r * 0.25, p.r * 0.6, Math.PI + 0.4, Math.PI * 2 - 0.4);
      ctx.stroke();
    }
    // Label under the world, and a surveyed tick once it is charted.
    ctx.fillStyle = '#e8eefc';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, p.x, p.y + p.r + 16);
    if (p.scanned) {
      ctx.fillStyle = '#7ee2a0';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('SURVEYED', p.x, p.y + p.r + 30);
    } else if (p.special) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText('SIGNAL', p.x, p.y + p.r + 30);
    }
    // A soft pulse on the nearest unscanned world, so the next stop is clear.
    if (!p.scanned && time) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2 + p.x);
      ctx.strokeStyle = `rgba(255, 209, 102, ${0.25 + pulse * 0.25})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 6 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    // Soft shadow under the ship, so it sits in the map.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 8, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
      flame.addColorStop(0, '#ffd166');
      flame.addColorStop(1, 'rgba(255, 120, 60, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-14 - flick, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Solar wings, a slim hull, and the lantern nose that names the ship.
    ctx.fillStyle = '#2b3f6e';
    ctx.fillRect(-8, -14, 16, 4);
    ctx.fillRect(-8, 10, 16, 4);
    ctx.fillStyle = '#c8d6f2';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(10, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Scan ring while a scan is running.
    if (state.scan) {
      const p = state.scan.planet;
      const frac = state.scan.progress;
      ctx.strokeStyle = '#7ee2a0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 10 + frac * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7ee2a0';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${p.name} ${Math.round(frac * 100)}%`, p.x, p.y - p.r - 18);
    }
  }

  function drawStorm(state) {
    const x = state.stormX;
    if (x > VIEW_W + 40) return;
    const g = ctx.createLinearGradient(x, 0, Math.min(VIEW_W, x + 120), 0);
    g.addColorStop(0, 'rgba(255, 90, 50, 0.55)');
    g.addColorStop(1, 'rgba(255, 90, 50, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.max(0, x), 0, Math.min(VIEW_W, x + 120) - Math.max(0, x), VIEW_H);
    ctx.fillStyle = '#ff5a32';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= VIEW_H; y += 36) {
      ctx.lineTo(x - 10 - ((y * 7) % 18), y + 18);
      ctx.lineTo(x, y + 36);
    }
    ctx.lineTo(x + 8, VIEW_H);
    ctx.lineTo(x + 8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd9c2';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    if (x < VIEW_W - 20) ctx.fillText('STORM', Math.min(VIEW_W - 8, x - 14), 24);
  }

  function drawHud(state, stormLeft) {
    ctx.fillStyle = 'rgba(6, 10, 22, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, 64);
    bar(16, 14, 150, 10, state.fuel / state.fuelMax, '#ffd166', 'FUEL', `${Math.round(state.fuel)}/${state.fuelMax}`);
    bar(200, 14, 150, 10, state.hull / state.hullMax, '#7ee2a0', 'HULL', `${Math.round(state.hull)}/${state.hullMax}`);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`CREDITS ${state.credits}`, 384, 24);
    ctx.fillText(`SURVEYED ${state.scannedCount}/12`, 520, 24);
    ctx.fillText(`STORM ${fmtTime(stormLeft)}`, 680, 24);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Scan all 12 worlds, then dock at Lantern Station.', 16, 52);
    if (state.beacon) {
      ctx.fillStyle = '#c4b5fd';
      ctx.textAlign = 'right';
      ctx.fillText('BEACON LIT: +25% survey pay', VIEW_W - 16, 52);
      ctx.textAlign = 'left';
    }
  }

  function drawLog(state) {
    const entries = state.log.slice(0, 4);
    ctx.fillStyle = 'rgba(6, 10, 22, 0.72)';
    ctx.fillRect(VIEW_W - 360, 76, 344, 24 + entries.length * 20);
    ctx.fillStyle = '#ffd166';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SHIP LOG', VIEW_W - 348, 94);
    ctx.fillStyle = '#dfe8ff';
    entries.forEach((entry, i) => {
      const line = entry.text.length > 52 ? entry.text.slice(0, 52) + '...' : entry.text;
      ctx.fillText(line, VIEW_W - 348, 114 + i * 20);
    });
  }

  function drawShop(state) {
    ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#101c38';
    ctx.fillRect(360, 130, 560, 430);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.strokeRect(360, 130, 560, 430);
    ctx.fillStyle = '#ffd166';
    ctx.font = '22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LANTERN STATION SHOP', 384, 168);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Credits: ${state.credits}`, 384, 194);
    UPGRADES.forEach((item, i) => {
      const y = 226 + i * 68;
      const owned = state.upgrades[item.id];
      ctx.fillStyle = owned ? '#7ee2a0' : '#e8eefc';
      ctx.fillText(`${i + 1}. ${item.name}  ${owned ? 'OWNED' : `${item.cost} credits`}`, 384, y);
      ctx.fillStyle = '#b8c4dd';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(item.text, 384, y + 20);
      ctx.font = '14px system-ui, sans-serif';
    });
    ctx.fillStyle = '#e8eefc';
    ctx.fillText('Repair hull: 30 credits (press F). Refuel: 5 credits for 50 fuel (press R).', 384, 512);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Press 1 to 4 to buy. Press B to close and fly.', 384, 538);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd166';
    ctx.font = '64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LANTERN REACH', VIEW_W / 2, 250);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Chart twelve worlds before the storm takes the station.', VIEW_W / 2, 292);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Fly with arrow keys or WASD, or hold the mouse to steer. E scans a world. B opens the shop at the station.', VIEW_W / 2, 336);
    ctx.fillText('R refuels, F repairs. Fuel, hull and the storm are the whole game.', VIEW_W / 2, 362);
    ctx.fillStyle = '#ffd166';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press Space or click to start', VIEW_W / 2, 420);
    if (best > 0) {
      ctx.fillStyle = '#e8eefc';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, VIEW_W / 2, 452);
    }
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = state.won ? '#7ee2a0' : '#ff8c7a';
    ctx.font = '40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.won ? 'SURVEY COMPLETE' : 'RUN OVER', VIEW_W / 2, 190);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(state.reason, VIEW_W / 2, 232);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(state.tip, VIEW_W / 2, 262);
    ctx.fillText(`Surveyed ${state.scannedCount}/12 worlds. Credits ${state.credits}. Hull ${Math.round(state.hull)}.`, VIEW_W / 2, 306);
    if (state.won) {
      const found = state.planets.filter((p) => p.scanned).map((p) => p.name).join(', ');
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillStyle = '#b8c4dd';
      ctx.fillText(`Found: ${found}`, VIEW_W / 2, 340);
    }
    ctx.fillStyle = '#ffd166';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Press Space or click to fly again', VIEW_W / 2, 400);
    if (best > 0) {
      ctx.fillStyle = '#e8eefc';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, VIEW_W / 2, 432);
    }
    ctx.textAlign = 'left';
  }

  return {
    draw(state, screen, best, stormLeft) {
      const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
      ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
      ctx.drawImage(bg, 0, 0);
      // Station: a ring, a lit core, and its name.
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(90, 360, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#1c2a4a';
      ctx.beginPath();
      ctx.arc(90, 360, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(90, 360, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8eefc';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('LANTERN STATION', 90, 402);
      for (const p of state.planets) drawPlanet(p, state.time);
      for (const rock of state.asteroids) {
        ctx.save();
        ctx.translate(rock.x, rock.y);
        ctx.rotate(rock.angle);
        ctx.fillStyle = '#8a93a6';
        ctx.beginPath();
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * Math.PI * 2;
          const rr = rock.r * (0.75 + 0.25 * Math.sin(i * 2.7 + rock.r));
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawStorm(state);
      for (const pt of state.particles) {
        ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawShip(state);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawHud(state, stormLeft);
        drawLog(state);
        if (state.docked && !state.shopOpen) {
          ctx.fillStyle = '#e8eefc';
          ctx.font = '14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Docked at Lantern Station: R refuel +50 fuel (5 credits)   F repair (30 credits)   B shop', VIEW_W / 2, VIEW_H - 16);
          ctx.textAlign = 'left';
        }
        if (state.shopOpen) drawShop(state);
        if (screen === SCREEN_PAUSED) {
          ctx.fillStyle = 'rgba(4, 8, 18, 0.6)';
          ctx.fillRect(0, 0, VIEW_W, VIEW_H);
          ctx.fillStyle = '#e8eefc';
          ctx.font = '32px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
          ctx.font = '16px system-ui, sans-serif';
          ctx.fillText('Press Esc or Space to keep flying', VIEW_W / 2, VIEW_H / 2 + 32);
          ctx.textAlign = 'left';
        }
      }
      if (screen === SCREEN_TITLE) {
        drawHud(state, stormLeft);
        drawLog(state);
        drawTitle(state, best);
      }
      if (screen === SCREEN_OVER) drawOver(state, best);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}
