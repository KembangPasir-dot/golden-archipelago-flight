// Golden Archipelago — campaign data: 12 sorties, 18 stages, 4 aircraft,
// 18 refits, 20 pilot feats. Mission kinds: drop (food aid), rescue, strike.

export const AIRCRAFT = [
  { id: 'kestrel', name: 'KESTREL K-2', role: 'Light bush plane · water landings', color: '#ffd23f', accent: '#e4572e',
    maxSpeed: 62, climb: 9, turn: 1.15, hull: 100, cargo: 6, missiles: 4, seaplane: true, jet: false,
    desc: 'Slow, forgiving, lands on water. Perfect for aid drops and rescues.' },
  { id: 'albatross', name: 'ALBATROSS A-7', role: 'Twin-engine hauler · big cargo', color: '#f4f1de', accent: '#2a9d8f',
    maxSpeed: 74, climb: 8, turn: 0.9, hull: 140, cargo: 12, missiles: 6, seaplane: true, jet: false,
    desc: 'Carries twice the aid crates and shrugs off turbulence.' },
  { id: 'falcon', name: 'FALCON F-9', role: 'Fast strike jet · heavy missiles', color: '#e63946', accent: '#f1fa8c',
    maxSpeed: 118, climb: 16, turn: 1.35, hull: 90, cargo: 3, missiles: 12, seaplane: false, jet: true,
    desc: 'Built to flatten enemy bases. Touchy at low speed — mind the stall.' },
  { id: 'condor', name: 'CONDOR C-1', role: 'Golden flagship · balanced ace', color: '#ff9f1c', accent: '#5e239d',
    maxSpeed: 92, climb: 12, turn: 1.2, hull: 120, cargo: 8, missiles: 8, seaplane: true, jet: true,
    desc: 'The archipelago legend: fast, tough, lands anywhere.' },
];

// Each sortie: stages run in order; every stage is one objective leg.
export const SORTIES = [
  { name: 'First Light over Tern Bay', island: 'Tern Bay', weather: 'golden', reward: 300,
    stages: [ { kind: 'drop', n: 2, label: 'Drop 2 food crates on the beach village' },
              { kind: 'land', label: 'Land back at Tern Bay strip' } ] },
  { name: 'Fishermen in the Swell', island: 'Coral Shoals', weather: 'breeze', reward: 420,
    stages: [ { kind: 'rescue', n: 1, label: 'Water-land beside the stranded boat, pick up the crew' },
              { kind: 'land', label: 'Bring them home to Coral Shoals' } ] },
  { name: 'Smoke over Kite Island', island: 'Kite Island', weather: 'golden', reward: 650,
    stages: [ { kind: 'strike', n: 3, label: 'Destroy the 3 raider huts and their missile post' },
              { kind: 'land', label: 'Return to Kite Island runway' } ] },
  { name: 'Monsoon Post', island: 'Raincap Isle', weather: 'rain', reward: 700,
    stages: [ { kind: 'drop', n: 3, label: 'Drop 3 aid crates through the rain' },
              { kind: 'rescue', n: 1, label: 'Pick up the lighthouse keeper' },
              { kind: 'land', label: 'Land at Raincap in the wet' } ] },
  { name: 'Crosswind Courier', island: 'Gullspine', weather: 'crosswind', reward: 800,
    stages: [ { kind: 'drop', n: 3, label: 'Thread the crosswind, drop 3 crates' },
              { kind: 'land', label: 'Crab-landing at Gullspine' } ] },
  { name: 'The Sunken Convoy', island: 'Amber Atoll', weather: 'breeze', reward: 950,
    stages: [ { kind: 'rescue', n: 2, label: 'Rescue 2 crews from the reef wrecks' },
              { kind: 'land', label: 'Land at Amber Atoll' } ] },
  { name: 'Harbour Guns', island: 'Port Saffron', weather: 'golden', reward: 1200,
    stages: [ { kind: 'strike', n: 5, label: 'Silence 5 harbour guns and SAM posts' },
              { kind: 'drop', n: 2, label: 'Drop relief crates to the port town' },
              { kind: 'land', label: 'Land at Port Saffron' } ] },
  { name: 'Eye of the Storm', island: 'Cyclone Cay', weather: 'tornado', reward: 1400,
    stages: [ { kind: 'drop', n: 2, label: 'Drop aid — keep clear of the tornado!' },
              { kind: 'land', label: 'Land at Cyclone Cay before it turns' } ] },
  { name: 'Nightfall Evacuation', island: 'Ember Rock', weather: 'overcast', reward: 1500,
    stages: [ { kind: 'rescue', n: 3, label: 'Evacuate 3 groups from Ember Rock' },
              { kind: 'land', label: 'Land at the Ember Rock strip' } ] },
  { name: 'Missile Ridge', island: 'Violet Ridge', weather: 'crosswind', reward: 1800,
    stages: [ { kind: 'strike', n: 6, label: 'Destroy the ridge base: 6 targets, dodge SAMs' },
              { kind: 'land', label: 'Return over the ridge' } ] },
  { name: 'The Golden Run', island: 'Sunspire', weather: 'golden', reward: 2200,
    stages: [ { kind: 'drop', n: 4, label: 'Four villages, four perfect drops' },
              { kind: 'rescue', n: 1, label: 'Pick up the Sunspire medic' },
              { kind: 'land', label: 'Grease it onto Sunspire runway' } ] },
  { name: 'Archipelago Dawn — Final', island: 'Crown Island', weather: 'tornado', reward: 3500,
    stages: [ { kind: 'strike', n: 6, label: 'Break the Crown Island fortress' },
              { kind: 'drop', n: 3, label: 'Drop the victory aid convoy' },
              { kind: 'rescue', n: 1, label: 'Rescue the harbour master' },
              { kind: 'land', label: 'Final landing at Crown Island' } ] },
];

