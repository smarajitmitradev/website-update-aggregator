import { ArrowUpRight, Search, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export default function Header({ search = '', onSearch, compact = false }) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-5 px-5 py-4 sm:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-white"><Sparkles size={18} /></span>
          <span className="text-xl font-semibold tracking-tight">current<span className="text-accent">.</span></span>
        </Link>
        {!compact && (
          <>
            <div className="relative mx-auto hidden w-full max-w-xl md:block">
              <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={search}
                onChange={(event) => onSearch?.(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && navigate(`/?search=${encodeURIComponent(search)}`)}
                placeholder="Search stories, topics, publishers..."
                className="w-full rounded-full border border-line bg-white py-3 pl-11 pr-4 text-sm outline-none transition focus:border-ink/30 focus:ring-4 focus:ring-ink/5"
              />
            </div>
            <nav className="ml-auto flex items-center gap-5 text-sm font-medium text-muted">
              <Link to="/" className="hover:text-ink">Explore</Link>
              <a href="#sources" className="hidden hover:text-ink sm:block">Sources</a>
              <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2.5 text-white transition hover:bg-accent">
                Admin <ArrowUpRight size={14} />
              </Link>
            </nav>
          </>
        )}
      </div>
      {!compact && (
        <div className="px-5 pb-3 md:hidden">
          <div className="relative">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input value={search} onChange={(event) => onSearch?.(event.target.value)} placeholder="Search stories..." className="w-full rounded-full border border-line bg-white py-2.5 pl-11 pr-4 text-sm outline-none" />
          </div>
        </div>
      )}
    </header>
  );
}
