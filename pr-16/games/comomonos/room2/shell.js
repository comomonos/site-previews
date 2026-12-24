import { Break } from './terminal.js';
import { base, join, parent } from './disk.js';

const VERSION = 'COMO-DOS Version 6.22';
const HELP = `CD       Shows or changes the folder
CHKDSK   Checks the disk
CLS      Clears the screen
COPY     Copies. COPY CON name writes
DATE     Shows the date
DEL      Deletes files
DELTREE  Deletes a folder and its files
DIR      Lists files. /W wide /P paged
ECHO     Prints a text
FORMAT   Formats a disk
MD       Makes a folder
MEM      Shows the memory
MORE     Shows a file by page
PATH     Shows where programs are
PROMPT   Changes the prompt
RD       Removes an empty folder
REN      Renames files
SET      Shows or changes variables
TIME     Shows the time
TREE     Draws the folders
TYPE     Shows a file
VER      Shows the version
VOL      Shows the name of the disk`;
const ALIASES = {CHDIR:'CD', MKDIR:'MD', RMDIR:'RD', ERASE:'DEL', RENAME:'REN'};
const GROUPS = value => String(value).replace(/\B(?=(\d{3})+$)/g,',');
class Refusal extends Error {}
class Halt extends Error {}
const refuse = message => { throw new Refusal(message); };

