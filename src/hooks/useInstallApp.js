import { useSyncExternalStore } from 'react';

// Chrome fires `beforeinstallprompt` once, often before React has mounted, so it
// is captured at module level (main.jsx calls captureInstallPrompt first).
let promptEvent = null;
let installed = false;
const listeners = new Set();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

export const captureInstallPrompt = () => {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    promptEvent = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    installed = true;
    notify();
  });
};

const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const useInstallApp = () => {
  const canPrompt = useSyncExternalStore(subscribe, () => !!promptEvent);
  const isInstalled = useSyncExternalStore(subscribe, () => installed || isStandalone());

  const install = async () => {
    if (!promptEvent) return;
    const event = promptEvent;
    promptEvent = null; // each event can be used only once
    event.prompt();
    await event.userChoice;
    notify();
  };

  return { canPrompt, isInstalled, isIOS: isIOS(), install };
};
