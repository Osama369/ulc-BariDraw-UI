import { useSyncExternalStore } from 'react';
import axios from 'axios';
import { isOperator, operatorClient } from './operator';

// Entries the server has not confirmed yet. Each record is kept on this device from the
// moment it is typed until its save is confirmed, so closing the app loses nothing.
//
// One localStorage item per record: { id, at, drawId, drawName, closesAt, rows, waiting, error, page }
//   waiting  the client has to press Save data (typed offline, or the internet dropped)
//   error    why the server refused it
// The id goes along as the record's saveKey: the server saves one key only once, so
// sending a record again after a lost reply is safe.

const PREFIX = 'pbts-unsaved:';
const SAVE_TIMEOUT_MS = 30000;
const MAX_RECORDS_PER_SAVE = 200;
const DRAW_CLOSED = 'Draw is closed';

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const PAGE = newId(); // a record left by an earlier visit was cut off while saving: it waits too

// ---- store

const cache = new Map(); // userId -> records, oldest first
const listeners = new Set();
let lastAt = 0;
let saving = false;

const changed = () => { cache.clear(); listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
window.addEventListener('storage', (e) => { if (!e.key || e.key.startsWith(PREFIX)) changed(); });

const keyOf = (userId, id) => `${PREFIX}${userId}:${id}`;
const isWaiting = (record) => record.waiting || record.page !== PAGE;

export const listUnsaved = (userId) => {
  if (!cache.has(userId)) {
    const prefix = keyOf(userId, '');
    const records = Object.keys(localStorage)
      .filter((key) => userId && key.startsWith(prefix))
      .map((key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } })
      .filter(Boolean)
      .map((record) => ({ ...record, waiting: isWaiting(record) }))
      .sort((a, b) => a.at - b.at);
    cache.set(userId, records);
  }
  return cache.get(userId);
};

export const useUnsaved = (userId) => useSyncExternalStore(subscribe, () => listUnsaved(userId));
export const useIsSaving = () => useSyncExternalStore(subscribe, () => saving);
export const isSavingUnsaved = () => saving;

// Throws when the device has no room left.
export const addUnsaved = (userId, { draw, drawName, rows, waiting }) => {
  lastAt = Math.max(Date.now(), lastAt + 1); // keeps the typing order
  const record = {
    id: newId(), at: lastAt, page: PAGE, waiting,
    drawId: draw._id, drawName, closesAt: draw.closesAt || draw.draw_date, rows,
  };
  localStorage.setItem(keyOf(userId, record.id), JSON.stringify(record));
  if (waiting) navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear it
  changed();
  return record;
};

export const updateUnsaved = (userId, ids, patch) => {
  for (const id of ids) {
    const raw = localStorage.getItem(keyOf(userId, id));
    if (raw) localStorage.setItem(keyOf(userId, id), JSON.stringify({ ...JSON.parse(raw), ...patch }));
  }
  changed();
};

export const removeUnsaved = (userId, ids) => {
  ids.forEach((id) => localStorage.removeItem(keyOf(userId, id)));
  changed();
};

const amountOf = (record) => record.rows.reduce((sum, r) => sum + r.firstPrice + r.secondPrice, 0);
export const totalOf = (records) => records.reduce((sum, r) => sum + amountOf(r), 0);
export const countOf = (records) => records.reduce((sum, r) => sum + r.rows.length, 0);
export const entriesText = (n) => `${n} ${n === 1 ? 'entry' : 'entries'}`;

// Table rows of one draw.
export const unsavedRows = (records, drawId) => records
  .filter((record) => record.drawId === drawId)
  .flatMap((record) => record.rows.map((row, i) => ({
    parentId: null,
    objectId: undefined,
    no: row.uniqueId,
    f: row.firstPrice,
    s: row.secondPrice,
    selected: false,
    id: `${record.id}:${i}`,
    _tempId: `${record.id}:${i}`,
    _batchId: record.id,
    _waiting: record.waiting,
    _error: record.error,
  })));

// Removes single rows (by _tempId); a record without rows goes away.
export const removeUnsavedRows = (userId, tempIds) => {
  const gone = new Set(tempIds);
  for (const record of listUnsaved(userId)) {
    const rows = record.rows.filter((_, i) => !gone.has(`${record.id}:${i}`));
    // The id stays: if the record did reach the server earlier, Save data finds it there
    // (with all its rows, as the server has it) and does not book the rest twice.
    if (rows.length === 0) localStorage.removeItem(keyOf(userId, record.id));
    else if (rows.length < record.rows.length) localStorage.setItem(keyOf(userId, record.id), JSON.stringify({ ...record, rows }));
  }
  changed();
};

