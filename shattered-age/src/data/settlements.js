// Settlement tiers and buildings.
export const TIERS = [
  { name: 'Hamlet', cap: 6, r: 4, slots: 2 }, { name: 'Village', cap: 12, r: 5, slots: 3, work: 40, coin: 25, fuel: 8 }, { name: 'Town', cap: 22, r: 6, slots: 5, work: 90, coin: 70, fuel: 20 },
  { name: 'Large Town', cap: 36, r: 7, slots: 7, work: 180, coin: 160, fuel: 45, tech: 'masonry' }, { name: 'Minor City', cap: 55, r: 8.2, slots: 9, work: 360, coin: 380, fuel: 90, tech: 'drains' },
  { name: 'City', cap: 80, r: 9.5, slots: 11, work: 720, coin: 800, fuel: 160, tech: 'vault' }, { name: 'Large City', cap: 115, r: 11, slots: 13, work: 1400, coin: 1700, fuel: 280, tech: 'bureau' }, { name: 'Metropolis', cap: 165, r: 13, slots: 16, work: 2600, coin: 3200, fuel: 480, tech: 'sanitation' }
];

// Every building is a line of five levels. One line takes one slot however high it is built.
// does: what each level adds to the settlement. techs: what each level waits for.
export const BUILDINGS = {
  fields: { name: 'Farms', levels: ['Cleared fields', 'Ditched fields', 'Three-field farms', 'Enclosed farms', 'Machine farms'], techs: [null, 'irrigation', 'rotation', 'enclosure', 'tractors'], about: 'More food from the same ground.', does: { food: .24 } },
  woods: { name: 'Fuel yard', levels: ['Woodcutters', 'Charcoal burners', 'Peat and timber yard', 'Coal yard', 'Power station'], techs: [null, 'smelting', 'guilds', 'coal', 'electric'], about: 'Fuel for hearths, forges and engines.', does: { fuel: .4, fuelFlat: .35 } },
  smithy: { name: 'Workshops', levels: ['Hide and flint yard', 'Smithy', 'Armourers’ row', 'Arsenal', 'Arms works'], techs: [null, 'smelting', 'guilds', 'boring', 'assembly'], about: 'Turns fuel and labour into equipment for soldiers and builders.', does: { equip: .55 } },
  market: { name: 'Market', levels: ['Barter ground', 'Market', 'Cloth hall', 'Exchange', 'Banking house'], techs: [null, 'coinage', 'guilds', 'credit', 'bourse'], about: 'More coin from every household, and better prices abroad.', does: { coin: .24, trade: .1 } },
  school: { name: 'School', levels: ['Elders’ circle', 'Scribes’ house', 'Academy', 'University', 'Institute'], techs: [null, 'writing', 'library', 'printing', 'method'], about: 'Research, and a better class of adviser.', does: { research: .5, researchFlat: .25 } },
  meeting: { name: 'Meeting place', levels: ['Meeting stones', 'Theatre', 'Moot hall', 'Coffee houses', 'Picture palace'], techs: [null, 'drama', 'charter', 'press', 'electric'], about: 'Cohesion, which spreads along the roads to everybody else.', does: { cohesion: 6, tolerance: 2.5 } },
  masons: { name: 'Builders', levels: ['Builders’ yard', 'Masons’ yard', 'Masons’ lodge', 'Engineers', 'Steam cranes'], techs: [null, 'masonry', 'vault', 'canals', 'steam'], about: 'Everything here is built faster.', does: { build: .35 } },
  barracks: { name: 'Barracks', levels: ['Muster field', 'Barracks', 'Drill yard', 'Garrison', 'War college'], techs: [null, 'drill', 'chivalry', 'musket', 'staff'], about: 'Trains more at once, and trains them better. A garrison defends the settlement.', does: { train: 1, garrison: 1, tolerance: 2 } },
  walls: { name: 'Walls', levels: ['Palisade', 'Stone walls', 'Great walls', 'Star fort', 'Concrete forts'], techs: [null, 'masonry', 'vault', 'bastion', 'concrete'], about: 'Armies must lay siege, or bring engines.', does: { walls: 1, tolerance: 1 } },
  granary: { name: 'Stores', levels: ['Storage pits', 'Granary', 'Tithe barn', 'Warehouses', 'Cold stores'], techs: [null, 'pottery', 'rotation', 'canals', 'electric'], about: 'Holds more, lasts longer under siege, and moves goods faster along the network.', does: { store: .7, conduct: .3, growth: .04 } },
  healer: { name: 'Healers', levels: ['Herb garden', 'Bath house', 'Infirmary', 'Hospital', 'Clinic'], techs: [null, 'drains', 'physic', 'sanitation', 'vaccine'], about: 'People come, and fewer of them die.', does: { growth: .16, heal: .2 } },
  harbour: { name: 'Harbour', levels: ['Jetty', 'Harbour', 'Dockyard', 'Naval yard', 'Steam docks'], techs: ['boats', 'sails', 'caravel', 'frigate', 'steamship'], coast: 1, about: 'Ships, fish, and trade across the water.', does: { foodFlat: 1.1, trade: .12, ships: 1 } },
  mine: { name: 'Mine and works', levels: ['Diggings', 'Shafts', 'Pumped mine', 'Blasted mine', 'Machine mine'], techs: [null, 'smelting', 'guilds', 'powder', 'steam'], deposit: 1, about: 'Brings in every known deposit on this settlement’s land.', does: { mine: .5 } },
  shrine: { name: 'House of the Current', levels: ['Wise woman’s hut', 'Hedge school', 'Lodge', 'Tower', 'Resonance hall'], techs: ['omens', 'runes', 'lodge', 'starcraft', 'resonance'], about: 'Magic. Scrying, storms and wards begin here.', does: { magic: 1, researchFlat: .3 } },
  embassy: { name: 'Guest house', levels: ['Pilgrims’ rest', 'Embassy', 'Players’ company', 'Salon', 'Foreign bureau'], techs: ['roads', 'envoys', 'drama', 'press', 'telegraph'], about: 'Your songs and your listeners travel abroad. Espionage grows with culture.', does: { culture: 1 } },
  palace: { name: 'Seat of rule', levels: ['Great hall', 'Palace', 'Chancery', 'Ministry', 'Government quarter'], techs: [null, 'writing', 'charter', 'bureau', 'telegraph'], capital: 1, about: 'Far settlements put up with more. Helps the whole kingdom.', does: { reach: 7, cohesion: 5, tolerance: 4 } }
};
export const LEVEL_COST = [{ work: 26, coin: 26 }, { work: 70, coin: 80 }, { work: 190, coin: 240 }, { work: 480, coin: 620 }, { work: 1100, coin: 1500 }];
