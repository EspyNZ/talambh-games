// research.js : what each people can work out, in what order, and what they might stumble on that hurries it along.
// A step takes so many days, one at a time. `after` is the step that has to come first, and two steps can grow out of the same one, so every tree forks. `kit` cannot be had until the step is done
// (it is in sim.js under KIT). Every kind of company can be hired from the first day, in its plain form. What is worked out here is what they can be given.
// `clue` is what an army can find that is worth part of the work, and what is said when it does.
// A step with no `after` and `secret` set is never worked out in the city. It has to be found.
// `fx` is what a step does for everybody at once: MANY are multiplied together, and the rest are added up. Battle ones need a captain on the field.
(function (root) {
  // where things are found. Every country has some of each, so no tree depends on where the player happens to start
  const MINE = ['mines', 'caves', 'cut', 'shoulder', 'longpass', 'gully', 'smelter', 'aldwood'], WOOD = ['timber', 'sable', 'vell'], DEN = ['den', 'hollow', 'thicket', 'northlair', 'eastlair'], TOWN = ['brae', 'kelford', 'skarrow', 'hollin', 'eddrin', 'fair', 'steading'], FRIEND = ['farholm', 'ardmore', 'sandhaven', 'info', 'ashwick', 'moraigh', 'stonefast'], SEA = ['quays', 'wreck', 'light', 'rock', 'camp', 'whale', 'skarrow'], OLD = ['stones', 'redtree', 'table', 'broch', 'steading', 'barrows', 'eddrin', 'info'], CAPITAL = ['cath', 'zik', 'sea', 'toit', 'ibo', 'vamp', 'ur', 'elf', 'drui'];
  const SPEED = [1, 1.35, 1.7, 2.1], MANY = ['pace', 'sight', 'loot', 'mend', 'recruits', 'hire', 'build', 'sail', 'load', 'blade', 'nerve'];
  // `pic` is what stands for the step in the city: a piece of kit, a company of their own, or a building and how far it has come
  const TREES = {
    cath: {
      house: 'lodge', speed: SPEED,                         // the chain of buildings that hurries the work, and by how much at each step of it
      who: 'Your scholars',                                 // who does the work
      first: 'drill',
      branches: [['Infantry and cavalry', ['drill', 'quick', 'repeat', 'mg', 'riders']], ['Guns and steam', ['field', 'grape', 'mortar', 'tank']], ['City', ['surgeon', 'crew', 'charter']], ['Found, never taught', ['plate']]],
      steps: {
        drill: { pic: ['foot', 'extra', 'colours'], name: 'Drill book', days: 4, kit: ['bayonet', 'tall', 'colours'], gives: 'Bayonets, bearskins, and colours and drums.', about: 'Forty pages on which foot goes first. Whoever wrote it had been shot at.', where: 'Old battlefields in the hills', clue: [['field'], .6, 'There is a drill book in the mud with somebody\u2019s name in it. Most of it can still be read.'] },
        quick: { pic: ['foot', 'lock', 'quick'], name: 'Quicklocks', days: 8, after: 'drill', kit: ['quick'], gives: 'Muskets and pistols that reload a quarter faster.', about: 'A lighter spring and one less thing to forget.', where: 'A retired locksmith', clue: [['locksmith'], .6, 'He also lets you copy his drawings, which he has never shown the city.'] },
        repeat: { pic: ['foot', 'lock', 'repeat'], name: 'Repeaters', days: 13, after: 'quick', kit: ['long', 'repeat'], gives: 'Repeaters with five shots in them, and long locks that go through plate.', about: 'The first one worked. The next nine did not, and nobody knows why.', where: 'Farms at the far end of a road', clue: [['farholm'], .6, 'The farmer has a rifled fowling piece his grandmother made. He lets you measure it.'] },
        mg: { pic: ['foot', 'squad', 'mg'], name: 'Machine locks', days: 19, after: 'quick', kit: ['mg'], gives: 'One machine lock for a company of infantry.', about: 'Turn the handle and it keeps going. Letting go of the handle is the hard part.', where: 'Deep in the old mines', clue: [['mines'], .7, 'Something in the deep workings turns by itself and feeds itself with ore. Your scholars want it crated.'] },
        field: { pic: ['guns', 'piece', 'field'], name: 'Field guns', days: 4, kit: ['field'], gives: 'Proper bronze guns for your gun crews. They shoot further, faster and straighter.', about: 'Bronze, wheels, and a sum about how far a thing falls.', where: 'House Mackail at Stonefast', clue: [['stonefast'], .6, 'There are two old guns on the wall, and Alasdair Mackail\u2019s gunner likes to talk.'] },
        grape: { pic: ['guns', 'shot', 'grape'], name: 'Grapeshot and shells', days: 8, after: 'field', kit: ['grape', 'fused', 'bombs'], gives: 'Grapeshot, fused shells, and hand bombs for infantry.', about: 'Mostly a question of when it goes off.', where: 'Robbers\u2019 strongholds', clue: [['stockade'], .6, 'The robbers had been packing nails into jars. Your gunners are embarrassed not to have thought of it.'] },
        mortar: { pic: ['guns', 'piece', 'mortar'], name: 'Siege mortars', days: 13, after: 'field', kit: ['mortar'], gives: 'Mortars that throw over walls from across the field.', about: 'The shell goes up. Everybody has a view on where it comes down.', where: 'The first castle you take', clue: [['castle'], .6, 'From the inside you can see which walls would have been worth hitting, and from where.'] },
        tank: { pic: ['tank', 'sort'], name: 'Boiler plate', days: 19, after: 'mortar', kit: ['boiler', 'rifled', 'cannon'], gives: 'Heavier plate for steam tanks, rifled guns, and shoulder cannons for trolls.', about: 'Twice as much iron, and a boiler that has been spoken to firmly.', where: 'Rath Castle or the Druimhir capital', clue: [['rath', 'drui'], 1, 'There is a war engine under a sheet, finished except for the engine. Your scholars have an engine.'] },
        riders: { pic: ['riders', 'sort'], name: 'Iron Riders', days: 6, after: 'drill', kit: ['carbine', 'lance'], gives: 'Carbines and lances for cavalry.', about: 'Teaching a horse not to mind a bang takes a patient person and a great many bangs.', where: 'Fionn MacLeod', clue: [['macleod'], .6, 'His horses do not even look up when a gun goes off. His groom explains how it is done.'] },
        surgeon: { pic: ['foot', 'extra', 'surgeon'], name: 'Surgeons', days: 4, kit: ['surgeon'], gives: 'A surgeon for any company. More of the fallen live.', about: 'Boil the knife. It sounds like nothing, and it is most of it.', where: 'A holy well', clue: [['well'], .6, 'The woman who keeps the well boils every cloth she uses. She has kept count of who lives.'] },
        crew: { pic: 'mill:2', name: 'Second crew', days: 10, after: 'surgeon', fx: { build: .6 }, gives: 'Every building goes up in three fifths of the time.', about: 'One crew builds while the other argues. Then they swap.', where: 'Mapmakers at Moraigh', clue: [['moraigh'], .6, 'They draw a house before they build it, down to the last nail. The builders at home should see this.'] },
        charter: { pic: 'housing:2', name: 'Town charters', days: 14, after: 'surgeon', fx: { town: .25 }, gives: 'Towns bring in a quarter more gold.', about: 'A town that keeps some of what it earns turns out to earn more.', where: 'Free market towns', clue: [['ardmore'], .6, 'The town runs itself by a charter two hundred years old. The clerk makes you a copy.'] },
        plate: { pic: ['foot', 'body', 'plate'], name: 'Lined greatcoats', days: 1, secret: 1, kit: ['plate', 'barding'], gives: 'Long coats with steel sewn inside, and padded cloths for horses.', about: 'A long wool coat, with strips of some lord\u2019s armour sewn into the lining. It hangs very well.', where: 'The armoury of a castle or a capital', clue: [['castle'], 1, 'The armoury is full of plate that fits nobody. A tailor from Rope Lane asks if she can have all of it, and a very strong needle.'] }
      }
    },
    zik: {
      house: 'lodge', speed: SPEED, who: 'Your sky-readers', first: 'hounds',
      branches: [['Bows and hounds', ['hounds', 'quick', 'repeat', 'dark']], ['Slings and giants', ['sling', 'pots', 'treb', 'giants', 'giantsling']], ['Caves and roads', ['count', 'rope', 'moss']], ['Found, never taught', ['plate']]],
      steps: {
        hounds: { pic: ['riders', 'sort'], name: 'Hound saddles', days: 4, kit: ['carbine', 'lance'], gives: 'Saddle bows and long spears for hound riders.', about: 'You let the hound choose you. If nobody is chosen, you wait until tomorrow and smell different.', where: 'Any beasts\u2019 den', clue: [DEN, .6, 'There is a litter at the back of the den, eyes still shut. One of them follows you out.'] },
        quick: { pic: ['foot', 'lock', 'quick'], name: 'Quick bows', days: 8, after: 'hounds', kit: ['quick', 'long'], gives: 'Bows that shoot a quarter faster, and horn bows that go through armour.', about: 'In a tunnel you only get a second look if the first arrow was quick.', where: 'A timber yard or a mill', clue: [WOOD, .6, 'There is a yew log in the yard that nobody had a use for. Your bowyers sit down next to it and go quiet.'] },
        rope: { pic: 'housing:2', name: 'Rope roads', days: 10, after: 'count', fx: { pace: 1.15 }, gives: 'Every army crosses the map 15% faster.', about: 'A road does not have to be on the ground.', where: 'A pass or a mine', clue: [MINE, .6, 'Somebody strung a rope across the old shaft two hundred years ago, and it still holds. You have the knots copied.'] },
        repeat: { pic: ['foot', 'lock', 'repeat'], name: 'Three-string bows', days: 17, after: 'quick', kit: ['repeat'], gives: 'Bows with three strings, for five arrows in the time of one.', about: 'The third string took eleven years. The first two were easy.', where: 'A friendly village at the end of a road', clue: [FRIEND, .6, 'An old woman here plays an instrument with three strings and one bow. You ask to see how it is tied.'] },
        sling: { pic: ['guns', 'sort'], name: 'Long arms', days: 4, kit: ['field'], gives: 'Bigger stone throwers for your crews. They reach further and load faster.', about: 'The canyon provides the rocks. All you have to add is an opinion about where they should go.', where: 'A quarry', clue: [['quarry'], .6, 'The quarry has a long arm for lifting. Let go at the wrong moment and it throws, and somebody shows you the wrong moment.'] },
        pots: { pic: ['foot', 'squad', 'bombs'], name: 'Spore pots', days: 8, after: 'sling', kit: ['bombs', 'grape', 'fused'], gives: 'Spore pots to throw by hand, and fire pots and baskets of stones for the crews.', about: 'Keep the lid on. That is the entire first lesson.', where: 'A robbers\u2019 stronghold', clue: [['stockade'], .6, 'The cellar is full of the right kind of mould. The robbers thought that it was a problem.'] },
        treb: { pic: ['guns', 'piece', 'mortar'], name: 'Trebuchets', days: 13, after: 'pots', kit: ['mortar', 'rifled'], gives: 'Trebuchets, and stone throwers that reach further.', about: 'The heavy end goes down so that the other end can go up. Everybody knew this. Nobody had built it.', where: 'The first castle or capital you take', clue: [['castle'], .6, 'There is a machine in the yard with a box on one end as big as a house. It is easy to see what the box is for.'] },
        giantsling: { pic: ['brutes', 'lock', 'cannon'], name: 'Great slings', days: 19, after: 'giants', kit: ['cannon', 'axe'], gives: 'Slings and digging axes for deep giants.', about: 'A deep giant can throw a cow. Now it can throw one accurately.', where: 'A troll\u2019s crossing', clue: [['ford', 'toll', 'eastwater', 'gully'], .7, 'There is a dent in the far bank that matches a boulder on this one. Somebody large has been practising.'] },
        count: { pic: 'watchtower:1', name: 'Night count', days: 4, kit: ['tall', 'colours'], fx: { sight: 1.3 }, gives: 'Armies see 30% further. Skull caps, and lamps and drums.', about: 'You count the lights you can see, and then you count the ones that moved.', where: 'A hilltop beacon or a light', clue: [['beacon', 'light', 'rock', 'info', 'sandhaven'], .6, 'From up here you can see where every fire on the plain is, and which of them have no business being there.'] },
        giants: { pic: ['brutes', 'sort'], name: 'Stone posts', days: 8, after: 'sling', kit: ['maul'], gives: 'Stone posts for deep giants to swing.', about: 'A deep giant will hold whatever you put in its hand. The trick is putting something useful there.', where: 'Any mine', clue: [MINE, .6, 'Something at the bottom of the shaft is breathing about once a minute. You leave it some food and a lamp.'] },
        moss: { pic: ['foot', 'extra', 'surgeon'], name: 'Moss healers', days: 10, after: 'count', kit: ['surgeon'], fx: { mend: 1.5 }, gives: 'A moss healer for any company. Wounded companies mend half as fast again.', about: 'The green kind stops the bleeding. The other green kind stops the patient.', where: 'A village', clue: [TOWN, .6, 'Every wall on the north side of the village has the right moss on it. They had been scraping it off.'] },
        dark: { pic: 'lodge:3', name: 'Dark between', days: 16, after: 'hounds', fx: { nerve: .8, blade: 1.1 }, gives: 'With a captain, your companies steady sooner and hit 10% harder.', about: 'The space between the stars is not empty. The sky-readers would rather not go into detail.', where: 'Standing stones or a ruin', clue: [OLD, .6, 'The stones line up with nothing at all, and that nothing is on your charts.'] },
        plate: { pic: ['foot', 'body', 'plate'], name: 'Beetle plate', days: 1, secret: 1, kit: ['plate', 'barding'], gives: 'Beetle plate, and scale harness for hounds.', about: 'The big shells crack when you cut them. Somebody out there knows why.', where: 'The armoury of a castle or a capital', clue: [['castle'], 1, 'The armourers here soak hard things in vinegar before they cut them. Nobody at home had thought of vinegar.'] }
      }
    },
    sea: {
      house: 'lodge', speed: SPEED, who: 'Your bone-speakers', first: 'wolfheads',
      branches: [['Raiders', ['wolfheads', 'bows', 'ponies', 'plunder']], ['Fire and giants', ['throwers', 'fire', 'giants', 'giantaxe']], ['Ships and home', ['sails', 'setter', 'saga', 'whaleroad']], ['Found, never taught', ['plate']]],
      steps: {
        ponies: { pic: ['riders', 'sort'], name: 'Pony tack', days: 7, after: 'wolfheads', kit: ['carbine', 'lance'], gives: 'Pony bows and lances for your riders.', about: 'They fit nine to a longship if you put the calm ones in the middle.', where: 'A town or a fair', clue: [TOWN, .6, 'The horses here are twice the size of yours and frightened of the sea. Between the two there is a good horse.'] },
        plunder: { pic: 'harbour:1', name: 'Fair shares', days: 8, after: 'ponies', fx: { loot: 1.5 }, gives: 'Battles bring in half as much gold again.', about: 'If everybody knows what they are getting, nobody hides any of it in their boots.', where: 'A robbers\u2019 stronghold', clue: [['stockade'], .6, 'The robbers kept a list of who was owed what. It is the only honest thing in the building, and it is very good.'] },
        throwers: { pic: ['guns', 'piece', 'field'], name: 'Rib throwers', days: 5, kit: ['field', 'grape', 'mortar'], gives: 'Bigger stone throwers, baskets of stones, and trebuchets.', about: 'A whale\u2019s rib bends a long way before it lets go. So does the crew.', where: 'A quarry', clue: [['quarry'], .6, 'There are more round stones here than you could throw in a year. Somebody works out how many years.'] },
        fire: { pic: ['foot', 'squad', 'bombs'], name: 'Burning oil', days: 17, after: 'throwers', kit: ['bombs', 'fused', 'rifled'], gives: 'Oil jars and oil barrels, fire pots, and great stone throwers.', about: 'It floats and it burns, and it does not care whose ship it is.', where: 'A furnace or a smelter', clue: [['smelter', 'aldwood', 'cut'], .6, 'The furnace men seal their jars with wax and wool. You had been using a rag.'] },
        wolfheads: { pic: ['foot', 'head', 'tall'], name: 'Wolf heads', days: 4, kit: ['tall', 'colours'], fx: { nerve: .85 }, gives: 'Wolf heads, ravens and horns. With a captain, companies steady sooner.', about: 'You wear the wolf that tried to eat you. It is only polite.', where: 'Any beasts\u2019 den', clue: [DEN, .6, 'The big one had a scar older than most of your crew. They take turns carrying the head home.'] },
        bows: { pic: ['foot', 'lock', 'repeat'], name: 'Frost bows', days: 10, after: 'wolfheads', kit: ['quick', 'long', 'repeat'], gives: 'Hunting bows, whalebone bows and frost bows.', about: 'You make them outdoors in the worst month, so that nothing later on can surprise them.', where: 'A timber yard or a mill', clue: [WOOD, .6, 'Slow-grown ash, tight as a rope. You load all of it, and then you load the saw.'] },
        giants: { pic: ['brutes', 'sort'], name: 'Ship masts', days: 10, after: 'throwers', kit: ['maul'], gives: 'Ship masts for frost giants to swing.', about: 'A mast is exactly the right size for a giant, once you take the ship off it.', where: 'A mine or a high pass', clue: [MINE, .6, 'The cold air in the shaft is coming from somewhere. You leave a barrel of herring, and in the morning it is gone.'] },
        giantaxe: { pic: ['brutes', 'arm', 'axe'], name: 'Giant axes', days: 17, after: 'giants', kit: ['axe', 'cannon'], gives: 'Giant axes and great slings for frost giants.', about: 'It takes four smiths to lift one, and one giant to say that it is a bit light.', where: 'The first castle or capital you take', clue: [['castle'], .6, 'The castle gate has hinges as long as a man. Your smiths look at the hinges, and then at each other.'] },
        sails: { pic: 'harbour:2', name: 'Bigger sails', days: 4, fx: { sail: 1.3 }, gives: 'Ships from your harbour are paid 30% more for what they carry.', about: 'Wool, seal fat and forty women who have been arguing about the weave since autumn.', where: 'A quay', clue: [SEA, .6, 'The ships here have a second small sail in front. It looks silly, and it works.'] },
        setter: { pic: ['foot', 'extra', 'surgeon'], name: 'Bone setters', days: 8, after: 'sails', kit: ['surgeon'], fx: { mend: 1.4 }, gives: 'A bone setter for any company. Wounded companies mend faster.', about: 'After a hundred years of building with bones, somebody was bound to get good at it.', where: 'A friendly village', clue: [FRIEND, .6, 'The midwife here can set an arm in the time it takes to swear about it. She agrees to teach anybody who will wash.'] },
        saga: { pic: 'tavern:3', name: 'Long saga', days: 12, after: 'setter', fx: { recruits: 1.4 }, gives: 'Four in ten more people come to join you each day.', about: 'People will cross a sea to be in the next verse.', where: 'Standing stones or a ruin', clue: [OLD, .6, 'Somebody carved a ship here, and under it a name from one of your own songs. The poets have to sit down.'] },
        whaleroad: { pic: 'harbour:3', name: 'Whale road', days: 16, after: 'sails', fx: { pace: 1.12, town: .2 }, gives: 'Armies move 12% faster, and towns bring in a fifth more gold.', about: 'A list of every beach between here and the edge, and who to say sent you.', where: 'A wreck, a light, or bones on a beach', clue: [['wreck', 'light', 'whale', 'rock', 'quays', 'camp', 'sandhaven'], .6, 'The captain\u2019s chart is still in its tube. It shows two harbours that nobody has told you about.'] },
        plate: { pic: ['foot', 'body', 'plate'], name: 'Heavy mail', days: 1, secret: 1, kit: ['plate', 'barding'], gives: 'Heavy mail, and armour for horses.', about: 'Yours rusts at sea. Theirs does not, and they will not say why.', where: 'The armoury of a castle or a capital', clue: [['castle'], 1, 'They keep the mail in barrels of sand and roll it down the hill once a week. So that is how.'] }
      }
    },
    toit: {
      house: 'lodge', speed: SPEED, who: 'Your priests', first: 'axes',
      branches: [['Foot soldiers', ['axes', 'sworn', 'musters', 'bells']], ['Knights', ['ward', 'chargers', 'wings', 'root']], ['Church and fields', ['nuns', 'harvest', 'tithe', 'cathedral']], ['Found, never taught', ['oath']]],
      steps: {
        axes: { pic: 'own:redaxes', name: 'Waved blades', days: 4, kit: ['wavy'], gives: 'Waved blades for the Blood Branch. They hit a fifth harder.', about: 'A blade with a wave in it cuts no better. A smith who can make one can make anything, and that cuts better.', where: 'A robbers\u2019 stronghold', clue: [['stockade'], .6, 'Four of the robbers turn out to be very good with a long sword, and very sorry.'] },
        sworn: { pic: ['ownlevy', 'rank', 'veteran'], name: 'Oath on the Tree', days: 9, after: 'axes', gives: 'Companies can become Sworn.', about: 'You put your hand on the bark and say it out loud. Nobody has ever managed to say it twice.', where: 'A cairn, a ruin or standing stones', clue: [OLD, .6, 'There is a red sapling growing through the old stones, on its own, a hundred miles from any other.'] },
        harvest: { pic: 'mill:2', name: 'Three-field rule', days: 12, after: 'nuns', fx: { recruits: 1.4 }, gives: 'Four in ten more people come to join you each day.', about: 'One field rests. The farmers wish to know why it is never them.', where: 'A village', clue: [TOWN, .6, 'The village grows beans where you would have grown nothing. The beans are excellent, and so is the wheat after them.'] },
        musters: { pic: 'own:levy', name: 'Great muster', days: 15, after: 'sworn', fx: { hire: .8 }, gives: 'Every new company costs a fifth less.', about: 'Every parish sends ten. Some of them send eleven, to be rid of somebody.', where: 'The first castle or capital you take', clue: [['castle'], .6, 'The castle\u2019s own rolls list every able man for forty miles, and what he owes. You had been guessing.'] },
        ward: { pic: 'own:wardsworn', name: 'Tempered plate', days: 6, kit: ['temper'], gives: 'Tempered plate for the Ward-Sworn and the Red Order. They are harder to put down.', about: 'It goes into the fire red and into the river white. After that only the knight can dent it, by falling off things.', where: 'A friendly village', clue: [FRIEND, .6, 'A knight has been living here for years as a gardener. The hedges are extraordinary, and the sword still fits.'] },
        chargers: { pic: 'barracks:2', name: 'War stables', days: 9, after: 'ward', fx: { pace: 1.12 }, gives: 'Every army crosses the map 12% faster.', about: 'The horses have the better rooms, the better food and the only physician.', where: 'A fair or a town', clue: [['fair', ...TOWN], .6, 'You buy one ugly mare at the fair for more than she is worth. In the morning everybody wants to know where she came from.'] },
        root: { pic: 'own:ironroot', name: 'Long lances', days: 13, after: 'ward', kit: ['longlance'], gives: 'Long lances for the Iron Root. Their charge hits nearly a third harder.', about: 'Two feet longer than anybody else\u2019s, which is the whole idea.', where: 'A mine or a furnace', clue: [MINE, .6, 'The ore here is so good that the smiths ask who else knows. You say nobody, and put a guard on it.'] },
        wings: { pic: 'own:pegasus', name: 'Winged harness', days: 19, after: 'chargers', kit: ['harness'], gives: 'Light harness for winged horses. Pegasus knights are harder to bring down.', about: 'It has to be as light as a coat and stop an arrow. The horses bit the first eleven.', where: 'Any beasts\u2019 den', clue: [DEN, .7, 'There are white feathers at the back of the den as long as your arm. Something up on the ridge is watching you find them.'] },
        nuns: { pic: ['ownlevy', 'extra', 'surgeon'], name: 'Barefoot nuns', days: 4, kit: ['surgeon'], gives: 'A barefoot nun for any company. More of the fallen live.', about: 'They have walked further than any army and seen worse, and they are brisk about it.', where: 'A quarry or a mill', clue: [['quarry', ...WOOD], .6, 'Two sisters are here already, setting a crushed hand. They look at your boots, and say that they could use somebody to carry things.'] },
        tithe: { pic: 'housing:2', name: 'Honest tithe', days: 8, after: 'nuns', fx: { town: .25 }, gives: 'Towns bring in a quarter more gold.', about: 'It is a tenth. It has always been a tenth. Somebody just had to check.', where: 'A quay or a customs house', clue: [SEA, .6, 'The harbour clerk counts everything twice, once from each end. When the two numbers meet, he smiles.'] },
        bells: { pic: 'watchtower:3', name: 'War bells', days: 12, after: 'axes', fx: { nerve: .8 }, gives: 'With a captain, your companies steady much sooner.', about: 'Each parish carries its own bell to war. Nobody runs from a bell that they were christened under.', where: 'A beacon or a light', clue: [['beacon', 'light', 'info', 'rock'], .6, 'The bell in the tower here has a crack in it, and you can hear it for nine miles. Your priests ask about the crack.'] },
        cathedral: { pic: 'lodge:3', name: 'Radicular rite', days: 16, after: 'tithe', fx: { guard: .1, mend: 1.4 }, gives: 'With a captain, one blow in ten more is turned aside, and the wounded mend faster.', about: 'The roots go further than the walls do. This is either a comfort or it is not.', where: 'The Concord\u2019s capital or any castle', clue: [['vamp', 'castle'], .6, 'There are roots in the cellar. Whoever lived here had been cutting them back, every year, for a very long time.'] },
        oath: { pic: 'own:redorder', name: 'Broken oath', days: 1, secret: 1, fx: { blade: 1.12 }, gives: 'With a captain, your companies hit 12% harder.', about: 'There is a page missing from the rule of the Red Order. The Red Order says that there is not.', where: 'A castle or a capital', clue: [['castle'], 1, 'The missing page is framed on the wall of the lord\u2019s study. It says what the knights may do if they are asked very nicely.'] }
      }
    },
    ibo: {
      house: 'lodge', speed: SPEED, who: 'Your scholars', first: 'lances',
      branches: [['Hired soldiers', ['lances', 'bows', 'ogres', 'vault']], ['War engines', ['engine', 'flask', 'treb', 'aim']], ['Money', ['ledger', 'doctor', 'credit', 'exchange']], ['Found, never taught', ['plate']]],
      steps: {
        lances: { pic: ['riders', 'sort'], name: 'Lance contracts', days: 4, kit: ['carbine', 'lance'], gives: 'Saddle crossbows and tilting lances for cavalry.', about: 'Clause two covers the horse. Clause three covers what the horse did.', where: 'A fair or a town', clue: [TOWN, .6, 'Eleven riders are sitting outside the inn, waiting to be paid by somebody who is not coming.'] },
        bows: { pic: ['foot', 'lock', 'repeat'], name: 'Repeating crossbows', days: 9, after: 'lances', kit: ['quick', 'long', 'repeat', 'tall', 'colours'], gives: 'Lever crossbows, arbalests and repeating crossbows, with berets and pipes to match.', about: 'Paid by the hour, so it was a crossbowman who asked if it could be made faster.', where: 'A timber yard or a mill', clue: [WOOD, .6, 'The saw here is driven by a toothed wheel that moves one step at a time. Your engineer goes back twice to look at it.'] },
        ogres: { pic: ['brutes', 'sort'], name: 'Ogre clause', days: 12, after: 'lances', kit: ['maul'], gives: 'Mooring posts for hired ogres to swing.', about: 'It runs to nine pages. Page six is about lunch.', where: 'A troll\u2019s crossing or a beasts\u2019 den', clue: [['ford', 'toll', 'eastwater', ...DEN], .6, 'Something large was here, and left because nobody paid it. You leave a card.'] },
        vault: { pic: ['brutes', 'arm', 'axe'], name: 'Vault breakers', days: 17, after: 'ogres', kit: ['axe', 'cannon'], gives: 'Vault breakers and great slings for hired ogres.', about: 'Designed by the bank, to test the bank.', where: 'The first castle or capital you take', clue: [['castle'], .6, 'The treasury door took an hour to open. It should have taken a morning, and your ogres would like to discuss it.'] },
        engine: { pic: ['guns', 'sort'], name: 'Bracciari engines', days: 4, kit: ['field'], gives: 'Bigger stone throwers for your crews. They reach further and load faster.', about: 'The Bracciari sell the plans. They also sell the other half of the plans.', where: 'A quarry', clue: [['quarry'], .6, 'The crane here was built by a Bracciari who was never paid. He is still here, and he is extremely willing to talk.'] },
        flask: { pic: ['foot', 'squad', 'bombs'], name: 'Fire flasks', days: 8, after: 'engine', kit: ['bombs', 'grape', 'fused'], gives: 'Fire flasks to throw by hand, and fire pots and baskets of stones for the crews.', about: 'The glassblowers of Ibossum can make a bottle so thin that you daren\u2019t look at it.', where: 'A robbers\u2019 stronghold', clue: [['stockade'], .6, 'They had a still in the cellar. What came out of it was no good to drink, and it took the paint off the door.'] },
        treb: { pic: ['guns', 'piece', 'mortar'], name: 'Trebuchets', days: 12, after: 'engine', kit: ['mortar', 'rifled'], gives: 'Trebuchets and great stone throwers.', about: 'Insured for twice what it cost, against everything except being used.', where: 'A mine', clue: [MINE, .6, 'The mine lifts its ore with one great counterweight. Your engineers ask what would happen if you did it quickly.'] },
        aim: { pic: 'arsenal:3', name: 'Range tables', days: 16, after: 'treb', fx: { load: 1.12, siege: 1 }, gives: 'With a captain, everybody reloads 12% faster, and walls come down sooner.', about: 'Three hundred pages of numbers. The gunners pretend to have read it, and the numbers work anyway.', where: 'A light or a beacon', clue: [['light', 'beacon', 'info', 'rock'], .6, 'The keeper has written down how far away every ship was, every night, for thirty years. It is a very long table, and it is right.'] },
        ledger: { pic: 'housing:3', name: 'Double ledger', days: 4, fx: { town: .2 }, gives: 'Towns bring in a fifth more gold.', about: 'Everything is written down twice, so that nobody can lose it once.', where: 'A quay', clue: [SEA, .6, 'There is an old ledger in the harbour office with a debt in it. It is owed to you, with interest, since before you were born.'] },
        doctor: { pic: ['foot', 'extra', 'surgeon'], name: 'Licensed doctors', days: 7, after: 'ledger', kit: ['surgeon'], gives: 'A licensed doctor for any company. More of the fallen live.', about: 'The licence says that he is a doctor. It also says who pays if he is not.', where: 'A friendly village', clue: [FRIEND, .6, 'The village doctor has no licence and has never lost a patient. You offer her a licence.'] },
        credit: { pic: 'tavern:2', name: 'Good credit', days: 11, after: 'ledger', fx: { hire: .8 }, gives: 'Hiring a company costs a fifth less, before its equipment.', about: 'Companies charge less when they believe that they will be paid.', where: 'A ruin or standing stones', clue: [OLD, .6, 'There was a bank here once. The vault is empty except for a letter, which is still good.'] },
        exchange: { pic: 'harbour:3', name: 'Great Exchange', days: 15, after: 'credit', fx: { sail: 1.35, build: .75 }, gives: 'Ships are paid 35% more, and buildings go up in three quarters of the time.', about: 'You can now buy a building before it exists, and sell it before it is finished.', where: 'Any other people\u2019s capital', clue: [CAPITAL, .7, 'Half the notes in the treasury are signed in Ibossum. You had conquered your own money.'] },
        plate: { pic: ['foot', 'body', 'plate'], name: 'Gilded plate', days: 1, secret: 1, kit: ['plate', 'barding'], gives: 'Gilded plate, and armour for horses.', about: 'You can already buy the gilding. Somebody else has the plate.', where: 'The armoury of a castle or a capital', clue: [['castle'], 1, 'The master armourer here has not been paid since spring. You have a short, warm conversation.'] }
      }
    },
    vamp: {
      house: 'lodge', speed: SPEED, who: 'The family librarians', first: 'necro',
      branches: [['Risen', ['necro', 'guard', 'old', 'levy']], ['Blood and horses', ['mews', 'knights', 'manners', 'maw']], ['House and estate', ['stitch', 'choir', 'midnight', 'guests']], ['Found, never taught', ['name']]],
      steps: {
        necro: { pic: 'own:necromancers', name: 'Second waking', days: 4, kit: ['silk'], gives: 'Grave silk for necromancers. It takes far more to kill one.', about: 'Everybody can be woken once. The second time takes manners.', where: 'A cairn, a ruin or standing stones', clue: [OLD, .6, 'There is a family tomb under somebody else\u2019s hill. One of the great-aunts is still awake, and remembers how it goes.'] },
        guard: { pic: 'own:wights', name: 'Kings\u2019 plate', days: 9, after: 'necro', kit: ['kingplate'], gives: 'Kings\u2019 plate for the barrow guard. They are harder to put down.', about: 'They were buried with the good armour somewhere else, and have been meaning to mention it.', where: 'Any mine', clue: [MINE, .6, 'The miners broke through into a room with a throne in it and closed it up again. They show you where, from a distance.'] },
        old: { pic: ['ownrisen', 'rank', 'veteran'], name: 'Old blood', days: 12, after: 'guard', gives: 'Companies can become Old blood.', about: 'One drop each, and a short speech about posture.', where: 'The first castle or capital you take', clue: [['castle'], .6, 'The cellar has bottles from before the family kept records. Somebody has been drinking them very slowly.'] },
        levy: { pic: 'own:drowned', name: 'Quiet parishes', days: 15, after: 'necro', fx: { hire: .75 }, gives: 'Every new company costs a quarter less.', about: 'The living sign up in advance now. It saves on digging.', where: 'A village', clue: [TOWN, .6, 'The churchyard here is full, tidy and very well labelled. The sexton asks no questions, and neither do you.'] },
        mews: { pic: 'barracks:2', name: 'Riders\u2019 mews', days: 5, fx: { pace: 1.12 }, gives: 'Every army crosses the map 12% faster.', about: 'A dead horse is never tired. It is the coachman who complains.', where: 'A fair or a town', clue: [['fair', ...TOWN], .6, 'You buy nine old horses at the fair, to be kind. By midnight they are in excellent condition.'] },
        knights: { pic: 'own:nightmares', name: 'Fire shoes', days: 10, after: 'mews', kit: ['fireshoe'], gives: 'Fire shoes for the horses of the Blood Knights. Their charge hits nearly a third harder.', about: 'The horses were already burning. Now they are doing it on purpose.', where: 'A robbers\u2019 stronghold', clue: [['stockade'], .6, 'Uncle Casimir has been running the robbers. He is embarrassed, and says that he will come home if nobody mentions it.'] },
        manners: { pic: 'armoury:2', name: 'Duelling manners', days: 13, after: 'knights', fx: { blade: 1.12 }, gives: 'With a captain, your companies hit 12% harder.', about: 'You bow first. It puts their neck in reach.', where: 'A friendly village', clue: [FRIEND, .6, 'The fencing master here retired forty years ago, after an unpleasant evening. He recognises your captain, and gives one more lesson.'] },
        maw: { pic: 'own:vyrmaws', name: 'Stitched wings', days: 18, after: 'mews', kit: ['stitched'], gives: 'Stitched wings for Vyrmaws. It takes far more to bring one down.', about: 'It holds very still for the needle, and then it looks at whoever is holding the needle.', where: 'Any beasts\u2019 den', clue: [DEN, .7, 'The den goes up as well as in. Something with a very wide shadow has been hanging from the roof.'] },
        stitch: { pic: 'housing:1', name: 'Needle and thread', days: 4, kit: ['surgeon'], fx: { mend: 1.5 }, gives: 'Companies mend half as fast again, and living ones can take a doctor along.', about: 'Black thread for the front, and whatever is left for the back.', where: 'A mill or a timber yard', clue: [WOOD, .6, 'The sailmaker\u2019s widow has a needle as long as your hand and a stitch that never slips. She does not ask what it is for.'] },
        choir: { pic: 'own:banshees', name: 'Mourning veils', days: 8, after: 'stitch', kit: ['veil'], gives: 'Long veils for banshees. Magic and steel find less to hold on to.', about: 'Black lace, eleven yards each. The wind does the rest.', where: 'A quarry', clue: [['quarry'], .6, 'The wind makes a sound in the old cut that sends the dogs home. After the third verse you realise that it is not the wind.'] },
        guests: { pic: 'tavern:3', name: 'House guests', days: 12, after: 'stitch', fx: { town: .25, sight: 1.2 }, gives: 'Towns bring in a quarter more gold, and armies see a fifth further.', about: 'There is somebody from the family staying in every good house in the country. They write home.', where: 'A quay', clue: [SEA, .6, 'A long box has been waiting on the quay for a month, addressed to you. Your cousin is stiff, but full of news.'] },
        midnight: { pic: 'lodge:3', name: 'Longest night', days: 16, after: 'choir', fx: { nerve: .75, guard: .06 }, gives: 'With a captain, your companies steady much sooner and turn more blows aside.', about: 'The clock strikes thirteen once a year. You have worked out how to ask it to.', where: 'Any other people\u2019s capital', clue: [CAPITAL, .7, 'The great clock in the square has stopped at midnight. The family has one that stopped at the same moment.'] },
        name: { pic: 'own:wights', name: 'True name', days: 1, secret: 1, fx: { recruits: 1.3, sore: .15 }, gives: 'More people come to join you, and more of the fallen get up again.', about: 'The founder\u2019s portrait has a blank plate under it. Nobody will say who scraped it off.', where: 'A castle or a capital', clue: [['castle'], 1, 'The family tree on the wall here has one branch more than yours. You read the name out loud, and every candle in the room leans towards you.'] }
      }
    },
    ur: {
      house: 'lodge', speed: SPEED, who: 'Your Node-Keepers', first: 'drum',
      branches: [['Temple soldiers', ['drum', 'red', 'steps', 'horns']], ['War wagons', ['wheel', 'gate', 'node']], ['Land and city', ['healer', 'bricks', 'canal', 'tablets', 'mother']], ['Found, never taught', ['mark']]],
      steps: {
        drum: { pic: 'own:damket', name: 'Clay drum', days: 4, kit: ['drumguard'], gives: 'Drum guards for the Keepers of the Damket. The beat is harder to break.', about: 'If the drum stops, everything stops. So somebody finally put a shield in front of it.', where: 'A cairn, a ruin or standing stones', clue: [OLD, .6, 'There is a drum under the fallen stones. You brush the dust off, and it answers.'] },
        red: { pic: 'own:naru', name: 'Red sickles', days: 8, after: 'drum', kit: ['sickle'], gives: 'Red sickles for the Naru-Zhazra. They hit a fifth harder.', about: 'The iron is dipped nine times. Nobody will say in what, and it is best not to ask at dinner.', where: 'A mine', clue: [MINE, .6, 'The rock here is red all the way through. The Naru rub a little on their palms and nod.'] },
        steps: { pic: ['ownurket', 'rank', 'veteran'], name: 'Seventh step', days: 12, after: 'red', gives: 'Companies can become Temple-sworn.', about: 'You stand on the top step and say your name to the river. The river has a very good memory.', where: 'The first castle or capital you take', clue: [['castle'], .6, 'Seven steps up to an empty chair. Your priests say that whoever built it had seen the original.'] },
        horns: { pic: 'watchtower:2', name: 'Three horns', days: 15, after: 'drum', fx: { nerve: .8, pace: 1.1 }, gives: 'Armies move 10% faster and, with a captain, steady sooner.', about: 'One to stand, two to walk, and three for something you will have to see for yourself.', where: 'A beacon or a light', clue: [['beacon', 'light', 'info', 'rock'], .6, 'The watchman has a horn from before the tower was built. He was told never to blow it three times.'] },
        wheel: { pic: 'own:wagons', name: 'Twin onagers', days: 5, kit: ['onager'], gives: 'Twin onagers for war wagons. They throw further and load faster.', about: 'While one throws, the other loads. It took four hundred years to think of it.', where: 'A mill or a timber yard', clue: [WOOD, .6, 'The mill\u2019s wheel is one solid piece of oak, as wide as a man is tall. You ask if they have three more.'] },
        gate: { pic: 'own:shardamur', name: 'Gate shields', days: 10, after: 'wheel', kit: ['gateshield'], gives: 'Gate shields for the Shar-Damur. They are harder to put down.', about: 'Each one hung in a gateway first. If it kept people out there, it will keep them out here.', where: 'A robbers\u2019 stronghold', clue: [['stockade'], .6, 'The robbers\u2019 gate is held shut by one great iron plate. It fits your sergeant surprisingly well.'] },
        bricks: { pic: 'housing:1', name: 'Same-size bricks', days: 12, after: 'healer', fx: { build: .65 }, gives: 'Buildings go up in two thirds of the time.', about: 'If every brick is the same, you can stop thinking about bricks.', where: 'A quarry', clue: [['quarry'], .6, 'They cut every block to one stick\u2019s length. You ask to borrow the stick.'] },
        canal: { pic: 'mill:3', name: 'Long canal', days: 15, after: 'bricks', fx: { mine: .2, forest: .2, town: .15 }, gives: 'Mines and forests bring in a fifth more, and towns 15% more.', about: 'Water will carry anything if you are polite about the slope.', where: 'A quay', clue: [SEA, .6, 'They have a gate in the water that lifts boats. The keeper works it for you nine times, and does not get bored either.'] },
        healer: { pic: ['ownurket', 'extra', 'surgeon'], name: 'Clay healers', days: 4, kit: ['surgeon'], gives: 'A healer for any company. More of the fallen live.', about: 'River clay, honey and beer. The beer is for the healer.', where: 'A friendly village', clue: [FRIEND, .6, 'The baker here puts mouldy bread on burns, and they get better. Your healers write down which mould.'] },
        node: { pic: 'own:nodekeepers', name: 'Clay skins', days: 9, after: 'wheel', kit: ['clayskin'], gives: 'Clay skins for Node-Keepers. It takes far more to kill one.', about: 'The clay dries on them in the morning, and in the evening it lets go when they ask.', where: 'Any beasts\u2019 den', clue: [DEN, .6, 'Every bone in the den is standing upright in the mud, as if something had held it there. The Node-Keepers kneel down to look.'] },
        tablets: { pic: 'tavern:3', name: 'Hundred tablets', days: 12, after: 'healer', fx: { town: .2, sail: 1.2 }, gives: 'Towns bring in a fifth more gold, and so do ships.', about: 'Writing was invented to find out who owes whom a goat. It has not changed much.', where: 'A town', clue: [TOWN, .6, 'The mayor uses an old clay tablet as a doorstop. It is a receipt for the town, made out to you.'] },
        mother: { pic: 'furnace:3', name: 'Mother Kiln', days: 16, after: 'tablets', fx: { hire: .8, recruits: 1.2 }, gives: 'New companies cost a fifth less, and more people come to join you.', about: 'She has been warm for five thousand years. You have found out what she likes to be fed.', where: 'Any other people\u2019s capital', clue: [CAPITAL, .7, 'Under the palace floor is an older floor, and under that a kiln. It is still warm.'] },
        mark: { pic: 'lodge:3', name: 'First mark', days: 1, secret: 1, fx: { guard: .08, tough: .5 }, gives: 'With a captain, more blows are turned aside, and captains are harder to wound.', about: 'The first word anybody wrote is missing from the wall of the temple. Everybody has a theory.', where: 'A castle or a capital', clue: [['castle'], 1, 'There is a wedge cut into the doorstep, worn almost flat. Your scribe goes white, and then draws it on the back of every shield.'] }
      }
    },
    elf: {
      house: 'lodge', speed: SPEED, who: 'Your star-watchers', first: 'bows',
      branches: [['Blades and bows', ['bows', 'dance', 'hour', 'silver']], ['Stags and wardens', ['stags', 'stone', 'still']], ['Home and woods', ['song', 'paths', 'sight', 'service', 'stair']], ['Found, never taught', ['door']]],
      steps: {
        bows: { pic: 'own:elfbows', name: 'Dawn strings', days: 4, kit: ['dawn'], gives: 'Dawn strings for the morning bows. They shoot further and faster.', about: 'Spun at first light, by people who have never been late for it.', where: 'A mill or a timber yard', clue: [WOOD, .6, 'They were going to make a fence out of it. You explain what kind of tree it was, and somebody has to be helped to a chair.'] },
        dance: { pic: 'own:bladedancers', name: 'Paired blades', days: 9, after: 'bows', kit: ['paired'], gives: 'Paired blades for blade-dancers. They hit a fifth harder.', about: 'Made from one bar of steel, cut in half. They still lean towards each other.', where: 'A fair or a town', clue: [TOWN, .6, 'The children here have a skipping game with nine steps. It is a very old dance, and they have remembered it better than you did.'] },
        hour: { pic: ['ownelfspears', 'rank', 'veteran'], name: 'First Hour', days: 13, after: 'dance', gives: 'Companies can become First Hour.', about: 'They were there on the first morning, and they will tell you about it.', where: 'A cairn, a ruin or standing stones', clue: [OLD, .6, 'There is a name on the stone, and its owner is standing behind you. He had wondered where he left it.'] },
        silver: { pic: 'armoury:3', name: 'Mirror silver', days: 17, after: 'dance', fx: { guard: .1 }, gives: 'With a captain, your companies turn one blow in ten more aside.', about: 'The enemy sees himself coming, and it puts him off.', where: 'A mine', clue: [MINE, .6, 'The seam at the bottom is so bright that the miners work with their backs to it. They had thought that it was cursed.'] },
        stags: { pic: 'own:stagriders', name: 'Silver tines', days: 6, kit: ['tines'], gives: 'Silver tines for the white stags. Their charge hits nearly a third harder.', about: 'The stags were asked first. They thought about it for a winter, and lowered their heads.', where: 'Any beasts\u2019 den', clue: [DEN, .6, 'With the wolves gone, a white stag walks out of the trees, looks at all of you, and picks the shortest.'] },
        paths: { pic: 'watchtower:1', name: 'Old paths', days: 9, after: 'song', fx: { woods: 1, pace: 1.1 }, gives: 'Woods no longer slow your armies, and they move 10% faster.', about: 'The trees remember where the road was, and move over a little.', where: 'A friendly village', clue: [FRIEND, .6, 'There is a green lane behind the village that nobody uses, because it is always shorter than it should be.'] },
        sight: { pic: 'watchtower:3', name: 'Long sight', days: 12, after: 'paths', fx: { sight: 1.35 }, gives: 'Armies see a third further.', about: 'It is mostly a matter of not looking away for eighty years.', where: 'A beacon or a light', clue: [['beacon', 'light', 'info', 'rock', 'sandhaven'], .6, 'The glass at the top of the tower was ground by somebody you knew. You clean it, and can read a flag at forty miles.'] },
        still: { pic: 'own:keepers', name: 'Be still', days: 17, after: 'stags', fx: { nerve: .7 }, gives: 'With a captain, your companies steady far sooner.', about: 'The Keepers can say it to an enemy. It turns out that you can also say it to a friend.', where: 'Any other people\u2019s capital', clue: [CAPITAL, .7, 'The whole square goes quiet as you ride in, though nobody gave an order. Your Keepers look at each other.'] },
        song: { pic: ['ownelfspears', 'extra', 'surgeon'], name: 'Mending song', days: 4, kit: ['surgeon'], gives: 'A healer for any company. More of the fallen live.', about: 'It has four hundred verses. Most people are better by the ninth.', where: 'A quay', clue: [SEA, .6, 'A sailor is humming a tune with one note wrong. You put the note right, and his cough stops.'] },
        stone: { pic: 'own:wardens', name: 'Gold seams', days: 10, after: 'stags', kit: ['seams'], gives: 'Gold seams for stone wardens. It takes far more to break one.', about: 'A mended statue is stronger where it broke. The Eternals find this annoying.', where: 'A quarry', clue: [['quarry'], .6, 'There is a face in the quarry wall. The quarrymen have been working round it for years, out of politeness.'] },
        service: { pic: 'own:thralls', name: 'Good service', days: 12, after: 'song', fx: { hire: .8, build: .8 }, gives: 'New companies cost a fifth less, and buildings go up a fifth faster.', about: 'Nobody asks why the servants wear blindfolds. Least of all the servants.', where: 'A robbers\u2019 stronghold', clue: [['stockade'], .6, 'The robbers kept prisoners in the cellar. They bow when they see you, all at once, and nobody told them to.'] },
        stair: { pic: 'housing:3', name: 'White stair', days: 16, after: 'service', fx: { town: .25, sail: 1.2 }, gives: 'Towns bring in a quarter more gold, and ships a fifth more.', about: 'Everybody wishes to be seen on it, and there is a small charge.', where: 'The first castle or capital you take', clue: [['castle'], .6, 'The steps up to the hall are yours. They still have the numbers on that your masons carved, before all this.'] },
        door: { pic: 'lodge:3', name: 'Door of Return', days: 1, secret: 1, fx: { mend: 2, recruits: 1.25 }, gives: 'Wounded companies mend twice as fast, and more people come to join you.', about: 'Your people left through it. Somebody has moved the handle.', where: 'A castle or a capital', clue: [['castle'], 1, 'There is a door in the garden wall with nothing behind it. When you close it again, it is an hour earlier.'] }
      }
    },
    drui: {
      house: 'lodge', speed: SPEED, who: 'Your stone priests', first: 'miners',
      branches: [['Shields and hammers', ['hammer', 'oath', 'spring', 'budge']], ['Steam', ['kettle', 'suits', 'forty', 'press']], ['Mines and roads', ['miners', 'priests', 'seam', 'roads']], ['Found, never taught', ['heart']]],
      steps: {
        hammer: { pic: 'own:sturmhammers', name: 'Weighted heads', days: 5, kit: ['weighted'], gives: 'Weighted heads for the Sturmhammers. They hit a fifth harder.', about: 'Lead in the head, ash in the handle, and somebody patient underneath.', where: 'A robbers\u2019 stronghold', clue: [['stockade'], .6, 'The door had been barred with three oak beams. You learn a lot about hammers in a short time.'] },
        oath: { pic: ['ownholdshields', 'rank', 'veteran'], name: 'Names in the rock', days: 10, after: 'hammer', gives: 'Companies can become Oath-bound.', about: 'You cut your own name, and you had better spell it right.', where: 'A cairn, a ruin or standing stones', clue: [OLD, .6, 'The marks on the stone are in your own script, and very old. Somebody from home stood here and promised something.'] },
        spring: { pic: 'armoury:3', name: 'Spring steel', days: 13, after: 'oath', fx: { guard: .1 }, gives: 'With a captain, your companies turn one blow in ten more aside.', about: 'It bends and comes back. The recipe is forty strokes, and then a rest, and then an argument.', where: 'A furnace or a smelter', clue: [['smelter', 'aldwood', 'cut', 'longpass'], .6, 'Their steel is poor, but they cool it in oil. You do not tell them what they have.'] },
        budge: { pic: 'own:holdshields', name: 'Nobody budges', days: 16, after: 'oath', fx: { nerve: .7 }, gives: 'With a captain, your companies steady far sooner.', about: 'A rule with two words in it. The commentary runs to four volumes.', where: 'The first castle or capital you take', clue: [['castle'], .6, 'The last of the garrison is still holding the stair, and has not noticed that the war is over. You salute him, and take notes.'] },
        kettle: { pic: 'own:kettles', name: 'Riveted boilers', days: 5, kit: ['riveted'], gives: 'Riveted boilers for kettles. It takes far more to break one.', about: 'Ten rows of rivets where there used to be one, and where there used to be a hole.', where: 'A mill', clue: [['sable', 'vell', 'timber'], .6, 'The miller has put a lid on his copper to save time, and the lid is now in the roof. You ask to see the copper.'] },
        suits: { pic: 'own:steamsuits', name: 'Long pistons', days: 11, after: 'kettle', kit: ['piston'], gives: 'Long pistons for the Dampfkleid. They hit a fifth harder.', about: 'The arm moves the same as before. It just arrives with more of the boiler behind it.', where: 'A quarry', clue: [['quarry'], .6, 'The quarry has a walking crane with two legs and a seat. Nobody has ever thought of putting a wall round the seat.'] },
        press: { pic: 'furnace:3', name: 'Steam press', days: 13, after: 'kettle', fx: { hire: .8 }, gives: 'Every new company costs a fifth less.', about: 'One stroke does what a smith does in a morning. The smiths have been given chairs.', where: 'A quay', clue: [SEA, .6, 'The dock crane has a counterweight that drops all at once. Everybody stands well back, except your engineer.'] },
        forty: { pic: 'engine:2', name: 'Forty minutes', days: 17, after: 'suits', fx: { load: 1.12, blade: 1.08 }, gives: 'With a captain, your companies reload 12% faster and hit 8% harder.', about: 'It takes forty minutes to get a suit hot. If you start at breakfast, nobody else is ready.', where: 'Any other people\u2019s capital', clue: [CAPITAL, .7, 'The palace has hot baths, always hot, with no fire that anybody can find. Your engineers are down there for two days.'] },
        miners: { pic: 'own:miners', name: 'Steel picks', days: 4, kit: ['steelpick'], gives: 'Steel picks for miners. They hit a fifth harder.', about: 'The old ones were iron, and older than the shaft. Everybody wept a little, and then tried the new ones.', where: 'Any mine', clue: [MINE, .6, 'The miners here were yours once, or their grandparents were. They have kept the lamps polished.'] },
        priests: { pic: 'own:stonepriests', name: 'Stone coats', days: 8, after: 'miners', kit: ['stonecoat', 'surgeon'], gives: 'Stone coats for the stone priests, and a healer for any company.', about: 'Ground to powder, mixed with wool, and worn for a week before it stops complaining.', where: 'Any beasts\u2019 den', clue: [DEN, .6, 'There is a scratched line on the den wall for each winter, going back before there were wolves. The rock remembers who made the first.'] },
        seam: { pic: 'mill:1', name: 'Second seam', days: 11, after: 'miners', fx: { mine: .35 }, gives: 'Mines bring in a third more.', about: 'It was under the first one all along. It usually is.', where: 'A friendly village', clue: [FRIEND, .6, 'Everybody\u2019s well in this village tastes of iron. They apologise for it. You ask for a spade.'] },
        roads: { pic: 'engine:3', name: 'Under-road', days: 15, after: 'seam', fx: { pace: 1.15, build: .8 }, gives: 'Armies move 15% faster, and buildings go up a fifth faster.', about: 'The shortest way between two places has a mountain in it. That was never a difficulty.', where: 'A town', clue: [TOWN, .6, 'The cellar of the town hall has a door in it, bolted from the other side. On the other side is one of your own roads.'] },
        heart: { pic: 'lodge:3', name: 'Heart of the hold', days: 1, secret: 1, fx: { town: .15, mine: .15, tough: .5 }, gives: 'Towns and mines bring in 15% more, and captains are harder to wound.', about: 'The deepest line on the marked stones stops half way. Whoever was cutting it was called away.', where: 'A castle or a capital', clue: [['castle'], 1, 'The other half of the line is here, on a stone somebody used for a mantelpiece. It says where to dig.'] }
      }
    }
  };
  // places where people have thought about things for a long time. Held, or on good terms, each sends so much research to the city every day. The rest is said about the place on the map
  const WISE = {
    stones: [3, 'Somebody worked out the whole year here, in stones.'], wayhouse: [3, 'The Grey Brothers keep a library, and lend from it.'], redtree: [2, 'Nine hundred years of oaths are cut into the bark, all of them dated.'], barrows: [2, 'The old kings were buried with their books.'], locksmith: [2, 'The old man answers letters.'], rock: [2, 'The sky-readers left their charts behind.'], moraigh: [2, 'The house is full of maps, and of people arguing about them.'],
    broch: [1, 'There are carvings all the way up the stair.'], table: [1, 'The ogres kept a tally on the stone.'], light: [1, 'The keeper writes down the weather every night.'], beacon: [1, 'A good place to count the stars from.'], well: [1, 'She writes down who got better, and what of.'], steading: [1, 'Under the ash there is a chest of letters.'],
    info: [1, 'Every ship leaves news, and some leave books.'], eddrin: [1, 'The village has a school older than its walls.'], ardmore: [1, 'The town clerk keeps two hundred years of records.']
  };
  // what a place counts as when an army walks into it
  const marks = s => [s.city || s.id.replace(/~.*/, ''), s.castle || s.city ? 'castle' : ''].filter(Boolean);
  // what lore.js adds: parts for companies that had none, and which step lets each training building go up
  const TOLD = root.Definitions; if (TOLD) {
    for (const id in TOLD.PARTS) { const [, name, , p, k] = TOLD.PARTS[id], q = TREES[p].steps[k]; q.kit = [...(q.kit || []), id]; q.gives += ' ' + name + ' as well.'; }
    for (const p in TOLD.RANKS) for (const [rank, , chain, level, k] of TOLD.RANKS[p]) { const q = TREES[p].steps[k]; q.opens = [...(q.opens || []), [chain, level, rank]]; }
  }
  // the small improvements. Two of them lead up to every step that is taught, one after the other, each costing a small part of it. What each is good for is in GOOD
  const GOOD = {
    pace: [1.02, 'Armies cross the map 2% faster.'], sight: [1.04, 'Armies see 4% further.'], loot: [1.05, 'Battles bring in 5% more gold.'], mend: [1.05, 'Wounded companies mend 5% faster.'], recruits: [1.04, 'A few more people join you each day.'], hire: [.98, 'New companies cost 2% less.'], build: [.97, 'Buildings go up 3% faster.'], sail: [1.04, 'Ships are paid 4% more.'],
    load: [1.02, 'With a captain, your companies reload 2% faster.'], blade: [1.02, 'With a captain, your companies hit 2% harder.'], nerve: [.96, 'With a captain, your companies steady a little sooner.'], guard: [.01, 'With a captain, your companies turn one blow in a hundred more aside.'], siege: [.2, 'With a captain, walls come down a little sooner.'], town: [.03, 'Towns bring in 3% more gold.'], mine: [.03, 'Mines bring in 3% more.'], forest: [.04, 'Forests bring in 4% more.']
  }, SMALL = {
    cath: {
      drill: [['Boot blacking', 'nerve'], ['Marching songs', 'pace']],
      quick: [['Dry powder', 'load'], ['Oiled springs', 'load']],
      repeat: [['Spare flints', 'load'], ['Gunsmiths\u2019 bench', 'hire']],
      mg: [['Water jackets', 'load'], ['Belt weavers', 'build']],
      riders: [['Better saddles', 'pace'], ['Sabre lessons', 'blade']],
      field: [['Seasoned wheels', 'pace'], ['Gunners\u2019 sums', 'siege']],
      grape: [['Tin canisters', 'load'], ['Quarry charges', 'mine']],
      mortar: [['Range stakes', 'siege'], ['Bronze casting', 'mine']],
      tank: [['Riveting gangs', 'build'], ['Coal stores', 'mine']],
      surgeon: [['Clean water', 'mend'], ['Boiled linen', 'mend']],
      crew: [['Brick kilns', 'build'], ['Night shifts', 'recruits']],
      charter: [['Honest weights', 'town'], ['Market days', 'town']]
    },
    zik: {
      hounds: [['Kennel songs', 'nerve'], ['Bone collars', 'guard']],
      quick: [['Gut strings', 'load'], ['Straight shafts', 'load']],
      repeat: [['Horn glue', 'load'], ['Finger rings', 'load']],
      dark: [['Lamps out', 'nerve'], ['Counting breaths', 'nerve']],
      sling: [['Round stones', 'load'], ['Plaited slings', 'siege']],
      pots: [['Spore beds', 'forest'], ['Clay jars', 'town']],
      treb: [['Heavy baskets', 'siege'], ['Greased axles', 'load']],
      giants: [['Giant porridge', 'hire'], ['Louder drums', 'nerve']],
      giantsling: [['Ox hide', 'siege'], ['Digging shifts', 'mine']],
      count: [['Peak watches', 'sight'], ['Star strings', 'sight']],
      rope: [['Iron pegs', 'pace'], ['Bridge menders', 'pace']],
      moss: [['Moss cellars', 'mend'], ['Warm caves', 'recruits']]
    },
    sea: {
      wolfheads: [['War paint', 'nerve'], ['Whetstones', 'blade']],
      bows: [['Whale gut', 'load'], ['Sealskin quivers', 'load']],
      ponies: [['Hay ships', 'hire'], ['Beach landings', 'pace']],
      plunder: [['Deep sacks', 'loot'], ['Ransom notes', 'loot']],
      throwers: [['Ship timber', 'forest'], ['Beach stones', 'siege']],
      fire: [['Whale oil', 'town'], ['Sealed jars', 'load']],
      giants: [['Fish by the barrel', 'hire'], ['Ice sledges', 'pace']],
      giantaxe: [['Long handles', 'blade'], ['Forge ships', 'mine']],
      sails: [['Tarred rope', 'sail'], ['Wide decks', 'sail']],
      setter: [['Splints', 'mend'], ['Hot stones', 'mend']],
      saga: [['Winter tales', 'recruits'], ['Boasting nights', 'recruits']],
      whaleroad: [['Whale charts', 'sight'], ['Gull watching', 'sail']]
    },
    toit: {
      axes: [['Village smiths', 'hire'], ['Straight furrows', 'nerve']],
      sworn: [['Old oaths', 'nerve'], ['Red ribbons', 'nerve']],
      musters: [['Roll calls', 'recruits'], ['Pike racks', 'hire']],
      bells: [['Bell ropes', 'nerve'], ['Bell metal', 'mine']],
      ward: [['Padded linings', 'guard'], ['Squires', 'hire']],
      chargers: [['Oat fields', 'pace'], ['Farriers', 'pace']],
      wings: [['High stables', 'sight'], ['Light saddles', 'pace']],
      root: [['Tilting yards', 'blade'], ['Ash poles', 'forest']],
      nuns: [['Herb gardens', 'mend'], ['Barefoot walks', 'mend']],
      harvest: [['Seed barns', 'recruits'], ['Heavy ploughs', 'town']],
      tithe: [['Tithe barns', 'town'], ['Honest priests', 'town']],
      cathedral: [['Stone yards', 'build'], ['Pilgrim roads', 'pace']]
    },
    ibo: {
      lances: [['Small print', 'hire'], ['Signing gold', 'hire']],
      bows: [['Steel prods', 'load'], ['Waxed strings', 'load']],
      ogres: [['Ogre rations', 'hire'], ['Large boots', 'pace']],
      vault: [['Lock breakers', 'loot'], ['Night work', 'loot']],
      engine: [['Gear cutters', 'build'], ['Measured ropes', 'siege']],
      flask: [['Glass blowers', 'town'], ['Cork stoppers', 'load']],
      treb: [['Lead weights', 'siege'], ['Crane yards', 'build']],
      aim: [['Plumb lines', 'load'], ['Survey maps', 'sight']],
      ledger: [['Two sets of books', 'town'], ['Paid informers', 'sight']],
      doctor: [['Printed bills', 'mend'], ['Clean knives', 'mend']],
      credit: [['Letters of credit', 'hire'], ['Late fees', 'town']],
      exchange: [['Harbour brokers', 'sail'], ['Ship shares', 'sail']]
    },
    vamp: {
      necro: [['Grave maps', 'recruits'], ['Quiet spades', 'recruits']],
      guard: [['Tomb polish', 'guard'], ['Old crests', 'nerve']],
      old: [['Long memories', 'blade'], ['Family portraits', 'nerve']],
      levy: [['Parish lists', 'hire'], ['Bells at dusk', 'hire']],
      mews: [['Night grooms', 'pace'], ['Black feed', 'pace']],
      knights: [['Fencing masters', 'blade'], ['Red wine', 'mend']],
      manners: [['White gloves', 'blade'], ['Cold stares', 'nerve']],
      maw: [['Heavy needles', 'mend'], ['Roof perches', 'sight']],
      stitch: [['Silk thread', 'mend'], ['Clean cellars', 'mend']],
      choir: [['Singing lessons', 'nerve'], ['Empty chapels', 'town']],
      midnight: [['Shuttered windows', 'guard'], ['Late suppers', 'nerve']],
      guests: [['Good silver', 'town'], ['Guest rooms', 'sight']]
    },
    ur: {
      drum: [['Goat skins', 'nerve'], ['Counted steps', 'pace']],
      red: [['Copper edges', 'blade'], ['Grindstones', 'blade']],
      steps: [['Temple stairs', 'nerve'], ['Fasting days', 'nerve']],
      horns: [['Ram horns', 'nerve'], ['Signal hills', 'sight']],
      wheel: [['Greased hubs', 'pace'], ['Ox teams', 'pace']],
      gate: [['Cedar boards', 'guard'], ['Bronze studs', 'guard']],
      node: [['River clay', 'guard'], ['Kiln watch', 'build']],
      healer: [['Date wine', 'mend'], ['Reed beds', 'mend']],
      bricks: [['Brick moulds', 'build'], ['Straw carts', 'build']],
      canal: [['Ditch diggers', 'mine'], ['Water wheels', 'forest']],
      tablets: [['Clay seals', 'town'], ['River barges', 'sail']],
      mother: [['Bread ovens', 'recruits'], ['Hearth songs', 'recruits']]
    },
    elf: {
      bows: [['Feathered shafts', 'load'], ['Silver nocks', 'load']],
      dance: [['Morning practice', 'blade'], ['Soft shoes', 'pace']],
      hour: [['Slow breathing', 'nerve'], ['Dawn watch', 'sight']],
      silver: [['Polished rims', 'guard'], ['Moonlit forges', 'mine']],
      stags: [['Salt licks', 'pace'], ['Bell harness', 'nerve']],
      stone: [['Moss coats', 'guard'], ['Patient masons', 'build']],
      still: [['Quiet halls', 'nerve'], ['Falling leaves', 'nerve']],
      song: [['Evening choirs', 'mend'], ['White honey', 'mend']],
      paths: [['Marked trees', 'forest'], ['Fallen logs', 'pace']],
      sight: [['Tall watch posts', 'sight'], ['Hawk keepers', 'sight']],
      service: [['Old promises', 'hire'], ['Long tables', 'recruits']],
      stair: [['Harbour lanterns', 'sail'], ['Silver fairs', 'town']]
    },
    drui: {
      hammer: [['Longer handles', 'blade'], ['Hammer songs', 'nerve']],
      oath: [['Sharp chisels', 'mine'], ['Name days', 'recruits']],
      spring: [['Oil baths', 'guard'], ['Forty strokes', 'guard']],
      budge: [['Iron boots', 'nerve'], ['Low walls', 'guard']],
      kettle: [['Copper pipes', 'load'], ['Pressure gauges', 'siege']],
      suits: [['Leather seals', 'guard'], ['Knee joints', 'pace']],
      forty: [['Early breakfast', 'load'], ['Hot stones', 'mend']],
      press: [['Coal chutes', 'mine'], ['Tool racks', 'hire']],
      miners: [['Lamp oil', 'mine'], ['Pit ponies', 'mine']],
      priests: [['Wool looms', 'mend'], ['Stone prayers', 'nerve']],
      seam: [['Pit props', 'forest'], ['Ore carts', 'mine']],
      roads: [['Road lamps', 'pace'], ['Tunnel crews', 'build']]
    }
  };
  for (const p in SMALL) { const T = TREES[p], l = {}; T.small = {}; for (const k in T.steps) { const q = T.steps[k], two = SMALL[p][k]; if (two) { let last = q.after; T.small[k] = two.map(([name, good], i) => { const id = k + (i + 1), s = l[id] = { small: k, good, name, days: q.days, fx: { [good]: GOOD[good][0] }, gives: GOOD[good][1], clue: [[], 0, ''] }; if (last) s.after = last; return last = id; }); q.grows = q.after || ''; q.after = last; } l[k] = q; } T.steps = l; }
  root.Research = { TREES, WISE, MANY, of: id => TREES[id] || null, marks, clues: (tree, s) => { const m = marks(s); return Object.keys(tree.steps).filter(k => tree.steps[k].clue[0].some(q => m.includes(q))); }, rich: s => !!(s.castle || s.city) };
})(typeof window === 'undefined' ? globalThis : window);
