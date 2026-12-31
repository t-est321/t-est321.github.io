// Portable, same-origin Size Hub backup. Data remains in the browser and in the
// user-selected file; no network requests are made by this module.
window.ToolHubBackup = (function () {
  'use strict';
  const FORMAT = 'size-hub-full-backup';
  const VERSION = 2;
  const LEGACY_VERSION = 1;
  const MAX_IMPORT_BYTES = 128 * 1024 * 1024;
  const SECTION_KEYS = Object.freeze(['localStorage', 'sessionStorage', 'cookies', 'indexedDB']);
  const CHECKSUM_ALGORITHMS = Object.freeze(['CRC-32', 'SHA-256']);
  const BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

  function getStorageEntries(storage) {
    const entries = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null) entries.push([key, storage.getItem(key)]);
    }
    return entries;
  }

  function parseCookies() {
    return String(document.cookie || '').split(';').map(function (part) {
      const trimmed = part.trim();
      if (!trimmed) return null;
      const separator = trimmed.indexOf('=');
      const rawName = separator < 0 ? trimmed : trimmed.slice(0, separator);
      const rawValue = separator < 0 ? '' : trimmed.slice(separator + 1);
      const decode = function (value) { try { return decodeURIComponent(value); } catch (error) { return value; } };
      return { name: decode(rawName), value: decode(rawValue) };
    }).filter(Boolean);
  }

  function bytesToBase64(bytes) {
    let binary = '';
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
    }
    return btoa(binary);
  }

  function base64ByteLength(text) {
    if (typeof text !== 'string' || !BASE64_RE.test(text)) throw new Error('Invalid Base64 data in IndexedDB backup.');
    if (!text.length) return 0;
    const padding = text.endsWith('==') ? 2 : (text.endsWith('=') ? 1 : 0);
    return (text.length / 4) * 3 - padding;
  }

  function base64ToBytes(text) {
    base64ByteLength(text);
    const binary = atob(String(text || ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function encodePortable(value, seen) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number') {
      if (Number.isNaN(value)) return { $sizeHubType: 'number', value: 'NaN' };
      if (value === Infinity) return { $sizeHubType: 'number', value: 'Infinity' };
      if (value === -Infinity) return { $sizeHubType: 'number', value: '-Infinity' };
      if (Object.is(value, -0)) return { $sizeHubType: 'number', value: '-0' };
      return value;
    }
    if (typeof value === 'undefined') return { $sizeHubType: 'undefined' };
    if (typeof value === 'bigint') return { $sizeHubType: 'bigint', value: String(value) };
    if (typeof value === 'function' || typeof value === 'symbol') throw new Error('A stored value cannot be represented in a JSON backup.');
    if (value instanceof Date) return { $sizeHubType: 'date', value: Number.isNaN(value.getTime()) ? null : value.toISOString() };
    if (typeof RegExp !== 'undefined' && value instanceof RegExp) return { $sizeHubType: 'regexp', source: value.source, flags: value.flags, lastIndex: value.lastIndex };
    if (typeof File !== 'undefined' && value instanceof File) {
      const bytes = new Uint8Array(await value.arrayBuffer());
      return { $sizeHubType: 'file', name: value.name, lastModified: value.lastModified, type: value.type || '', bytes: bytesToBase64(bytes) };
    }
    if (typeof Blob !== 'undefined' && value instanceof Blob) {
      const bytes = new Uint8Array(await value.arrayBuffer());
      return { $sizeHubType: 'blob', type: value.type || '', bytes: bytesToBase64(bytes) };
    }
    if (value instanceof ArrayBuffer) return { $sizeHubType: 'arraybuffer', bytes: bytesToBase64(new Uint8Array(value)) };
    if (typeof SharedArrayBuffer !== 'undefined' && value instanceof SharedArrayBuffer) return { $sizeHubType: 'sharedarraybuffer', bytes: bytesToBase64(new Uint8Array(value)) };
    if (ArrayBuffer.isView(value)) {
      const view = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      return { $sizeHubType: 'typedarray', name: value.constructor && value.constructor.name || 'Uint8Array', bytes: bytesToBase64(view) };
    }
    if (typeof Error !== 'undefined' && value instanceof Error) {
      return { $sizeHubType: 'error', name: String(value.name || 'Error'), message: String(value.message || ''), stack: String(value.stack || '') };
    }
    if (typeof DOMException !== 'undefined' && value instanceof DOMException) {
      return { $sizeHubType: 'error', name: String(value.name || 'DOMException'), message: String(value.message || ''), stack: '' };
    }
    if (typeof CryptoKey !== 'undefined' && value instanceof CryptoKey) throw new Error('This IndexedDB backup contains a CryptoKey that cannot be safely exported as portable JSON. Non-extractable keys are intentionally not copied.');
    if (typeof URL !== 'undefined' && value instanceof URL) return { $sizeHubType: 'url', value: value.href };
    if (typeof URLSearchParams !== 'undefined' && value instanceof URLSearchParams) return { $sizeHubType: 'urlsearchparams', value: value.toString() };
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new Error('Unsupported IndexedDB value type "' + (value.constructor && value.constructor.name || 'unknown') + '" cannot be safely represented in a JSON backup.');
    if (seen.has(value)) throw new Error('A cyclic IndexedDB value cannot be represented in a JSON backup.');
    seen.add(value);
    let result;
    if (Array.isArray(value)) {
      result = { $sizeHubType: 'array', items: [] };
      for (const item of value) result.items.push(await encodePortable(item, seen));
    } else if (value instanceof Map) {
      result = { $sizeHubType: 'map', entries: [] };
      for (const entry of value.entries()) result.entries.push([await encodePortable(entry[0], seen), await encodePortable(entry[1], seen)]);
    } else if (value instanceof Set) {
      result = { $sizeHubType: 'set', items: [] };
      for (const item of value.values()) result.items.push(await encodePortable(item, seen));
    } else {
      const properties = [];
      for (const key of Object.keys(value)) properties.push([key, await encodePortable(value[key], seen)]);
      result = { $sizeHubType: 'object', properties: properties };
    }
    seen.delete(value);
    return result;
  }

  function decodePortable(value) {
    if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, '$sizeHubType')) return value;
    switch (value.$sizeHubType) {
      case 'undefined': return undefined;
      case 'number':
        if (value.value === 'NaN') return NaN;
        if (value.value === 'Infinity') return Infinity;
        if (value.value === '-Infinity') return -Infinity;
        if (value.value === '-0') return -0;
        throw new Error('Invalid special number in IndexedDB backup.');
      case 'bigint': return BigInt(value.value);
      case 'date': return value.value === null ? new Date(NaN) : new Date(value.value);
      case 'url': return new URL(String(value.value || ''), location.href);
      case 'urlsearchparams': return new URLSearchParams(String(value.value || ''));
      case 'regexp': {
        const expression = new RegExp(String(value.source || ''), String(value.flags || ''));
        expression.lastIndex = Math.max(0, Number(value.lastIndex) || 0);
        return expression;
      }
      case 'file': {
        const bytes = base64ToBytes(value.bytes);
        return typeof File === 'function'
          ? new File([bytes], String(value.name || 'backup-file'), { type: value.type || '', lastModified: Number(value.lastModified) || 0 })
          : new Blob([bytes], { type: value.type || '' });
      }
      case 'blob': return new Blob([base64ToBytes(value.bytes)], { type: value.type || '' });
      case 'arraybuffer': return base64ToBytes(value.bytes).buffer;
      case 'sharedarraybuffer': {
        const bytes = base64ToBytes(value.bytes);
        if (typeof SharedArrayBuffer !== 'undefined') {
          const buffer = new SharedArrayBuffer(bytes.byteLength);
          new Uint8Array(buffer).set(bytes);
          return buffer;
        }
        return bytes.buffer;
      }
      case 'typedarray': {
        const bytes = base64ToBytes(value.bytes);
        const Constructor = window[value.name];
        if (value.name === 'DataView') return new DataView(bytes.buffer);
        if (typeof Constructor === 'function' && Constructor.BYTES_PER_ELEMENT) {
          if (bytes.byteLength % Constructor.BYTES_PER_ELEMENT) throw new Error('Typed-array data has an invalid byte length for ' + value.name + '.');
          return new Constructor(bytes.buffer);
        }
        return bytes;
      }
      case 'error': {
        const error = new Error(String(value.message || ''));
        error.name = String(value.name || 'Error');
        if (value.stack) error.stack = String(value.stack);
        return error;
      }
      case 'array': return (value.items || []).map(decodePortable);
      case 'map': return new Map((value.entries || []).map(function (entry) { return [decodePortable(entry[0]), decodePortable(entry[1])]; }));
      case 'set': return new Set((value.items || []).map(decodePortable));
      case 'object': {
        const object = {};
        (value.properties || []).forEach(function (entry) {
          Object.defineProperty(object, entry[0], { value: decodePortable(entry[1]), enumerable: true, configurable: true, writable: true });
        });
        return object;
      }
      default: throw new Error('Unsupported data type in backup: ' + value.$sizeHubType);
    }
  }

  function requestValue(request) {
    return new Promise(function (resolve, reject) {
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('IndexedDB request failed.')); };
    });
  }

  function openDatabase(name, version) {
    return new Promise(function (resolve, reject) {
      const request = version ? indexedDB.open(name, version) : indexedDB.open(name);
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('Could not open IndexedDB database ' + name)); };
      request.onblocked = function () { reject(new Error('IndexedDB database is still open in another tab: ' + name)); };
    });
  }

  async function exportDatabase(info) {
    const db = await openDatabase(info.name, info.version);
    try {
      const schema = [];
      const rows = [];
      for (const storeName of Array.from(db.objectStoreNames)) {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const indexSchema = Array.from(store.indexNames).map(function (indexName) {
          const index = store.index(indexName);
          return { name: index.name, keyPath: index.keyPath, unique: index.unique, multiEntry: index.multiEntry };
        });
        schema.push({ name: store.name, keyPath: store.keyPath, autoIncrement: store.autoIncrement, indexes: indexSchema });
        const rawRows = await new Promise(function (resolve, reject) {
          const readTransaction = db.transaction(storeName, 'readonly');
          const request = readTransaction.objectStore(storeName).openCursor();
          const result = [];
          request.onsuccess = function () {
            const cursor = request.result;
            if (!cursor) { resolve(result); return; }
            result.push({ key: cursor.key, value: cursor.value });
            cursor.continue();
          };
          request.onerror = function () { reject(request.error || new Error('Could not read store ' + storeName)); };
          readTransaction.onerror = function () { reject(readTransaction.error || new Error('Could not read store ' + storeName)); };
        });
        const encodedRows = [];
        for (const row of rawRows) encodedRows.push({ key: await encodePortable(row.key, new WeakSet()), value: await encodePortable(row.value, new WeakSet()) });
        rows.push({ name: storeName, records: encodedRows });
      }
      return { name: db.name, version: db.version, schema: schema, stores: rows };
    } finally {
      db.close();
    }
  }

  async function enumerateDatabases() {
    if (!window.indexedDB || typeof indexedDB.databases !== 'function') return { supported: false, databases: [] };
    const infos = (await indexedDB.databases()).filter(function (entry) { return entry && entry.name; });
    const databases = [];
    for (const info of infos) databases.push(await exportDatabase(info));
    return { supported: true, databases: databases };
  }

  function supportsIndexedDBEnumeration() {
    return !!(window.indexedDB && typeof indexedDB.databases === 'function');
  }

  function normalizeSections(sections) {
    const requested = Array.isArray(sections) ? sections : SECTION_KEYS;
    return SECTION_KEYS.filter(function (key) { return requested.includes(key); });
  }

  async function collectSections(sections) {
    const included = normalizeSections(sections);
    const payload = {
      format: FORMAT,
      version: VERSION,
      createdAt: new Date().toISOString(),
      origin: location.origin,
      includedSections: included.slice(),
      localStorage: [],
      sessionStorage: [],
      cookies: [],
      indexedDB: [],
      indexedDBEnumerated: false
    };
    if (included.includes('localStorage')) {
      try { payload.localStorage = getStorageEntries(localStorage); }
      catch (error) { throw new Error('LocalStorage is unavailable: ' + error.message); }
    }
    if (included.includes('sessionStorage')) {
      try { payload.sessionStorage = getStorageEntries(sessionStorage); }
      catch (error) { throw new Error('SessionStorage is unavailable: ' + error.message); }
    }
    if (included.includes('cookies')) payload.cookies = parseCookies();
    if (included.includes('indexedDB')) {
      const idb = await enumerateDatabases();
      if (!idb.supported) throw new Error('This browser cannot enumerate IndexedDB databases. Uncheck IndexedDB or use a browser that supports database enumeration.');
      payload.indexedDBEnumerated = true;
      payload.indexedDB = idb.databases;
    }
    return payload;
  }

  // Kept for diagnostics and older integrations; new downloadable files use v2
  // plus an embedded integrity checksum via createBackup().
  async function collectAll() {
    const payload = await collectSections(SECTION_KEYS.filter(function (key) { return key !== 'indexedDB' || supportsIndexedDBEnumeration(); }));
    payload.version = LEGACY_VERSION;
    delete payload.includedSections;
    return payload;
  }

  function checksumBytes(text, algorithm) {
    const bytes = new TextEncoder().encode(text);
    if (algorithm === 'CRC-32') {
      let crc = 0xFFFFFFFF;
      for (let i = 0; i < bytes.length; i += 1) {
        crc ^= bytes[i];
        for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xEDB88320 : 0);
      }
      return Promise.resolve(((crc ^ 0xFFFFFFFF) >>> 0).toString(16).toUpperCase().padStart(8, '0'));
    }
    if (algorithm !== 'SHA-256') return Promise.reject(new Error('Unsupported checksum algorithm.'));
    if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('SHA-256 is unavailable in this browser context; choose CRC-32 instead.'));
    return window.crypto.subtle.digest('SHA-256', bytes).then(function (digest) {
      return Array.from(new Uint8Array(digest)).map(function (value) { return value.toString(16).padStart(2, '0'); }).join('').toUpperCase();
    });
  }

  async function addChecksum(payload, algorithm) {
    const copy = Object.assign({}, payload);
    delete copy.checksum;
    const digest = await checksumBytes(JSON.stringify(copy), algorithm);
    payload.checksum = { algorithm: algorithm, digest: digest };
    return payload;
  }

  async function createBackup(options) {
    options = options || {};
    const sections = options.sections === undefined
      ? SECTION_KEYS.filter(function (key) { return key !== 'indexedDB' || supportsIndexedDBEnumeration(); })
      : normalizeSections(options.sections);
    if (!sections.length) throw new Error('Select at least one section to include in the backup.');
    const algorithm = CHECKSUM_ALGORITHMS.includes(options.checksumAlgorithm) ? options.checksumAlgorithm : 'SHA-256';
    const payload = await collectSections(sections);
    await addChecksum(payload, algorithm);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    if (blob.size > MAX_IMPORT_BYTES) throw new Error('The backup exceeds the 128 MiB safety limit. Uncheck large sections or reduce the stored data.');
    return { payload: payload, json: json, blob: blob, bytes: blob.size, includedSections: sections, checksum: payload.checksum };
  }

  function downloadBackup(prepared, fileName) {
    const blob = prepared.blob || new Blob([prepared.json], { type: 'application/json;charset=utf-8' });
    let name = String(fileName || 'size-hub-backup-' + new Date().toISOString().slice(0, 10) + '.json').trim();
    name = name.replace(/[\\/:*?"<>|\u0000-\u001F]/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
    if (!name) name = 'size-hub-backup-' + new Date().toISOString().slice(0, 10);
    if (!/\.json$/i.test(name)) name += '.json';
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    return name;
  }

  async function exportAll(options) {
    options = options || {};
    const prepared = await createBackup(options);
    const fileName = downloadBackup(prepared, options.fileName);
    return Object.assign({ fileName: fileName }, summarizeBackup(prepared.payload, prepared.bytes));
  }

  function summarizeBackup(data, bytes) {
    const databases = Array.isArray(data.indexedDB) ? data.indexedDB : [];
    let stores = 0, records = 0;
    databases.forEach(function (db) {
      (db.stores || []).forEach(function (store) { stores += 1; records += (store.records || []).length; });
    });
    return {
      bytes: Number(bytes) || 0,
      includedSections: Array.isArray(data.includedSections) ? data.includedSections.slice() : SECTION_KEYS.slice(),
      localStorageKeys: (data.localStorage || []).length,
      sessionStorageKeys: (data.sessionStorage || []).length,
      cookies: (data.cookies || []).length,
      databases: databases.length,
      stores: stores,
      records: records,
      indexedDBEnumerated: data.indexedDBEnumerated !== false
    };
  }

  function validatePortable(value, depth) {
    if (depth > 160) throw new Error('IndexedDB value is nested too deeply to import safely.');
    if (value === null || typeof value !== 'object') return;
    if (Object.prototype.hasOwnProperty.call(value, '$sizeHubType')) {
      const type = value.$sizeHubType;
      if (typeof type !== 'string') throw new Error('Invalid typed value marker in IndexedDB backup.');
      if (['blob', 'file', 'arraybuffer', 'sharedarraybuffer', 'typedarray'].includes(type)) {
        const bytes = base64ByteLength(value.bytes);
        if (type === 'typedarray' && value.name !== 'DataView') {
          const Constructor = window[value.name];
          if (typeof Constructor === 'function' && Constructor.BYTES_PER_ELEMENT && bytes % Constructor.BYTES_PER_ELEMENT) throw new Error('Typed-array byte length is invalid for ' + value.name + '.');
        }
        return;
      }
      if (type === 'array') { if (!Array.isArray(value.items)) throw new Error('Invalid array value in IndexedDB backup.'); value.items.forEach(function (item) { validatePortable(item, depth + 1); }); return; }
      if (type === 'object') { if (!Array.isArray(value.properties)) throw new Error('Invalid object value in IndexedDB backup.'); value.properties.forEach(function (entry) { if (!Array.isArray(entry) || typeof entry[0] !== 'string') throw new Error('Invalid object property in IndexedDB backup.'); validatePortable(entry[1], depth + 1); }); return; }
      if (type === 'map') { if (!Array.isArray(value.entries)) throw new Error('Invalid Map value in IndexedDB backup.'); value.entries.forEach(function (entry) { if (!Array.isArray(entry) || entry.length !== 2) throw new Error('Invalid Map entry in IndexedDB backup.'); validatePortable(entry[0], depth + 1); validatePortable(entry[1], depth + 1); }); return; }
      if (type === 'set') { if (!Array.isArray(value.items)) throw new Error('Invalid Set value in IndexedDB backup.'); value.items.forEach(function (item) { validatePortable(item, depth + 1); }); return; }
      if (['undefined', 'number', 'bigint', 'date', 'regexp', 'error', 'url', 'urlsearchparams'].includes(type)) return;
      throw new Error('Unsupported data type in backup: ' + type);
    }
    Object.keys(value).forEach(function (key) { validatePortable(value[key], depth + 1); });
  }

  function validateBackup(data) {
    if (!data || data.format !== FORMAT || (data.version !== VERSION && data.version !== LEGACY_VERSION)) throw new Error('This file is not a supported Size Hub full-data backup.');
    const included = data.version === LEGACY_VERSION ? SECTION_KEYS.slice() : data.includedSections;
    if (!Array.isArray(included) || included.some(function (key) { return !SECTION_KEYS.includes(key); }) || new Set(included).size !== included.length) throw new Error('The backup has an invalid list of included sections.');
    ['localStorage', 'sessionStorage', 'cookies', 'indexedDB'].forEach(function (key) {
      if (!Array.isArray(data[key])) throw new Error('The backup is missing a valid ' + key + ' section.');
      if (!included.includes(key) && data[key].length) throw new Error('The backup contains data in a section marked as excluded: ' + key + '.');
    });
    data.localStorage.forEach(function (entry) { if (!Array.isArray(entry) || typeof entry[0] !== 'string' || typeof entry[1] !== 'string') throw new Error('Invalid LocalStorage entry in backup.'); });
    data.sessionStorage.forEach(function (entry) { if (!Array.isArray(entry) || typeof entry[0] !== 'string' || typeof entry[1] !== 'string') throw new Error('Invalid SessionStorage entry in backup.'); });
    data.cookies.forEach(function (cookie) { if (!cookie || typeof cookie.name !== 'string' || !cookie.name || typeof cookie.value !== 'string') throw new Error('Invalid cookie entry in backup.'); });
    data.indexedDB.forEach(function (db) {
      if (!db || typeof db.name !== 'string' || !db.name || !Number.isInteger(db.version) || db.version < 1 || !Array.isArray(db.schema) || !Array.isArray(db.stores)) throw new Error('Invalid IndexedDB database section in backup.');
      const schemaNames = new Set();
      db.schema.forEach(function (store) {
        if (!store || typeof store.name !== 'string' || !store.name || schemaNames.has(store.name) || !Array.isArray(store.indexes)) throw new Error('Invalid IndexedDB object-store schema in backup.');
        schemaNames.add(store.name);
      });
      db.stores.forEach(function (store) {
        if (!store || typeof store.name !== 'string' || !schemaNames.has(store.name) || !Array.isArray(store.records)) throw new Error('Invalid IndexedDB object-store data in backup.');
        store.records.forEach(function (record) {
          if (!record || !Object.prototype.hasOwnProperty.call(record, 'key') || !Object.prototype.hasOwnProperty.call(record, 'value')) throw new Error('Invalid IndexedDB record in backup.');
          validatePortable(record.key, 0);
          validatePortable(record.value, 0);
        });
      });
    });
    return data;
  }

  async function readBackup(file) {
    if (!file || !file.size) throw new Error('Choose a non-empty JSON backup file.');
    if (file.size > MAX_IMPORT_BYTES) throw new Error('The backup exceeds the 128 MiB safety limit.');
    let data;
    try { data = JSON.parse(await file.text()); }
    catch (error) { throw new Error(error.message || 'The selected file is not valid JSON.'); }
    validateBackup(data);
    let integrity = { verified: false, algorithm: '', digest: '', legacy: data.version === LEGACY_VERSION };
    if (data.version === VERSION) {
      if (!data.checksum || !CHECKSUM_ALGORITHMS.includes(data.checksum.algorithm) || typeof data.checksum.digest !== 'string') throw new Error('The backup is missing a supported integrity checksum.');
      const expected = String(data.checksum.digest).toUpperCase();
      const copy = Object.assign({}, data);
      delete copy.checksum;
      const actual = await checksumBytes(JSON.stringify(copy), data.checksum.algorithm);
      if (actual !== expected) throw new Error(data.checksum.algorithm + ' integrity check failed. The file may be incomplete or changed.');
      integrity = { verified: true, algorithm: data.checksum.algorithm, digest: expected, legacy: false };
    }
    return { data: data, bytes: file.size, fileName: file.name || 'backup.json', integrity: integrity, summary: summarizeBackup(data, file.size), includedSections: data.version === LEGACY_VERSION ? SECTION_KEYS.slice() : data.includedSections.slice() };
  }

  function encodedValueBytes(value) {
    if (!value || typeof value !== 'object') return typeof value === 'string' ? new TextEncoder().encode(value).byteLength * 2 : 8;
    if (Object.prototype.hasOwnProperty.call(value, '$sizeHubType')) {
      if (['blob', 'file', 'arraybuffer', 'sharedarraybuffer', 'typedarray'].includes(value.$sizeHubType)) return base64ByteLength(value.bytes);
      if (value.$sizeHubType === 'array') return (value.items || []).reduce(function (sum, item) { return sum + encodedValueBytes(item); }, 0);
      if (value.$sizeHubType === 'object') return (value.properties || []).reduce(function (sum, entry) { return sum + new TextEncoder().encode(entry[0]).byteLength * 2 + encodedValueBytes(entry[1]); }, 0);
      if (value.$sizeHubType === 'map') return (value.entries || []).reduce(function (sum, entry) { return sum + encodedValueBytes(entry[0]) + encodedValueBytes(entry[1]); }, 0);
      if (value.$sizeHubType === 'set') return (value.items || []).reduce(function (sum, item) { return sum + encodedValueBytes(item); }, 0);
      return 32;
    }
    return Object.keys(value).reduce(function (sum, key) { return sum + new TextEncoder().encode(key).byteLength * 2 + encodedValueBytes(value[key]); }, 0);
  }

  function estimateRestoreBytes(data, sections) {
    const selected = normalizeSections(sections);
    let bytes = 0;
    if (selected.includes('localStorage')) bytes += (data.localStorage || []).reduce(function (sum, entry) { return sum + (entry[0].length + entry[1].length) * 2; }, 0);
    if (selected.includes('sessionStorage')) bytes += (data.sessionStorage || []).reduce(function (sum, entry) { return sum + (entry[0].length + entry[1].length) * 2; }, 0);
    if (selected.includes('cookies')) bytes += (data.cookies || []).reduce(function (sum, cookie) { return sum + new TextEncoder().encode(cookie.name + '=' + cookie.value).byteLength; }, 0);
    if (selected.includes('indexedDB')) bytes += (data.indexedDB || []).reduce(function (sum, db) {
      return sum + (db.stores || []).reduce(function (storeSum, store) {
        return storeSum + (store.records || []).reduce(function (recordSum, record) { return recordSum + encodedValueBytes(record.key) + encodedValueBytes(record.value) + 64; }, 0);
      }, 0);
    }, 0);
    return Math.max(0, Math.ceil(bytes));
  }

  function deleteDatabase(name) {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = function () { resolve(); };
      request.onerror = function () { reject(request.error || new Error('Could not remove IndexedDB database ' + name)); };
      request.onblocked = function () { reject(new Error('Close other tabs using database ' + name + ' and retry.')); };
    });
  }

  async function clearDatabasesForReplace() {
    if (!window.indexedDB) return;
    if (typeof indexedDB.databases !== 'function') throw new Error('This browser cannot enumerate all IndexedDB databases, so Replace is unavailable for the IndexedDB section. Choose Merge instead.');
    const existing = await indexedDB.databases();
    for (const entry of existing) if (entry && entry.name) await deleteDatabase(entry.name);
  }

  function createStoreSchema(db, transaction, definition) {
    const schema = new Map((definition.schema || []).map(function (store) { return [store.name, store]; }));
    schema.forEach(function (storeDef, storeName) {
      let store;
      if (!db.objectStoreNames.contains(storeName)) {
        store = db.createObjectStore(storeName, { keyPath: storeDef.keyPath === undefined ? null : storeDef.keyPath, autoIncrement: Boolean(storeDef.autoIncrement) });
      } else {
        store = transaction.objectStore(storeName);
      }
      (storeDef.indexes || []).forEach(function (indexDef) {
        if (!store.indexNames.contains(indexDef.name)) store.createIndex(indexDef.name, indexDef.keyPath, { unique: Boolean(indexDef.unique), multiEntry: Boolean(indexDef.multiEntry) });
      });
    });
  }

  function schemaConflicts(db, definition) {
    const conflicts = [];
    (definition.schema || []).forEach(function (storeDef) {
      if (!db.objectStoreNames.contains(storeDef.name)) return;
      const store = db.transaction(storeDef.name, 'readonly').objectStore(storeDef.name);
      if (JSON.stringify(store.keyPath) !== JSON.stringify(storeDef.keyPath === undefined ? null : storeDef.keyPath) || store.autoIncrement !== Boolean(storeDef.autoIncrement)) conflicts.push('object store ' + storeDef.name);
      (storeDef.indexes || []).forEach(function (indexDef) {
        if (!store.indexNames.contains(indexDef.name)) return;
        const index = store.index(indexDef.name);
        if (JSON.stringify(index.keyPath) !== JSON.stringify(indexDef.keyPath) || index.unique !== Boolean(indexDef.unique) || index.multiEntry !== Boolean(indexDef.multiEntry)) conflicts.push('index ' + storeDef.name + '.' + indexDef.name);
      });
    });
    return conflicts;
  }

  async function openDatabaseForMerge(definition) {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open(definition.name);
      let created = false;
      request.onupgradeneeded = function (event) {
        if (event.oldVersion === 0) {
          created = true;
          createStoreSchema(request.result, request.transaction, definition);
        }
      };
      request.onerror = function () { reject(request.error || new Error('Could not open IndexedDB database ' + definition.name)); };
      request.onblocked = function () { reject(new Error('IndexedDB merge is blocked by another open tab: ' + definition.name)); };
      request.onsuccess = function () {
        const db = request.result;
        db.onversionchange = function () { db.close(); };
        if (created) { resolve(db); return; }
        let conflicts;
        try { conflicts = schemaConflicts(db, definition); }
        catch (error) { db.close(); reject(error); return; }
        if (conflicts.length) { db.close(); reject(new Error('IndexedDB schema mismatch for ' + definition.name + ': ' + conflicts.join(', ') + '. Choose Replace for this section or update the target database manually.')); return; }
        const needsUpgrade = (definition.schema || []).some(function (storeDef) {
          if (!db.objectStoreNames.contains(storeDef.name)) return true;
          const store = db.transaction(storeDef.name, 'readonly').objectStore(storeDef.name);
          return (storeDef.indexes || []).some(function (indexDef) { return !store.indexNames.contains(indexDef.name); });
        });
        if (!needsUpgrade) { resolve(db); return; }
        const nextVersion = db.version + 1;
        db.close();
        const upgrade = indexedDB.open(definition.name, nextVersion);
        upgrade.onupgradeneeded = function () { createStoreSchema(upgrade.result, upgrade.transaction, definition); };
        upgrade.onerror = function () { reject(upgrade.error || new Error('Could not update schema for IndexedDB database ' + definition.name)); };
        upgrade.onblocked = function () { reject(new Error('Close other tabs using database ' + definition.name + ' and retry.')); };
        upgrade.onsuccess = function () { upgrade.result.onversionchange = function () { upgrade.result.close(); }; resolve(upgrade.result); };
      };
    });
  }

  async function openDatabaseForReplace(definition) {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open(definition.name, Math.max(1, definition.version));
      request.onupgradeneeded = function () { createStoreSchema(request.result, request.transaction, definition); };
      request.onerror = function () { reject(request.error || new Error('Could not create IndexedDB database ' + definition.name)); };
      request.onblocked = function () { reject(new Error('IndexedDB restore is blocked by another open tab: ' + definition.name)); };
      request.onsuccess = function () { request.result.onversionchange = function () { request.result.close(); }; resolve(request.result); };
    });
  }

  async function writeDatabaseRecords(db, definition) {
    const savedStores = new Map((definition.stores || []).map(function (store) { return [store.name, store]; }));
    for (const storeName of Array.from(db.objectStoreNames)) {
      const saved = savedStores.get(storeName);
      if (!saved) continue;
      const storeDef = (definition.schema || []).find(function (entry) { return entry.name === storeName; });
      await new Promise(function (resolve, reject) {
        let settled = false;
        const done = function (error) { if (settled) return; settled = true; error ? reject(error) : resolve(); };
        let transaction;
        try {
          transaction = db.transaction(storeName, 'readwrite');
          const store = transaction.objectStore(storeName);
          for (const record of saved.records || []) {
            const value = decodePortable(record.value);
            const key = decodePortable(record.key);
            if (!storeDef || storeDef.keyPath === null || storeDef.keyPath === undefined) store.put(value, key);
            else store.put(value);
          }
        } catch (error) { try { if (transaction) transaction.abort(); } catch (ignored) {} done(error); return; }
        transaction.oncomplete = function () { done(); };
        transaction.onerror = function () { done(transaction.error || new Error('Could not write store ' + storeName)); };
        transaction.onabort = function () { done(transaction.error || new Error('Restore cancelled for store ' + storeName)); };
      });
    }
  }

  async function restoreDatabase(definition, mode) {
    const db = mode === 'replace' ? await openDatabaseForReplace(definition) : await openDatabaseForMerge(definition);
    try { await writeDatabaseRecords(db, definition); }
    finally { db.close(); }
  }

  function clearReadableCookies() {
    const cookies = parseCookies();
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    cookies.forEach(function (cookie) {
      const encodedName = encodeURIComponent(cookie.name);
      document.cookie = encodedName + '=; Max-Age=0; Path=/; SameSite=Lax' + secure;
      document.cookie = encodedName + '=; Max-Age=0; Path=' + location.pathname + '; SameSite=Lax' + secure;
    });
  }

  function restoreCookies(cookies) {
    let restored = 0;
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    cookies.forEach(function (cookie) {
      if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(cookie.name)) return;
      document.cookie = encodeURIComponent(cookie.name) + '=' + encodeURIComponent(cookie.value) + '; Path=/; SameSite=Lax' + secure;
      restored += 1;
    });
    return restored;
  }

  async function importData(data, options) {
    options = options || {};
    validateBackup(data);
    const mode = options.mode === 'replace' ? 'replace' : 'merge';
    const included = data.version === LEGACY_VERSION ? SECTION_KEYS.slice() : data.includedSections;
    const selected = normalizeSections(options.sections === undefined ? included : options.sections).filter(function (key) { return included.includes(key); });
    if (!selected.length) throw new Error('Select at least one section to restore.');
    const counts = { localStorageKeys: 0, sessionStorageKeys: 0, cookies: 0, databases: 0, mode: mode, sections: selected.slice() };
    if (selected.includes('indexedDB') && !window.indexedDB && (data.indexedDB.length || mode === 'replace')) throw new Error('IndexedDB is unavailable in this browser, so the selected IndexedDB section cannot be restored.');
    if (selected.includes('indexedDB') && mode === 'replace' && data.indexedDBEnumerated === false) throw new Error('This backup did not capture IndexedDB databases completely. IndexedDB Replace is blocked to prevent deleting data that is not in the backup. Uncheck IndexedDB or create a complete backup.');

    // IndexedDB is processed before clearing browser key/value storage, so a
    // blocked or invalid database restore does not erase LocalStorage first.
    if (selected.includes('indexedDB') && window.indexedDB) {
      if (mode === 'replace') await clearDatabasesForReplace();
      for (const database of data.indexedDB) await restoreDatabase(database, mode);
      counts.databases = data.indexedDB.length;
    }

    if (selected.includes('localStorage')) {
      const storage = window.localStorage;
      if (mode === 'replace') storage.clear();
      data.localStorage.forEach(function (entry) {
        try { storage.setItem(entry[0], entry[1]); counts.localStorageKeys += 1; }
        catch (error) { throw new Error('Could not restore LocalStorage key "' + entry[0] + '": ' + error.message); }
      });
    }
    if (selected.includes('sessionStorage')) {
      try {
        if (mode === 'replace') sessionStorage.clear();
        data.sessionStorage.forEach(function (entry) { sessionStorage.setItem(entry[0], entry[1]); counts.sessionStorageKeys += 1; });
      } catch (error) { throw new Error('Could not restore SessionStorage: ' + error.message); }
    }
    if (selected.includes('cookies')) {
      if (mode === 'replace') clearReadableCookies();
      counts.cookies = restoreCookies(data.cookies);
    }
    return counts;
  }

  async function importAll(file, options) {
    const inspection = await readBackup(file);
    return importData(inspection.data, options);
  }

  return {
    format: FORMAT,
    version: VERSION,
    sections: SECTION_KEYS.slice(),
    checksumAlgorithms: CHECKSUM_ALGORITHMS.slice(),
    maxImportBytes: MAX_IMPORT_BYTES,
    supportsIndexedDBEnumeration: supportsIndexedDBEnumeration,
    collectAll: collectAll,
    createBackup: createBackup,
    downloadBackup: downloadBackup,
    exportAll: exportAll,
    readBackup: readBackup,
    importData: importData,
    importAll: importAll,
    estimateRestoreBytes: estimateRestoreBytes,
    summarizeBackup: summarizeBackup,
    formatBytes: function (bytes) {
      const value = Math.max(0, Number(bytes) || 0);
      if (value < 1024) return value + ' B';
      if (value < 1024 * 1024) return (value / 1024).toFixed(value < 10 * 1024 ? 1 : 0) + ' KiB';
      if (value < 1024 * 1024 * 1024) return (value / (1024 * 1024)).toFixed(value < 10 * 1024 * 1024 ? 2 : 1) + ' MiB';
      return (value / (1024 * 1024 * 1024)).toFixed(2) + ' GiB';
    }
  };
})();
