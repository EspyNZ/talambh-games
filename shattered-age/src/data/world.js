// The world's things: goods, deposits, natural landmarks, megastructures. All names and lore are here so that they are easy to change.
// Biome numbers are those of B in sim/mapgen.js: 2 grass 3 plain 4 forest 5 hill 6 mountain 7 desert 8 tundra 9 snow 10 marsh 11 ash wood.

export const GAME = { title: 'The Shattered Age', strap: 'A grand strategy of Talambh', start: -1000, end: 1900, bcHint: 'Years are counted from the founding of Cathair' };

// Goods. flow: carried by the osmosis network between settlements. Others are counted once for the whole kingdom.
export const GOODS = {
  food: { name: 'Food', flow: 1, price: 1 }, fuel: { name: 'Fuel', flow: 1, price: 1.2 }, equip: { name: 'Equipment', flow: 1, price: 2.4 },
  copper: { name: 'Copper and tin', price: 3.5 }, iron: { name: 'Iron', price: 4 }, horses: { name: 'Horses', price: 4.5 }, marble: { name: 'Marble', price: 3.5 }, spice: { name: 'Spice', price: 6 },
  salt: { name: 'Salt', price: 3 }, star: { name: 'Starstone', price: 9, about: 'Glass fallen from the sky, or left by the elves. Magic clings to it.' },
  coal: { name: 'Coal', price: 4 }, nitre: { name: 'Saltpetre', price: 5 }, oil: { name: 'Rock oil', price: 8 }
};
export const STRATEGIC = Object.keys(GOODS).filter(k => !GOODS[k].flow);
export const FLOWS = ['food', 'fuel', 'equip'];

// per: how many on a thousand cells of land. in: how likely each kind of ground is. see: the research that lets people know what they are looking at.
export const DEPOSITS = {
  copper: { per: .95, in: { 5: 1, 6: .3, 7: .2, 8: .3 }, see: null }, iron: { per: 1.0, in: { 5: 1, 6: .4, 4: .15, 10: .5, 8: .4 }, see: 'iron' },
  horses: { per: .9, in: { 3: 1, 2: .45, 8: .25 }, see: null }, marble: { per: .6, in: { 5: .7, 3: .2, 7: .3, 6: .1 }, see: null },
  salt: { per: .7, in: { 7: .5, 10: .8, 3: .2, 9: .3, 8: .3 }, see: null }, spice: { per: .55, in: { 7: .5, 4: .25, 10: .4, 3: .15 }, see: null },
  star: { per: .5, in: { 6: .3, 11: 1, 9: .5, 7: .25, 5: .2 }, see: 'omens' }, coal: { per: .9, in: { 5: 1, 4: .3, 10: .3, 8: .3 }, see: 'coal' },
  nitre: { per: .6, in: { 7: 1, 3: .5, 5: .2, 10: .3 }, see: 'powder' }, oil: { per: .5, in: { 7: 1, 8: .5, 10: .4, 3: .2 }, see: 'oil' }
};

// Natural landmarks. Whoever owns the ground has the gift. gift: kingdom modifiers.
export const LANDMARKS = {
  redstump: { name: 'The stump of the Red Tree', about: 'As wide as a town. Promises made here still hold.', in: [4, 2], inland: 8, gift: { cohesion: 4, opinion: 4 }, model: 'stump' },
  firemount: { name: 'The Smoking Mountain', about: 'It grumbles, and the ash makes good soil.', in: [6, 5], inland: 3, gift: { food: .06, equip: .06 }, model: 'volcano' },
  towers: { name: 'The Singing Towers', about: 'What is left of an elven citadel. On windy nights it still sings.', in: [2, 3, 7, 11], inland: 2, gift: { research: .08, magic: .15 }, model: 'towers' },
  giants: { name: 'The Sleeping Giants', about: 'Two hills shaped like brothers who fell asleep wrestling.', in: [5, 2, 3], inland: 4, gift: { morale: .06 }, model: 'giants' },
  falls: { name: 'The Thousand Steps', about: 'A river that goes down a mountain like a staircase.', in: [5, 6], inland: 4, gift: { growth: .08, fuel: .05 }, model: 'falls' },
  stones: { name: 'The Counting Stones', about: 'Nobody has ever counted them twice and got the same number.', in: [2, 3, 8], inland: 2, gift: { magic: .2, research: .04 }, model: 'stones' },
  bones: { name: 'The Dragon’s Ribs', about: 'You can walk a cart between them.', in: [7, 9, 3, 8], inland: 2, gift: { morale: .04, opinion: 3 }, model: 'ribs' },
  glasslake: { name: 'The Star Crater', about: 'Something fell here. The sand is glass for a mile around.', in: [7, 3, 8], inland: 4, gift: { magic: .25 }, model: 'crater' },
  greatoak: { name: 'The Oldest Oak', about: 'It remembers the morning of the world. Ask first.', in: [4, 11], inland: 3, gift: { tolerance: 5, cohesion: 2 }, model: 'oak' },
  arch: { name: 'The Sea Gate', about: 'A stone arch that a fleet can sail under.', in: [2, 3, 5, 4], inland: 0, gift: { trade: .1 }, model: 'arch' },
  descent: { name: 'The Descent', about: 'A shaft so deep that pigeons are born, live and die in it. There is water at the bottom.', in: [7, 3], inland: 4, gift: { growth: .06, trade: .06 }, model: 'well' }
};
// Places on the map of Talambh, as shares of its width and height. These were put in by eye from the lore.
export const TALAMBH_LANDMARKS = [['redstump', .33, .62], ['firemount', .19, .715], ['towers', .84, .47], ['giants', .2, .37], ['falls', .545, .41], ['stones', .1, .345], ['bones', .62, .2], ['glasslake', .525, .578], ['greatoak', .305, .705], ['arch', .29, .505], ['descent', .6, .525]];

