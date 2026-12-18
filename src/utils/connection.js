import { useSyncExternalStore } from 'react';
import axios from 'axios';

// Can the server be reached? The browser only knows whether there is a network, so
// every request's outcome counts too: any answer means online, none means offline.
const RECHECK_MS = 10000;

let online = navigator.onLine;
const listeners = new Set();
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const setOnline = (value) => {
  if (value === online) return;
  online = value;
  listeners.forEach((l) => l());
};

export const isOnline = () => online;
export const useOnline = () => useSyncExternalStore(subscribe, isOnline);

axios.interceptors.response.use(
  (response) => { setOnline(true); return response; },
  (error) => {
    if (error.response) setOnline(true);
    else if (!axios.isCancel(error)) setOnline(false);
    return Promise.reject(error);
  }
);

// Without a token the server answers "access denied": enough to know it is there.
const check = () => {
  if (navigator.onLine) axios.get('/api/v1/draws', { timeout: 8000 }).catch(() => {});
};
window.addEventListener('offline', () => setOnline(false));
window.addEventListener('online', check);
setInterval(() => { if (!online && document.visibilityState === 'visible') check(); }, RECHECK_MS);
