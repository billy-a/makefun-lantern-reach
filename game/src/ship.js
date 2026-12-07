// The survey ship: thrust, drift, and docking. Physics only, no drawing.
// Thrust adds speed in the pushed direction, drag bleeds a little speed every
// frame, and the ship keeps drifting when the player lets go. That drift is
// the flying: a good pilot brakes early, a hurried one overshoots the planet.
import { DRAG, MAX_SPEED, SHIP_RADIUS, STATION_X, STATION_Y, DOCK_DIST, THRUST, VIEW_H, VIEW_W } from './config.js';

export function updateShip(state, ctrl, dt) {
  const ship = state.ship;
  const thrusting = (ctrl.ix !== 0 || ctrl.iy !== 0) && state.fuel > 0;
  if (thrusting) {
    const burn = 4.5 * state.thrustCost * dt;
    state.fuel = Math.max(0, state.fuel - burn);
    ship.vx += ctrl.ix * THRUST * dt;
    ship.vy += ctrl.iy * THRUST * dt;
    ship.angle = Math.atan2(ctrl.iy, ctrl.ix);
  }
  const drag = Math.exp(-DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The map edge is a soft wall: the ship slides along it and loses speed.
  if (ship.x < SHIP_RADIUS) {
    ship.x = SHIP_RADIUS;
    ship.vx = Math.abs(ship.vx) * 0.4;
  }
  if (ship.x > VIEW_W - SHIP_RADIUS) {
    ship.x = VIEW_W - SHIP_RADIUS;
    ship.vx = -Math.abs(ship.vx) * 0.4;
  }
  if (ship.y < SHIP_RADIUS) {
    ship.y = SHIP_RADIUS;
    ship.vy = Math.abs(ship.vy) * 0.4;
  }
  if (ship.y > VIEW_H - SHIP_RADIUS) {
    ship.y = VIEW_H - SHIP_RADIUS;
    ship.vy = -Math.abs(ship.vy) * 0.4;
  }
  ship.thrusting = thrusting;
  ship.speed = Math.hypot(ship.vx, ship.vy);
  state.docked =
    Math.hypot(ship.x - STATION_X, ship.y - STATION_Y) < DOCK_DIST && ship.speed < 80;
  return thrusting;
}

export function shipRadius() {
  return SHIP_RADIUS;
}
