import { ArrowDown, ArrowUpRight, ChevronLeft, ChevronRight, Newspaper, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import UpdateCard from '../components/UpdateCard';
import { CardSkeleton, EmptyState } from '../components/Loading';
import api, { getErrorMessage } from '../services/api';

const categoryList = ['All topics', 'Technology', 'Business', 'Science', 'Design', 'Entertainment', 'News'];

export default function Home() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [meta, setMeta] = useState({ websites: [], categories: [] });
  const [updates, setUpdates] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const category = params.get('category') || '';
  const source = params.get('websiteId') || '';

  useEffect(() => { api.get('/meta').then(({ data }) => setMeta(data)).catch((reason) => setError(getErrorMessage(reason))); }, []);
  useEffect(() => { setSearch(params.get('search') || ''); }, [params]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    const filter = { page: Number(params.get('page')) || 1, limit: 12, search: params.get('search') || '', category, websiteId: source, from: params.get('from') || '', to: params.get('to') || '' };
    Promise.all([
      api.get('/updates', { params: filter }),
      api.get('/updates', { params: { featured: 'true', limit: 2 } }),
    ]).then(([all, picks]) => {
      if (!active) return;
      setUpdates(all.data.updates);
      setPagination(all.data.pagination);
      setFeatured(picks.data.updates);
      setError('');
    }).catch((reason) => { if (active) setError(getErrorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [params, category, source]);

  function updateParam(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setParams(next);
  }

  return <div className="min-h-screen bg-paper">
    <Header search={search} onSearch={setSearch} />
    <main className="mx-auto max-w-7xl px-5 pb-20 sm:px-8">
      <section className="relative mt-8 overflow-hidden rounded-[28px] bg-[#18211f] px-7 py-10 text-white sm:mt-10 sm:px-12 sm:py-14">
        <div className="absolute -right-10 -top-32 h-96 w-96 rounded-full border border-white/10" /><div className="absolute -right-2 -top-24 h-80 w-80 rounded-full border border-white/10" />
        <div className="relative max-w-2xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/75"><span className="h-1.5 w-1.5 rounded-full bg-[#f3a285]" /> A clearer view of what’s new</div>
          <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-tight sm:text-6xl">The web moves fast.<br /><span className="text-[#f3a285]">Stay in the know.</span></h1>
          <p className="mt-5 max-w-lg text-sm leading-6 text-white/65 sm:text-base">Thoughtful updates from the publications you follow, gathered in one calm, curated place.</p>
          <a href="#latest" className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:bg-[#f3a285]">Explore latest stories <ArrowDown size={16} /></a>
        </div>
        <div className="relative mt-10 flex flex-wrap gap-6 border-t border-white/10 pt-5 text-xs text-white/60 sm:absolute sm:bottom-9 sm:right-10 sm:mt-0 sm:border-0 sm:pt-0">
          <span><b className="mr-1 text-lg text-white">{meta.websites.length}</b> trusted sources</span><span><b className="mr-1 text-lg text-white">{pagination.total || 0}</b> collected stories</span>
        </div>
      </section>

      {featured.length > 0 && !category && !source && !params.get('search') && <section className="mt-12">
        <div className="mb-5 flex items-end justify-between"><div><p className="section-eyebrow">Editor’s selection</p><h2 className="section-title">Worth your attention</h2></div><span className="hidden text-sm text-muted sm:block">A few stories to start with</span></div>
        <div className="grid gap-5 md:grid-cols-2">{featured.map((item) => <UpdateCard key={item._id} update={item} featured />)}</div>
      </section>}

      <section id="latest" className="mt-12">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div><p className="section-eyebrow">Your daily reading list</p><h2 className="section-title">Latest updates</h2></div>
          <div className="flex items-center gap-2 text-sm text-muted"><SlidersHorizontal size={15} /><span>Refine your feed</span></div>
        </div>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
          {categoryList.map((item) => <button key={item} onClick={() => updateParam('category', item === 'All topics' ? '' : item)} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${((!category && item === 'All topics') || category === item) ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted hover:border-ink/30 hover:text-ink'}`}>{item}</button>)}
        </div>
        <div id="sources" className="mt-3 flex items-center gap-3 overflow-x-auto border-y border-line py-3">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-[.14em] text-muted">Sources</span>
          <button onClick={() => updateParam('websiteId', '')} className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium ${!source ? 'bg-[#e9ede9] text-ink' : 'text-muted hover:bg-white'}`}>All sources</button>
          {meta.websites.map((website) => <button key={website._id} onClick={() => updateParam('websiteId', website._id)} className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium ${source === website._id ? 'bg-[#e9ede9] text-ink' : 'text-muted hover:bg-white'}`}>{website.logo && <img src={website.logo} alt="" className="h-4 w-4 rounded-full object-cover" />}{website.name}</button>)}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="mr-1 font-semibold">Published</span>
          <input aria-label="Published from" type="date" value={params.get('from') || ''} onChange={(event) => updateParam('from', event.target.value)} className="rounded-lg border border-line bg-white px-2.5 py-2 text-xs text-ink outline-none focus:border-ink/30" />
          <span>to</span>
          <input aria-label="Published through" type="date" value={params.get('to') || ''} onChange={(event) => updateParam('to', event.target.value)} className="rounded-lg border border-line bg-white px-2.5 py-2 text-xs text-ink outline-none focus:border-ink/30" />
          {(params.get('from') || params.get('to')) && <button onClick={() => { const next = new URLSearchParams(params); next.delete('from'); next.delete('to'); next.delete('page'); setParams(next); }} className="ml-1 font-semibold text-accent">Clear dates</button>}
        </div>
        {error && <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {loading ? <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <CardSkeleton key={index} />)}</div> :
          updates.length ? <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{updates.map((item) => <UpdateCard key={item._id} update={item} />)}</div> :
            <div className="mt-6"><EmptyState title={error ? 'We could not load stories' : 'No stories found'} message={error ? 'Check that the API is running, then try again.' : 'Try a different source or search term.'} /></div>}
        {pagination.pages > 1 && <div className="mt-8 flex items-center justify-center gap-3">
          <button disabled={pagination.page <= 1} onClick={() => updateParam('page', String(pagination.page - 1))} className="rounded-full border border-line bg-white p-2 disabled:opacity-40"><ChevronLeft size={17} /></button>
          <span className="text-sm text-muted">Page {pagination.page} of {pagination.pages}</span>
          <button disabled={pagination.page >= pagination.pages} onClick={() => updateParam('page', String(pagination.page + 1))} className="rounded-full border border-line bg-white p-2 disabled:opacity-40"><ChevronRight size={17} /></button>
        </div>}
      </section>
      <section className="mt-16 rounded-2xl border border-line bg-white p-6 sm:flex sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-start gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#f6e8df] text-accent"><Newspaper size={20} /></span><div><h3 className="font-semibold text-ink">A better way to keep up</h3><p className="mt-1 max-w-lg text-sm leading-6 text-muted">Follow the publications that matter to you. Every source is managed independently, so the feed stays useful and focused.</p></div></div>
        <a href="#sources" className="mt-5 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-ink hover:text-accent sm:mt-0">Browse sources <ArrowUpRight size={15} /></a>
      </section>
    </main>
    <footer className="border-t border-line py-6 text-center text-xs text-muted">© {new Date().getFullYear()} Current. A calmer way to follow the web.</footer>
  </div>;
}
