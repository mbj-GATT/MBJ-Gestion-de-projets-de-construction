
// services/dbService.ts
import { isDemoMode } from './demoMode';

const PROD_DB_NAME = 'GATT-MediaDB-v1';
const DEMO_DB_NAME = 'MBJBS-DemoDB-v1';
const MEDIA_STORE = 'mediaStore';
const DATA_STORE = 'dataStore';
const DB_VERSION = 2; // Incrémenté pour gérer le nouveau store

class IndexedDBService {
  private db: IDBDatabase | null = null;

  public initDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.db) {
        return resolve();
      }

      const dbName = isDemoMode() ? DEMO_DB_NAME : PROD_DB_NAME;
      const request = indexedDB.open(dbName, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(MEDIA_STORE)) {
          db.createObjectStore(MEDIA_STORE);
        }
        if (!db.objectStoreNames.contains(DATA_STORE)) {
          db.createObjectStore(DATA_STORE);
        }
      };

      request.onsuccess = (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        console.log("IndexedDB initialisé avec succès.");
        resolve();
      };

      request.onerror = (event) => {
        console.error("Erreur d'initialisation IndexedDB:", (event.target as IDBOpenDBRequest).error);
        reject((event.target as IDBOpenDBRequest).error);
      };
    });
  }

  private getStore(storeName: string, mode: IDBTransactionMode): IDBObjectStore {
    if (!this.db) {
      throw new Error("La base de données n'est pas initialisée.");
    }
    const transaction = this.db.transaction(storeName, mode);
    return transaction.objectStore(storeName);
  }

  // --- MÉDIAS (Base64/Blobs) ---
  public saveMedia(id: string, data: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore(MEDIA_STORE, 'readwrite');
        const request = store.put(data, id);
        request.onsuccess = () => resolve();
        request.onerror = (e) => reject((e.target as IDBRequest).error);
      } catch (error) {
        reject(error);
      }
    });
  }

  public getMedia(id: string): Promise<string | null> {
    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore(MEDIA_STORE, 'readonly');
        const request = store.get(id);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = (e) => reject((e.target as IDBRequest).error);
      } catch (error) {
        reject(error);
      }
    });
  }

  public deleteMedia(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore(MEDIA_STORE, 'readwrite');
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = (e) => reject((e.target as IDBRequest).error);
      } catch (error) {
        reject(error);
      }
    });
  }

  // --- DONNÉES JSON (Projets, Config, etc.) ---
  public saveData(key: string, value: any): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore(DATA_STORE, 'readwrite');
        const request = store.put(value, key);
        request.onsuccess = () => resolve();
        request.onerror = (e) => reject((e.target as IDBRequest).error);
      } catch (error) {
        reject(error);
      }
    });
  }

  public getData<T>(key: string): Promise<T | null> {
    return new Promise((resolve, reject) => {
      try {
        const store = this.getStore(DATA_STORE, 'readonly');
        const request = store.get(key);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = (e) => reject((e.target as IDBRequest).error);
      } catch (error) {
        reject(error);
      }
    });
  }

  public clearAllData(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        if (!this.db) return resolve();
        const transaction = this.db.transaction([DATA_STORE, MEDIA_STORE], 'readwrite');
        transaction.objectStore(DATA_STORE).clear();
        transaction.objectStore(MEDIA_STORE).clear();
        transaction.oncomplete = () => resolve();
        transaction.onerror = (e) => reject((e.target as IDBTransaction).error);
      } catch (error) {
        reject(error);
      }
    });
  }
}

export const dbService = new IndexedDBService();
