import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, AdminApiError, passwordChecks } from './api';
import { useAuth } from './AdminApp';
import { Alert, Field, Panel, PasswordChecklist, PasswordInput, StrengthBar, SubmitButton, inputCls, useTitle, useToast } from './ui';

export default function Profile() {
  useTitle('Profile');
  const { admin, setAdmin } = useAuth();
  const [name, setName] = useState(admin.name);
  const [nameMsg, setNameMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [pwMsg, setPwMsg] = useState<{ k: 'success' | 'error'; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const nav = useNavigate();

  const saveName = async (e: FormEvent) => {
    e.preventDefault(); setNameMsg(null);
    try { setAdmin((await api.updateProfile(name.trim())).admin); setNameMsg(null); toast('success', 'Profile updated.'); }
    catch (er) { setNameMsg({ k: 'error', t: er instanceof AdminApiError ? er.message : 'Could not save.' }); }
  };
  const savePw = async (e: FormEvent) => {
    e.preventDefault(); setPwMsg(null);
    if (next !== again) return setPwMsg({ k: 'error', t: 'The two new passwords do not match.' });
    if (!passwordChecks(next).every((c) => c.ok)) return setPwMsg({ k: 'error', t: 'New password does not meet all the requirements.' });
    setBusy(true);
    try {
      const wasLocked = admin.mustChangePassword;
      setAdmin((await api.changePassword(cur, next)).admin);
      setCur(''); setNext(''); setAgain('');
      setPwMsg(null); toast('success', 'Password changed. Other devices were signed out.');
      if (wasLocked) nav('/admin');
    } catch (er) { setPwMsg({ k: 'error', t: er instanceof AdminApiError ? er.message : 'Could not change password.' }); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="font-cinzel text-2xl font-bold text-[#1C1917]">Profile & password</h1>
      {admin.mustChangePassword && <Alert kind="info"><b>One last step:</b> set a new password below. The other pages (Dashboard, Blog posts, Visitors) unlock right after, and you will be taken to the dashboard.</Alert>}
      <Panel title="Your details">
        <form onSubmit={saveName} className="space-y-4">
          {nameMsg && <Alert kind={nameMsg.k}>{nameMsg.t}</Alert>}
          <Field label="Display name" htmlFor="p-name"><input id="p-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required /></Field>
          <Field label="Email" hint="The sign-in email is set in the server settings."><input className={`${inputCls} bg-neutral-50`} value={admin.email} disabled /></Field>
          <button type="submit" className="btn-olive-sleek px-5 py-2.5 text-sm">Save</button>
        </form>
      </Panel>
      <Panel title="Change password">
        <form onSubmit={savePw} className="space-y-4">
          {pwMsg && <Alert kind={pwMsg.k}>{pwMsg.t}</Alert>}
          <Field label="Current password" htmlFor="p-cur"><PasswordInput id="p-cur" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required /></Field>
          <Field label="New password" htmlFor="p-new"><PasswordInput id="p-new" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required /></Field>
          <StrengthBar value={next} />
          <PasswordChecklist value={next} />
          <Field label="Confirm new password" htmlFor="p-again"><PasswordInput id="p-again" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required /></Field>
          <SubmitButton busy={busy} className="btn-brown-sleek px-5 py-2.5 text-sm">{busy ? 'Updating…' : 'Update password'}</SubmitButton>
        </form>
      </Panel>
    </div>
  );
}
