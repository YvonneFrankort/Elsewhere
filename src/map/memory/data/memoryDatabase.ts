
import type {
  LocalPhotoAsset,
  LocalSyncMetadata,
  Memory,
  MemoryNote,
  MemoryPhoto,
  SyncQueueItem,
  Visit,
} from "./types";

const DB_NAME = "elsewhere-memory";
const DB_VERSION = 1;

const STORES = {
  memories: "memories",
  visits: "visits",
  notes: "notes",
  photos: "photos",
  photoAssets: "photoAssets",
  syncQueue: "syncQueue",
  syncMetadata: "syncMetadata",
  appMeta: "appMeta",
} as const;

let databasePromise: Promise<IDBDatabase> | null = null;

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction failed."));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
  });
}

/**
 * Opens the local Memory Map database.
 * The database is created automatically on first use.
 */
export function openMemoryDatabase(): Promise<IDBDatabase> {
  if (typeof window === "undefined" || !window.indexedDB) {
    return Promise.reject(
      new Error("IndexedDB is not available in this browser.")
    );
  }

  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.memories)) {
        const store = db.createObjectStore(STORES.memories, {
          keyPath: "id",
        });
        store.createIndex("by-visit", "visitId", { unique: false });
        store.createIndex("by-updated", "updatedAt", { unique: false });
        store.createIndex("by-deleted", "deletedAt", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.visits)) {
        const store = db.createObjectStore(STORES.visits, {
          keyPath: "id",
        });
        store.createIndex("by-updated", "updatedAt", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.notes)) {
        const store = db.createObjectStore(STORES.notes, {
          keyPath: "id",
        });
        store.createIndex("by-memory", "memoryId", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.photos)) {
        const store = db.createObjectStore(STORES.photos, {
          keyPath: "id",
        });
        store.createIndex("by-memory", "memoryId", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.photoAssets)) {
        db.createObjectStore(STORES.photoAssets, {
          keyPath: "photoId",
        });
      }

      if (!db.objectStoreNames.contains(STORES.syncQueue)) {
        const store = db.createObjectStore(STORES.syncQueue, {
          keyPath: "id",
        });
        store.createIndex("by-status", "status", { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.syncMetadata)) {
        db.createObjectStore(STORES.syncMetadata);
      }

      if (!db.objectStoreNames.contains(STORES.appMeta)) {
        db.createObjectStore(STORES.appMeta, {
          keyPath: "key",
        });
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      db.onversionchange = () => {
        db.close();
        databasePromise = null;
      };

      resolve(db);
    };

    request.onerror = () => {
      databasePromise = null;
      reject(request.error ?? new Error("Could not open the local database."));
    };

    request.onblocked = () => {
      console.warn(
        "Memory database upgrade is blocked by another open app tab."
      );
    };
  });

  return databasePromise;
}

/** Creates a unique ID locally, without needing an internet connection. */
export function createLocalId(): string {
  if (!globalThis.crypto?.randomUUID) {
    throw new Error(
      "Secure UUID generation is unavailable. Use HTTPS or localhost."
    );
  }

  return globalThis.crypto.randomUUID();
}

function createQueueItem(
  entityType: SyncQueueItem["entityType"],
  entityId: string
): SyncQueueItem {
  const now = new Date().toISOString();

  return {
    id: `${entityType}:${entityId}`,
    entityType,
    entityId,
    operation: "upsert",
    status: "pending",
    attemptCount: 0,
    createdAt: now,
    lastAttemptAt: null,
    lastError: null,
  };
}

function createSyncMetadata(
  entityType: LocalSyncMetadata["entityType"],
  entityId: string
): LocalSyncMetadata {
  return {
    entityType,
    entityId,
    status: "pending",
    lastSyncedAt: null,
    lastError: null,
  };
}

/**
 * Saves a memory and its sync queue entry in one transaction.
 * If saving fails, neither change is committed.
 */
export async function saveMemory(memory: Memory): Promise<void> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(
    [STORES.memories, STORES.syncQueue, STORES.syncMetadata],
    "readwrite"
  );
  const done = transactionDone(transaction);

  transaction.objectStore(STORES.memories).put(memory);
  transaction
    .objectStore(STORES.syncQueue)
    .put(createQueueItem("memory", memory.id));
  transaction
    .objectStore(STORES.syncMetadata)
    .put(createSyncMetadata("memory", memory.id), `memory:${memory.id}`);

  await done;
}

