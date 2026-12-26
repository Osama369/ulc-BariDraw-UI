import { useEffect, useState } from 'react';
import { FaDice } from 'react-icons/fa';
import { FiX } from 'react-icons/fi';

const APP_NAME = 'PBTS Software';
const APP_VERSION = 'V.1.0.0';
const CONTACT_EMAIL = 'eng.usamaqureshi@gmail.com';
const SHOW_FOR_MS = 7000;

// Small welcome window shown once when the app opens. It closes by itself
// after 7 seconds, or with the X button / Escape key. Not shown again when an
// operator switches client (the app reloads for that).
export const SKIP_WELCOME = 'pbts-skip-welcome';
// Once per page load: the layout can mount more than once while the app starts.
let shown = (() => {
  try {
    const skip = !!sessionStorage.getItem(SKIP_WELCOME);
    sessionStorage.removeItem(SKIP_WELCOME);
    return skip;
  } catch {
    return false;
  }
})();
const WelcomePopup = () => {
  const [open, setOpen] = useState(() => {
    if (shown) return false;
    shown = true;
    return true;
  });

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(() => setOpen(false), SHOW_FOR_MS);
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4 welcome-fade">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        className="relative w-full max-w-xs overflow-hidden rounded-xl border border-gray-700 bg-gray-800 text-gray-100 shadow-2xl welcome-pop"
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          title="Close"
          className="absolute right-2 top-2 rounded-md p-1.5 text-gray-400 hover:bg-gray-700 hover:text-gray-100 focus:outline-none focus:ring-2 focus:ring-purple-400"
        >
          <FiX aria-hidden="true" className="text-lg" />
        </button>

        <div className="flex flex-col items-center gap-2 px-6 pb-5 pt-7 text-center">
          <FaDice aria-hidden="true" className="text-6xl text-purple-400 welcome-dice" />
          <p className="mt-2 text-sm text-gray-400">Welcome to</p>
          <h2 id="welcome-title" className="text-2xl font-bold text-purple-400">{APP_NAME}</h2>
          <span className="rounded-full bg-gray-700 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-gray-300">
            {APP_VERSION}
          </span>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="mt-2 break-all text-xs text-gray-400 hover:text-purple-300"
          >
            {CONTACT_EMAIL}
          </a>
        </div>

        {/* Shrinks over the 7 seconds the window stays open. */}
        <div className="h-1 bg-gray-700" aria-hidden="true">
          <div className="h-full bg-purple-500 welcome-timer" style={{ animationDuration: `${SHOW_FOR_MS}ms` }} />
        </div>
      </div>
    </div>
  );
};

export default WelcomePopup;
