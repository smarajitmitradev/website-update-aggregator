import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Header from '../components/Header';
import UpdateCard from '../components/UpdateCard';
import { CardSkeleton, EmptyState } from '../components/Loading';
import api from '../services/api';

export default function WebsitePage() {
  const { slug } = useParams();
  const [website, setWebsite] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    api.get(`/websites/slug/${encodeURIComponent(slug)}`)
      .then(async (sourceResponse) => {
        const found = sourceResponse.data.website;
        if (!live) return;
        setWebsite(found);
        const updateResponse = await api.get('/updates', { params: { websiteId: found._id, limit: 12, page, search, sort } });
        if (!live) return;
        setUpdates(updateResponse.data.updates);
        setPages(updateResponse.data.pagination.pages);
      }).catch((reason) => { if (live) setError(reason.message || 'Could not load this source.'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [slug, page, search, sort]);
  return <div className="min-h-screen bg-paper">
    <Header compact />
    <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink"><ArrowLeft size={16} /> All updates</Link>
      {website && <section className="mt-7 rounded-[26px] border border-line bg-white p-6 sm:flex sm:items-center sm:gap-6 sm:p-9">
        <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#edf0ec] text-2xl font-bold text-ink">{website.logo ? <img src={website.logo} alt="" className="h-full w-full object-cover" /> : website.name[0]}</div>
        <div className="mt-5 min-w-0 flex-1 sm:mt-0"><p className="section-eyebrow">{website.category} publisher</p><h1 className="font-display text-3xl font-bold text-ink sm:text-4xl">{website.name}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{website.description || `The latest updates collected from ${website.name}.`}</p></div>
        <a href={website.url} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper sm:mt-0">Visit website <ArrowUpRight size={15} /></a>
      </section>}
      <div className="mb-5 mt-10 flex flex-wrap items-end justify-between gap-4"><div><p className="section-eyebrow">From this publication</p><h2 className="section-title">Latest stories</h2></div><div className="flex gap-2"><label className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search stories" className="w-48 rounded-xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-ink/30" /></label><select aria-label="Sort stories" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }} className="rounded-xl border border-line bg-white px-3 py-2 text-sm"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div></div>
      {error ? <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> :
        loading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <CardSkeleton key={index} />)}</div> :
          updates.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{updates.map((item) => <UpdateCard key={item._id} update={item} />)}</div> :
            <EmptyState title="No collected updates yet" message="This source has not published any stories in the feed yet." />}
      {!loading && pages > 1 && <div className="mt-7 flex items-center justify-center gap-3"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-full border border-line bg-white p-2 disabled:opacity-40"><ChevronLeft size={17} /></button><span className="text-sm text-muted">Page {page} of {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-full border border-line bg-white p-2 disabled:opacity-40"><ChevronRight size={17} /></button></div>}
    </main>
  </div>;
}
