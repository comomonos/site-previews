/* The disk of the PC. Changes by the player stay in the browser. */
const KEY = 'room2/disk';
const SIZE = 210_403_328;
const GARBAGE = '♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥ƒáíóúñѪº¿¬½¼¡«»';

const files = `
05-31-94 C:\\COMMAND.COM 54645
11-02-96 C:\\COMOMONO.EXE 640000
05-31-94 C:\\DOS\\CHKDSK.EXE 12241
05-31-94 C:\\DOS\\DELTREE.EXE 11111
05-31-94 C:\\DOS\\FORMAT.COM 22974
05-31-94 C:\\DOS\\MEM.EXE 32502
05-31-94 C:\\DOS\\MORE.COM 2546
05-31-94 C:\\DOS\\TREE.COM 6945
12-10-93 C:\\GAMES\\DOOM\\DOOM.EXE 709905
12-10-93 C:\\GAMES\\DOOM\\DOOM1.WAD 4196020
12-10-93 C:\\GAMES\\DOOM\\SETUP.EXE 74325
12-24-93 C:\\GAMES\\DOOM\\DOOMSAV0.DSG 27105
08-26-96 C:\\GAMES\\QUAKE\\QUAKE.EXE 414208
08-26-96 C:\\GAMES\\QUAKE\\ID1\\PAK0.PAK 18689235
12-20-96 C:\\SAMU\\BACKUP.ZIP 9437184
11-30-96 C:\\KARTONES\\MAPS\\JUNGLE.MAP 88064
12-07-96 C:\\KARTONES\\MAPS\\TEMPLE.MAP 91136
12-14-96 C:\\KARTONES\\MAPS\\WARMCACH.MAP 65536
08-11-96 C:\\DAGO\\FISH\\BIGFISH.PCX 64768
09-15-96 C:\\DAGO\\FISH\\KINGCRAB.PCX 71168
10-06-96 C:\\DAGO\\FISH\\GOTAWAY.PCX 0
06-26-97 C:\\GAMES\\KEEPER\\KEEPER.EXE 1845248
06-26-97 C:\\GAMES\\KEEPER\\LEVELS\\MAP00001.DAT 65536
05-05-92 C:\\GAMES\\WOLF3D\\WOLF3D.EXE 259739
10-01-92 C:\\GAMES\\INDARK\\INDARK.EXE 188416
10-15-90 C:\\GAMES\\MONKEY\\MONKEY.EXE 112640
02-14-91 C:\\GAMES\\LEMMINGS\\LEMMINGS.EXE 98304
04-19-90 C:\\GAMES\\PRINCE\\PRINCE.EXE 123335
12-14-90 C:\\GAMES\\KEEN\\KEEN1.EXE 51190
12-01-92 C:\\GAMES\\DUNE2\\DUNE2.EXE 366080
03-18-94 C:\\GAMES\\UFO\\UFO.EXE 331776
09-30-93 C:\\DOWNLOAD\\DOOM2FUL.ZIP 1474560
07-04-95 C:\\DOWNLOAD\\DUKE3D.EXE 1201152
01-15-95 C:\\TEMP\\~SWAP001.TMP 262144`;
/* A save of Quake is a text: the version, the level with the kills, 16 values of the player, the skill, the map and the
   time. The rest of the file is only a size here. */
function quakeSave(level, kills, total, map, time) {
  const count = value => String(value).padStart(3);
  const title = (level.padEnd(22) + 'kills:' + count(kills) + '/' + count(total)).padEnd(39).replaceAll(' ','_');
  const player = [4385,100,150,80,200,100,100,32,.8,0,0,0,0,0,0,0];
  return ['5',title,...player.map(value => value.toFixed(6)),'3',map,time.toFixed(6),''].join('\n');
}
const texts = {
  'C:\\GAMES\\QUAKE\\ID1\\S0.SAV': ['12-23-96',quakeSave('the Nameless City',41,42,'e4m8',1996.622),48213],
  'C:\\GAMES\\QUAKE\\ID1\\S1.SAV': ['12-21-96',quakeSave('the Slipgate Complex',12,12,'e1m1',94.31),21874],
  'C:\\AUTOEXEC.BAT': ['11-02-96','@ECHO OFF\nPROMPT $P$G\nPATH C:\\DOS\nSET BLASTER=A220 I5 D1 T4\n'],
  'C:\\CONFIG.SYS': ['11-02-96','DEVICE=C:\\DOS\\HIMEM.SYS\nDOS=HIGH,UMB\nFILES=40\nBUFFERS=20\nREM DEVICE=C:\\CRAB.SYS SIDEWAYS\n'],
  // The troop shouts about these files after FORMAT C: (`formatted` in lines.js).
  'C:\\SAMU\\README.TXT': ['12-20-96','BACKUP.ZIP is the only backup.\nTODO: make a backup of the backup.\n'],
  'C:\\KARTONES\\README.TXT': ['12-14-96','Expedition maps. Do not copy them.\nCopies get stolen.\n'],
  'C:\\GAMES\\CHEATS.TXT': ['12-24-96','DOOM      IDDQD  IDKFA  IDCLIP\nQUAKE     GOD  NOCLIP  IMPULSE 9\nWOLF3D    M+L+I\n']
};

