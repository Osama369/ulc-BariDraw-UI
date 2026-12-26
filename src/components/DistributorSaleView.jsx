import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { FaEdit, FaTrash } from 'react-icons/fa';
import { FiRefreshCw } from 'react-icons/fi';
import EditEntryDialog from './EditEntryDialog';

// Prize type of a bundle number, the same rules as Purchase Department.
const PRIZE_TYPES = ['Hinsa', 'Akra', 'Tandola', 'Pangora'];
const prizeTypeOf = (number) => {
    const n = String(number || '');
    const plus = n.split('+').length - 1;
    if (/^\d$/.test(n) || (plus === 1 && n.length === 2) || (plus === 2 && n.length === 3) || (plus === 3 && n.length === 4)) return 'Hinsa';
    if (/^\d{2}$/.test(n) || (plus >= 1 && n.length === 3) || (plus === 2 && n.length === 4)) return 'Akra';
    if (/^\d{3}$/.test(n) || (plus >= 1 && n.length === 4)) return 'Tandola';
    if (/^\d{4}$/.test(n)) return 'Pangora';
    return '';
};

// Distributor Sell Department, three tables for the chosen draw:
// - green "Sale entries": every entry in its clients' accounts: punched by the
//   client, by an operator for the client, or imported from a party DBF file.
// - blue "Demand": the within-limit part kept by the distributor, saved by
//   Create Email in Purchase Department (gone again when that email is deleted).
// - red "Overlimit": the entries sent out in emails made in Purchase Department.
// All refresh every few seconds while the page is open. While the draw is open the
// distributor can edit or delete any sale entry; the change lands in the client's
// account and balance (refund, or the extra charged).

const fmt = (n) => Number(n || 0).toLocaleString('en-PK');
const REFRESH_MS = 5000;
const PAGE = 300;
const timeText = (t) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

const isDrawClosed = (draw) => {
    if (!draw) return false;
    if (draw.isExpired) return true;
    const t = new Date(draw.closesAt || draw.draw_date).getTime();
    return Number.isFinite(t) && t <= Date.now();
};

const headers = (token) => ({ Authorization: `Bearer ${token}` });

