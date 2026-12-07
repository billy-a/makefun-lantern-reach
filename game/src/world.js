// The world: twelve planets, an asteroid belt, a storm front, and the
// survey itself. One fixed step advances everything, so a screenshot seed
// always replays the same run. Scanning is a channel, not a tap: the ship
// must hold still in range for a second, which is the moment the storm
// and the asteroids punish a careless pilot for.
import {
  ASTEROID_BELT, ASTEROID_COUNT, ASTEROID_HIT, ASTEROID_MAX_R, ASTEROID_MIN_R,
  DOCK_DIST, FUEL_MAX, HULL_MAX, PLANETS, REFUEL_AMOUNT, REFUEL_COST,
  REPAIR_COST, SCAN_FUEL, SCAN_RANGE, SCAN_TIME, SHIP_RADIUS,
  STATION_RADIUS, STATION_X, STATION_Y, STORM_SPEED, STORM_START_X,
} from './config.js';
import { createRandom } from './random.js';
import { updateShip } from './ship.js';

export const EVENT_SCAN = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_DISCOVER = 16;

function makePlanets(random) {
  return PLANETS.map((p) => ({
    ...p,
    scanned: false,
    craters: Array.from({ length: 5 }, () => ({
      x: random.range(-0.6, 0.6),
      y: random.range(-0.6, 0.6),
      r: random.range(0.12, 0.28),
    })),
  }));
}

function makeAsteroids(random) {
  return Array.from({ length: ASTEROID_COUNT }, () => ({
    x: random.range(ASTEROID_BELT.x0, ASTEROID_BELT.x1),
    y: random.range(ASTEROID_BELT.y0, ASTEROID_BELT.y1),
    vx: random.range(-26, 26),
    vy: random.range(-18, 18),
    r: random.range(ASTEROID_MIN_R, ASTEROID_MAX_R),
    angle: random.range(0, Math.PI * 2),
    spin: random.range(-0.6, 0.6),
  }));
}

