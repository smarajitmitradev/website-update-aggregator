import { Activity, ArrowLeft, ExternalLink, FileText, Globe2, LayoutDashboard, LogOut, Settings2 } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const items = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/websites', label: 'Websites', icon: Globe2 },
  { to: '/admin/updates', label: 'Updates', icon: FileText },
  { to: '/admin/settings', label: 'Settings', icon: Settings2 },
];

export default function AdminLayout() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  function signOut() { logout(); navigate('/admin/login'); }
  return <div className="min-h-screen bg-[#f4f6f4] lg:flex">
    <aside className="flex w-full shrink-0 flex-col border-b border-line bg-white p-4 lg:fixed lg:inset-y-0 lg:w-64 lg:border-b-0 lg:border-r lg:p-6">
      <div className="flex items-center justify-between lg:block">
        <a href="/" className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-white"><Activity size={19} /></span><span className="font-semibold text-ink">current<span className="text-accent">.</span><small className="block text-[10px] font-medium uppercase tracking-[.18em] text-muted">Publisher desk</small></span></a>
        <div className="flex items-center gap-3 lg:hidden">
          <a href="/" className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"><ArrowLeft size={14} /> Site</a>
          <button onClick={signOut} className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"><LogOut size={14} /> Sign out</button>
        </div>
      </div>
      <p className="mb-3 mt-10 hidden px-3 text-[10px] font-bold uppercase tracking-[.2em] text-muted lg:block">Workspace</p>
      <nav className="mt-6 flex gap-1 overflow-x-auto lg:mt-0 lg:flex-col">
        {items.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-[#f0f3f0] text-ink' : 'text-muted hover:bg-paper hover:text-ink'}`}><Icon size={17} />{label}</NavLink>)}
      </nav>
      <div className="mt-auto hidden border-t border-line pt-5 lg:block">
        <div className="mb-4 flex items-center gap-3 px-2">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e5eee8] text-sm font-semibold text-ink">{admin?.name?.[0] || 'A'}</span>
          <span className="min-w-0"><span className="block truncate text-sm font-semibold text-ink">{admin?.name || 'Administrator'}</span><span className="block truncate text-xs text-muted">{admin?.email}</span></span>
        </div>
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted hover:bg-paper hover:text-ink"><LogOut size={16} />Sign out</button>
        <a href="/" className="mt-1 flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted hover:bg-paper hover:text-ink"><ExternalLink size={16} />View public site</a>
      </div>
    </aside>
    <main className="min-w-0 flex-1 p-5 sm:p-8 lg:ml-64 lg:p-10"><Outlet /></main>
  </div>;
}