/* The start of the PC, then the command line. Ends only when the system halts. */
export async function runShell(terminal, disk) {
  let folder = 'C:\\', output = null;
  const variables = new Map([['COMSPEC','C:\\COMMAND.COM'],['PATH','C:\\DOS'],['PROMPT','$P$G'],['BLASTER','A220 I5 D1 T4']]);
  const past = [];
  const say = (text = '') => { if (output === null) terminal.write(text + '\n'); else output += text + '\n'; };
  const wide = () => terminal.columns >= 60;

  // Paths
  function resolve(text) {
    let path = text.replaceAll('/','\\').toUpperCase();
    const drive = /^([A-Z]):/.exec(path)?.[1];
    if (drive && drive !== 'C') {
      if (drive === 'A' || drive === 'B') throw Object.assign(new Refusal('Not ready reading drive ' + drive),{drive});
      refuse('Invalid drive specification');
    }
    if (drive) path = path.slice(2) || folder;
    if (path.startsWith('C:')) return path;
    const parts = path.startsWith('\\') ? [] : folder.slice(3).split('\\').filter(Boolean);
    for (const part of path.split('\\')) {
      if (part === '..') { if (!parts.length && !path.startsWith('\\')) refuse('Invalid directory'); parts.pop(); }
      else if (part && !/^\.+$/.test(part)) parts.push(part);
    }
    return 'C:\\' + parts.map(short).join('\\');
  }
  /* DOS cuts a name to 8 letters and 3 behind the dot. */
  function short(name) {
    const [front,...rest] = name.split('.');
    return front.slice(0,8) + (rest.length && rest.at(-1) ? '.' + rest.at(-1).slice(0,3) : '');
  }
  function pattern(name) {
    const [front,back] = name === '*' ? ['*','*'] : name.includes('.') ? [name.slice(0,name.lastIndexOf('.')),name.slice(name.lastIndexOf('.')+1)] : [name,''];
    const part = text => text.replace(/[^\w*?]/g,'\\$&').replaceAll('?','.?').replace(/\*.*/,'.*');
    const test = new RegExp('^' + part(front) + '\\.' + part(back) + '$');
    return item => test.test(item.name.includes('.') ? item.name : item.name + '.');
  }
  /* The files that a name with * or ? selects */
  function find(text, folders = false) {
    let path = resolve(text);
    if (disk.get(path)?.folder && !folders) path = join(path,'*.*');
    const match = pattern(base(path));
    return disk.list(parent(path)).filter(item => (folders || !item.folder) && match(item));
  }
  const inFolder = name => name.replace(/^C:\\/,'');
  function target(text) {
    const path = resolve(text);
    if (/[*?"<>|+=;,\[\]]/.test(inFolder(path)) || !base(path)) refuse('File creation error');
    if (!disk.get(parent(path))?.folder) refuse('Path not found');
    return path;
  }
  async function question(text) {
    terminal.write(text);
    return (await terminal.readLine()).trim().toUpperCase();
  }
  const sure = async text => {
    for (;;) {
      const answer = await question(text);
      if (answer[0] === 'Y') return true;
      if (answer[0] === 'N') return false;
    }
  };
  async function pages(rows) {
    const size = terminal.rows-1;
    for (let i=0; i<rows.length; i++) {
      say(rows[i]);
      if (output === null && (i+1) % size === 0 && i+1 < rows.length) await pause('-- More --');
    }
  }
  async function pause(text) {
    terminal.write(text);
    await terminal.readKey();
    terminal.write('\n');
  }
  /* The rows on the screen, because MORE counts those */
  const wrap = text => text.replace(/\n$/,'').split('\n').flatMap(row => row.match(new RegExp(`.{1,${terminal.columns}}`,'g')) || ['']);

  const label = () => [' Volume in drive C is ROOM 2',' Volume Serial Number is 1992-0002'];
  const commands = {
    async DIR(args, switches) {
      const text = args[0] || '.', path = resolve(text), isFolder = disk.get(path)?.folder;
      const where = isFolder ? path : parent(path);
      if (!disk.get(where)?.folder) refuse('Path not found');
      let name = base(path);
      if (!isFolder && !/[.]/.test(name)) name += '.*';
      const items = disk.list(where).filter(isFolder ? () => true : pattern(name)).sort((a,b) => !!b.folder-!!a.folder || (a.name < b.name ? -1 : 1));
      const rows = [...label(),' Directory of ' + where,''];
      if (!items.length && !isFolder) return pages([...rows,'File not found']);
      if (where !== 'C:\\' && isFolder && !switches.has('W')) for (const dots of ['.','..']) items.unshift({name:dots, folder:true, ...{date:disk.get(where).date, time:disk.get(where).time}});
      if (where !== 'C:\\' && isFolder && !switches.has('W')) items.splice(0,2,items[1],items[0]);
      if (switches.has('W')) {
        const across = Math.floor(terminal.columns/16);
        for (let i=0; i<items.length; i+=across) rows.push(items.slice(i,i+across).map(item => (item.folder ? '[' + item.name + ']' : item.name).padEnd(16)).join('').trimEnd());
      } else for (const {name, folder, size, date, time} of items) {
        const [front,back = ''] = /^\.+$/.test(name) ? [name] : name.split('.');
        rows.push(front.padEnd(9)+back.padEnd(4)+(folder ? '<DIR>'.padEnd(12) : GROUPS(size).padStart(12))+'  '+date+(wide() ? '  '+time : ''));
      }
      const files = items.filter(item => !item.folder);
      rows.push(`${String(items.length).padStart(9)} file(s) ${GROUPS(files.reduce((sum,item) => sum+item.size,0)).padStart(10)} bytes`,
        `${GROUPS(disk.free()).padStart(29)} bytes free`);
      if (switches.has('P')) await pages(rows);
      else rows.forEach(row => say(row));
    },
    CD(args) {
      if (!args[0]) return say(folder);
      const path = resolve(args[0]);
      if (!disk.get(path)?.folder) refuse('Invalid directory');
      folder = path;
    },
    MD(args) {
      if (!args[0]) refuse('Required parameter missing');
      const path = resolve(args[0]);
      if (disk.get(path)) refuse('Directory already exists');
      if (!disk.get(parent(path))?.folder || /[*?"<>|+=;,\[\]]/.test(inFolder(path))) refuse('Unable to create directory');
      disk.makeFolder(path);
    },
    RD(args) {
      if (!args[0]) refuse('Required parameter missing');
      const path = resolve(args[0]);
      if (path === folder) refuse('Attempt to remove current directory - ' + path);
      if (!disk.get(path)?.folder || path === 'C:\\' || disk.list(path).length) refuse('Invalid path, not directory,\nor directory not empty');
      disk.remove(path);
    },
    async DEL(args) {
      if (!args[0]) refuse('Required parameter missing');
      const items = find(args[0]);
      if (!items.length) refuse('File not found');
      if ((/^\*(\.\*)?$/.test(base(resolve(args[0]))) || disk.get(resolve(args[0]))?.folder) &&
        !await sure('All files in directory will be deleted!\nAre you sure (Y/N)?')) return;
      for (const {path} of items) disk.remove(path);
    },
    async DELTREE(args) {
      if (!args[0]) refuse('Required parameter missing');
      const items = find(args[0],true);
      if (!items.length) refuse('File not found');
      for (const {path, folder:isFolder, name} of items) {
        if (!await sure(`Delete ${isFolder ? 'directory' : 'file'} "${name.toLowerCase()}"${isFolder ? ' and all its\nsubdirectories' : ''}? [yn] `)) continue;
        say(`Deleting ${name.toLowerCase()}...`);
        disk.remove(path);
        if (!disk.get(folder)) folder = parent(path);
      }
    },
    async COPY(args) {
      if (!args[0]) refuse('Required parameter missing');
      if (args[0].toUpperCase() === 'CON') {
        if (!args[1]) refuse('Required parameter missing');
        const path = target(args[1]), rows = [];
        if (disk.get(path)?.folder) refuse('File creation error');
        // F6 or Ctrl+Z ends the text, as in DOS.
        for (;;) {
          const row = await terminal.readLine(), end = row.indexOf('^Z');
          if (end >= 0) { if (end) rows.push(row.slice(0,end)); break; }
          rows.push(row);
        }
        disk.write(path,rows.length ? rows.join('\n') + '\n' : '');
        return say('        1 file(s) copied');
      }
      const items = find(args[0]);
      if (!items.length) refuse('File not found - ' + base(resolve(args[0])));
      const to = args[1] ? resolve(args[1]) : folder, toFolder = disk.get(to)?.folder;
      if (!toFolder && items.length > 1) refuse('Path not found');
      let count = 0;
      for (const {path, name} of items) {
        const goal = toFolder ? join(to,name) : target(args[1]);
        if (goal === path) refuse('File cannot be copied onto itself\n        0 file(s) copied');
        if (disk.get(goal)?.folder) refuse('File creation error');
        if (items.length > 1) say(name);
        disk.copy(path,goal);
        count++;
      }
      say(`${String(count).padStart(9)} file(s) copied`);
    },
    REN(args) {
      if (!args[1]) refuse('Required parameter missing');
      const [item] = find(args[0]);
      if (!item) refuse('Duplicate file name or file not found');
      if (/[\\/:]/.test(args[1])) refuse('Invalid parameter');
      const goal = target(join(parent(item.path),args[1]));
      if (disk.get(goal)) refuse('Duplicate file name or file not found');
      disk.copy(item.path,goal);
      disk.remove(item.path);
    },
    TYPE(args) {
      if (!args[0]) refuse('Required parameter missing');
      const path = resolve(args[0]);
      if (!disk.get(path) || disk.get(path).folder) refuse('File not found - ' + base(path));
      say(disk.read(path).replace(/\n$/,''));
    },
    async MORE(args) {
      if (!args[0]) refuse('Required parameter missing');
      const path = resolve(args[0].replace(/^</,''));
      if (!disk.get(path) || disk.get(path).folder) refuse('File not found - ' + base(path));
      await pages(wrap(disk.read(path)));
    },
    CLS: () => terminal.clear(),
    VER: () => say('\n' + VERSION + '\n'),
    VOL: () => label().forEach(row => say(row)),
    DATE: () => say('Current date is ' + new Date().toLocaleDateString('en-US',{weekday:'short', month:'2-digit', day:'2-digit', year:'numeric'}).replace(',','').replaceAll('/','-')),
    TIME: () => say('Current time is ' + new Date().toLocaleTimeString('en-US').replace(/\s?([AP])M/,(_,half) => half.toLowerCase())),
    ECHO(args, switches, rest) { say(/^\s*$/.test(rest) ? 'ECHO is on' : rest.slice(1)); },
    PROMPT(args, switches, rest) { variables.set('PROMPT',rest.trim() || '$P$G'); },
    PATH(args, switches, rest) {
      if (rest.trim()) variables.set('PATH',rest.replace(/^[\s=]+/,'').toUpperCase());
      else say(variables.get('PATH') ? 'PATH=' + variables.get('PATH') : 'No Path');
    },
    SET(args, switches, rest) {
      if (!rest.trim()) return variables.forEach((value,name) => say(name + '=' + value));
      const split = rest.indexOf('=');
      if (split < 0) refuse('Syntax error');
      const name = rest.slice(0,split).trim().toUpperCase(), value = rest.slice(split+1);
      if (value) variables.set(name,value);
      else variables.delete(name);
    },
    MEM() {
      for (const row of ['','Memory Type      Total    Used    Free','--------------  ------  ------  ------','Conventional      640K     22K    618K',
        'Upper             155K     91K     64K','Extended        7,168K  1,024K  6,144K','']) say(row);
    },
    CHKDSK() {
      const all = [];
      (function walk(path) { for (const item of disk.list(path)) { all.push(item); if (item.folder) walk(item.path); } })('C:\\');
      const files = all.filter(item => !item.folder), row = (value,text) => say(GROUPS(value).padStart(13) + ' ' + text);
      label().forEach(line => say(line));
      say();
      row(disk.size,'bytes total disk space');
      row(files.reduce((sum,item) => sum+item.size,0),`bytes in ${files.length} user file(s)`);
      row(disk.free(),'bytes available on disk');
      say();
      row(655360,'total bytes memory');
      row(632832,'bytes free');
    },
    TREE(args, switches) {
      const root = resolve(args[0] || '.');
      if (!disk.get(root)?.folder) refuse('Invalid path');
      say('Directory PATH listing for Volume ROOM 2');
      say(args[0] ? root : 'C:.');
      (function walk(path, edge) {
        const items = disk.list(path).sort((a,b) => a.name < b.name ? -1 : 1), folders = items.filter(item => item.folder);
        if (switches.has('F')) for (const item of items) if (!item.folder) say(edge + (folders.length ? '│   ' : '    ') + item.name);
        folders.forEach((item,i) => {
          const last = i === folders.length-1;
          say(edge + (last ? '└───' : '├───') + item.name);
          walk(item.path,edge + (last ? '    ' : '│   '));
        });
      })(root,'');
    },
    /* The messages and their order follow the source of MS-DOS 4.0 that Microsoft published. */
    async FORMAT(args) {
      if (!args[0]) refuse('Required parameter missing');
      resolve(args[0]);
      if (!/^C:\\?$/i.test(args[0])) refuse('Invalid parameter');
      if (!await sure('\nWARNING, ALL DATA ON NON-REMOVABLE DISK\nDRIVE C: WILL BE LOST!\nProceed with Format (Y/N)?')) return;
      terminal.write('\n');
      // Ctrl+C still saves the disk here, because FORMAT clears the list of files last.
      for (let percent=0; percent<=100; percent++) {
        terminal.write(`\r${percent} percent of disk formatted`);
        await terminal.sleep(percent % 17 === 16 ? 450 : 70);
      }
      disk.format();
      terminal.write('\r' + 'Format complete'.padEnd(30) + '\n\n');
      try { await question('Volume label (11 characters, ENTER for none)? '); }
      catch (error) { if (!(error instanceof Break)) throw error; }
      for (const row of ['',`${GROUPS(disk.size).padStart(13)} bytes total disk space`,`${GROUPS(disk.size).padStart(13)} bytes available on disk`,'','Volume Serial Number is 1992-0002','']) terminal.write(row + '\n');
      await terminal.sleep(1200).catch(() => {});
      throw new Halt();
    },
    HELP: () => pages(HELP.split('\n')),
    REM() {}
  };
  // Programs that need their file in C:\DOS
  const PROGRAMS = {CHKDSK:'EXE', DELTREE:'EXE', FORMAT:'COM', MEM:'EXE', MORE:'COM', TREE:'COM'};

  async function launch(name) {
    const places = /[\\:]/.test(name) ? [name] : [name,...(variables.get('PATH') || '').split(';').filter(Boolean).map(place => join(place,name))];
    for (const place of places) {
      const path = resolve(place), found = /\.[^\\]*$/.test(path) ? [path] : ['COM','EXE','BAT'].map(end => path + '.' + end);
      for (const file of found) {
        const node = disk.get(file);
        if (!node || node.folder || !/\.(COM|EXE|BAT)$/.test(file)) continue;
        if (file.endsWith('.BAT')) return batch(disk.read(file));
        const program = base(file).split('.')[0];
        if (program === 'COMOMONO') return say('Room 2 is already running.');
        if (program === 'COMMAND') return say('\n' + VERSION + '\n');
        await terminal.sleep(500);
        return say('Program too big to fit in memory');
      }
    }
    refuse('Bad command or file name');
  }
  async function batch(text) {
    let loud = true;
    for (const row of text.split('\n')) {
      const quiet = row.startsWith('@'), command = row.replace(/^@/,'').trim();
      if (!command) continue;
      if (loud && !quiet) say(prompt() + command);
      const echo = /^ECHO\s+(ON|OFF)$/i.exec(command);
      if (echo) loud = echo[1].toUpperCase() === 'ON';
      else await run(command);
      await terminal.sleep(0); // Ctrl+C stops a file that calls itself.
    }
  }
  function prompt() {
    const codes = {P:folder, G:'>', L:'<', N:'C', D:new Date().toDateString(), T:new Date().toTimeString().slice(0,8), V:VERSION, _:'\n', $:'$', B:'|', Q:'='};
    return (variables.get('PROMPT') || '$N$G').replace(/\$(.)/g,(_,code) => codes[code.toUpperCase()] ?? '');
  }
  async function run(text) {
    const outer = output;
    let command = text.trim(), file, append, paged = false;
    try {
      command = command.replace(/%([^%\s]+)%/g,(_,name) => variables.get(name.toUpperCase()) ?? '');
      command = command.replace(/\s*\|\s*MORE\s*$/i,() => { paged = true; return ''; });
      command = command.replace(/\s*(>>?)\s*([^\s<>|]+)\s*$/,(_,sign,name) => { file = name; append = sign === '>>'; return ''; });
      if (!command) return;
      if (/^[A-Z]:$/i.test(command)) { resolve(command); return; }
      if (file) file = /^NUL$/i.test(file) ? null : target(file);
      if (file || file === null || paged) output = '';
      let [,name,rest] = /^([^\s\\/.=;,]+)(.*)$/s.exec(command) || [,'',command];
      name = ALIASES[name.toUpperCase()] || name.toUpperCase();
      const known = Object.hasOwn(commands,name) && (!PROGRAMS[name] || disk.get(`C:\\DOS\\${name}.${PROGRAMS[name]}`)) && !/^\.\w/.test(rest);
      if (!known) await launch(command.split(/[\s/]/)[0]);
      else {
        const plain = ['ECHO','PROMPT','PATH','SET','REM'].includes(name), switches = new Set();
        if (!plain) rest = rest.replace(/\/([A-Z?])(:\S*)?/gi,(_,letter) => { switches.add(letter.toUpperCase()); return ' '; });
        if (switches.has('?')) say(HELP.split('\n').find(row => row.startsWith(name + ' ')) || name);
        else await commands[name](rest.trim().split(/[\s,;=]+/).filter(Boolean),switches,rest);
      }
      if (output !== null && file) {
        const before = append && disk.get(file) ? disk.read(file) : '';
        disk.write(file,before + output);
      }
      if (paged) {
        const all = output;
        output = outer;
        await pages(wrap(all));
      }
    } catch (error) {
      output = outer;
      if (!(error instanceof Refusal)) throw error;
      say(error.message);
      if (!error.drive) return;
      for (;;) {
        const answer = (await question('Abort, Retry, Fail?'))[0];
        if (answer === 'R') say('\nNot ready reading drive ' + error.drive);
        else if (answer === 'A' || answer === 'F') return;
      }
    } finally { output = outer; }
  }

  /* The boot sector of a disk without a system asks for another disk, forever. */
  async function noSystem() {
    for (;;) {
      terminal.write('\nNon-System disk or disk error\nReplace and press any key when ready\n');
      for (const wait of [() => terminal.readKey(),() => terminal.sleep(700)]) {
        try { await wait(); } catch (error) { if (!(error instanceof Break)) throw error; }
      }
    }
  }

  // The start of the PC
  const type = async (text, wait) => { terminal.write(text + '\n'); await terminal.sleep(wait); };
  try {
    await type('Comomonos BIOS v2.0',250);
    await type('486DX2-66 CPU',200);
    for (let size=0; size<=8192; size+=512) {
      terminal.write(`\rMemory Test: ${size}K`);
      await terminal.sleep(35);
    }
    await type(' OK',250);
    await type('\nDrive A: 1.44 MB\nDrive C: ROOM 2',500);
    if (disk.formatted) return await noSystem();
    terminal.clear();
    await type('Starting COMO-DOS...\n',700);
  } catch (error) { if (!(error instanceof Break)) throw error; }
  if (disk.formatted) return noSystem();
  for (;;) {
    try {
      if (terminal.column) terminal.write('\n');
      terminal.write(prompt());
      const text = await terminal.readLine(past);
      if (!text.trim()) continue;
      if (past.at(-1) !== text) past.push(text);
      await run(text);
      if (!/^\s*cls\b/i.test(text)) terminal.write('\n');
    } catch (error) {
      if (error instanceof Halt) return terminal.write('Invalid COMMAND.COM\n\nCannot load COMMAND, system halted\n');
      if (!(error instanceof Break)) throw error;
    }
  }
}
