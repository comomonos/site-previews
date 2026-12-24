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
  crab: ["That crab again. One of us is following the other."],
  gopher: ["The gopher. It can't reach these either."],
  ladder: ["The way back up. No hurry."],
  wall: ["A wall. It was here first."],
  idle: ["Nobody down here to sign for anything.", "It hums. I hum back.", "I deliver bananas. I don't test games. Officially."],
  /* After FORMAT C:, once. The troop shouts from the room above. Lobo plays Quake on this PC, the others keep things on
     it, and nobody knows yet that it is broken. Each entry stays on the screen as a whole. */
  formatted: [
    {who:'lobo', text:"One second. Last boss. And then... QUAKE!"},
    {who:'lobo', text:"All night! Me, that PC and a rocket launcher!"},
    {who:'courier', text:"Quake? Tonight? On... this PC?"},
    {who:'samu', text:"Leave it on after! My backup is on that disk. It's the only one."},
    {who:'courier', text:"The only... one."},
    {who:'kartones', text:"The expedition maps are there too. I did not make copies. Copies get stolen."},
    {who:'dago', text:"Shhh. ...And my fish photos."},
    {who:'courier', text:"No rush! Beat the boss again. Beat him twice."},
    {who:'lobo', text:"Boss is down! I'm coming! Don't touch my save file!"},
    {who:'courier', text:"The save file. Right. It was like that when I got here."}
  ]
};
