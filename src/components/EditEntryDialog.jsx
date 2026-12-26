import React, { useState } from 'react';
import axios from 'axios';

// Change one saved sale entry (bundle, 1st, 2nd). Used by the distributor's Sale
// entries table and by an operator on the Sell screen. The server charges or
// refunds the client the difference; onSaved gets its answer.
const fmt = (n) => Number(n || 0).toLocaleString('en-PK');

const EditEntryDialog = ({ entry, onClose, onSaved }) => {
  const [no, setNo] = useState(String(entry.no ?? ''));
  const [f, setF] = useState(String(entry.f ?? 0));
  const [s, setS] = useState(String(entry.s ?? 0));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const oldTotal = (Number(entry.f) || 0) + (Number(entry.s) || 0);
  const newTotal = (Number(f) || 0) + (Number(s) || 0);
  const diff = newTotal - oldTotal;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^[0-9+]{1,10}$/.test(no)) return setError('Bundle must be digits only.');
    if (newTotal <= 0) return setError('Enter an amount in 1st or 2nd.');
    setBusy(true);
    try {
      const res = await axios.patch(`/api/v1/data/entry/${entry.id}`, { uniqueId: no, firstPrice: Number(f) || 0, secondPrice: Number(s) || 0 }, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      onSaved(res.data);
    } catch (err) {
      setError(err?.response?.data?.error || (err?.response ? 'Could not change the entry.' : 'No internet. Try again when you are online.'));
    } finally {
      setBusy(false);
    }
  };

  const digits = (setter, allowPlus) => (e) => setter(e.target.value.replace(allowPlus ? /[^0-9+]/g : /[^0-9]/g, ''));
  const box = 'h-12 w-full rounded-lg border border-gray-600 bg-gray-800 px-3 text-[18px] font-semibold tabular-nums text-white';
  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && !busy) onClose(); }}
    >
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="edit-entry-title" className="w-full max-w-sm rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-100">
        <h2 id="edit-entry-title" className="text-lg font-bold">Edit entry</h2>
        {entry.client && <p className="mt-0.5 text-[14px] text-gray-400">Client: <span className="text-gray-200">{entry.client}</span></p>}

        <div className="mt-4 grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-1 text-[13px] text-gray-400">Bundle
            <input autoFocus inputMode="numeric" value={no} onChange={digits(setNo, true)} maxLength={10} className={box} aria-label="Bundle" />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-gray-400">1st
            <input inputMode="numeric" value={f} onChange={digits(setF)} maxLength={9} className={box} aria-label="1st" />
          </label>
          <label className="flex flex-col gap-1 text-[13px] text-gray-400">2nd
            <input inputMode="numeric" value={s} onChange={digits(setS)} maxLength={9} className={box} aria-label="2nd" />
          </label>
        </div>

        <p className="mt-3 text-[14px] text-gray-300" aria-live="polite">
          Was <b className="tabular-nums">{entry.no}</b> · {fmt(entry.f)} · {fmt(entry.s)}
          {diff > 0 && <span className="block text-amber-300">{fmt(diff)} more will be taken from the client&apos;s balance.</span>}
          {diff < 0 && <span className="block text-emerald-300">{fmt(-diff)} goes back to the client&apos;s balance.</span>}
        </p>

        {error && <p role="alert" className="mt-3 rounded-lg bg-red-950 px-3 py-2 text-[14px] text-red-200">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="min-h-11 rounded-lg border border-gray-600 px-4 font-semibold hover:bg-gray-800 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={busy} className="min-h-11 min-w-[110px] rounded-lg bg-purple-700 px-4 font-semibold text-white hover:bg-purple-600 disabled:opacity-60">
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditEntryDialog;