// ---- saving

export const postRecords = (drawId, records) => axios.post('/api/v1/data/add-data', {
  drawId,
  groups: records.map((r) => r.rows),
  saveKeys: records.map((r) => r.id),
}, {
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  timeout: SAVE_TIMEOUT_MS,
});

// 'login': signed out. 'refused': the server said no. 'unknown': no answer, or the server is in trouble.
export const failureKind = (error) => {
  const status = error.response?.status;
  if (status === 401 || /session token/i.test(error.response?.data?.error || '')) return 'login';
  return status >= 400 && status < 500 && status !== 409 && status !== 429 ? 'refused' : 'unknown';
};

// Told about records that were just saved: (drawId, server documents).
const savedListeners = new Set();
export const onEntriesSaved = (listener) => { savedListeners.add(listener); return () => savedListeners.delete(listener); };

// Call with the saved documents before the records leave the store, so the table never blinks.
export const confirmSaved = (userId, drawId, records, docs) => {
  savedListeners.forEach((l) => l(drawId, docs.filter(Boolean)));
  removeUnsaved(userId, records.map((r) => r.id));
};

// Saves everything that waits, draw by draw. Returns { saved, refused, stopped, reason, balance };
// `stopped` is 'login' or 'unknown' when it had to give up and the rest still waits.
export const saveUnsaved = async (userId) => {
  const result = { saved: 0, refused: 0, stopped: null, reason: '', balance: undefined };
  if (saving) return result;
  saving = true;
  changed();

  const done = (drawId, records, docs) => {
    confirmSaved(userId, drawId, records, docs);
    result.saved += countOf(records);
  };
  const refuse = (records, reason) => {
    if (records.length === 0) return;
    updateUnsaved(userId, records.map((r) => r.id), { error: reason });
    result.refused += countOf(records);
    result.reason = reason;
  };

  const send = async (drawId, records) => {
    try {
      const { data } = await postRecords(drawId, records);
      if (typeof data.newBalance === 'number') result.balance = data.newBalance;
      done(drawId, records, data.newDataList || []);
    } catch (error) {
      const kind = failureKind(error);
      if (kind !== 'refused') { result.stopped = kind; return; }
      const { error: reason = 'Not accepted', saved = [], currentBalance } = error.response.data || {};
      // Saved by an earlier try whose reply was lost.
      const savedIds = new Set(saved.map((d) => d.saveKey));
      const before = records.filter((r) => savedIds.has(r.id));
      if (before.length) done(drawId, before, saved);
      const rest = records.filter((r) => !savedIds.has(r.id));
      if (typeof currentBalance !== 'number') { refuse(rest, /closed/i.test(reason) ? DRAW_CLOSED : reason); return; }

      // Not enough balance for all: save the ones it does cover, in typing order.
      result.balance = currentBalance;
      let left = currentBalance;
      const fits = rest.filter((r) => { const ok = amountOf(r) <= left; if (ok) left -= amountOf(r); return ok; });
      refuse(rest.filter((r) => !fits.includes(r)), 'Not enough balance');
      if (fits.length && fits.length < rest.length) await send(drawId, fits);
    }
  };

  try {
    const waiting = listUnsaved(userId).filter((r) => r.waiting);
    const drawIds = [...new Set(waiting.map((r) => r.drawId))];
    for (const drawId of drawIds) {
      const records = waiting.filter((r) => r.drawId === drawId);
      for (let i = 0; i < records.length && !result.stopped; i += MAX_RECORDS_PER_SAVE) {
        await send(drawId, records.slice(i, i + MAX_RECORDS_PER_SAVE));
      }
    }
  } finally {
    saving = false;
    changed();
  }
  return result;
};

// ---- account

// The account entries go into: the client an operator has chosen, else the logged-in user.
export const currentUserId = () => {
  if (isOperator()) return operatorClient()?._id || null;
  try { return JSON.parse(atob(localStorage.getItem('token').split('.')[1])).id || null; } catch { return null; }
};

// The last profile the server sent, to open the app without internet. Logout removes it.
export const rememberUser = (user) => { try { localStorage.setItem('user', JSON.stringify(user)); } catch { /* only a copy */ } };
export const rememberedUser = () => {
  try {
    const user = JSON.parse(localStorage.getItem('user'));
    return user?._id === currentUserId() ? user : null;
  } catch { return null; }
};

export const confirmLogout = () => {
  const n = countOf(listUnsaved(currentUserId()));
  return n === 0 || window.confirm(
    `${entriesText(n)} not saved yet. They stay on this device until you log in here again and press Save data. Log out?`
  );
};
