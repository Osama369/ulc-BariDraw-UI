import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { FaDice, FaSearch, FaSignOutAlt, FaUserCircle } from 'react-icons/fa';
import { chooseClient, forgetClient, operatorClient, rememberClients, rememberedClients, tokenUserId } from '../utils/operator';
import { countOf, entriesText, listUnsaved } from '../utils/unsavedEntries';
import { SKIP_WELCOME } from './WelcomePopup';

const fmt = (n) => Number(n || 0).toLocaleString('en-PK');
const NAME_KEY = 'pbts-operator-name';
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

export const operatorName = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(NAME_KEY));
    return saved?.id === tokenUserId() ? saved.name : '';
  } catch {
    return '';
  }
};

// Switching client reloads the app, so every screen starts clean for the new client.
const reloadQuietly = () => {
  try { sessionStorage.setItem(SKIP_WELCOME, '1'); } catch { /* the popup shows, that is all */ }
  window.location.reload();
};
const openClient = (client) => {
  chooseClient(client);
  reloadQuietly();
};

// Operator, no client chosen yet: pick the client to punch entries for.
export const OperatorClientPicker = ({ onLogout }) => {
  const [clients, setClients] = useState(() => rememberedClients() || []);
  const [state, setState] = useState('loading'); // loading | ready | offline | failed
  const [query, setQuery] = useState('');
  const [name, setName] = useState(operatorName);

  useEffect(() => {
    let live = true;
    axios.get('/api/v1/users/operator-clients', { headers: auth() })
      .then((res) => {
        if (!live) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setClients(list);
        rememberClients(list);
        setState('ready');
      })
      .catch((err) => { if (live) setState(err?.response ? 'failed' : 'offline'); });
    axios.get(`/api/v1/users/${tokenUserId()}`, { headers: auth() })
      .then((res) => {
        if (!live || !res.data?.username) return;
        setName(res.data.username);
        try { localStorage.setItem(NAME_KEY, JSON.stringify({ id: tokenUserId(), name: res.data.username })); } catch { /* only a copy */ }
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter((c) => !q || c.username?.toLowerCase().includes(q) || String(c.dealerId || '').toLowerCase().includes(q));
  }, [clients, query]);

  return (
    <div className="flex h-full flex-col bg-gray-900 text-gray-100">
      <header className="flex items-center gap-3 border-b border-gray-700 bg-gray-800 px-4 py-3">
        <FaDice aria-hidden="true" className="text-2xl text-purple-400" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-gray-400">Operator</div>
          <div className="truncate font-semibold">{name || '—'}</div>
        </div>
        <button type="button" onClick={onLogout} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold text-red-300 hover:bg-gray-700">
          <FaSignOutAlt aria-hidden="true" /> Logout
        </button>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col px-4 pt-5">
        <h1 className="text-xl font-bold">Choose a client</h1>
        <p className="mt-1 text-[15px] text-gray-400">Entries you punch go into this client's account and use the client's balance.</p>

        <label htmlFor="op-search" className="sr-only">Search clients</label>
        <div className="relative mt-4">
          <FaSearch aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            id="op-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or Dealer ID"
            className="h-12 w-full rounded-lg border border-gray-600 bg-gray-800 pl-10 pr-3 text-[16px] placeholder-gray-500"
          />
        </div>

        {state === 'offline' && (
          <p role="status" className="mt-3 rounded-lg bg-amber-400/10 px-3 py-2 text-[14px] text-amber-300">
            No internet. {clients.length ? 'Showing the clients from last time.' : 'Connect once to load your clients.'}
          </p>
        )}
        {state === 'failed' && <p role="alert" className="mt-3 rounded-lg bg-red-950 px-3 py-2 text-[14px] text-red-200">Could not load clients. Log out and in again.</p>}

        <ul className="mt-3 min-h-0 flex-1 overflow-y-auto pb-6" aria-busy={state === 'loading'}>
          {state === 'loading' && !clients.length && Array.from({ length: 5 }).map((_, i) => <li key={i} className="mb-2 h-[64px] animate-pulse rounded-xl bg-gray-800" />)}
          {state !== 'loading' && !shown.length && (
            <li className="py-10 text-center text-gray-400">{clients.length ? 'No client matches.' : 'Your distributor has no clients yet.'}</li>
          )}
          {shown.map((c) => {
            const waiting = countOf(listUnsaved(c._id).filter((r) => r.waiting));
            const off = c.isActive === false;
            return (
              <li key={c._id} className="mb-2">
                <button
                  type="button"
                  disabled={off}
                  onClick={() => openClient(c)}
                  className="flex min-h-[64px] w-full items-center gap-3 rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-left hover:border-purple-500 hover:bg-gray-700/60 disabled:opacity-50"
                >
                  <FaUserCircle aria-hidden="true" className="shrink-0 text-3xl text-gray-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-semibold">{c.username}</span>
                    <span className="block text-[13px] text-gray-400">
                      {c.dealerId}{off ? ' · Turned off' : ''}{waiting ? ` · ${entriesText(waiting)} not saved yet` : ''}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-[12px] text-gray-400">Balance</span>
                    <span className="block font-bold tabular-nums">{fmt(c.balance)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
};

// Operator with a client chosen: who it is entering for, and a way to switch.
export const OperatorBar = () => {
  const client = operatorClient();
  if (!client) return null;
  const change = () => {
    const n = countOf(listUnsaved(client._id).filter((r) => r.waiting));
    if (n && !window.confirm(`${entriesText(n)} for ${client.username} not saved yet. They stay on this device and show again when you choose ${client.username}. Change client?`)) return;
    forgetClient();
    reloadQuietly();
  };
  return (
    <div className="flex items-center gap-2 border-b border-purple-800/60 bg-purple-950/70 px-3 py-1.5 text-[14px]">
      <span className="shrink-0 rounded bg-purple-500/25 px-1.5 py-0.5 text-[11.5px] font-bold uppercase tracking-wider text-purple-200">Operator</span>
      <span className="min-w-0 flex-1 truncate text-gray-200">
        <span className="hidden sm:inline">{operatorName() ? `${operatorName()} · ` : ''}Entering for </span>
        <span className="sm:hidden">For </span>
        <b className="text-white">{client.username}</b>
        {client.dealerId && client.dealerId !== client.username ? <span className="hidden text-gray-400 sm:inline"> ({client.dealerId})</span> : null}
      </span>
      <button type="button" onClick={change} className="shrink-0 rounded-md border border-purple-500/60 px-2.5 py-1 font-semibold text-purple-100 hover:bg-purple-800/60">
        Change<span className="hidden sm:inline"> client</span>
      </button>
    </div>
  );
};
