import { Check, LockKeyhole, Save, Settings2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api, { getErrorMessage } from '../services/api';

export default function AdminSettings() {
  const { admin, setProfile } = useAuth();
  const [settings, setSettings] = useState({ fetchInterval: 15, articlesPerWebsite: 20 });
  const [profile, setProfileForm] = useState({ name: '', email: '' });
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.get('/settings').then(({ data }) => setSettings(data.settings)).catch((reason) => setError(getErrorMessage(reason)));
    if (admin) setProfileForm({ name: admin.name, email: admin.email });
  }, [admin]);
  async function saveSettings(event) {
    event.preventDefault(); setBusy(true); setNotice(''); setError('');
    try { const { data } = await api.put('/settings', settings); setSettings(data.settings); setNotice('Collection settings saved.'); }
    catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusy(false); }
  }
  async function changePassword(event) {
    event.preventDefault(); setBusy(true); setNotice(''); setError('');
    try { await api.post('/auth/change-password', password); setPassword({ currentPassword: '', newPassword: '' }); setNotice('Password changed successfully.'); }
    catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusy(false); }
  }
  async function saveProfile(event) {
    event.preventDefault(); setBusy(true); setNotice(''); setError('');
    try { const { data } = await api.put('/auth/profile', profile); setProfile(data.admin); setNotice('Administrator profile updated.'); }
    catch (reason) { setError(getErrorMessage(reason)); }
    finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-4xl">
    <div><p className="section-eyebrow">Personalize your workflow</p><h1 className="admin-title">Settings</h1><p className="mt-2 text-sm text-muted">Configure collection frequency and account security.</p></div>
    {(notice || error) && <div role="status" className={`mt-5 rounded-xl border px-4 py-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-800'}`}>{error || notice}</div>}
    <form onSubmit={saveSettings} className="mt-7 rounded-2xl border border-line bg-white p-5 sm:p-7">
      <div className="flex items-center gap-3 border-b border-line pb-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eaf0eb] text-[#45634d]"><Settings2 size={19} /></span><div><h2 className="font-semibold text-ink">Collection preferences</h2><p className="mt-1 text-xs text-muted">The scheduler checks active sources automatically.</p></div></div>
      <div className="grid gap-5 pt-5 sm:grid-cols-2">
        <label className="form-label">Check interval (minutes)<input required type="number" min="5" max="1440" value={settings.fetchInterval} onChange={(event) => setSettings({ ...settings, fetchInterval: Number(event.target.value) })} className="form-input mt-1.5" /><span className="mt-1 block text-xs font-normal text-muted">Minimum 5 minutes. Applies to each active source.</span></label>
        <label className="form-label">Maximum stories per source<input required type="number" min="1" max="100" value={settings.articlesPerWebsite} onChange={(event) => setSettings({ ...settings, articlesPerWebsite: Number(event.target.value) })} className="form-input mt-1.5" /><span className="mt-1 block text-xs font-normal text-muted">New stories are saved; duplicates are skipped.</span></label>
      </div>
      <div className="mt-6 flex justify-end"><button disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent disabled:opacity-60"><Save size={15} /> Save preferences</button></div>
    </form>
    <form onSubmit={saveProfile} className="mt-5 rounded-2xl border border-line bg-white p-5 sm:p-7">
      <div className="flex items-center gap-3 border-b border-line pb-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e9edf4] text-[#546a8a]"><Settings2 size={19} /></span><div><h2 className="font-semibold text-ink">Administrator profile</h2><p className="mt-1 text-xs text-muted">Update the name and email used for your account.</p></div></div>
      <div className="grid gap-5 pt-5 sm:grid-cols-2">
        <label className="form-label">Display name<input required minLength="2" maxLength="100" value={profile.name} onChange={(event) => setProfileForm({ ...profile, name: event.target.value })} className="form-input mt-1.5" /></label>
        <label className="form-label">Email address<input required type="email" value={profile.email} onChange={(event) => setProfileForm({ ...profile, email: event.target.value })} className="form-input mt-1.5" /></label>
      </div>
      <div className="mt-6 flex justify-end"><button disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"><Save size={15} /> Save profile</button></div>
    </form>
    <form onSubmit={changePassword} className="mt-5 rounded-2xl border border-line bg-white p-5 sm:p-7">
      <div className="flex items-center gap-3 border-b border-line pb-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f6e8df] text-accent"><LockKeyhole size={19} /></span><div><h2 className="font-semibold text-ink">Change password</h2><p className="mt-1 text-xs text-muted">Choose a unique password with at least 12 characters.</p></div></div>
      <div className="grid gap-5 pt-5 sm:grid-cols-2">
        <label className="form-label">Current password<input required type="password" autoComplete="current-password" value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} className="form-input mt-1.5" /></label>
        <label className="form-label">New password<input required minLength="12" type="password" autoComplete="new-password" value={password.newPassword} onChange={(event) => setPassword({ ...password, newPassword: event.target.value })} className="form-input mt-1.5" /></label>
      </div>
      <div className="mt-6 flex justify-end"><button disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"><Check size={15} /> Change password</button></div>
    </form>
  </div>;
}
