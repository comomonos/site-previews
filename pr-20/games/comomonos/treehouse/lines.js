/* What everybody says in the treehouse. A list plays from top to bottom, and starts again after its last entry.
   Keep the way each one talks:
   courier   names a thing in one plain sentence and adds a dry remark
   samu      a programmer who chases bugs and lives on coffee
   kartones  uses no contractions and treats everything as an expedition
   lobo      games, consoles and music. "One second."
   dago      a few words, half asleep, and always about fish */

/* The courier's remarks about places and things */
export const remarks = {
  arrive: ["A treehouse. Four monkeys, eleven games and no doorbell."],
  comomonos: ["Comomonos. A game about delivering bananas to monkeys. No comment."],
  grimfish: ["Grimfish. You catch the fish, and then the fish fights you. Fair."],
  'grimgate-dx': ["Grimgate DX. A gate full of monsters. No delivery address."],
  gritmoon: ["Gritmoon. A whole war for a bit of sand. I have it in my shoes for free."],
  played: ["One more. For quality control.", "I'm on my break. It's a long break.", "I almost had it. The machine knows."],
  gutshift: ["Gutshift. I used to drive that route. I walk now."],
  'chop-chop-mf': ["Chop Chop MF! I'm leaving the parcel outside."],
  catmouflage: ["Catmouflage. One of these boxes is purring."],
  gbacity: ["GBACity. A whole city and nobody numbered the houses."],
  'ashgate-gb': ["Ashgate. Third left, second right. Same box."],
  'ashgate-gbc': ["Ashgate in colour. Same box. Yellow stripes."],
  gravebell: ["Gravebell. Finally, a doorbell. I'm not ringing it."],
  lake: ["The lake. The bag is waterproof. I'm not.", "Wet again. The fish looked surprised too."],
  mist: ["Purple, and no floor. I don't deliver there.", "I fell for a while. Nobody signed for it."],
  ship: ["A pirate ship. No pirates. Somebody parked it and left."],
  cave: ["A cave with the lights on. I hope somebody is paying for that."],
  crab: ["That crab runs from me. It must owe somebody a lamp."],
  banana: ["A banana, just hanging there. I used to charge for these."],
  bananas: ["That was the last banana. Delivered to me. I signed."],
  idle: ["No hurry. The moon isn't going anywhere.", "Nobody here has asked for a signature. It's a bit unsettling.", "Good floor. Creaks in all the right places."]
};

/* Every now and then the troop talks. A talk with the courier in it waits until the courier is close. */
export const chatter = [
  [['samu',"One second. I'm chasing a bug."], ['lobo',"Is it a boss?"], ['samu',"It's a comma."]],
  [['kartones',"The map is correct. It is the jungle that is upside down."]],
  [['dago',"Mmf... bigger... it was bigger..."], ['kartones',"The fish grows every night. I am keeping records."]],
  [['lobo',"One second. Chorus."]],
  [['samu',"This coffee is hot. That's new."]],
  [['lobo',"You're dancing, delivery guy."], ['courier',"I'm walking. There's music near it."]],
  [['kartones',"The build is green. I do not know what to do with my feet."]],
  [['samu',"I automated the lights. It saves us ten seconds a day."], ['kartones',"How long did it take?"], ['samu',"Since March."]],
  [['dago',"Shhh. ...The fish can hear the bass."], ['lobo',"Then the fish have taste."]],
  [['lobo',"This tape is from 1989. Don't spoil the nineties for me."]],
  [['kartones',"This is expedition rope. It holds one explorer and one map."], ['samu',"And no tests."]],
  [['samu',"It works. Nobody touch anything."], ['lobo',"I'm only touching the volume."]],
  [['dago',"Got it... got it... gone."], ['samu',"He fishes better when he's asleep."]],
  [['lobo',"Every good level has secrets. Look up. Look down. Jump at things."]],
  [['kartones',"I am not lost. I am ahead of the map."]]
];

/* The courier talks to somebody. */
export const talks = {
  samu: [
    [['courier',"What are you working on?"], ['samu',"A tool that makes tools."], ['courier',"And what does it make?"], ['samu',"Bugs, so far."]],
    [['courier',"You could sit down."], ['samu',"I debug standing up. The bugs can't sneak up on me."]],
    [['courier',"Is that your first coffee?"], ['samu',"It's my first mug. I don't count the refills."]]
  ],
  kartones: [
    [['courier',"You're hanging upside down."], ['kartones',"I am on an expedition. This is the vertical part."]],
    [['courier',"Where does that map go?"], ['kartones',"I cannot say."], ['courier',"Because it's a secret?"], ['kartones',"Because I am holding it the wrong way up."]],
    [['courier',"Need a hand getting down?"], ['kartones',"An explorer does not get down. An explorer arrives."]]
  ],
  lobo: [
    [['courier',"What's playing?"], ['lobo',"Everything. In release order."]],
    [['courier',"Do you ever sit down?"], ['lobo',"This is boss music. Nobody sits down for boss music."]],
    [['courier',"Which game should I play?"], ['lobo',"All of them. Twice. The second time, look for the secrets."]]
  ],
  dago: [
    [['courier',"Is Dago asleep?"], ['dago',"Shhh. ...I'm fishing."]],
    [['courier',"There's no water under this hammock."], ['dago',"Shhh. ...Don't tell the fish."]],
    [['courier',"Anything biting?"], ['dago',"Mosquitoes."]]
  ]
};
