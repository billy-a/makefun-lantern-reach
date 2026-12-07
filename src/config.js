// Lantern Reach: the numbers and the map. One place for every tuneable value,
// so a balance change is one edit here, not a hunt through the sim.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const BEST_KEY = 'lantern-reach-best';

export const FUEL_MAX = 150;
export const HULL_MAX = 100;
export const SHIP_RADIUS = 14;
export const THRUST = 260;
export const DRAG = 0.3;
export const MAX_SPEED = 260;
export const SCAN_RANGE = 90;
export const SCAN_TIME = 1.0;
export const SCAN_FUEL = 2;
export const REFUEL_AMOUNT = 50;
export const REFUEL_COST = 5;
export const REPAIR_COST = 30;
export const STORM_SPEED = 3.2;
export const STORM_START_X = 1320;
export const STATION_X = 90;
export const STATION_Y = 360;
export const STATION_RADIUS = 26;
export const DOCK_DIST = 78;

// Twelve worlds in three rings. Inner worlds are close and cheap, outer worlds
// pay more and sit nearer the storm. Three worlds carry a special find that
// changes the route: fuel ice, a derelict, and an old beacon.
export const PLANETS = [
  { name: 'Brine', x: 262, y: 178, r: 22, color: '#3fa7d6', dark: '#1d5f86', value: 40, kind: 'ocean', note: 'Salt seas under thin cloud.' },
  { name: 'Tumbleweed', x: 332, y: 522, r: 20, color: '#d9b380', dark: '#8a6a3f', value: 45, kind: 'steppe', note: 'Dry grass plains, old river beds.' },
  { name: 'Glassfield', x: 472, y: 238, r: 18, color: '#9fe8e0', dark: '#4d8f8a', value: 55, kind: 'crystal', note: 'Crystal flats that sing in the wind.' },
  { name: 'Emberwick', x: 522, y: 542, r: 24, color: '#e07a4f', dark: '#7e3a1d', value: 60, kind: 'volcanic', note: 'Warm foothills, slow lava flows.' },
  { name: 'Frostbite', x: 642, y: 148, r: 22, color: '#cfe8ff', dark: '#6d93b8', value: 90, kind: 'ice', note: 'Fuel ice under the snow.', special: 'fuel' },
  { name: 'Mire', x: 702, y: 482, r: 20, color: '#7fb069', dark: '#3e5c33', value: 95, kind: 'swamp', note: 'Green swamp moon, heavy rain.' },
  { name: 'Rusthaven', x: 822, y: 298, r: 24, color: '#c65b3c', dark: '#6e2f1c', value: 110, kind: 'desert', note: 'Red desert, rusted dunes.' },
  { name: 'Choir', x: 882, y: 562, r: 20, color: '#a78bfa', dark: '#5b3f9e', value: 120, kind: 'ringed', note: 'A derelict freighter in its rings.', special: 'derelict' },
  { name: 'Hollow Star', x: 980, y: 168, r: 22, color: '#9aa5b1', dark: '#4a5560', value: 170, kind: 'rock', note: 'Dark rock, hollow caves.' },
  { name: 'Verdant Deep', x: 1020, y: 432, r: 24, color: '#2f9e6e', dark: '#14532f', value: 180, kind: 'jungle', note: 'Jungle world, thick canopy.' },
  { name: 'Stormwall', x: 1080, y: 258, r: 20, color: '#e8c547', dark: '#8a6d1d', value: 200, kind: 'storm', note: 'Lightning world, bright bands.' },
  { name: 'Last Light', x: 1120, y: 582, r: 22, color: '#c4b5fd', dark: '#6d5aa8', value: 240, kind: 'giant', note: 'An ancient beacon, still lit.', special: 'beacon' },
];

export const ASTEROID_COUNT = 14;
export const ASTEROID_MIN_R = 8;
export const ASTEROID_MAX_R = 18;
export const ASTEROID_HIT = 18;
export const ASTEROID_BELT = { x0: 600, x1: 1180, y0: 90, y1: 660 };
