// The station shop: four upgrades and a repair, each with a cost shown before
// the player pays. Buying is a route decision, not a reflex: a scanner pays
// for itself on far worlds, a big tank lets the ship stay out longer, and a
// hull plate is the difference between one asteroid hit and two.
export const UPGRADES = [
  { id: 'scanner', name: 'Scanner Mk II', cost: 120, text: 'Scan range 90 to 140. Reach a world without parking on it.' },
  { id: 'tank', name: 'Big Tank', cost: 100, text: 'Fuel tank 150 to 220, and +50 fuel now.' },
  { id: 'ion', name: 'Ion Drive', cost: 140, text: 'Thrust burns half the fuel. Long crossings get cheap.' },
  { id: 'plating', name: 'Hull Plating', cost: 110, text: 'Hull 100 to 150, repaired to full.' },
];

export function canBuy(state, id) {
  if (state.upgrades[id]) return false;
  const item = UPGRADES.find((u) => u.id === id);
  return !!item && state.credits >= item.cost && state.docked;
}

export function buyUpgrade(state, id) {
  const item = UPGRADES.find((u) => u.id === id);
  if (!item || state.upgrades[id] || state.credits < item.cost || !state.docked) return false;
  state.credits -= item.cost;
  state.upgrades[id] = true;
  if (id === 'scanner') state.scannerRange = 140;
  if (id === 'tank') {
    state.fuelMax = 220;
    state.fuel = Math.min(220, state.fuel + 50);
  }
  if (id === 'ion') state.thrustCost = 0.5;
  if (id === 'plating') {
    state.hullMax = 150;
    state.hull = 150;
  }
  state.log.unshift({ text: `Bought ${item.name} for ${item.cost} credits.`, value: 0 });
  state.log = state.log.slice(0, 8);
  return true;
}