export const parent = path => path.length > 3 ? path.slice(0,Math.max(3,path.lastIndexOf('\\'))) .replace(/^([A-Z]:)$/,'$1\\') : path;
export const base = path => path.slice(path.lastIndexOf('\\')+1);
export const join = (folder, name) => folder + (folder.endsWith('\\') ? '' : '\\') + name;

export function createDisk(storage, fresh) {
  if (fresh) try { storage?.removeItem(KEY); } catch { /* no storage, so the disk is new anyway */ }
  const nodes = new Map([['C:\\',{folder:true, date:'11-02-96', time:' 6:22a'}]]);
  const erased = new Set();
  let formatted = false, told = false;
  const stamp = () => {
    const now = new Date(), two = value => String(value).padStart(2,'0'), hour = now.getHours();
    return {date:two(now.getMonth()+1) + '-' + two(now.getDate()) + '-' + two(now.getFullYear() % 100),
      time:String(hour % 12 || 12).padStart(2) + ':' + two(now.getMinutes()) + (hour < 12 ? 'a' : 'p')};
  };
  function addFolders(path, date) {
    const above = parent(path);
    if (nodes.has(above)) return;
    addFolders(above,date);
    nodes.set(above,{folder:true, date, time:' 6:22a'});
  }
  for (const row of files.trim().split('\n')) {
    const [date,path,size] = row.split(' ');
    addFolders(path,date);
    nodes.set(path,{size:Number(size), date, time:' 6:22a', binary:true});
  }
  for (const [path,[date,text,size]] of Object.entries(texts)) {
    addFolders(path,date);
    nodes.set(path,{text, size, date, time:' 6:22a'});
  }
  const original = new Set(nodes.keys());
  try {
    const saved = JSON.parse(storage?.getItem(KEY) || '{}');
    if (saved.formatted) format();
    told = !!saved.told;
    for (const path of saved.erased || []) { nodes.delete(path); erased.add(path); }
    for (const [path,node] of saved.nodes || []) nodes.set(path,node);
  } catch { /* no storage or a damaged entry: start from the original disk */ }
  function format() {
    formatted = true;
    nodes.clear();
    erased.clear();
    nodes.set('C:\\',{folder:true});
  }
  function save() {
    const own = [...nodes].filter(([,node]) => node.own);
    try { storage?.setItem(KEY,JSON.stringify(formatted ? {formatted, told} : {erased:[...erased], nodes:own})); } catch { /* full or forbidden: keep it in memory */ }
  }
  const sizeOf = node => node.size !== undefined || node.text === undefined ? node.size || 0 : node.text.length+(node.text.match(/\n/g)?.length || 0);
  return {
    get: path => nodes.get(path),
    list: folder => [...nodes].filter(([path]) => path !== folder && parent(path) === folder).map(([path,node]) => ({path, name:base(path), ...node, size:sizeOf(node)})),
    free: () => SIZE-[...nodes.values()].reduce((sum,node) => sum+sizeOf(node),0),
    size: SIZE,
    /* An empty disk without a system. There is no way back. */
    get formatted() { return formatted; },
    format() { format(); save(); },
    /* Lobo has announced his Quake night. */
    get told() { return told; },
    set told(value) { told = value; save(); },
    read(path) {
      const node = nodes.get(path);
      if (!node.binary) return node.text;
      // A program shown as text ends at its first end-of-file mark.
      if (!node.size) return '';
      let seed = node.size, out = {EXE:'MZ', ZIP:'PK'}[path.split('.').at(-1)] || '';
      for (let i=0; i<40+node.size % 90; i++) out += GARBAGE[(seed = seed*16807 % 2147483647) % GARBAGE.length];
      return out;
    },
    write(path, text) { nodes.set(path,{text, ...stamp(), own:true}); save(); },
    copy(from, to) { nodes.set(to,{...nodes.get(from), own:true}); save(); },
    makeFolder(path) { nodes.set(path,{folder:true, ...stamp(), own:true}); save(); },
    remove(path) {
      for (const item of [...nodes.keys()]) if (item === path || item.startsWith(path + '\\')) {
        nodes.delete(item);
        if (original.has(item)) erased.add(item);
      }
      save();
    }
  };
}
