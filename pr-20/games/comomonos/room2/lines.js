/* Each clip names one MP3 in voice/. A long remark changes its caption at a pause in the recording, in seconds. */
const courier = (clip, text, at, rest) => ({clip, text, at, rest});

export const lines = {
  arrive: [courier('arrive',"Room 2. They said it isn't finished.", 3, "It looks finished to me.")],
  // Game folder names. New games share the last remark until they get their own.
  consoles: {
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
  // Bits of the adventure overheard through the security camera.
  upstairs: [
    {clip:'samu-4d6b79d2', who:'samu', text:"Not now. I've been chasing this bug since lunch."},
    {clip:'samu-b0afa7a8', who:'samu', text:"The duck stays. He's senior staff."},
    {clip:'samu-d5d7fe32', who:'samu', text:"...It worked."},
    {clip:'kartones-12e2dfd0', who:'kartones', text:"Do not touch it. The cache is finally warm."},
    {clip:'kartones-d3032030', who:'kartones', text:"I am on an expedition. A secret one."},
    {clip:'kartones-01ced2db', who:'kartones', text:"Not while the build is red."},
    {clip:'dago-1c51fba1', who:'dago', text:"Nothing bites."},
    {clip:'dago-1521802b', who:'dago', text:"I'm not letting go of this rod until something bites."},
    {clip:'dago-8c0af8ba', who:'dago', text:"It's a broomstick and a shoelace. Don't tell the fish."},
    {clip:'lobo-51417794', who:'lobo', text:"One second. Boss."},
    {clip:'lobo-959bdf39', who:'lobo', text:"Wait. Wait wait wait."},
    {clip:'lobo-ea46d802', who:'lobo', text:"It's region-locked. So am I."}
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
