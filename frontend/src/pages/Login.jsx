import { ArrowLeft, LockKeyhole, Sparkles } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';

export default function Login() {
  const { admin, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (admin) return <Navigate to="/admin" replace />;
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try { await login(email, password); navigate('/admin'); }
    catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusy(false); }
  }
  return <main className="grid min-h-screen bg-paper lg:grid-cols-2">
    <section className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute -right-32 top-20 h-[500px] w-[500px] rounded-full border border-white/10" /><div className="absolute -right-14 top-36 h-[360px] w-[360px] rounded-full border border-white/10" />
      <Link to="/" className="relative flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-ink"><Sparkles size={19} /></span><span className="text-xl font-semibold">current.</span></Link>
      <div className="relative max-w-lg"><p className="section-eyebrow text-[#f3a285]">Publisher desk</p><h1 className="mt-4 font-display text-5xl font-bold leading-tight">Your sources.<br />Your point of view.</h1><p className="mt-5 leading-7 text-white/60">Manage publications, keep your feed fresh, and bring the most interesting stories together.</p></div>
      <p className="relative text-xs text-white/40">A calmer way to follow the web.</p>
    </section>
    <section className="flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-12 inline-flex items-center gap-2 text-sm text-muted hover:text-ink"><ArrowLeft size={16} /> Back to Current</Link>
        <div className="mb-8 grid h-12 w-12 place-items-center rounded-2xl bg-[#f6e8df] text-accent"><LockKeyhole size={21} /></div>
        <p className="section-eyebrow">Admin access</p><h2 className="mt-2 font-display text-3xl font-bold text-ink">Welcome back</h2><p className="mt-2 text-sm text-muted">Sign in to manage your sources and updates.</p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <label className="block text-sm font-medium text-ink">Email address<input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="form-input mt-2" placeholder="you@company.com" /></label>
          <label className="block text-sm font-medium text-ink">Password<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="form-input mt-2" placeholder="Your password" /></label>
          {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          <button disabled={busy} className="w-full rounded-xl bg-ink py-3.5 text-sm font-semibold text-white transition hover:bg-accent disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in to dashboard'}</button>
        </form>
        <p className="mt-6 text-center text-xs leading-5 text-muted">Administrator accounts are provisioned securely by the server operator.</p>
      </div>
    </section>
  </main>;
}
