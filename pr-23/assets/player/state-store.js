// Keep the list and its thumbnails cheap to read. The much larger machine
// snapshots live in a second store, written in the same transaction.
let opening;
export function openStateStore() {
  if (!opening) {
    opening = new Promise((resolve,reject) => {
      const request = indexedDB.open('comomonos-states',1);
      request.onupgradeneeded = () => {
        const db = request.result;
        const list = db.createObjectStore('states',{keyPath:'id'});
        list.createIndex('game','game');
        db.createObjectStore('snapshots');
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); opening = null; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch(error => { opening = null; throw error; });
  }
  return opening;
}

async function transaction(stores, mode, action, expected) {
  const db = await openStateStore();
  return new Promise((resolve,reject) => {
    const tx = db.transaction(stores,mode);
    tx.onabort = () => reject(tx.error);
    function apply() {
      try {
        const request = action(...stores.map(name => tx.objectStore(name)));
        tx.oncomplete = () => resolve(request?.result);
        // Start committing now, even when pagehide is the last event.
        if (mode === 'readwrite') tx.commit?.();
      } catch (error) {
        tx.abort();
        reject(error);
      }
    }
    if (!expected) return apply();
    // Another tab may have replaced or removed this slot while the menu
    // was open. Check and edit within one transaction to avoid stale writes.
    const lookup = tx.objectStore('states').get(expected.id);
    lookup.onsuccess = () => {
      const current = lookup.result;
      if (!current || current.checksum !== expected.checksum ||
          current.time !== expected.time || current.name !== expected.name) {
        tx.abort();
        reject(Error('This save changed. Reopen Save states and try again.'));
        return;
      }
      apply();
    };
  });
}

export function listStates(game) {
  return transaction(['states'],'readonly',list => list.index('game').getAll(game));
}

// Detect incomplete or damaged snapshots before handing bytes to mGBA.
function checksum(bytes) {
  let sum = 2166136261;
  for (const byte of bytes) sum = Math.imul(sum ^ byte,16777619);
  return sum >>> 0;
}

export function writeState(entry, bytes, replacing) {
  const record = {...entry,checksum:checksum(bytes)};
  return transaction(['states','snapshots'],'readwrite',(list,files) => {
    files.put(bytes,entry.id);
    list.put(record);
  },replacing);
}

export async function readState(entry) {
  const bytes = await transaction(['snapshots'],'readonly',files => files.get(entry.id));
  if (!bytes || checksum(bytes) !== entry.checksum) throw Error('This save changed or is damaged. Check your saves in Save states.');
  return bytes;
}

export function deleteState(entry) {
  return transaction(['states','snapshots'],'readwrite',(list,files) => {
    files.delete(entry.id);
    list.delete(entry.id);
  },entry);
}

export function renameState(entry,name) {
  return transaction(['states'],'readwrite',list => list.put({...entry,name}),entry);
}

// Backups contain a single line of metadata followed by the original bytes.
// Always import into a new slot, rebuilding its preview from the framebuffer.
export async function exportState(entry) {
  const {game,revision,name,checksum} = entry;
  const bytes = await readState(entry);
  const header = JSON.stringify({format:'comomonos-1',game,revision,name,checksum});
  const link = document.createElement('a');
  link.download = game + ' - ' + name + '.comosave';
  link.href = URL.createObjectURL(new Blob([header,'\n',bytes],{type:'application/octet-stream'}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),30000);
}

export async function importState(file, machine) {
  const invalid = 'Choose a valid Comomonos save state.';
  if (file.size > 1024 * 1024) throw Error(invalid);
  const data = new Uint8Array(await file.arrayBuffer());
  const split = data.indexOf(10);
  if (split < 1 || split > 1024) throw Error(invalid);
  let info;
  try { info = JSON.parse(new TextDecoder().decode(data.subarray(0,split))); }
  catch { throw Error(invalid); }
  if (info?.format !== 'comomonos-1' || typeof info.name !== 'string') throw Error(invalid);
  const bytes = data.slice(split+1);
  if (info.checksum !== checksum(bytes)) throw Error('The save file is damaged.');
  if (info.game !== machine.filename || info.revision !== machine.revision || !machine.compatible(bytes)) {
    throw Error('This state needs a different game or version.');
  }
  return {bytes,name:info.name.trim().slice(0,40)};
}
