import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { setUser } from '../redux/features/userSlice';
import { useOnline } from '../utils/connection';
import {
  countOf, currentUserId, entriesText, rememberUser, removeUnsaved, saveUnsaved, totalOf, useIsSaving, useUnsaved,
} from '../utils/unsavedEntries';
import BottomSheet from './mobile/BottomSheet';
import { isOperator } from '../utils/operator';

const REMIND_MINUTES = 30;

const closesIn = (record, now) => new Date(record.closesAt).getTime() - now;

const DrawGroup = ({ records, saving, onRemove }) => {
  const [asking, setAsking] = useState(false);
  const refused = records.filter((r) => r.error);
  const entries = entriesText(countOf(records));
  return (
    <li className="border-t border-gray-700 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{records[0].drawName}</span>
        <span className="text-sm text-gray-300">{entries}, total {totalOf(records).toLocaleString()}</span>
      </div>
      {refused.length > 0 && (
        <p className="mt-1 text-sm text-red-300">{entriesText(countOf(refused))} not accepted: {refused[refused.length - 1].error}</p>
      )}
      {onRemove && !asking && (
        <button type="button" disabled={saving} onClick={() => setAsking(true)} className="-ml-2 min-h-11 px-2 text-sm font-semibold text-gray-300 underline disabled:opacity-50">
          Remove these
        </button>
      )}
      {onRemove && asking && (
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => setAsking(false)} className="min-h-11 flex-1 rounded-lg border border-gray-600 font-semibold">Keep</button>
          <button type="button" disabled={saving} onClick={() => onRemove(records)} className="min-h-11 flex-1 rounded-lg bg-red-700 font-semibold text-white">Remove {entries}</button>
        </div>
      )}
    </li>
  );
};

// Shown to clients while there is no internet, or while entries on this device still have to be saved.
const UnsavedBar = () => {
  const online = useOnline();
  const saving = useIsSaving();
  const records = useUnsaved(currentUserId()).filter((r) => r.waiting);
  const user = useSelector((state) => state.user?.user);
  const userRef = useRef(user);
  userRef.current = user;
  const dispatch = useDispatch();
  const [details, setDetails] = useState(false);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (records.length === 0) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [records.length === 0]);

  const closing = records
    .filter((r) => !r.error && closesIn(r, now) > 0 && closesIn(r, now) <= REMIND_MINUTES * 60000)
    .sort((a, b) => closesIn(a, now) - closesIn(b, now))[0];
  const closingText = closing && `${closing.drawName} closes in ${Math.ceil(closesIn(closing, now) / 60000)} min. Save before that.`;

  const reminded = useRef(new Set());
  useEffect(() => {
    if (!closing || reminded.current.has(closing.drawId)) return;
    reminded.current.add(closing.drawId);
    toast.error(closingText, { duration: 10000 });
  }, [closing?.drawId]);

  useEffect(() => { if (records.length === 0) setDetails(false); }, [records.length === 0]);

  if (online && records.length === 0) return null;

  const count = countOf(records);
  const refused = countOf(records.filter((r) => r.error));

  const save = async () => {
    const userId = currentUserId();
    const { saved, refused: no, stopped, reason, balance } = await saveUnsaved(userId);
    if (typeof balance === 'number' && userRef.current) {
      const next = { ...userRef.current, balance };
      rememberUser(next);
      dispatch(setUser(next));
    }
    if (saved) toast.success(`${entriesText(saved)} saved`, { id: 'unsaved-ok' });
    if (no) { toast.error(`${entriesText(no)} not saved: ${reason}`, { id: 'unsaved-no', duration: 8000 }); setDetails(true); }
    if (stopped === 'login') toast.error('Your login has expired. Log in again, then press Save data. Your entries stay on this device.', { id: 'unsaved-stop', duration: 10000 });
    if (stopped === 'unknown') toast.error('No connection. The other entries stay on this device.', { id: 'unsaved-stop', duration: 6000 });
  };

  return (
    <section
      aria-label="Unsaved entries"
      className={`flex shrink-0 items-center gap-3 border-b px-3 py-1.5 text-sm ${online ? 'border-green-900 bg-green-950' : 'border-amber-800 bg-amber-950'}`}
    >
      <div role="status" className="min-w-0 flex-1 leading-snug">
        {!online && <b className="text-amber-300">Offline. </b>}
        {count === 0 && <span className="text-amber-100">New entries stay on this device.</span>}
        {count > 0 && (
          <button type="button" onClick={() => setDetails(true)} className="min-h-9 text-left text-gray-100 underline decoration-gray-500 underline-offset-4">
            {entriesText(count)} not {refused === count ? 'accepted' : 'saved'}{refused > 0 && refused < count ? ` (${refused} not accepted)` : ''}
          </button>
        )}
        {closingText && <span className="block font-semibold text-red-300">{closingText}</span>}
      </div>
      {online && count > 0 && (
        <button type="button" onClick={save} disabled={saving} className="min-h-11 shrink-0 rounded-lg bg-green-700 px-4 text-[15px] font-bold text-white hover:bg-green-600 disabled:opacity-60">
          {saving ? 'Saving...' : `Save data (${count})`}
        </button>
      )}
      {details && count > 0 && (
        <BottomSheet title="Not saved yet" onClose={() => setDetails(false)}>
          <p className="mb-3 text-[15px] text-gray-300">
            These entries are only on this device. {online ? 'Press Save data to send them.' : 'Press Save data when the internet is back.'}
          </p>
          <ul>
            {[...new Set(records.map((r) => r.drawId))].map((drawId) => (
              <DrawGroup
                key={drawId}
                records={records.filter((r) => r.drawId === drawId)}
                saving={saving}
                onRemove={user?.role === 'user' && !isOperator() ? undefined : (list) => removeUnsaved(currentUserId(), list.map((r) => r.id))}
              />
            ))}
          </ul>
        </BottomSheet>
      )}
    </section>
  );
};

export default UnsavedBar;