const DistributorSaleView = ({ selectedDraw, token, clients = [], parties = [], onSummary }) => {
    const [docs, setDocs] = useState([]);
    const [emails, setEmails] = useState([]);
    const [demandDocs, setDemandDocs] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [updatedAt, setUpdatedAt] = useState(null);
    const [failed, setFailed] = useState(false);
    const [clientId, setClientId] = useState('all');
    const [partyId, setPartyId] = useState('all');
    const [prizeType, setPrizeType] = useState('all');
    const typeOk = useCallback((r) => prizeType === 'all' || (r.type || prizeTypeOf(r.no)) === prizeType, [prizeType]);
    const [selected, setSelected] = useState(() => new Set());
    const [fresh, setFresh] = useState(() => new Set());
    const [saleLimit, setSaleLimit] = useState(PAGE);
    const [overLimit, setOverLimit] = useState(PAGE);
    const [demandLimit, setDemandLimit] = useState(PAGE);
    const [confirm, setConfirm] = useState(null); // { title, rows, run }
    const [editing, setEditing] = useState(null); // a sale row
    const [busy, setBusy] = useState(false);
    const seq = useRef(0);
    const inFlight = useRef(false);
    const known = useRef(null);

    const drawId = selectedDraw?._id;
    const closed = isDrawClosed(selectedDraw);

    const load = useCallback(async ({ quiet = false } = {}) => {
        if (!drawId) { setDocs([]); setEmails([]); setDemandDocs([]); return; }
        if (quiet && inFlight.current) return;
        const mine = ++seq.current;
        inFlight.current = true;
        if (!quiet) setLoading(true);
        try {
            const [sale, mail, demand] = await Promise.allSettled([
                axios.get('/api/v1/data/get-combined-voucher-data', { params: { drawId, category: 'general' }, headers: headers(token) }),
                axios.get('/api/v1/archives', { params: { drawId }, headers: headers(token) }),
                axios.get('/api/v1/data/get-combined-voucher-data', { params: { drawId, category: 'demand' }, headers: headers(token) }),
            ]);
            if (mine !== seq.current) return;
            if (sale.status === 'rejected') throw sale.reason;
            setDocs(Array.isArray(sale.value.data?.data) ? sale.value.data.data.filter(Boolean) : []);
            if (mail.status === 'fulfilled') setEmails(Array.isArray(mail.value.data?.archives) ? mail.value.data.archives : []);
            if (demand.status === 'fulfilled') setDemandDocs(Array.isArray(demand.value.data?.data) ? demand.value.data.data.filter(Boolean) : []);
            setUpdatedAt(new Date());
            setFailed(false);
            setLoaded(true);
        } catch (err) {
            if (mine !== seq.current) return;
            setFailed(true);
            if (!quiet) toast.error(err?.response?.data?.error || 'Could not load entries.');
        } finally {
            if (mine === seq.current) { setLoading(false); inFlight.current = false; }
        }
    }, [drawId, token]);

    useEffect(() => {
        setDocs([]); setEmails([]); setDemandDocs([]); setSelected(new Set()); setFresh(new Set()); setLoaded(false);
        known.current = null; setSaleLimit(PAGE); setOverLimit(PAGE); setDemandLimit(PAGE);
        load();
    }, [load]);

    useEffect(() => {
        if (!drawId) return undefined;
        const t = setInterval(() => { if (document.visibilityState === 'visible') load({ quiet: true }); }, REFRESH_MS);
        const back = () => { if (document.visibilityState === 'visible') load({ quiet: true }); };
        document.addEventListener('visibilitychange', back);
        return () => { clearInterval(t); document.removeEventListener('visibilitychange', back); };
    }, [drawId, load]);

    const clientName = useMemo(() => {
        const m = new Map();
        clients.forEach((c) => m.set(String(c._id), c.username));
        return m;
    }, [clients]);
    const clientIds = useMemo(() => new Set(clients.map((c) => String(c._id))), [clients]);
    const partyName = useMemo(() => {
        const m = new Map();
        parties.forEach((p) => m.set(String(p._id), `${p.username}${p.partyCode ? ` (${p.partyCode})` : ''}`));
        return m;
    }, [parties]);

    // Every entry of the clients, newest first.
    const saleRows = useMemo(() => {
        const rows = [];
        [...docs]
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
            .forEach((doc) => {
                const user = doc.userId && typeof doc.userId === 'object' ? doc.userId : null;
                const uid = String(user?._id || doc.userId || '');
                if (!clientIds.has(uid)) return; // only client accounts (not the distributor's own or parties')
                const pid = doc.partyId ? String(doc.partyId) : '';
                const imported = !!doc.sourceFormat;
                (doc.data || []).forEach((it) => rows.push({
                    id: String(it._id),
                    docId: String(doc._id),
                    clientId: uid,
                    client: clientName.get(uid) || user?.username || 'Client',
                    partyId: pid,
                    imported,
                    no: it.uniqueId,
                    f: Number(it.firstPrice) || 0,
                    s: Number(it.secondPrice) || 0,
                    time: doc.createdAt,
                }));
            });
        return rows;
    }, [docs, clientIds, clientName]);

    const shownSale = useMemo(() => saleRows.filter((r) => (clientId === 'all' || r.clientId === clientId)
        && (partyId === 'all' || (r.imported && r.partyId === partyId)) && typeOk(r)), [saleRows, clientId, partyId, typeOk]);

    // Entries sent in emails (Purchase Department -> Create Email), newest first.
    const overRows = useMemo(() => {
        const rows = [];
        [...emails]
            .filter((a) => partyId === 'all' || String(a.partyId) === partyId)
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
            .forEach((a) => (a.overlimitRecords || []).forEach((rec, i) => rows.push({
                id: `${a._id}:${i}`,
                no: rec.number,
                f: Number(rec.fPrize) || 0,
                s: Number(rec.sPrize) || 0,
                party: partyName.get(String(a.partyId)) || 'Party',
                type: a.prizeType,
                file: a.fileName,
                time: a.createdAt,
            })));
        return rows.filter(typeOk);
    }, [emails, partyId, partyName, typeOk]);

    // Demand saved by Create Email, per party and prize type.
    // One row per number: demand is saved per party, so a number emailed to two
    // parties has two saved copies; the newest one is shown.
    const demandRows = useMemo(() => {
        const partyIds = new Set(parties.map((p) => String(p._id)));
        const rows = [];
        const seen = new Set();
        [...demandDocs]
            .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
            .forEach((doc) => {
                const user = doc.userId && typeof doc.userId === 'object' ? doc.userId : null;
                const pid = String(user?._id || doc.userId || '');
                if (!partyIds.has(pid) || (partyId !== 'all' && pid !== partyId)) return;
                (doc.data || []).forEach((it, i) => {
                    const f = Number(it.firstPrice) || 0;
                    const sv = Number(it.secondPrice) || 0;
                    const key = String(it.uniqueId ?? '').trim();
                    if (f + sv <= 0 || seen.has(key)) return;
                    seen.add(key);
                    rows.push({
                        id: `d:${doc._id}:${it._id || i}:${f}:${sv}`,
                        no: it.uniqueId,
                        f,
                        s: sv,
                        party: partyName.get(pid) || user?.username || 'Party',
                        type: doc.prizeType,
                        time: doc.updatedAt || doc.createdAt,
                    });
                });
            });
        return rows.filter(typeOk);
    }, [demandDocs, parties, partyId, partyName, typeOk]);

    // Rows that arrived since the last refresh light up for a moment.
    useEffect(() => {
        if (!loaded) return undefined;
        const ids = new Set([...saleRows.map((r) => r.id), ...demandRows.map((r) => r.id), ...overRows.map((r) => r.id)]);
        if (known.current) {
            const added = [...ids].filter((id) => !known.current.has(id));
            if (added.length) setFresh(new Set(added));
        }
        known.current = ids;
        return undefined;
    }, [saleRows, demandRows, overRows, loaded]);
    useEffect(() => {
        if (!fresh.size) return undefined;
        const t = setTimeout(() => setFresh(new Set()), 4000);
        return () => clearTimeout(t);
    }, [fresh]);

    const sumOf = (rows) => {
        const first = rows.reduce((t, r) => t + r.f, 0);
        const second = rows.reduce((t, r) => t + r.s, 0);
        return { recordCount: rows.length, firstTotal: first, secondTotal: second, grandTotal: first + second };
    };
    const saleTotals = useMemo(() => sumOf(shownSale), [shownSale]);
    const overTotals = useMemo(() => sumOf(overRows), [overRows]);
    const demandTotals = useMemo(() => sumOf(demandRows), [demandRows]);

    useEffect(() => { onSummary?.(saleTotals); }, [saleTotals, onSummary]);
    useEffect(() => () => onSummary?.(null), [onSummary]);

    // Any sale entry can be selected (and deleted) while the draw is open.
    const selectable = useMemo(() => (closed ? [] : shownSale.map((r) => r.id)), [shownSale, closed]);
    useEffect(() => {
        setSelected((prev) => {
            const keep = new Set([...prev].filter((id) => selectable.includes(id)));
            return keep.size === prev.size ? prev : keep;
        });
    }, [selectable]);
    const allChecked = selectable.length > 0 && selectable.every((id) => selected.has(id));
    const toggle = (id) => setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    const selectedCount = selectable.filter((id) => selected.has(id)).length;

    const askDeleteSelected = () => {
        if (closed) return toast.error('Draw is closed. Entries cannot be deleted.');
        askDelete(shownSale.filter((r) => selected.has(r.id)));
    };

    const askDelete = (rows) => {
        if (closed) return toast.error('Draw is closed. Entries cannot be deleted.');
        if (!rows.length) return;
        const amount = rows.reduce((t, r) => t + r.f + r.s, 0);
        const clientsHit = [...new Set(rows.map((r) => r.client))];
        setConfirm({
            title: rows.length === 1 ? `Delete ${rows[0].no}?` : `Delete ${rows.length} entries?`,
            rows: [['Client', clientsHit.join(', ')], ['Entries', rows.length], ['Amount', fmt(amount)]],
            run: async () => {
                const res = await axios.delete('/api/v1/data/delete-individual-entries', {
                    headers: headers(token),
                    data: { entryIds: rows.map((r) => r.id) },
                });
                return res.data?.refundAmount ?? amount;
            },
        });
    };

    const runConfirm = async () => {
        if (!confirm) return;
        setBusy(true);
        try {
            const refunded = await confirm.run();
            toast.success(`Deleted. ${fmt(refunded)} returned to the client's balance.`);
            setSelected(new Set());
            setConfirm(null);
        } catch (err) {
            toast.error(err?.response?.data?.error || 'Could not delete. Try again.');
            setConfirm(null);
        } finally {
            setBusy(false);
            await load({ quiet: true });
        }
    };

    // Spreadsheet look: a line around every cell, tinted header, striped rows.
    const cell = 'border border-gray-600 px-2.5 py-2 align-middle';
    const num = `${cell} text-right tabular-nums`;
    const th = 'sticky top-0 z-[1] border border-gray-600 px-2.5 py-2 text-[12.5px] font-bold uppercase tracking-wider';
    const head = { green: 'bg-emerald-950 text-emerald-200', blue: 'bg-sky-950 text-sky-200', red: 'bg-rose-950 text-rose-200' };
    const stripe = (i) => (i % 2 ? 'bg-gray-900/40' : 'bg-gray-800');
    const showClient = clientId === 'all';
    const canSelect = selectable.length > 0;
    const canChange = !closed;

    const openEdit = (r) => {
        if (closed) return toast.error('Draw is closed. Entries cannot be changed.');
        setEditing(r);
    };
    const onEdited = (result) => {
        setEditing(null);
        const d = Number(result?.delta) || 0;
        toast.success(d > 0 ? `Entry changed. ${fmt(d)} more taken from the client.` : d < 0 ? `Entry changed. ${fmt(-d)} returned to the client.` : 'Entry changed.');
        load({ quiet: true });
    };

    const empty = (title, text) => (
        <div className="flex-1 grid place-items-center p-6 text-center text-sm text-gray-400">
            <div><strong className="block text-base text-gray-100 mb-1">{title}</strong>{text}</div>
        </div>
    );
    const skeleton = <div className="flex flex-col gap-2 p-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-6 animate-pulse rounded bg-gray-700" />)}</div>;
    const more = (limit, total, setLimit) => (total > limit ? (
        <button type="button" onClick={() => setLimit(total)} className="w-full border-t border-gray-700 py-2 text-sm font-semibold text-gray-300 hover:bg-gray-700/40">
            Show all {fmt(total)} entries
        </button>
    ) : null);

    const tones = {
        green: ['bg-emerald-900/40 border-emerald-700/70', 'text-emerald-300'],
        blue: ['bg-sky-900/40 border-sky-700/70', 'text-sky-300'],
        red: ['bg-rose-900/40 border-rose-700/70', 'text-rose-300'],
    };
    const panelHead = (tone, title, totals, note) => (
        <div className={`flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2 border-b ${tones[tone][0]}`}>
            <h3 className={`text-[15px] font-bold ${tones[tone][1]}`}>{title}</h3>
            <span className="text-[13px] text-gray-300 tabular-nums">{fmt(totals.recordCount)} entries · Total <b className="text-white">{fmt(totals.grandTotal)}</b></span>
            {note && <span className="text-[12px] text-gray-400">{note}</span>}
        </div>
    );

    return (
        <div className="flex-1 min-h-0 flex flex-col gap-2 text-white">
            {/* Filters */}
            <div className="flex flex-wrap items-end gap-3 px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg">
                <div className="flex flex-col gap-1 min-w-[180px] flex-1 sm:flex-none">
                    <label htmlFor="dsv-client" className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Client</label>
                    <select id="dsv-client" value={clientId} onChange={(e) => setClientId(e.target.value)} className="bg-gray-700 border border-gray-600 rounded px-3 py-1.5">
                        <option value="all">All clients</option>
                        {clients.map((c) => <option key={c._id} value={String(c._id)}>{c.username}{c.dealerId ? ` (${c.dealerId})` : ''}</option>)}
                    </select>
                </div>
                <div className="flex flex-col gap-1 min-w-[180px] flex-1 sm:flex-none">
                    <label htmlFor="dsv-party" className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Party purchase DBF</label>
                    <select id="dsv-party" value={partyId} onChange={(e) => setPartyId(e.target.value)} className="bg-gray-700 border border-gray-600 rounded px-3 py-1.5">
                        <option value="all">All parties</option>
                        {parties.map((p) => <option key={p._id} value={String(p._id)}>{p.username}{p.partyCode ? ` (${p.partyCode})` : ''}</option>)}
                    </select>
                </div>
                <div className="flex flex-col gap-1 min-w-[150px] flex-1 sm:flex-none">
                    <label htmlFor="dsv-type" className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Prize type</label>
                    <select id="dsv-type" value={prizeType} onChange={(e) => setPrizeType(e.target.value)} className="bg-gray-700 border border-gray-600 rounded px-3 py-1.5">
                        <option value="all">All</option>
                        {PRIZE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                    {drawId && (
                        <span className={`inline-flex items-center gap-1.5 text-[12.5px] ${failed ? 'text-amber-300' : 'text-gray-400'}`} aria-live="polite">
                            <span className={`h-2 w-2 rounded-full ${failed ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'}`} aria-hidden="true" />
                            {failed ? 'Not updating, checking again…' : updatedAt ? `Live · ${updatedAt.toLocaleTimeString('en-GB')}` : 'Live'}
                        </span>
                    )}
                    {selectedCount > 0 && (
                        <button
                            type="button"
                            onClick={askDeleteSelected}
                            disabled={closed}
                            className="inline-flex items-center gap-1.5 rounded bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                            <FaTrash aria-hidden="true" /> Delete selected ({selectedCount})
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => load()}
                        disabled={!drawId || loading}
                        className="inline-flex items-center gap-1.5 rounded border border-gray-600 bg-gray-700 px-3 py-1.5 text-sm font-semibold hover:bg-gray-600 disabled:opacity-50"
                    >
                        <FiRefreshCw className={loading ? 'animate-spin' : ''} aria-hidden="true" /> Refresh
                    </button>
                </div>
            </div>

            {!drawId ? (
                <div className="flex-1 flex flex-col bg-gray-800 border border-gray-700 rounded-lg">
                    {empty('Select a draw', 'Your clients\' entries and your overlimit emails for that draw will show here.')}
                </div>
            ) : (
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,10fr)_minmax(0,7fr)_minmax(0,8fr)] gap-2">
                    {/* Green: sale entries */}
                    <section aria-label="Sale entries" className="min-h-[240px] flex flex-col bg-gray-800 border border-emerald-700/70 rounded-lg overflow-hidden">
                        {panelHead('green', 'Sale entries', saleTotals, partyId !== 'all' ? 'Only this party\'s DBF entries' : null)}
                        {!loaded ? skeleton : shownSale.length === 0 ? empty('No entries yet',
                            saleRows.length ? 'Nothing matches these filters.' : 'Entries your clients or operators punch, and party DBF files you import, show here as they come in.') : (
                            <div className="flex-1 min-h-0 overflow-auto">
                                <table className="w-full border-collapse text-[15px]">
                                    <thead>
                                        <tr>
                                            {canSelect && (
                                                <th className={`${th} ${head.green} w-10 text-center`}>
                                                    <input
                                                        type="checkbox"
                                                        aria-label="Select all shown entries"
                                                        title="Select all"
                                                        checked={allChecked}
                                                        onChange={(e) => setSelected(e.target.checked ? new Set(selectable) : new Set())}
                                                        className="w-4 h-4 align-middle"
                                                    />
                                                </th>
                                            )}
                                            {showClient && <th className={`${th} ${head.green} text-left`}>Client</th>}
                                            <th className={`${th} ${head.green} text-left`}>Bundle</th>
                                            <th className={`${th} ${head.green} text-right`}>1st</th>
                                            <th className={`${th} ${head.green} text-right`}>2nd</th>
                                            {canChange && <th className={`${th} ${head.green} w-[92px] text-center`}>Action</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {shownSale.slice(0, saleLimit).map((r, i) => (
                                            <tr key={r.id} title={timeText(r.time)} className={`transition-colors duration-700 ${fresh.has(r.id) ? 'bg-emerald-500/25' : `${stripe(i)} hover:bg-gray-700/50`}`}>
                                                {canSelect && (
                                                    <td className={`${cell} text-center`}>
                                                        <input type="checkbox" aria-label={`Select ${r.no}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} className="w-4 h-4 align-middle" />
                                                    </td>
                                                )}
                                                {showClient && <td className={`${cell} max-w-[150px] truncate`}>{r.client}</td>}
                                                <td className={`${cell} font-semibold tabular-nums`}>{r.no}</td>
                                                <td className={num}>{fmt(r.f)}</td>
                                                <td className={num}>{fmt(r.s)}</td>
                                                {canChange && (
                                                    <td className={`${cell} py-1 text-center whitespace-nowrap`}>
                                                        <button type="button" onClick={() => openEdit(r)} title="Edit" aria-label={`Edit ${r.no} of ${r.client}`} className="mr-1.5 inline-grid h-8 w-8 place-items-center rounded-full bg-sky-200/90 text-sky-800 hover:bg-sky-200">
                                                            <FaEdit aria-hidden="true" />
                                                        </button>
                                                        <button type="button" onClick={() => askDelete([r])} title="Delete" aria-label={`Delete ${r.no} of ${r.client}`} className="inline-grid h-8 w-8 place-items-center rounded-full bg-rose-200/90 text-rose-700 hover:bg-rose-200">
                                                            <FaTrash aria-hidden="true" />
                                                        </button>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {more(saleLimit, shownSale.length, setSaleLimit)}
                            </div>
                        )}
                    </section>

                    {/* Red: overlimit sent in emails */}
                    <section aria-label="Demand entries" className="min-h-[240px] flex flex-col bg-gray-800 border border-sky-700/70 rounded-lg overflow-hidden">
                        {panelHead('blue', 'Demand (limit)', demandTotals, clientId !== 'all' ? 'For all clients' : null)}
                        {!loaded ? skeleton : demandRows.length === 0 ? empty('No demand yet',
                            demandDocs.length ? 'Nothing matches these filters.' : 'When you Create Email in Purchase Department, the within-limit part shows here.') : (
                            <div className="flex-1 min-h-0 overflow-auto">
                                <table className="w-full border-collapse text-[15px]">
                                    <thead>
                                        <tr>
                                            <th className={`${th} ${head.blue} text-left`}>Bundle</th>
                                            <th className={`${th} ${head.blue} text-right`}>1st</th>
                                            <th className={`${th} ${head.blue} text-right`}>2nd</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {demandRows.slice(0, demandLimit).map((r, i) => (
                                            <tr key={r.id} title={timeText(r.time)} className={`transition-colors duration-700 ${fresh.has(r.id) ? 'bg-sky-500/25' : `${stripe(i)} hover:bg-gray-700/50`}`}>
                                                <td className={`${cell} font-semibold tabular-nums`}>{r.no}</td>
                                                <td className={num}>{fmt(r.f)}</td>
                                                <td className={num}>{fmt(r.s)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {more(demandLimit, demandRows.length, setDemandLimit)}
                            </div>
                        )}
                    </section>

                    <section aria-label="Overlimit entries" className="min-h-[240px] flex flex-col bg-gray-800 border border-rose-700/70 rounded-lg overflow-hidden">
                        {panelHead('red', 'Overlimit (emails)', overTotals, clientId !== 'all' ? 'For all clients' : null)}
                        {!loaded ? skeleton : overRows.length === 0 ? empty('No overlimit emails yet',
                            emails.length ? 'Nothing matches these filters.' : 'When you Create Email in Purchase Department, its entries show here.') : (
                            <div className="flex-1 min-h-0 overflow-auto">
                                <table className="w-full border-collapse text-[15px]">
                                    <thead>
                                        <tr>
                                            <th className={`${th} ${head.red} text-left`}>Bundle</th>
                                            <th className={`${th} ${head.red} text-right`}>1st</th>
                                            <th className={`${th} ${head.red} text-right`}>2nd</th>
                                            <th className={`${th} ${head.red} text-left`}>Party</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {overRows.slice(0, overLimit).map((r, i) => (
                                            <tr key={r.id} title={`${r.file} · ${timeText(r.time)}`} className={`transition-colors duration-700 ${fresh.has(r.id) ? 'bg-rose-500/25' : `${stripe(i)} hover:bg-gray-700/50`}`}>
                                                <td className={`${cell} font-semibold tabular-nums`}>{r.no}</td>
                                                <td className={num}>{fmt(r.f)}</td>
                                                <td className={num}>{fmt(r.s)}</td>
                                                <td className={`${cell} py-1.5 leading-tight`}><span className="block break-words">{r.party}</span>{r.type && <span className="block text-[12px] text-gray-400">{r.type}</span>}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {more(overLimit, overRows.length, setOverLimit)}
                            </div>
                        )}
                    </section>
                </div>
            )}

            {editing && <EditEntryDialog entry={editing} onClose={() => setEditing(null)} onSaved={onEdited} />}

            {confirm && (
                <div
                    className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
                    onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setConfirm(null); }}
                    onKeyDown={(e) => { if (e.key === 'Escape' && !busy) setConfirm(null); }}
                >
                    <div role="dialog" aria-modal="true" aria-labelledby="dsv-confirm" className="flex w-full max-w-md flex-col gap-3.5 rounded-xl border border-gray-700 bg-gray-800 p-5">
                        <h3 id="dsv-confirm" className="text-lg font-bold">{confirm.title}</h3>
                        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                            {confirm.rows.map(([k, v]) => (
                                <React.Fragment key={k}>
                                    <dt className="text-gray-400">{k}</dt>
                                    <dd className="text-right font-semibold tabular-nums break-words">{v}</dd>
                                </React.Fragment>
                            ))}
                        </dl>
                        <p className="rounded-lg bg-amber-400/10 px-3 py-2 text-[12.5px] text-amber-300">
                            These entries are removed from the client's account too, and the amount goes back to the client's balance.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button type="button" disabled={busy} onClick={() => setConfirm(null)} className="rounded-lg border border-gray-600 px-4 py-2 font-semibold hover:bg-gray-700 disabled:opacity-50">Cancel</button>
                            <button type="button" autoFocus disabled={busy} onClick={runConfirm} className="inline-flex min-w-[120px] items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-70">
                                {busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />Deleting…</> : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DistributorSaleView;