export async function getMemory(id: string): Promise<Memory | undefined> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.memories, "readonly");
  return requestResult(
    transaction.objectStore(STORES.memories).get(id)
  ) as Promise<Memory | undefined>;
}

export async function getAllMemories(): Promise<Memory[]> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.memories, "readonly");
  return requestResult(
    transaction.objectStore(STORES.memories).getAll()
  ) as Promise<Memory[]>;
}

/** Saves a visit without affecting any memories linked to it. */
export async function saveVisit(visit: Visit): Promise<void> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(
    [STORES.visits, STORES.syncQueue, STORES.syncMetadata],
    "readwrite"
  );
  const done = transactionDone(transaction);

  transaction.objectStore(STORES.visits).put(visit);
  transaction
    .objectStore(STORES.syncQueue)
    .put(createQueueItem("visit", visit.id));
  transaction
    .objectStore(STORES.syncMetadata)
    .put(createSyncMetadata("visit", visit.id), `visit:${visit.id}`);

  await done;
}

export async function getAllVisits(): Promise<Visit[]> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.visits, "readonly");
  return requestResult(
    transaction.objectStore(STORES.visits).getAll()
  ) as Promise<Visit[]>;
}

export async function saveNote(note: MemoryNote): Promise<void> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(
    [STORES.notes, STORES.syncQueue, STORES.syncMetadata],
    "readwrite"
  );
  const done = transactionDone(transaction);

  transaction.objectStore(STORES.notes).put(note);
  transaction
    .objectStore(STORES.syncQueue)
    .put(createQueueItem("note", note.id));
  transaction
    .objectStore(STORES.syncMetadata)
    .put(createSyncMetadata("note", note.id), `note:${note.id}`);

  await done;
}

export async function getNotesForMemory(
  memoryId: string
): Promise<MemoryNote[]> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.notes, "readonly");
  const index = transaction.objectStore(STORES.notes).index("by-memory");

  return requestResult(index.getAll(memoryId)) as Promise<MemoryNote[]>;
}

/**
 * Saves photo metadata and the original image Blob together.
 * The photo is not considered safely saved unless both are committed.
 */
export async function savePhoto(
  photo: MemoryPhoto,
  blob: Blob
): Promise<void> {
  const asset: LocalPhotoAsset = {
    photoId: photo.id,
    blob,
    savedAt: new Date().toISOString(),
  };

  const db = await openMemoryDatabase();
  const transaction = db.transaction(
    [
      STORES.photos,
      STORES.photoAssets,
      STORES.syncQueue,
      STORES.syncMetadata,
    ],
    "readwrite"
  );
  const done = transactionDone(transaction);

  transaction.objectStore(STORES.photos).put(photo);
  transaction.objectStore(STORES.photoAssets).put(asset);
  transaction
    .objectStore(STORES.syncQueue)
    .put(createQueueItem("photo", photo.id));
  transaction
    .objectStore(STORES.syncMetadata)
    .put(createSyncMetadata("photo", photo.id), `photo:${photo.id}`);

  await done;
}

export async function getPhotosForMemory(
  memoryId: string
): Promise<MemoryPhoto[]> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.photos, "readonly");
  const index = transaction.objectStore(STORES.photos).index("by-memory");

  return requestResult(index.getAll(memoryId)) as Promise<MemoryPhoto[]>;
}

export async function getLocalPhotoAsset(
  photoId: string
): Promise<LocalPhotoAsset | undefined> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.photoAssets, "readonly");

  return requestResult(
    transaction.objectStore(STORES.photoAssets).get(photoId)
  ) as Promise<LocalPhotoAsset | undefined>;
}


