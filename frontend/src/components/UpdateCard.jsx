import { ArrowUpRight, Clock3 } from 'lucide-react';
import { Link } from 'react-router-dom';

function formatDate(value) {
  if (!value) return 'Recently';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

export default function UpdateCard({ update, featured = false }) {
  const website = update.websiteId || {};
  return (
    <article className={`group overflow-hidden rounded-2xl border border-line bg-white transition duration-300 hover:-translate-y-1 hover:shadow-card ${featured ? 'md:grid md:grid-cols-[1.2fr_1fr]' : ''}`}>
      <a href={update.originalUrl} target="_blank" rel="noreferrer" className={`relative block overflow-hidden bg-[#e7e9e4] ${featured ? 'min-h-64 md:min-h-full' : 'aspect-[1.65]'}`}>
        {update.image ? (
          <img src={update.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
        ) : <div className="image-placeholder h-full w-full" />}
        {update.category && <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink backdrop-blur">{update.category}</span>}
      </a>
      <div className="flex flex-col p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2 text-xs text-muted">
          {website.logo ? <img src={website.logo} alt="" className="h-5 w-5 rounded-full object-cover" /> : <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-[9px] font-bold text-white">{website.name?.[0] || '•'}</span>}
          {website.slug ? <Link to={`/website/${website.slug}`} className="font-semibold text-ink hover:text-accent">{website.name}</Link> : <span className="font-semibold text-ink">{website.name || 'Source'}</span>}
          <span className="text-line">/</span><Clock3 size={13} /><time>{formatDate(update.publishedAt || update.collectedAt)}</time>
        </div>
        <h3 className={`font-display font-bold leading-tight tracking-[-.025em] text-ink ${featured ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>
          <a href={update.originalUrl} target="_blank" rel="noreferrer" className="hover:text-accent">{update.title}</a>
        </h3>
        {update.description && <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted">{update.description}</p>}
        <a href={update.originalUrl} target="_blank" rel="noreferrer" className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-semibold text-ink transition group-hover:text-accent">
          Read the story <ArrowUpRight size={15} />
        </a>
      </div>
    </article>
  );
}