// Megastructures. Only one of each can stand in the world.
export const WONDERS = {
  ziggurat: { name: 'The Blue Gate', about: 'Forty cubits of glazed brick, the colour of the sky.', tech: 'masonry', cost: { work: 420, coin: 200 }, needs: { }, gift: { cohesion: 5, build: .08 }, model: 'gate' },
  theatre: { name: 'The Speaking Theatre', about: 'A whisper on the stage is heard in the last row.', tech: 'drama', cost: { work: 520, coin: 300 }, needs: { marble: 30 }, gift: { cohesion: 6, culture: .25 }, model: 'theatre' },
  parthen: { name: 'The Temple of the Morning', about: 'Every column leans by a finger’s width, so that they all look straight.', tech: 'geometry', cost: { work: 700, coin: 420 }, needs: { marble: 60 }, gift: { tolerance: 6, opinion: 6 }, model: 'temple' },
  light: { name: 'The Great Light', about: 'Ships see it a day before they see the land.', tech: 'lighthouse', cost: { work: 600, coin: 380 }, needs: { marble: 25 }, coast: 1, gift: { trade: .18, navy: .1 }, model: 'light' },
  library: { name: 'The House of Tablets', about: 'Anybody may read here. Nobody may take anything out.', tech: 'library', cost: { work: 760, coin: 520 }, needs: { }, gift: { research: .14 }, model: 'library' },
  colossus: { name: 'The Oath-Giver', about: 'A bronze ploughman a hundred feet high, with his hand raised.', tech: 'casting', cost: { work: 900, coin: 700 }, needs: { copper: 120 }, gift: { morale: .08, cohesion: 5 }, model: 'colossus' },
  cathedral: { name: 'The Hall of Roots', about: 'Two hundred years in the building. The masons’ grandchildren put on the roof.', tech: 'vault', cost: { work: 1500, coin: 1100 }, needs: { marble: 80 }, gift: { cohesion: 9, tolerance: 4 }, model: 'cathedral' },
  lock: { name: 'The Great Lock', about: 'It lifts a loaded ship as high as a church, and nobody spills their beer.', tech: 'canals', cost: { work: 1700, coin: 1500 }, needs: { iron: 60 }, coast: 1, gift: { trade: .25, coin: .05 }, model: 'lock' },
  orrery: { name: 'The Star Engine', about: 'A brass sky, wound up every evening by two apprentices.', tech: 'starcraft', cost: { work: 1600, coin: 1400 }, needs: { star: 70, copper: 60 }, gift: { magic: .5, research: .08 }, model: 'orrery' },
  exhibition: { name: 'The Crystal Hall', about: 'The whole world came to see it, and then went home and wanted one.', tech: 'steel', cost: { work: 3200, coin: 3000 }, needs: { iron: 200 }, gift: { trade: .2, culture: .3, opinion: 6 }, model: 'crystal' },
  tower: { name: 'The Iron Needle', about: 'The painters hated it. Now they paint it.', tech: 'electric', cost: { work: 4200, coin: 4200 }, needs: { iron: 320 }, gift: { cohesion: 8, research: .1, sight: 6 }, model: 'needle' }
};