export async function setMemoryDeletedState(
  memoryId: string,
  shouldDelete: boolean
): Promise<Memory> {
  const db = await openMemoryDatabase();

  const transaction = db.transaction(
    [
      STORES.memories,
      STORES.notes,
      STORES.photos,
      STORES.syncQueue,
      STORES.syncMetadata,
    ],
    "readwrite"
  );

  const done = transactionDone(transaction);

  let operationError: Error | null = null;
  let updatedMemory: Memory | undefined;

  let memoryRecord: Memory | undefined;
  let notesRecords: MemoryNote[] = [];
  let photosRecords: MemoryPhoto[] = [];

  let readyCount = 0;

  const queueRecord = (
    entityType: SyncQueueItem["entityType"],
    entityId: string
  ) => {
    transaction
      .objectStore(STORES.syncQueue)
      .put(createQueueItem(entityType, entityId));

    transaction
      .objectStore(STORES.syncMetadata)
      .put(
        createSyncMetadata(entityType, entityId),
        `${entityType}:${entityId}`
      );
  };

  const applyChanges = () => {
    readyCount += 1;

    if (readyCount !== 3) return;

    if (!memoryRecord) {
      operationError = new Error(
        `Memory "${memoryId}" was not found.`
      );
      transaction.abort();
      return;
    }

    if (shouldDelete && memoryRecord.deletedAt !== null) {
      operationError = new Error("This memory is already deleted.");
      transaction.abort();
      return;
    }

    if (!shouldDelete && memoryRecord.deletedAt === null) {
      operationError = new Error("This memory is not deleted.");
      transaction.abort();
      return;
    }

    const timestamp = new Date().toISOString();
    const previousDeletedAt = memoryRecord.deletedAt;

    updatedMemory = {
      ...memoryRecord,
      deletedAt: shouldDelete ? timestamp : null,
      updatedAt: timestamp,
      revision: memoryRecord.revision + 1,
    };

    transaction
      .objectStore(STORES.memories)
      .put(updatedMemory);

    queueRecord("memory", memoryId);

    notesRecords.forEach((note) => {
      const shouldUpdate = shouldDelete
        ? note.deletedAt === null
        : note.deletedAt === previousDeletedAt;

      if (!shouldUpdate) return;

      const updatedNote: MemoryNote = {
        ...note,
        deletedAt: shouldDelete ? timestamp : null,
        updatedAt: timestamp,
      };

      transaction.objectStore(STORES.notes).put(updatedNote);
      queueRecord("note", note.id);
    });

    photosRecords.forEach((photo) => {
      const shouldUpdate = shouldDelete
        ? photo.deletedAt === null
        : photo.deletedAt === previousDeletedAt;

      if (!shouldUpdate) return;

      const updatedPhoto: MemoryPhoto = {
        ...photo,
        deletedAt: shouldDelete ? timestamp : null,
      };

      transaction.objectStore(STORES.photos).put(updatedPhoto);
      queueRecord("photo", photo.id);
    });
  };

  const memoryRequest = transaction
    .objectStore(STORES.memories)
    .get(memoryId);

  const notesRequest = transaction
    .objectStore(STORES.notes)
    .index("by-memory")
    .getAll(memoryId);

  const photosRequest = transaction
    .objectStore(STORES.photos)
    .index("by-memory")
    .getAll(memoryId);

  memoryRequest.onsuccess = () => {
    memoryRecord = memoryRequest.result;
    applyChanges();
  };

  notesRequest.onsuccess = () => {
    notesRecords = notesRequest.result;
    applyChanges();
  };

  photosRequest.onsuccess = () => {
    photosRecords = photosRequest.result;
    applyChanges();
  };

  try {
    await done;
  } catch (error) {
    if (operationError) throw operationError;
    throw error;
  }

  if (!updatedMemory) {
    throw new Error("Could not update memory deletion state.");
  }

  return updatedMemory;
}


/** Returns work waiting for cloud synchronization. */
export async function getPendingSyncItems(): Promise<SyncQueueItem[]> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.syncQueue, "readonly");
  const index = transaction.objectStore(STORES.syncQueue).index("by-status");

  return requestResult(
    index.getAll("pending")
  ) as Promise<SyncQueueItem[]>;
}

/** Reads the synchronization status for one record. */
export async function getSyncMetadata(
  entityType: LocalSyncMetadata["entityType"],
  entityId: string
): Promise<LocalSyncMetadata | undefined> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.syncMetadata, "readonly");

  return requestResult(
    transaction
      .objectStore(STORES.syncMetadata)
      .get(`${entityType}:${entityId}`)
  ) as Promise<LocalSyncMetadata | undefined>;
}

