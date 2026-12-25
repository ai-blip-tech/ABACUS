import type { CabinetSpecification } from "./specification-item.ts";

export function openSpecificationStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('room-design-cabinet-specification', 1);
    request.onupgradeneeded = () => {
      const items = request.result.createObjectStore('items', {keyPath: ['scope','fingerprint']});
      items.createIndex('scope','scope');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function updateSpecificationStore(update: (items: IDBObjectStore) => void) {
  const db = await openSpecificationStore();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('items','readwrite');
      update(transaction.objectStore('items'));
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function saveCabinetSpecification(item: CabinetSpecification) {
  // Store photo bytes because WebKit can reject Blob writes to IndexedDB.
  const [front, view] = await Promise.all([item.photos.front,item.photos.view].map(async photo => ({
    bytes:await photo.arrayBuffer(),type:photo.type,
  })));
  return updateSpecificationStore(items => items.put({...item,photos:{front,view}}));
}

export function removeCabinetSpecification(scope: string, fingerprint: string) {
  return updateSpecificationStore(items => items.delete([scope, fingerprint]));
}