export const REFITS = [
  ['Reinforced Hull', '+25 hull'], ['Turbocharger', '+8% top speed'], ['Big Cargo Bay', '+4 crates'],
  ['Missile Racks', '+4 missiles'], ['Storm Gyro', 'half turbulence shake'], ['Flap Kit', 'slower stall'],
  ['Golden Prop', '+12% climb'], ['Sealed Floats', 'gentler water landings'], ['Radar Dome', 'targets shown farther'],
  ['Armour Plating', 'SAMs hurt 40% less'], ['Drop Computer', 'drop predictor line'], ['Rescue Hoist', 'pickup from a hover'],
  ['Afterburner', 'Shift = boost'], ['Wing Fences', '+15% turn rate'], ['Fuel Bladder', '+50% fuel'],
  ['Night Lamps', 'brighter instruments'], ['Shock Struts', 'hard landings forgiven'], ['Ace Paint', '+10% score'],
];

export const FEATS = [
  'First Flight', 'Perfect Drop', 'Water Landing', 'Storm Rider', 'Tornado Dodger',
  'Base Breaker', 'SAM Dodger', 'Greased Landing (S grade)', 'Crosswind Crab', 'Rain Runner',
  'Rescue x5', 'Rescue x15', 'Crates x25', 'Targets x25', 'Sortie Ace (no damage)',
  'Golden Hour (finish at sunset)', 'All 4 Aircraft Flown', 'Campaign Halfway', 'Archipelago Hero', 'Legend of the Isles',
];

export const WEATHERS = {
  golden:    { label: 'Golden clear', wind: 2,  turb: 0.05, rain: 0,    dark: 0 },
  breeze:    { label: 'Sea breeze',   wind: 6,  turb: 0.18, rain: 0,    dark: 0.05 },
  overcast:  { label: 'Overcast dusk',wind: 8,  turb: 0.3,  rain: 0.15, dark: 0.45 },
  rain:      { label: 'Monsoon rain', wind: 10, turb: 0.45, rain: 1,    dark: 0.35 },
  crosswind: { label: 'Hard crosswind',wind: 16,turb: 0.55, rain: 0.2,  dark: 0.15 },
  tornado:   { label: 'TORNADO',      wind: 14, turb: 0.7,  rain: 0.6,  dark: 0.3 },
};