// store supabase account ID connected with the device
export interface LocalAccountMetadata {
  accountId: string;
  claimedExistingData: boolean;
  lastVerifiedAt: string | null;
}

const LOCAL_ACCOUNT_KEY = "local-account";

/** Reads the account associated with this device's local database. */
export async function getLocalAccountMetadata(): Promise<
  LocalAccountMetadata | undefined
> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.appMeta, "readonly");

  const result = await requestResult(
    transaction.objectStore(STORES.appMeta).get(LOCAL_ACCOUNT_KEY)
  );

  return result
    ? (result as LocalAccountMetadata & { key: string })
    : undefined;
}

/** Saves the account associated with this device's local database. */
export async function saveLocalAccountMetadata(
  metadata: LocalAccountMetadata
): Promise<void> {
  const db = await openMemoryDatabase();
  const transaction = db.transaction(STORES.appMeta, "readwrite");
  const done = transactionDone(transaction);

  transaction.objectStore(STORES.appMeta).put({
    key: LOCAL_ACCOUNT_KEY,
    ...metadata,
  });

  await done;
}

/**
 * Associates existing local data with the signed-in account.
 * Refuses to claim data already associated with another account.
 */
export async function claimLocalDataForAccount(
  accountId: string,
  verifiedAt: string
): Promise<void> {
  const db = await openMemoryDatabase();

  const transaction = db.transaction(
    [STORES.memories, STORES.visits, STORES.appMeta],
    "readwrite"
  );

  const done = transactionDone(transaction);

  let operationError: Error | null = null;

  const memoriesStore = transaction.objectStore(STORES.memories);
  const visitsStore = transaction.objectStore(STORES.visits);
  const metaStore = transaction.objectStore(STORES.appMeta);

  const memoriesRequest = memoriesStore.getAll();
  const visitsRequest = visitsStore.getAll();
  const accountRequest = metaStore.get(LOCAL_ACCOUNT_KEY);

  let readyCount = 0;
  let memories: Memory[] = [];
  let visits: Visit[] = [];
  let existingAccount: (LocalAccountMetadata & { key: string }) | undefined;

  const applyClaim = () => {
    readyCount += 1;

    if (readyCount !== 3) return;

    if (
      existingAccount &&
      existingAccount.accountId !== accountId
    ) {
      operationError = new Error(
        "This device's local data belongs to another account."
      );
      transaction.abort();
      return;
    }

    if (
      existingAccount?.claimedExistingData
    ) {
      metaStore.put({
        ...existingAccount,
        key: LOCAL_ACCOUNT_KEY,
        lastVerifiedAt: verifiedAt,
      });
      return;
    }

    const hasForeignMemory = memories.some(
      (memory) =>
        memory.ownerId !== null &&
        memory.ownerId !== accountId
    );

    const hasForeignVisit = visits.some(
      (visit) =>
        visit.ownerId !== null &&
        visit.ownerId !== accountId
    );

    if (hasForeignMemory || hasForeignVisit) {
      operationError = new Error(
        "Some local records belong to another account."
      );
      transaction.abort();
      return;
    }

    memories.forEach((memory) => {
      if (memory.ownerId === null) {
        memoriesStore.put({
          ...memory,
          ownerId: accountId,
        });
      }
    });

    visits.forEach((visit) => {
      if (visit.ownerId === null) {
        visitsStore.put({
          ...visit,
          ownerId: accountId,
        });
      }
    });

    metaStore.put({
      key: LOCAL_ACCOUNT_KEY,
      accountId,
      claimedExistingData: true,
      lastVerifiedAt: verifiedAt,
    });
  };

  memoriesRequest.onsuccess = () => {
    memories = memoriesRequest.result;
    applyClaim();
  };

  visitsRequest.onsuccess = () => {
    visits = visitsRequest.result;
    applyClaim();
  };

  accountRequest.onsuccess = () => {
    existingAccount = accountRequest.result;
    applyClaim();
  };

  try {
    await done;
  } catch (error) {
    if (operationError) throw operationError;
    throw error;
  }
}
