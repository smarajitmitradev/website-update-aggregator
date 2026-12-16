import { Search, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';

function date(value) { return value ? new Date(value).toLocaleDateString() : '—'; }

export default function AdminUpdates() {
  const [updates, setUpdates] = useState([]);
  const [websites, setWebsites] = useState([]);
  const [search, setSearch] = useState('');
  const [websiteId, setWebsiteId] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [message, setMessage] = useState('');
  async function load() {
    const [feed, sources] = await Promise.all([
      api.get('/updates', { params: { search, websiteId, category, from, to, page, limit: 20 } }),
      api.get('/websites'),
    ]);
    setUpdates(feed.data.updates); setPages(feed.data.pagination.pages); setWebsites(sources.data.websites);
  }
  useEffect(() => { load().catch((error) => setMessage(getErrorMessage(error))); }, [search, websiteId, category, from, to, page]);
  async function remove(update) {
    if (!window.confirm(`Delete “${update.title}”?`)) return;
    try { await api.delete(`/updates/${update._id}`); await load(); setMessage('Update deleted.'); }
    catch (error) { setMessage(getErrorMessage(error)); }
  }
  async function toggle(update) {
    try { await api.patch(`/updates/${update._id}/featured`, { isFeatured: !update.isFeatured }); await load(); }
    catch (error) { setMessage(getErrorMessage(error)); }
  }
  return <div className="mx-auto max-w-6xl">
    <div><p className="section-eyebrow">Editorial control</p><h1 className="admin-title">Collected updates</h1><p className="mt-2 text-sm text-muted">Search, feature, and remove stories from your feed.</p></div>
    {message && <div role="status" className="mt-5 rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink">{message}</div>}
    <section className="mt-7 overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
        <div className="relative flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search title or keywords..." className="w-full rounded-lg border border-line py-2.5 pl-9 pr-3 text-sm outline-none focus:border-ink/30" /></div>
        <select value={websiteId} onChange={(event) => { setWebsiteId(event.target.value); setPage(1); }} className="rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none sm:w-56"><option value="">All sources</option>{websites.map((website) => <option key={website._id} value={website._id}>{website.name}</option>)}</select>
        <select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }} className="rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-ink outline-none"><option value="">All categories</option>{['Technology', 'Business', 'Science', 'Design', 'Entertainment', 'News', 'General'].map((item) => <option key={item}>{item}</option>)}</select>
        <input aria-label="Published from" type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} className="rounded-lg border border-line bg-white px-3 py-2 text-xs" />
        <input aria-label="Published through" type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} className="rounded-lg border border-line bg-white px-3 py-2 text-xs" />
      </div>
      <div className="divide-y divide-line">
        {updates.map((update) => <div key={update._id} className="flex items-center gap-3 p-4 sm:gap-4 sm:px-5">
          <div className="hidden h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-paper sm:block">{update.image && <img src={update.image} alt="" className="h-full w-full object-cover" />}</div>
          <div className="min-w-0 flex-1"><a href={update.originalUrl} target="_blank" rel="noreferrer" className="line-clamp-1 text-sm font-semibold text-ink hover:text-accent">{update.title}</a><p className="mt-1 truncate text-xs text-muted">{update.websiteId?.name || 'Unknown source'} · {date(update.publishedAt || update.collectedAt)} · {update.category}</p></div>
          <button onClick={() => toggle(update)} title={update.isFeatured ? 'Remove featured status' : 'Feature this update'} className={`icon-button ${update.isFeatured ? 'text-amber-500' : ''}`}><Star size={16} fill={update.isFeatured ? 'currentColor' : 'none'} /></button>
          <button onClick={() => remove(update)} title="Delete update" className="icon-button text-red-500 hover:bg-red-50"><Trash2 size={16} /></button>
        </div>)}
        {!updates.length && <div className="p-12 text-center text-sm text-muted">No updates match your filters.</div>}
      </div>
      <div className="flex items-center justify-between border-t border-line px-5 py-3 text-xs text-muted"><span>Page {page} of {Math.max(pages, 1)}</span><div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-line px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-line px-3 py-1.5 disabled:opacity-40">Next</button></div></div>
    </section>
  </div>;
}
