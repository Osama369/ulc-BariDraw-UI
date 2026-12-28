import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { SCHEMES, schemeEntryCount, directEntryCount } from '../../utils/schemes';
import BottomSheet from './BottomSheet';

const DIRECT_ENTRY_MAX = 4;
const MAX_LENGTH = { no: 8, f: 7, s: 7 };
const NAV_GAP = 74; // toast distance from the bottom on the other tabs

const fmt = (n) => Number(n || 0).toLocaleString();

// Reacts on touch-down, so fast typing with two thumbs never loses a digit.
// `detail === 0` is a click made by a keyboard or screen reader.
const Key = ({ onPress, className = '', children, ...rest }) => (
  <button
    type="button"
    onPointerDown={(e) => { if (e.button === 0) onPress(); }}
    onClick={(e) => { if (e.detail === 0) onPress(); }}
    className={`select-none rounded-lg font-semibold active:brightness-125 ${className}`}
    {...rest}
  >
    {children}
  </button>
);

// The client's Sell Department on a phone. It holds no entries of its own:
// everything is read from, and saved through, Center.jsx.
const MobileEntry = ({
  active, draw, closed, onPickDraw,
  values, setValue, auto, setAuto,
  summary, selectedCount, copiedCount, winningNumbers,
  onSubmit, schemeHandlers, onDeleteSelected, onCopySelected, onPaste,
  sms, confirm, children,
}) => {
  const [field, setField] = useState('no');
  const [fresh, setFresh] = useState(false); // the next digit replaces the value
  const panelRef = useRef(null);

  const goTo = (name) => { setField(name); setFresh(name !== 'no'); };

  // Toasts sit just above the entry box, where they hide neither the keys nor the balance.
  useEffect(() => {
    const root = document.documentElement;
    const place = () => {
      const top = panelRef.current?.getBoundingClientRect().top;
      root.style.setProperty('--toast-bottom', `${active && top ? window.innerHeight - top + 8 : NAV_GAP}px`);
    };
    place();
    const ro = new ResizeObserver(place);
    if (panelRef.current) ro.observe(panelRef.current);
    window.addEventListener('resize', place);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', place);
      root.style.removeProperty('--toast-bottom');
    };
  }, [active, closed]);

  const needsDraw = () => {
    if (draw) return false;
    toast.error('Select a draw first.');
    onPickDraw();
    return true;
  };

  const needsAmounts = () => {
    const missing = !values.f ? 'f' : !values.s ? 's' : null;
    if (!missing) return false;
    goTo(missing);
    toast.error(missing === 'f' ? 'Enter the First amount.' : 'Enter the Second amount, or 0.');
    return true;
  };

  const enter = () => {
    if (field === 'f') {
      if (values.f) goTo('s');
      return;
    }
    if (!values.no) { goTo('no'); toast.error('Type a number first.'); return; }
    if (values.no.length > DIRECT_ENTRY_MAX) {
      goTo('no');
      toast.error(`Direct entry allows up to ${DIRECT_ENTRY_MAX} digits. Use a scheme for longer numbers.`);
      return;
    }
    if (field === 'no' && !auto) { goTo('f'); return; }
    if (needsDraw() || needsAmounts()) return;
    onSubmit();
    goTo('no');
  };

  const press = (key) => {
    if (key === 'enter') { enter(); return; }
    if (key === '+' && field !== 'no') return;
    const current = values[field];
    let next;
    if (key === 'clear') next = '';
    else if (key === 'back') next = current.slice(0, -1);
    else next = (fresh ? '' : current) + key;
    if (field !== 'no') next = next.replace(/^0+(?=\d)/, '');
    if (next.length > MAX_LENGTH[field]) return;
    setFresh(false);
    setValue[field](next);
  };

  const runScheme = (scheme) => {
    if (closed) { toast.error('Draw is closed. Cannot add entries.'); return; }
    if (!schemeEntryCount(scheme, values.no)) { goTo('no'); toast.error(`${scheme.name} needs ${scheme.needs}.`); return; }
    if (needsDraw() || needsAmounts()) return;
    schemeHandlers[scheme.id]();
    // The number stays for another scheme; the next digit starts a new one.
    setField('no');
    setFresh(true);
  };

  // A connected keyboard works too (or a narrow window on a computer).
  const keyRef = useRef(null);
  keyRef.current = press;
  const keyboardOn = active && !closed && !sms.open && !confirm;
  useEffect(() => {
    if (!keyboardOn) return undefined;
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(input|textarea|select)$/i.test(e.target.tagName)) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (/^[0-9+]$/.test(e.key)) keyRef.current(e.key);
      else if (e.key === 'Backspace') keyRef.current('back');
      else if (e.key === 'Enter') keyRef.current('enter');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyboardOn]);

  // On short screens the list scrolls: bring the schemes that fit the number into view.
  const schemesRef = useRef(null);
  useEffect(() => {
    const list = schemesRef.current;
    const fitting = list ? [...list.children].filter((_, i) => schemeEntryCount(SCHEMES[i], values.no)) : [];
    if (fitting.length) list.scrollTop = fitting[0].offsetTop - list.offsetTop;
  }, [values.no]);

  const multiple = directEntryCount(values.no);
  const adds = field === 's' || (field === 'no' && auto);
  const digit = 'phone-key bg-gray-700 text-[23px] text-gray-50';
  const action = 'phone-key bg-gray-700/50 text-gray-200';
  const tool = (on, colour) => `h-11 rounded-lg text-[15px] font-semibold ${on ? `${colour} text-white` : 'bg-gray-700 text-gray-300'}`;

  const fieldBox = (name, label) => {
    const on = field === name;
    const value = values[name];
    return (
      <button
        type="button"
        onClick={() => goTo(name)}
        aria-pressed={on}
        aria-label={`${label} ${value || 'empty'}`}
        className={`phone-field min-w-0 overflow-hidden rounded-lg border-2 bg-gray-900 px-2 text-left ${on ? 'border-purple-400' : 'border-gray-600'}`}
      >
        <span className={`block whitespace-nowrap text-xs ${on ? 'text-purple-300' : 'text-gray-400'}`}>{label}</span>
        <span className={`block h-7 whitespace-nowrap font-bold leading-7 ${value.length > 6 ? 'text-base' : 'text-[21px]'}`}>
          {on && fresh && value ? <mark className="rounded bg-purple-700 px-0.5 text-white">{value}</mark> : value}
          {on && !(fresh && value) && <span aria-hidden="true" className="phone-caret" />}
        </span>
      </button>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col tabular-nums">
      <div className="flex shrink-0 justify-between gap-2 px-3 py-1.5 text-sm text-gray-400">
        <span>Count <b className="text-gray-100">{fmt(summary.recordCount)}</b></span>
        <span>First <b className="text-gray-100">{fmt(summary.firstTotal)}</b></span>
        <span>Second <b className="text-gray-100">{fmt(summary.secondTotal)}</b></span>
        <span>Total <b className="text-purple-300">{fmt(summary.grandTotal)}</b></span>
      </div>

      <div className={`grid shrink-0 ${onDeleteSelected ? 'grid-cols-4' : 'grid-cols-3'} gap-1.5 px-2 pb-2`}>
        {onDeleteSelected && (
          <button type="button" onClick={onDeleteSelected} className={tool(selectedCount > 0 && !closed, 'bg-red-700')}>
            Delete{selectedCount > 0 ? ` ${selectedCount}` : ''}
          </button>
        )}
        <button type="button" onClick={onCopySelected} className={tool(selectedCount > 0, 'bg-green-700')}>
          Copy{selectedCount > 0 ? ` ${selectedCount}` : ''}
        </button>
        <button type="button" onClick={() => { if (closed) toast.error('Draw is closed. Cannot add entries.'); else if (!copiedCount || !needsDraw()) onPaste(); }} className={tool(copiedCount > 0 && !closed, 'bg-blue-700')}>
          Paste{copiedCount > 0 ? ` ${copiedCount}` : ''}
        </button>
        <button type="button" onClick={() => { if (closed) toast.error('Draw is closed. Cannot add entries.'); else if (!needsDraw()) sms.onOpen(); }} className={tool(!closed, 'bg-purple-700')}>
          SMS
        </button>
      </div>

      <div className="flex min-h-0 flex-1 border-t border-gray-600">
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        {!closed && (
          <section aria-label="Schemes" className="flex w-[122px] shrink-0 flex-col border-l border-gray-600 bg-gray-800">
            <h2 className="h-8 shrink-0 border-b border-gray-600 px-2 text-sm font-bold leading-8">Schemes</h2>
            <div ref={schemesRef} className="phone-scroll flex min-h-0 flex-1 flex-col gap-px overflow-y-auto bg-gray-900">
              {SCHEMES.map((scheme) => {
                const count = schemeEntryCount(scheme, values.no);
                return (
                  <button
                    key={scheme.id}
                    type="button"
                    onClick={() => runScheme(scheme)}
                    className={`flex-[1_0_38px] px-2 text-left leading-tight active:brightness-125 ${count ? 'bg-violet-200 text-indigo-950' : 'bg-gray-800 text-gray-300'}`}
                  >
                    <span className="block whitespace-nowrap text-sm font-semibold">{scheme.name}</span>
                    {count > 0
                      ? <span className="block text-xs">{count} entries</span>
                      : scheme.stars > 0 && <span aria-hidden="true" className="block text-xs">{'★'.repeat(scheme.stars)}</span>}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {closed ? (
        <section ref={panelRef} aria-label="Draw closed" className="shrink-0 border-t border-gray-600 bg-gray-800 px-4 pb-5 pt-4">
          <h2 className="mb-1 text-lg font-bold text-red-300">This draw is closed</h2>
          <p className="mb-4 text-[15px] text-gray-300">Entries can&apos;t be added or deleted now. You can still copy them into another draw.</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {winningNumbers.length === 0 && <p className="text-[15px] text-gray-400">Winning numbers are not entered yet.</p>}
            {winningNumbers.map((w) => (
              <div key={`${w.type}-${w.number}`} className="min-w-[30%] flex-1 rounded-lg bg-gray-900 px-3 py-2">
                <div className="text-[13px] capitalize text-gray-400">{w.type} prize</div>
                <div className="text-xl font-bold">{w.number}</div>
              </div>
            ))}
          </div>
          <button type="button" onClick={onPickDraw} className="min-h-[50px] w-full rounded-lg bg-purple-700 text-base font-bold text-white">
            Select another draw
          </button>
        </section>
      ) : (
        <section ref={panelRef} aria-label="New entry" className="flex shrink-0 flex-col gap-1.5 border-t border-gray-600 bg-gray-800 p-2">
          <div className="grid grid-cols-[1.2fr_1fr_1fr_62px] gap-1.5">
            {fieldBox('no', multiple > 1 ? `Adds ${multiple}` : 'Bundle')}
            {fieldBox('f', 'First')}
            {fieldBox('s', 'Second')}
            <button
              type="button"
              role="switch"
              aria-checked={auto}
              onClick={() => setAuto(!auto)}
              className="phone-field flex flex-col items-center justify-evenly rounded-lg bg-gray-700 text-[13px] font-semibold"
            >
              Auto
              <span aria-hidden="true" className={`flex h-[22px] w-10 rounded-full p-0.5 ${auto ? 'justify-end bg-green-600' : 'justify-start bg-gray-500'}`}>
                <span className="h-[18px] w-[18px] rounded-full bg-white" />
              </span>
            </button>
          </div>
          <div className="grid touch-none grid-cols-4 gap-1.5">
            {['1', '2', '3'].map((k) => <Key key={k} onPress={() => press(k)} className={digit}>{k}</Key>)}
            <Key onPress={() => press('back')} aria-label="Delete last digit" className={`${action} text-xl`}>⌫</Key>
            {['4', '5', '6'].map((k) => <Key key={k} onPress={() => press(k)} className={digit}>{k}</Key>)}
            <Key onPress={() => press('+')} aria-label="Plus" className={`${action} text-[23px] ${field === 'no' ? '' : 'opacity-40'}`}>+</Key>
            {['7', '8', '9'].map((k) => <Key key={k} onPress={() => press(k)} className={digit}>{k}</Key>)}
            <Key onPress={() => press('enter')} className={`row-span-2 text-[21px] text-white ${adds ? 'bg-green-700' : 'bg-purple-700'}`}>{adds ? 'Add' : 'Next'}</Key>
            <Key onPress={() => press('clear')} className={`${action} text-base`}>Clear</Key>
            <Key onPress={() => press('0')} className={digit}>0</Key>
            <Key onPress={() => press('00')} className={digit}>00</Key>
          </div>
        </section>
      )}

      {sms.open && <SmsSheet sms={sms} />}

      {confirm && (
        <BottomSheet title="Delete entries?" onClose={() => confirm.answer(false)}>
          <p className="mb-4 text-base text-gray-300">{confirm.message}</p>
          <div className="flex gap-2.5">
            <button type="button" onClick={() => confirm.answer(false)} className="min-h-[52px] flex-1 rounded-lg border border-gray-600 text-base font-semibold">Keep</button>
            <button type="button" onClick={() => confirm.answer(true)} className="min-h-[52px] flex-1 rounded-lg bg-red-700 text-base font-bold text-white">Delete</button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
};

const SmsSheet = ({ sms }) => {
  const total = sms.entries.reduce((sum, e) => sum + (Number(e.f) || 0) + (Number(e.s) || 0), 0);

  const pasteFromPhone = async () => {
    try {
      sms.onChange(await navigator.clipboard.readText());
    } catch {
      toast.error('Press and hold in the box, then tap Paste.');
    }
  };

  return (
    <BottomSheet title="Paste SMS" onClose={sms.onClose}>
      <label htmlFor="sms-text" className="mb-2 block text-sm text-gray-300">Numbers, then First by Second. One group per line.</label>
      <textarea
        id="sms-text"
        value={sms.text}
        onChange={(e) => sms.onChange(e.target.value)}
        placeholder="48, 98, 2000 by 8000"
        rows={5}
        className="block w-full resize-none rounded-lg border border-gray-600 bg-gray-900 p-3 text-base"
      />
      <div className="my-2.5 flex gap-2">
        <button type="button" onClick={pasteFromPhone} className="min-h-[46px] flex-1 rounded-lg bg-blue-700 font-semibold text-white">Paste from phone</button>
        <button type="button" onClick={() => sms.onChange('')} className="min-h-[46px] rounded-lg border border-gray-600 px-4 font-semibold">Clear</button>
      </div>
      {sms.error && <p role="alert" className="mb-3 rounded-lg bg-red-950 p-3 text-sm text-red-200">{sms.error}</p>}
      {sms.entries.length > 0 && (
        <>
          <ul className="mb-3 max-h-[26dvh] overflow-y-auto rounded-lg bg-gray-900">
            {sms.entries.map((e) => (
              <li key={e.id} className="flex border-b border-gray-800 px-3.5 py-1.5">
                <span className="flex-1 text-[17px] font-semibold">{e.no}</span>
                <span className="w-24 text-right">F {fmt(e.f)}</span>
                <span className="w-24 text-right text-gray-300">S {fmt(e.s)}</span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={sms.onConfirm} className="min-h-[52px] w-full rounded-lg bg-green-700 text-[17px] font-bold text-white">
            Add {sms.entries.length} {sms.entries.length === 1 ? 'entry' : 'entries'}, total {fmt(total)}
          </button>
        </>
      )}
    </BottomSheet>
  );
};

export default MobileEntry;
