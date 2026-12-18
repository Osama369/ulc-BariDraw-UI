import { useEffect, useState } from 'react';
import { FaChevronDown, FaRegUser } from 'react-icons/fa';
import { getDrawClosesAt, isDrawVisibleForSell } from '../../utils/drawVisibility';
import { useInstallApp } from '../../hooks/useInstallApp';
import { currentUserId, totalOf, useUnsaved } from '../../utils/unsavedEntries';
import BottomSheet from './BottomSheet';
import InstallSheet from './InstallSheet';

const drawName = (d) => [
  (d.title || 'Draw').trim(),
  d.serialNoDisplay ? `S#${d.serialNoDisplay}` : '',
  d.category === 'PAKISTAN' && d.drawNo ? `D#${d.drawNo}` : '',
  (d.city || '').trim(),
].filter(Boolean).join(' ');

const drawDay = (d) =>
  d.draw_date ? new Date(d.draw_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';

const closesText = (draw, now) => {
  const closesAt = getDrawClosesAt(draw);
  if (draw.isExpired || closesAt == null || closesAt <= now) return 'Closed';
  const total = Math.floor((closesAt - now) / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days) return `closes in ${days}d ${hours}h`;
  if (hours) return `closes in ${hours}h ${minutes}m`;
  return `closes in ${minutes}m ${String(total % 60).padStart(2, '0')}s`;
};

const useNow = () => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
};

const DrawLines = ({ draw }) => {
  const now = useNow();
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-semibold">{drawName(draw)}</span>
      <span className="block truncate text-xs text-amber-300">{drawDay(draw)}, {closesText(draw, now)}</span>
    </span>
  );
};

const DrawSheet = ({ draws, selected, onSelect, onClose }) => {
  const open = draws.filter(isDrawVisibleForSell).reverse(); // server sends the latest first
  const closed = draws.filter((d) => !isDrawVisibleForSell(d));
  const section = (title, list) => list.length > 0 && (
    <div className="mb-4">
      <h3 className="mb-2 text-sm text-gray-400">{title}</h3>
      <div className="flex flex-col gap-2">
        {list.map((d) => (
          <button
            key={d._id}
            type="button"
            onClick={() => onSelect(d._id)}
            aria-pressed={d._id === selected?._id}
            className={`flex min-h-[60px] items-center rounded-xl border-2 bg-gray-900 px-3.5 text-left ${
              d._id === selected?._id ? 'border-purple-400' : 'border-gray-700'
            }`}
          >
            <DrawLines draw={d} />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <BottomSheet title="Select draw" onClose={onClose}>
      {section('Open', open)}
      {section('Closed', closed)}
      {draws.length === 0 && <p className="py-6 text-center text-gray-400">No draws available.</p>}
    </BottomSheet>
  );
};

// Draw, balance and account: the same bar on every phone screen.
const MobileHeader = ({ draws, draw, onSelectDraw, drawSheetOpen, setDrawSheetOpen, user, onLogout }) => {
  const [sheet, setSheet] = useState(null); // 'account' | 'install'
  const { isInstalled } = useInstallApp();
  const unsaved = useUnsaved(currentUserId()).filter((r) => r.waiting && !r.error);
  const balance = Number(user?.balance) - totalOf(unsaved); // what is left once they are saved

  return (
    <header className="flex shrink-0 items-center gap-2 bg-gray-800 py-2 pl-3 pr-1.5 phone-safe-top">
      <button
        type="button"
        onClick={() => setDrawSheetOpen(true)}
        className="flex h-[46px] min-w-0 flex-1 items-center gap-2 rounded-lg border border-gray-600 bg-gray-700 px-2.5 text-left"
      >
        {draw ? <DrawLines draw={draw} /> : <span className="flex-1 font-semibold text-amber-300">Select draw</span>}
        <FaChevronDown aria-hidden="true" className="shrink-0 text-xs" />
      </button>
      <div className="text-right">
        <div className="text-xs text-gray-400">Balance</div>
        <div className="font-bold tabular-nums">{Number.isFinite(balance) && user ? balance.toLocaleString() : '-'}</div>
      </div>
      <button type="button" onClick={() => setSheet('account')} aria-label="Account" className="grid h-11 w-11 shrink-0 place-items-center text-gray-300">
        <FaRegUser aria-hidden="true" className="text-xl" />
      </button>

      {drawSheetOpen && (
        <DrawSheet
          draws={draws}
          selected={draw}
          onSelect={(id) => { onSelectDraw(id); setDrawSheetOpen(false); }}
          onClose={() => setDrawSheetOpen(false)}
        />
      )}
      {sheet === 'account' && (
        <BottomSheet title="Account" onClose={() => setSheet(null)}>
          <p className="mb-3 text-gray-400">{[user?.username, user?.dealerId].filter(Boolean).join(' - ')}</p>
          {!isInstalled && (
            <button type="button" onClick={() => setSheet('install')} className="block min-h-[54px] w-full border-t border-gray-700 text-left text-base font-semibold">
              Install app on this phone
            </button>
          )}
          <button type="button" onClick={onLogout} className="block min-h-[54px] w-full border-t border-gray-700 text-left text-base font-semibold text-red-300">
            Log out
          </button>
        </BottomSheet>
      )}
      {sheet === 'install' && <InstallSheet onClose={() => setSheet(null)} />}
    </header>
  );
};

export default MobileHeader;
