// The configurator and its room tab share the same browser and site origin.
let connection;

function openRoomStore() {
  return connection ||= new Promise((resolve, reject) => {
    const request = indexedDB.open("room-design-in-my-room", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("records");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readRoomRecord(key) {
  const database = await openRoomStore();
  return new Promise((resolve, reject) => {
    const request = database.transaction("records").objectStore("records").get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function writeRoomRecord(key, value) {
  const database = await openRoomStore();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("records", "readwrite");
    transaction.objectStore("records").put(value, key);
    transaction.oncomplete = resolve;
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
}

export function isRoomId(value) {
  return typeof value === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}

export async function listRoomRecords(prefix, keysOnly = false) {
  const database = await openRoomStore();
  return new Promise((resolve, reject) => {
    const store = database.transaction("records").objectStore("records");
    const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
    const request = keysOnly ? store.getAllKeys(range) : store.getAll(range);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteRoomRecord(key) {
  const database = await openRoomStore();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("records", "readwrite");
    transaction.objectStore("records").delete(key);
    transaction.oncomplete = resolve;
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
}
