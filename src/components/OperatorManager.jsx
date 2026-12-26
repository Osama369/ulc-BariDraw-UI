import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { FaEdit, FaEye, FaEyeSlash, FaToggleOff, FaToggleOn, FaTrash } from 'react-icons/fa';

// Distributor > Manage Users > Operators. An operator logs in with its Login ID
// and punches entries into this distributor's clients' accounts.

const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });
const errorOf = (err, fallback) => err?.response?.data?.error || err?.response?.data?.message || fallback;

const OperatorForm = ({ initial, onClose, onSaved }) => {
  const editing = !!initial?._id;
  const [form, setForm] = useState({ username: initial?.username || '', dealerId: initial?.dealerId || '', password: '', phone: initial?.phone?.startsWith('operator-') ? '' : initial?.phone || '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: k === 'dealerId' ? e.target.value.replace(/[^A-Za-z0-9]/g, '') : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.username.trim()) return setError('Enter a name.');
    if (!/^[A-Za-z0-9]{4,10}$/.test(form.dealerId)) return setError('Login ID must be 4 to 10 letters or digits.');
    if ((!editing || form.password) && form.password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    try {
      if (editing) {
        const body = { username: form.username.trim(), dealerId: form.dealerId };
        if (form.password) body.password = form.password;
        if (form.phone.trim()) body.phone = form.phone.trim();
        await axios.patch(`/api/v1/users/distributor-update/${initial._id}`, body, { headers: auth() });
        toast.success('Operator updated');
      } else {
        await axios.post('/api/v1/users/distributor-create-user', { accountType: 'operator', ...form, username: form.username.trim(), phone: form.phone.trim() }, { headers: auth() });
        toast.success('Operator created');
      }
      onSaved();
    } catch (err) {
      setError(errorOf(err, err?.response ? 'Could not save.' : 'No internet. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  const box = 'h-11 w-full rounded-lg border border-gray-600 bg-gray-800 px-3 text-[16px] text-white placeholder-gray-500';
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="op-form-title" className="w-full max-w-md rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-100" onKeyDown={(e) => { if (e.key === 'Escape' && !busy) onClose(); }}>
        <h2 id="op-form-title" className="text-xl font-semibold">{editing ? 'Edit operator' : 'Add operator'}</h2>
        <p className="mt-1 text-[14px] text-gray-400">The operator logs in with this Login ID and password, chooses one of your clients, and punches entries into that client's account.</p>

        <label htmlFor="op-name" className="mt-4 mb-1 block text-sm text-gray-300">Name</label>
        <input id="op-name" autoFocus value={form.username} onChange={set('username')} className={box} placeholder="e.g. Ali" />

        <label htmlFor="op-login" className="mt-3 mb-1 block text-sm text-gray-300">Login ID <span className="text-gray-500">(typed in the Dealer ID box)</span></label>
        <input id="op-login" value={form.dealerId} onChange={set('dealerId')} maxLength={10} autoCapitalize="none" className={box} placeholder="4-10 letters or digits" />

        <label htmlFor="op-pass" className="mt-3 mb-1 block text-sm text-gray-300">{editing ? 'New password' : 'Password'}</label>
        <div className="relative">
          <input id="op-pass" type={show ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={set('password')} className={`${box} pr-11`} placeholder={editing ? 'Leave empty to keep the password' : 'At least 8 characters'} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-gray-400">
            {show ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
          </button>
        </div>

        <label htmlFor="op-phone" className="mt-3 mb-1 block text-sm text-gray-300">Phone <span className="text-gray-500">(optional)</span></label>
        <input id="op-phone" type="tel" value={form.phone} onChange={set('phone')} className={box} />

        {error && <p role="alert" className="mt-3 rounded-lg bg-red-950 px-3 py-2 text-[14px] text-red-200">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border border-gray-600 px-4 py-2 font-semibold hover:bg-gray-800 disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={busy} className="min-w-[120px] rounded-lg bg-purple-700 px-4 py-2 font-semibold text-white hover:bg-purple-600 disabled:opacity-60">
            {busy ? 'Saving…' : editing ? 'Save' : 'Add operator'}
          </button>
        </div>
      </form>
    </div>
  );
};

const OperatorManager = ({ addSignal = 0 }) => {
  const [operators, setOperators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null | {} (new) | operator (edit)

  const load = useCallback(async () => {
    try {
      const res = await axios.get('/api/v1/users/distributor-operators', { headers: auth() });
      setOperators(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(errorOf(err, 'Could not load operators'));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (addSignal) setForm({}); }, [addSignal]);

  const toggle = async (op) => {
    try {
      await axios.put(`/api/v1/users/${op._id}/active`, { isActive: !op.isActive }, { headers: auth() });
      toast.success(op.isActive ? `${op.username} turned off. It cannot log in or punch entries now.` : `${op.username} turned on`);
      load();
    } catch (err) {
      toast.error(errorOf(err, 'Could not change status'));
    }
  };
  const remove = async (op) => {
    if (!window.confirm(`Delete operator ${op.username}? Entries it already punched stay in the clients' accounts.`)) return;
    try {
      await axios.delete(`/api/v1/users/${op._id}`, { headers: auth() });
      toast.success('Operator deleted');
      load();
    } catch (err) {
      toast.error(errorOf(err, 'Could not delete'));
    }
  };

  const th = 'px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider';
  return (
    <section className="mt-8" aria-labelledby="operators-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 id="operators-title" className="text-xl font-bold">Operators</h2>
          <p className="text-sm text-gray-400">They punch entries into your clients' accounts, so clients do not have to log in.</p>
        </div>
        <button type="button" onClick={() => setForm({})} className="shrink-0 rounded bg-purple-700 px-4 py-2 font-semibold text-white hover:bg-purple-600">Add Operator</button>
      </div>

      {loading ? (
        <div className="h-16 animate-pulse rounded-lg bg-gray-800" />
      ) : operators.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-600 p-4 text-gray-400">No operators yet.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full overflow-hidden rounded-lg border border-gray-200 bg-white shadow-md">
            <thead className="bg-gray-50">
              <tr><th className={th}>Name</th><th className={th}>Login ID</th><th className={th}>Phone</th><th className={th}>Status</th><th className={th}>Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {operators.map((op) => (
                <tr key={op._id} className="hover:bg-gray-50">
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">{op.username}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">{op.dealerId}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">{op.phone?.startsWith('operator-') ? '—' : op.phone}</td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${op.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{op.isActive ? 'Active' : 'Off'}</span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm font-medium">
                    <div className="flex space-x-2">
                      <button type="button" onClick={() => toggle(op)} className={`${op.isActive ? 'text-green-600' : 'text-red-600'} hover:opacity-70`} title={op.isActive ? 'Turn off' : 'Turn on'} aria-label={op.isActive ? `Turn off ${op.username}` : `Turn on ${op.username}`}>
                        {op.isActive ? <FaToggleOn size={18} /> : <FaToggleOff size={18} />}
                      </button>
                      <button type="button" onClick={() => setForm(op)} className="text-blue-600 hover:text-blue-800" title="Edit operator" aria-label={`Edit ${op.username}`}><FaEdit size={16} /></button>
                      <button type="button" onClick={() => remove(op)} className="text-red-600 hover:text-red-800" title="Delete operator" aria-label={`Delete ${op.username}`}><FaTrash size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && <OperatorForm initial={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
    </section>
  );
};

export default OperatorManager;
