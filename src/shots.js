// Screenshot scenes. Each one plays the real rules forward from a fresh
// world with a simple autopilot, so the frame is what a short game really
// looks like and the same seed always gives the same frame. No scene is a
// fake overlay: the shop shot earns its credits first, and the end shot
// flies the survey to its finish.
import { STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { buyUpgrade } from './upgrades.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 28;
const SHOP_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 280;

export function autopilot(state) {
  const ship = state.ship;
  const ctrl = { ix: 0, iy: 0, scan: false, refuel: false, repair: false, shop: false, confirm: false, pause: false, mute: false };
  if (state.over) return ctrl;

  // Pick a target: the station when fuel or hull is low, else the nearest
  // world still to survey. The fuel bar for going home grows with the
  // distance home, so a far-out ship turns back while it can still afford
  // the crossing.
  let tx;
  let ty;
  let targetPlanet = null;
  // Go home to refuel while the tank still holds a leg home, not after.
  // Sixty fuel is a full outer leg with margin; below it, the ship turns
  // back, refuels, and comes out again with a full tank.
  let needStation = state.fuel < 60 || state.hull < 48;
  // A docked ship with fuel in hand flies out and earns, instead of
  // waiting at the station for credits it does not have.
  if (state.docked && state.fuel >= 30) needStation = false;
  // Scan first: if a world is already in range, take the survey before
  // any thought of going home, or the ship turns back on the doorstep.
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.r;
    if (d <= state.scannerRange) {
      return {
        ix: -ship.vx / 120, iy: -ship.vy / 120,
        scan: true, refuel: false, repair: false, shop: false,
        confirm: false, pause: false, mute: false,
      };
    }
  }
  if (needStation) {
    tx = 90;
    ty = 360;
  } else {
    let bestD = Infinity;
    for (const p of state.planets) {
      if (p.scanned) continue;
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < bestD) {
        bestD = d;
        targetPlanet = p;
      }
    }
    if (!targetPlanet) {
      tx = 90;
      ty = 360;
    } else {
      tx = targetPlanet.x;
      ty = targetPlanet.y;
    }
  }

  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const wantSpeed = Math.min(200, Math.max(40, dist * 0.8));
  const wantVx = dist > 1 ? (dx / dist) * wantSpeed : 0;
  const wantVy = dist > 1 ? (dy / dist) * wantSpeed : 0;
  let ax = (wantVx - ship.vx) * 0.02;
  let ay = (wantVy - ship.vy) * 0.02;
  const alen = Math.hypot(ax, ay);
  if (alen > 1) {
    ax /= alen;
    ay /= alen;
  }
  // Coast when the ship is already flying the way it should: thrusting
  // all the time burns the fuel the outer worlds need.
  if (alen < 0.12) {
    ax = 0;
    ay = 0;
  }
  ctrl.ix = ax;
  ctrl.iy = ay;

  // Scan when a world is in range, and hold position while it runs.
  if (targetPlanet) {
    const d = Math.hypot(targetPlanet.x - ship.x, targetPlanet.y - ship.y) - targetPlanet.r;
    if (d <= state.scannerRange) {
      ctrl.scan = true;
      ctrl.ix = -ship.vx / 120;
      ctrl.iy = -ship.vy / 120;
      const cl = Math.hypot(ctrl.ix, ctrl.iy);
      if (cl > 1) {
        ctrl.ix /= cl;
        ctrl.iy /= cl;
      }
    }
  }

  // Docked services: refuel whenever the tank is short, even with no
  // credits, so the station's emergency fuel can answer. Repair when the
  // credits are there. Buy the scanner only with a fuel reserve left over,
  // so an upgrade never strands the ship.
  if (state.docked) {
    if (state.fuel < 130) ctrl.refuel = true;
    if (state.hull < state.hullMax - 10 && state.credits >= 30) ctrl.repair = true;
    if (state.credits >= 260 && !state.upgrades.scanner) buyUpgrade(state, 'scanner');
  }
  return ctrl;
}

export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'shop' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { ix: 0, iy: 0, scan: false, refuel: false, repair: false, shop: false, confirm: false, pause: false, mute: false }, false);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world.state), false);
      if (events & EVENT_OVER) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
  }
  if (name === 'shop') {
    for (let i = 0; i < SHOP_LIMIT_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world.state), false);
      if (world.state.docked && world.state.credits >= 100) break;
      if (world.state.over) break;
    }
    // Top the tank up before opening the shop, so the frame does not show
    // a docked ship with an empty fuel bar.
    if (world.state.docked) {
      for (let i = 0; i < 5 / STEP; i += 1) {
        world.step(STEP, { ix: 0, iy: 0, scan: false, refuel: true, repair: false, shop: false, confirm: false, pause: false, mute: false }, false);
        if (world.state.fuel >= world.state.fuelMax - 5) break;
      }
      world.state.shopOpen = true;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.credits };
  }
  // End: fly the whole survey. The autopilot refuels, repairs, and buys
  // the scanner on the way, so a good run ends in a win.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return { screen: SCREEN_OVER, best: world.state.credits };
}
