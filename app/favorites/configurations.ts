import {catalogSpecificationScope, saloniSpecificationScope, withCurrentVankovNames, type CabinetSpecification} from "@/lib/specification-item";

// Read only the two public configurator scopes. Project drafts and the proposal
// editor stay private to the planner. Never create or migrate its database here.
type Photo = Blob | { bytes: ArrayBuffer; type: string };
export type Configuration = Omit<CabinetSpecification, "photos"> & {
  photos: {front: Photo; view: Photo};
};

export function photoBlob(photo: Photo) {
  return photo instanceof Blob ? photo : new Blob([photo.bytes], {type: photo.type});
}

export function readConfigurations(): Promise<Configuration[]> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("room-design-cabinet-specification");
    request.onupgradeneeded = () => {
      request.transaction?.abort();
      resolve([]);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("items", "readonly");
        const index = tx.objectStore("items").index("scope");
        const requests = [catalogSpecificationScope, saloniSpecificationScope].map(scope => index.getAll(scope));
        tx.oncomplete = () => resolve(requests.flatMap(r => r.result as Configuration[]).map(withCurrentVankovNames).sort((a,b) => b.createdAt - a.createdAt));
        tx.onabort = () => reject(tx.error);
      } catch (err) { reject(err); }
      finally { db.close(); }
    };
  });
}
