import { Check, Edit3, ExternalLink, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';

const blank = { name: '', url: '', rssFeedUrl: '', apiUrl: '', apiToken: '', logo: '', description: '', category: 'Technology', isActive: true };
const categories = ['Technology', 'Business', 'Science', 'Design', 'Entertainment', 'News', 'General'];
function date(value) { return value ? new Date(value).toLocaleString() : '—'; }

export default function AdminWebsites() {
  const [websites, setWebsites] = useState([]);
  const [filter, setFilter] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function load() { const { data } = await api.get('/websites'); setWebsites(data.websites); }
  useEffect(() => { load().catch((error) => setMessage(getErrorMessage(error))); }, []);
  function openForm(website) { setEditing(website || null); setForm(website ? { ...blank, ...website } : blank); setModal(true); setMessage(''); }
  async function save(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      if (editing) await api.put(`/websites/${editing._id}`, form);
      else await api.post('/websites', form);
      setModal(false); await load(); setMessage(editing ? 'Source updated.' : 'Source added. Its first check has started.');
    } catch (error) { setMessage(getErrorMessage(error)); }
    finally { setBusy(false); }
  }
  async function fetchNow(id) { setMessage('Checking source…'); try { const { data } = await api.post(`/websites/${id}/fetch`); setMessage(`Check complete — ${data.added} new stories collected.`); await load(); } catch (error) { setMessage(getErrorMessage(error)); await load(); } }
  async function remove(website) {
    if (!window.confirm(`Delete ${website.name} and its collected stories?`)) return;
    try { await api.delete(`/websites/${website._id}`); await load(); setMessage('Source and stories deleted.'); } catch (error) { setMessage(getErrorMessage(error)); }
  }
  async function toggle(website) {
    try { await api.patch(`/websites/${website._id}/status`, { isActive: !website.isActive }); await load(); } catch (error) { setMessage(getErrorMessage(error)); }
  }
  const shown = websites.filter((website) => `${website.name} ${website.category}`.toLowerCase().includes(filter.toLowerCase()));
  return <div className="mx-auto max-w-6xl">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow">Your publishing network</p><h1 className="admin-title">Sources</h1><p className="mt-2 text-sm text-muted">Manage websites that feed your reading list.</p></div><button onClick={() => openForm()} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white hover:bg-accent"><Plus size={17} /> Add source</button></div>
    {message && <div className="mt-5 flex items-center justify-between rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink"><span>{message}</span><button onClick={() => setMessage('')} aria-label="Dismiss"><X size={15} /></button></div>}
    <div className="mt-7 rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><div><h2 className="font-semibold text-ink">All sources <span className="ml-1 rounded-full bg-paper px-2 py-0.5 text-xs text-muted">{websites.length}</span></h2></div><div className="relative w-full sm:w-64"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Search sources..." className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm outline-none focus:border-ink/30" /></div></div>
      <div className="divide-y divide-line">{shown.map((website) => <div key={website._id} className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:items-center sm:px-5">
        <div className="flex min-w-0 items-center gap-3"><div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper text-sm font-bold text-ink">{website.logo ? <img src={website.logo} alt="" className="h-full w-full object-cover" /> : website.name[0]}</div><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{website.name}</p><a href={website.url} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1 truncate text-xs text-muted hover:text-accent">{website.url}<ExternalLink size={11} /></a></div></div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted"><span className={`rounded-full px-2.5 py-1 font-semibold ${website.fetchStatus === 'error' ? 'bg-red-50 text-red-700' : website.isActive ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{website.fetchStatus === 'error' ? 'Fetch error' : website.isActive ? 'Active' : 'Paused'}</span><span>Last check: {date(website.lastFetchedAt)}</span><span>Next check: {website.isActive ? date(website.nextFetchAt) : 'Paused'}</span>{website.fetchError && <span className="w-full truncate text-red-600" title={website.fetchError}>{website.fetchError}</span>}</div>
        <div className="flex items-center gap-1"><button onClick={() => fetchNow(website._id)} title="Fetch now" className="icon-button"><RefreshCw size={16} /></button><button onClick={() => toggle(website)} title={website.isActive ? 'Pause' : 'Enable'} className="icon-button"><Check size={16} className={website.isActive ? 'text-green-700' : 'text-muted'} /></button><button onClick={() => openForm(website)} title="Edit source" className="icon-button"><Edit3 size={16} /></button><button onClick={() => remove(website)} title="Delete source" className="icon-button text-red-500 hover:bg-red-50"><Trash2 size={16} /></button></div>
      </div>)}
      {!shown.length && <div className="p-12 text-center text-sm text-muted">{websites.length ? 'No sources match that search.' : 'No sources yet. Add a website to start collecting updates.'}</div>}
      </div>
    </div>
    {modal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onMouseDown={(event) => event.target === event.currentTarget && setModal(false)}>
      <form onSubmit={save} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between"><div><p className="section-eyebrow">{editing ? 'Edit publication' : 'New publication'}</p><h2 className="mt-1 text-2xl font-semibold text-ink">{editing ? 'Update source' : 'Add a source'}</h2></div><button type="button" onClick={() => setModal(false)} className="icon-button"><X size={18} /></button></div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="form-label sm:col-span-2">Website name<input required minLength="2" maxLength="120" className="form-input mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Example: The Daily Journal" /></label>
          <label className="form-label sm:col-span-2">Website URL<input required type="url" className="form-input mt-1.5" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://example.com" /></label>
          <label className="form-label sm:col-span-2">RSS feed URL <span className="font-normal text-muted">(optional; discover automatically)</span><input type="url" className="form-input mt-1.5" value={form.rssFeedUrl} onChange={(e) => setForm({ ...form, rssFeedUrl: e.target.value })} placeholder="https://example.com/feed.xml" /></label>
          <label className="form-label sm:col-span-2">Official JSON API URL <span className="font-normal text-muted">(optional; used if no feed is found)</span><input type="url" className="form-input mt-1.5" value={form.apiUrl} onChange={(e) => setForm({ ...form, apiUrl: e.target.value })} placeholder="https://api.example.com/articles" /></label>
          <label className="form-label sm:col-span-2">API bearer token <span className="font-normal text-muted">(optional; encrypted at rest)</span><input type="password" autoComplete="new-password" className="form-input mt-1.5" value={form.apiToken} onChange={(e) => setForm({ ...form, apiToken: e.target.value })} placeholder={editing ? 'Leave blank to keep the current token' : 'Only if this API requires authorization'} /></label>
          <label className="form-label">Logo URL<input type="url" className="form-input mt-1.5" value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} placeholder="https://example.com/logo.png" /></label>
          <label className="form-label">Category<select className="form-input mt-1.5" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <label className="form-label sm:col-span-2">Description<textarea rows="3" maxLength="1000" className="form-input mt-1.5" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What does this publication cover?" /></label>
          <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="accent-ink" /> Monitor this website</label>
        </div>
        {message && <p className="mt-4 text-sm text-red-600">{message}</p>}
        <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setModal(false)} className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-muted">Cancel</button><button disabled={busy} className="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent disabled:opacity-60">{busy ? 'Saving…' : editing ? 'Save changes' : 'Add website'}</button></div>
      </form>
    </div>}
  </div>;
}
