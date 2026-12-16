import { ArrowUpRight, FileText, Globe2, Radio, RefreshCw, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../services/api';

const metrics = [
  { key: 'websites', label: 'Total sources', icon: Globe2, color: 'bg-[#eaf0eb] text-[#45634d]' },
  { key: 'updates', label: 'Collected stories', icon: FileText, color: 'bg-[#f6eae4] text-[#a75c3f]' },
  { key: 'today', label: 'Collected today', icon: Radio, color: 'bg-[#e9edf4] text-[#546a8a]' },
  { key: 'errors', label: 'Sources with errors', icon: TriangleAlert, color: 'bg-[#f8eceb] text-[#ae5146]' },
];
function date(value) { return value ? new Date(value).toLocaleString() : 'Not collected yet'; }

export default function AdminOverview() {
  const [stats, setStats] = useState({});
  const [recent, setRecent] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([api.get('/dashboard/stats'), api.get('/dashboard/recent-updates')])
      .then(([statsResponse, recentResponse]) => { setStats(statsResponse.data.stats); setRecent(recentResponse.data.updates); })
      .catch((reason) => setError(getErrorMessage(reason))).finally(() => setLoading(false));
  }, []);
  return <div className="mx-auto max-w-6xl">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow">Your publication network</p><h1 className="admin-title">Good to see you.</h1><p className="mt-2 text-sm text-muted">Here’s how your collection is doing today.</p></div><Link to="/admin/websites" className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white hover:bg-accent"><Globe2 size={16} /> Manage sources</Link></div>
    {error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ key, label, icon: Icon, color }) => <div key={key} className="rounded-2xl border border-line bg-white p-5"><div className="flex items-center justify-between"><span className={`grid h-10 w-10 place-items-center rounded-xl ${color}`}><Icon size={18} /></span><span className="text-[10px] font-bold uppercase tracking-wider text-muted">All time</span></div><p className="mt-5 text-3xl font-semibold tracking-tight text-ink">{loading ? '—' : (stats[key] ?? 0).toLocaleString()}</p><p className="mt-1 text-sm text-muted">{label}</p></div>)}</div>
    <div className="mt-8 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
      <section className="rounded-2xl border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line px-5 py-4"><div><h2 className="font-semibold text-ink">Recently collected</h2><p className="mt-1 text-xs text-muted">Fresh stories across your sources</p></div><Link to="/admin/updates" className="text-xs font-semibold text-muted hover:text-ink">View all <ArrowUpRight size={13} className="inline" /></Link></div>
        <div className="divide-y divide-line">{recent.map((item) => <a key={item._id} href={item.originalUrl} target="_blank" rel="noreferrer" className="flex gap-3 px-5 py-4 hover:bg-paper/70"><div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper">{item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <FileText size={17} className="text-muted" />}</div><div className="min-w-0 flex-1"><p className="line-clamp-1 text-sm font-semibold text-ink">{item.title}</p><p className="mt-1 truncate text-xs text-muted">{item.websiteId?.name || 'Source'} · {date(item.collectedAt)}</p></div><ArrowUpRight size={15} className="shrink-0 text-muted" /></a>)}
        {!recent.length && <div className="px-5 py-12 text-center text-sm text-muted">Your new stories will appear here once a source is added.</div>}</div>
      </section>
      <section className="rounded-2xl bg-ink p-6 text-white"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10"><RefreshCw size={19} /></span><h2 className="mt-6 font-display text-2xl font-bold">Keep your feed fresh</h2><p className="mt-2 text-sm leading-6 text-white/60">Active sources are checked automatically on your schedule. You can also trigger a fetch anytime.</p><div className="my-6 h-px bg-white/10" /><div className="flex justify-between text-sm"><span className="text-white/60">Active sources</span><b>{stats.active ?? '—'}</b></div><Link to="/admin/settings" className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-[#f3a285] hover:text-white">Configure collection <ArrowUpRight size={15} /></Link></section>
    </div>
  </div>;
}
