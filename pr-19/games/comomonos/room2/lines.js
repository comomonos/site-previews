/* What the courier says. Long lines appear in parts, split after a sentence. The keys of `consoles` are the folder names of the
   games on the website, and `other` serves the games without lines. */
export const lines = {
  arrive: ["Room 2. They said it isn't finished. It looks finished to me."],
  consoles: {
    gutshift: ["Gutshift. A car, a highway and a lot of mutants. My round has fewer mutants. So far."],
    catmouflage: ["A cat that turns into furniture. Most cats only ruin it."],
    'chop-chop-mf': ["Chop Chop MF! I asked what MF stands for. Everybody went back to work."],
    gbacity: ["A whole city in one cartridge. Still nowhere to park."],
    gravebell: ["A bell that won't stop ringing. Somebody should sign for it."],
    'ashgate-gbc': ["Ashgate, in color. Now I can see what is biting me."],
    'ashgate-gb': ["The first Ashgate. Four shades of green, and one of them bites."],
    other: ["That one is new. The paint is still wet."]
  },
  played: ["One more. For quality control.", "I'm on the clock. I didn't say which clock.", "I lost. The machine was very polite about it."],
  boss: ["A boss the size of a fridge. It doesn't want a banana. I asked.", "The glass is thick. I hope the glass is thick."],
  flask: ["Everything changed color. I touched one thing. One.", "Science. Or a leak."],
  camera: ["Come get some. One banana per monkey.", "Hail to the kings, baby. All four of them.",
    "Time to deliver bananas and chew bubble gum. And I'm all out of bananas.", "Groovy. Four monkeys at work. One of them is fishing.",
    "Those monkeys are gonna pay for shipping."],
  crab: ["That crab again. One of us is following the other."],
  gopher: ["The gopher. It can't reach these either."],
  ladder: ["The way back up. No hurry."],
  wall: ["A wall. It was here first."],
  idle: ["Nobody down here to sign for anything.", "It hums. I hum back.", "I deliver bananas. I don't test games. Officially."],
  /* After FORMAT C:, once. The troop shouts from the room above. Lobo plays Quake on this PC, the others keep things on
     it, and only the courier knows that it is empty. Each entry stays on the screen as a whole. */
  formatted: [
    {who:'lobo', text:"One second. Last boss. And then... QUAKE!"},
    {who:'lobo', text:"All night! Me, that PC and a rocket launcher!"},
    {who:'courier', text:"Good news. That PC has never had this much free space."},
    {who:'samu', text:"Leave it on after! My backup is on that disk. It's the only one."},
    {who:'courier', text:"One backup. It contained optimism."},
    {who:'kartones', text:"The expedition maps are there too. I did not make copies. Copies get stolen."},
    {who:'courier', text:"Nobody is stealing them now. You're welcome, explorers."},
    {who:'dago', text:"Shhh. ...And my fish photos."},
    {who:'courier', text:"The ones that got away. All of them, this time."},
    {who:'lobo', text:"Boss is down! I'm coming! Don't touch my save file!"},
    {who:'courier', text:"I won't. There is nothing left to touch."},
    {who:'courier', text:"Four monkeys, one disk, no copies. I only brought the bananas."},
    {who:'courier', text:"One empty disk, delivered. Sign here, please."}
  ]
};
