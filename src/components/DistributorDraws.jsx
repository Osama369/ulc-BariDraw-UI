import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { useDrawsAutoSync } from '../hooks/useDrawsAutoSync';
import { formatDrawOptionLabel, getDrawClosesAt, isDrawExpired, isDrawVisibleForHistory } from '../utils/drawVisibility';

// Distributor "Draws" page: every draw, open or closed. The other screens list only
// open draws, so to work on a closed one (sale, purchase, reports, email, import) the
// distributor reopens it here. That opens it for its own accounts only, until the
// chosen time or until it presses Close.

const HOUR = 3600 * 1000;
const PERIODS = [
  { label: '2 hours', ms: 2 * HOUR },
  { label: '6 hours', ms: 6 * HOUR },
  { label: '24 hours', ms: 24 * HOUR },
  { label: '3 days', ms: 72 * HOUR },
  { label: '7 days', ms: 7 * 24 * HOUR },
];
const FILTERS = [['all', 'All'], ['open', 'Active'], ['closed', 'Closed']];

const timeText = (t) => (t
  ? new Date(t).toLocaleString([], { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  : '');

const DistributorDraws = () => {
  const token = useSelector((s) => s.user?.token) || localStorage.getItem('token');
  const { draws, loadingDraws, refetchDraws } = useDrawsAutoSync({
    tokenCandidates: [token, localStorage.getItem('token')],
    filterFn: isDrawVisibleForHistory,
    pollMs: 15000,
  });
  const [filter, setFilter] = useState('all');
  const [box, setBox] = useState(null); // { draw, ms } while the Reopen box is open
  const [busy, setBusy] = useState(false);

  // A draw can close while the page is open.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, []);

  const setReopen = async (draw, until) => {
    setBusy(true);
    try {
      const res = await axios.patch(`/api/v1/draws/${draw._id}/own-reopen`, { until }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBox(null);
      toast.success(until ? `Draw is open until ${timeText(res.data.ownReopenUntil)}` : 'Draw closed again');
      await refetchDraws({ silent: true });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not update the draw. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const shown = draws.filter((d) => filter === 'all' || (filter === 'closed') === isDrawExpired(d));

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6">
      <h2 className="text-xl font-bold">Draws</h2>
      <p className="mt-1 text-sm text-gray-400">
        Other screens show only active draws. Reopen a closed draw to use it for sale, purchase, reports, emails and import.
      </p>

      <div className="mt-4 flex gap-2" role="group" aria-label="Show draws">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
            className={`rounded px-3 py-1.5 text-sm ${filter === id ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className="mt-4 divide-y divide-gray-700 rounded-lg border border-gray-700 bg-gray-800">
        {shown.map((d) => {
          const closed = isDrawExpired(d);
          const own = !closed && !!d.ownReopenUntil;
          const badge = closed
            ? ['Closed', 'bg-red-500/15 text-red-400']
            : (d.isReopened ? ['Reopened', 'bg-amber-500/15 text-amber-300'] : ['Active', 'bg-emerald-500/15 text-emerald-400']);
          return (
            <li key={d._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 basis-60">
                <div className="font-semibold">{formatDrawOptionLabel(d, { includeStatus: false })}</div>
                <div className="text-xs text-gray-400">
                  {closed ? `Draw time ${timeText(d.draw_date)}` : `Open until ${timeText(getDrawClosesAt(d))}`}
                </div>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badge[1]}`}>{badge[0]}</span>
              {closed && (
                <button type="button" disabled={busy} onClick={() => setBox({ draw: d, ms: 24 * HOUR })} className="rounded bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-60">
                  Reopen
                </button>
              )}
              {own && (
                <button type="button" disabled={busy} onClick={() => setReopen(d, null)} className="rounded bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-500 disabled:opacity-60">
                  Close
                </button>
              )}
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-gray-400">{loadingDraws ? 'Loading draws...' : 'No draws here.'}</li>
        )}
      </ul>

      {box && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => !busy && setBox(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="reopen-title" className="w-full max-w-md rounded-lg border border-gray-700 bg-gray-800 p-5" onClick={(e) => e.stopPropagation()}>
            <h3 id="reopen-title" className="text-lg font-semibold">Reopen draw</h3>
            <p className="mt-1 text-sm text-gray-300">{formatDrawOptionLabel(box.draw, { includeStatus: false })}</p>
            <p className="mt-3 text-sm text-gray-400">
              You, your clients and your operators can use this draw again, also for new entries. It closes by itself after this time.
            </p>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Keep open for">
              {PERIODS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={box.ms === p.ms}
                  onClick={() => setBox((b) => ({ ...b, ms: p.ms }))}
                  className={`rounded px-3 py-1.5 text-sm ${box.ms === p.ms ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => setBox(null)} className="rounded bg-gray-700 px-4 py-2 text-sm hover:bg-gray-600">Cancel</button>
              {/* A minute less, so a computer clock that runs ahead stays within the 7-day limit. */}
              <button type="button" disabled={busy} onClick={() => setReopen(box.draw, new Date(Date.now() + box.ms - 60000).toISOString())} className="rounded bg-emerald-600 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-60">
                {busy ? 'Saving...' : 'Reopen draw'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DistributorDraws;
