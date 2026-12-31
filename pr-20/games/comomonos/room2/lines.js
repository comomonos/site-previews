/* Each clip names one MP3 in voice/. A long remark changes its caption at a pause in the recording, in seconds. */
const courier = (clip, text, at, rest) => ({clip, text, at, rest});

export const lines = {
  arrive: [courier('arrive',"Room 2. They said it isn't finished.", 3, "It looks finished to me.")],
  // Game folder names. New games share the last remark until they get their own.
  consoles: {
    comomonos: [courier('small-tree',"That's me on the screen. Do I get paid twice?")],
    grimfish: [courier('hook',"I used to deliver bait. It kept escaping.")],
    'grimgate-dx': [courier('gate',"Whatever comes through that gate can sign for this.")],
    gritmoon: [courier('moon-rate',"The moon's outside my delivery zone. Just.")],
    gutshift: [courier('console-gutshift',"Gutshift. A car, a highway and a lot of mutants.", 4.3, "My round has fewer mutants. So far.")],
    catmouflage: [courier('console-catmouflage',"A cat that turns into furniture.", 2.3, "Most cats only ruin it.")],
    'chop-chop-mf': [courier('console-chop-chop-mf',"Chop Chop MF! I asked what MF stands for.", 4.15, "Everybody went back to work.")],
    gbacity: [courier('console-gbacity',"A whole city in one cartridge.", 2.6, "Still nowhere to park.")],
    gravebell: [courier('console-gravebell',"A bell that won't stop ringing.", 2.2, "Somebody should sign for it.")],
    'ashgate-gbc': [courier('console-ashgate-gbc',"Ashgate, in color.", 1.95, "Now I can see what is biting me.")],
    'ashgate-gb': [courier('console-ashgate-gb',"The first Ashgate.", 1.65, "Four shades of green, and one of them bites.")],
    other: [courier('console-other',"That one is new. The paint is still wet.")]
  },
  played: [
    courier('played-1',"One more. For quality control."),
    courier('played-2',"I'm on the clock. I didn't say which clock."),
    courier('played-3',"I lost. The machine was very polite about it.")
  ],
  boss: [
    courier('boss-1',"A boss the size of a fridge.", 2.25, "It doesn't want a banana. I asked."),
    courier('boss-2',"The glass is thick. I hope the glass is thick.")
  ],
  flask: [
    courier('flask-1',"Everything changed color. I touched one thing.", 3.75, "One."),
    courier('flask-2',"Science. Or a leak.")
  ],
  camera: [
    courier('camera-1',"Come get some. One banana per monkey."),
    courier('camera-2',"Hail to the kings, baby. All four of them."),
    courier('camera-3',"Time to deliver bananas and chew bubble gum.", 2.85, "And I'm all out of bananas."),
    courier('camera-4',"Groovy. Four monkeys at work.", 2.85, "One of them is fishing."),
    courier('camera-5',"Those monkeys are gonna pay for shipping.")
  ],
  crab: [courier('crab',"That crab again. One of us is following the other.")],
  gopher: [courier('gopher',"The gopher. It can't reach these either.")],
  ladder: [courier('ladder',"The way back up. No hurry.")],
  wall: [courier('wall',"A wall. It was here first.")],
  idle: [
    courier('idle-1',"Nobody down here to sign for anything."),
    courier('idle-2',"It hums. I hum back."),
    courier('idle-3',"I deliver bananas. I don't test games. Officially.")
  ],
  // Freight deck. The first speaker also identifies a scene for an in-person visit.
  workshop: [
    [
      {clip:'squeak-1',who:'samu',text:"Who oiled the duck?",cue:'wrench'},
      {clip:'squeak-2',who:'dago',text:"Me. That squeak was driving me nuts."},
      {clip:'squeak-3',who:'samu',text:"That was our fire alarm.",view:'duck'}
    ],
    [
      {clip:'cover-1',who:'dago',text:"Everybody hold still.",view:'group'},
      {clip:'cover-2',who:'lobo',text:"My eyes were closed!",cue:'shutter'},
      {clip:'cover-3',who:'dago',text:"Too late. That's the box art."}
    ],
    [
      {clip:'freezer-1',who:'lobo',text:"How do I get past this fridge?",cue:'buttons'},
      {clip:'freezer-2',who:'samu',text:"Hit defrost."},
      {clip:'freezer-3',who:'lobo',text:"Great. Now I've got two more thawing out.",view:'boss',cue:'knockout'}
    ],
    [
      {clip:'north-1',who:'kartones',text:"Which way is north?",cue:'unfold'},
      {clip:'north-2',who:'dago',text:"You drew the map!"},
      {clip:'north-3',who:'kartones',text:"Yes, but I drew it downstairs.",view:'paper'}
    ],
    [
      {clip:'jump-1',who:'lobo',text:"The jump button's stuck!",cue:'buttons'},
      {clip:'jump-2',who:'samu',text:"How high are you?"},
      {clip:'jump-3',who:'lobo',text:"I can see the top of our tree."}
    ],
    [
      {clip:'post-1',who:'dago',text:"Is that a stamp on the airship?"},
      {clip:'post-2',who:'kartones',text:"We're mailing it to the next valley."},
      {clip:'post-3',who:'dago',text:"Why?"},
      {clip:'post-4',who:'kartones',text:"Cheaper than fuel."}
    ]
  ],
  deckHatch: [courier('basement-mail',"Downstairs gets its mail by gravity.")],
  deckIdle: [courier('overtime',"I'm charging them for the climb back down.")],
  // Only heard through the security monitor.
  upstairs: [
    [
      {clip:'watch-1-samu', who:'samu', text:"Did that camera just move?"},
      {clip:'watch-2-kartones', who:'kartones', text:"Act natural."},
      {clip:'watch-3-dago', who:'dago', text:"I'm fishing out of a window."},
      {clip:'watch-4-lobo', who:'lobo', text:"Yeah. Don't stop. That'd look weird."}
    ],
    [
      {clip:'mouse-1-dago', who:'dago', text:"Got a bite!"},
      {clip:'mouse-2-samu', who:'samu', text:"Why is my mouse sliding off the desk?"},
      {clip:'mouse-3-dago', who:'dago', text:"Want me to let it go?"},
      {clip:'mouse-4-samu', who:'samu', text:"Wait. Drag it a little to the left."}
    ],
    [
      {clip:'map-1-lobo', who:'lobo', text:"Where's the map?"},
      {clip:'map-2-kartones', who:'kartones', text:"I hid it."},
      {clip:'map-3-lobo', who:'lobo', text:"Where?"},
      {clip:'map-4-kartones', who:'kartones', text:"I marked the spot on the map."}
    ]
  ],
  // After FORMAT C: the troop shouts from the room above. Only the courier knows that the disk is empty.
  formatted: [
    {clip:'format-01-lobo', who:'lobo', text:"One second. Last boss. And then... QUAKE!"},
    {clip:'format-02-lobo', who:'lobo', text:"All night! Me, that PC and a rocket launcher!"},
    {clip:'format-03-courier', who:'courier', text:"Good news. That PC has never had this much free space."},
    {clip:'format-04-samu', who:'samu', text:"Leave it on after! My backup is on that disk. It's the only one."},
    {clip:'format-05-courier', who:'courier', text:"One backup. It contained optimism."},
    {clip:'format-06-kartones', who:'kartones', text:"The expedition maps are there too. I did not make copies. Copies get stolen."},
    {clip:'format-07-courier', who:'courier', text:"Nobody is stealing them now. You're welcome, explorers."},
    {clip:'format-08-dago', who:'dago', text:"Shhh. ...And my fish photos."},
    {clip:'format-09-courier', who:'courier', text:"The ones that got away. All of them, this time."},
    {clip:'format-10-lobo', who:'lobo', text:"Boss is down! I'm coming! Don't touch my save file!"},
    {clip:'format-11-courier', who:'courier', text:"I won't. There is nothing left to touch."},
    {clip:'format-12-courier', who:'courier', text:"Four monkeys, one disk, no copies. I only brought the bananas."},
    {clip:'format-13-courier', who:'courier', text:"One empty disk, delivered. Sign here, please."}
  ]
};