export function createWorld(random) {
  let state = null;

  function fresh() {
    return {
      seedRandom: random,
      time: 0,
      credits: 0,
      fuel: FUEL_MAX,
      fuelMax: FUEL_MAX,
      hull: HULL_MAX,
      hullMax: HULL_MAX,
      scannedCount: 0,
      beacon: false,
      scannerRange: SCAN_RANGE,
      thrustCost: 1,
      loanUsed: false,
      emergencyUsed: false,
      upgrades: { scanner: false, tank: false, ion: false, plating: false },
      ship: {
        x: STATION_X + 60, y: STATION_Y, vx: 0, vy: 0,
        angle: 0, thrusting: false, speed: 0,
      },
      planets: makePlanets(random),
      asteroids: makeAsteroids(random),
      particles: [],
      scan: null,
      stormX: STORM_START_X,
      log: [{ text: 'Lantern Station: survey the twelve worlds, then come home.', value: 0 }],
      over: false,
      won: false,
      reason: '',
      tip: '',
      shopOpen: false,
      docked: false,
      hitCooldown: 0,
      refuelCooldown: 0,
      repairCooldown: 0,
      stormWarned: false,
    };
  }

  state = fresh();

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length > 220) return;
      const a = Math.random() * Math.PI * 2;
      const v = Math.random() * speed;
      state.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0, maxLife: 0.5 + Math.random() * 0.6,
        size: 1.5 + Math.random() * 2.5, color,
      });
    }
  }

  function nearestUnscanned() {
    let best = null;
    let bestD = Infinity;
    for (const p of state.planets) {
      if (p.scanned) continue;
      const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y) - p.r;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { planet: best, dist: bestD };
  }

  function finishScan(planet) {
    planet.scanned = true;
    state.scannedCount += 1;
    let value = planet.value;
    if (state.beacon) value = Math.round(value * 1.25);
    state.credits += value;
    let text = `${planet.name} surveyed: +${value} credits. ${planet.note}`;
    if (planet.special === 'fuel') {
      state.fuel = Math.min(state.fuelMax, state.fuel + 30);
      text += ' Fuel ice loaded: +30 fuel.';
    }
    if (planet.special === 'derelict') {
      state.credits += 80;
      text += ' Derelict freighter: +80 credits salvaged.';
    }
    if (planet.special === 'beacon') {
      state.beacon = true;
      text += ' Beacon lit: all later surveys pay 25% more.';
    }
    state.log.unshift({ text, value });
    state.log = state.log.slice(0, 8);
    burst(planet.x, planet.y, '#ffd166', 26, 120);
    return value;
  }

  function endRun(won, reason, tip) {
    state.over = true;
    state.won = won;
    state.reason = reason;
    state.tip = tip;
    state.shopOpen = false;
    state.scan = null;
  }

  function step(dt, ctrl, paused) {
    if (state.over || paused) return 0;
    let events = 0;
    state.time += dt;
    state.stormX -= STORM_SPEED * dt;
    state.hitCooldown = Math.max(0, state.hitCooldown - dt);
    state.refuelCooldown = Math.max(0, state.refuelCooldown - dt);
    state.repairCooldown = Math.max(0, state.repairCooldown - dt);

    // The storm front eats the map from the right. It warns once, then it
    // is the clock the player is racing.
    if (!state.stormWarned && state.stormX < 1000) {
      state.stormWarned = true;
      state.log.unshift({ text: 'Storm front sighted on the far edge. It will reach the station.', value: 0 });
      state.log = state.log.slice(0, 8);
    }
    if (state.stormX <= STATION_X + 22) {
      endRun(false, 'The storm took Lantern Station.', 'Scan the outer worlds earlier, then come home while the storm is still far.');
      return EVENT_OVER;
    }

    updateShip(state, ctrl, dt);
    const ship = state.ship;
    if (!state.docked) state.emergencyUsed = false;

    // Thrust sparks trail behind the ship.
    if (ship.thrusting && Math.random() < 0.5) {
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
        vx: -Math.cos(ship.angle) * 40 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(ship.angle) * 40 + (Math.random() - 0.5) * 30,
        life: 0, maxLife: 0.4, size: 2, color: '#ffb347',
      });
    }

    // Scanning: start with E or Space near a world, hold range for a second.
    if (ctrl.scan && !state.scan && state.fuel >= SCAN_FUEL) {
      const { planet, dist } = nearestUnscanned();
      if (planet && dist <= state.scannerRange) {
        state.scan = { planet, progress: 0 };
        state.fuel -= SCAN_FUEL;
        events |= EVENT_SCAN;
      }
    }
    if (state.scan) {
      const p = state.scan.planet;
      const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.r;
      if (d > state.scannerRange * 1.3 || p.scanned) {
        state.scan = null;
      } else {
        state.scan.progress += dt / SCAN_TIME;
        if (state.scan.progress >= 1) {
          state.scan = null;
          finishScan(p);
          events |= EVENT_DISCOVER | EVENT_SCAN;
        }
      }
    }

    // Docked services at Lantern Station: refuel, repair, shop. Each press
    // is one purchase, so a held key cannot buy the same fuel twice in a
    // frame: a short cooldown stands in for the key edge the autopilot
    // does not have.
    if (state.docked) {
      if (ctrl.refuel && state.refuelCooldown <= 0) {
        if (state.credits >= REFUEL_COST && state.fuel < state.fuelMax) {
          state.credits -= REFUEL_COST;
          state.fuel = Math.min(state.fuelMax, state.fuel + REFUEL_AMOUNT);
          state.refuelCooldown = 0.5;
          state.log.unshift({ text: `Refuelled +${REFUEL_AMOUNT} fuel for ${REFUEL_COST} credits.`, value: 0 });
          state.log = state.log.slice(0, 8);
        } else if (state.fuel <= 15 && !state.emergencyUsed) {
          // No pilot gets stranded at home: an empty tank at the station
          // always buys a small emergency load, once per visit.
          state.emergencyUsed = true;
          state.fuel = Math.min(state.fuelMax, state.fuel + 25);
          state.refuelCooldown = 0.5;
          state.log.unshift({ text: 'Station emergency fuel: +25, no charge. Fly careful.', value: 0 });
          state.log = state.log.slice(0, 8);
        } else if (!state.loanUsed && state.fuel < state.fuelMax) {
          state.loanUsed = true;
          state.fuel = Math.min(state.fuelMax, state.fuel + 20);
          state.refuelCooldown = 0.5;
          state.log.unshift({ text: 'Station loan: +20 fuel, no charge. Fly careful.', value: 0 });
          state.log = state.log.slice(0, 8);
        }
      }
      if (ctrl.repair && state.repairCooldown <= 0 && state.credits >= REPAIR_COST && state.hull < state.hullMax) {
        state.credits -= REPAIR_COST;
        state.hull = state.hullMax;
        state.repairCooldown = 0.5;
        state.log.unshift({ text: `Hull repaired for ${REPAIR_COST} credits.`, value: 0 });
        state.log = state.log.slice(0, 8);
      }
      if (ctrl.shop) state.shopOpen = !state.shopOpen;
    } else if (ctrl.shop) {
      state.shopOpen = false;
    }

    // Asteroids drift and bounce off the belt edges. A hit costs hull and
    // throws the ship sideways, so the belt is a real route decision.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < ASTEROID_BELT.x0 || rock.x > ASTEROID_BELT.x1) rock.vx *= -1;
      if (rock.y < ASTEROID_BELT.y0 || rock.y > ASTEROID_BELT.y1) rock.vy *= -1;
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.r + SHIP_RADIUS && state.hitCooldown <= 0) {
        state.hull -= ASTEROID_HIT;
        state.hitCooldown = 1;
        const a = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(a) * 160;
        ship.vy += Math.sin(a) * 160;
        burst(ship.x, ship.y, '#ff6b5e', 18, 140);
        state.log.unshift({ text: `Asteroid hit: -${ASTEROID_HIT} hull.`, value: 0 });
        state.log = state.log.slice(0, 8);
        events |= EVENT_HIT;
      }
    }

    // Inside the storm the hull burns.
    if (ship.x > state.stormX - 8) {
      state.hull -= 6 * dt;
      if (Math.random() < 0.2) {
        state.particles.push({
          x: ship.x, y: ship.y,
          vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
          life: 0, maxLife: 0.3, size: 2, color: '#ff8c42',
        });
      }
    }

    // Particles age out.
    for (const pt of state.particles) {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life < pt.maxLife);

    // Endings, checked in the order a pilot would feel them.
    if (state.hull <= 0) {
      state.hull = 0;
      endRun(false, 'Hull broke apart.', 'Buy hull plating at the station, and slow down through the asteroid belt.');
      return events | EVENT_OVER;
    }
    if (state.fuel <= 0 && ship.speed < 10 && !state.docked) {
      endRun(false, 'Out of fuel, adrift in the Veil.', 'Refuel at Lantern Station before the long crossings, and scan Frostbite for fuel ice.');
      return events | EVENT_OVER;
    }
    if (state.scannedCount === PLANETS.length && state.docked) {
      const score = state.credits + Math.round(stormTimeLeft()) * 2 + Math.round(state.hull);
      endRun(true, `Survey complete. ${state.credits} credits banked, score ${score}.`, 'Fly it again and beat the storm by a wider margin.');
      return events | EVENT_WIN | EVENT_OVER;
    }
    return events;
  }

  function stormTimeLeft() {
    return Math.max(0, (state.stormX - STATION_X) / STORM_SPEED);
  }

  function reset() {
    const keepRandom = state.seedRandom;
    state = fresh();
    state.seedRandom = keepRandom;
  }

  return {
    get state() {
      return state;
    },
    step,
    reset,
    stormTimeLeft,
    nearestUnscanned,
    burst,
    station() {
      return { x: STATION_X, y: STATION_Y, r: STATION_RADIUS, dockDist: DOCK_DIST };
    },
  };
}

export function createWorldWithSeed(seed) {
  return createWorld(createRandom(seed));
}
