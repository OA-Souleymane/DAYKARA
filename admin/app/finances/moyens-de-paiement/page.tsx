'use client';
import { useEffect, useState } from 'react';
import { CreditCard, Lock, RefreshCw, Save } from 'lucide-react';
import { getAccess } from '../../../services/security.service';
import { getPaySiraConfig, savePaySiraConfig, type PaySiraConfig } from '../../../services/payment-methods.service';
export default function PaymentMethodsPage() {
  const [config, setConfig] = useState<PaySiraConfig | null>(null);
  const [manage, setManage] = useState(false);
  const [key, setKey] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmLive, setConfirmLive] = useState(false);
  async function load() {
    setLoading(true); setError(''); setSuccess(''); setConfig(null); setManage(false); setKey(''); setConfirmLive(false);
    try {
      const access = await getAccess();
      if (!access.superAdmin && !access.permissions.includes('payment_methods.read')) throw new Error('Accès non autorisé.');
      const data = await getPaySiraConfig();
      setConfig(data); setEnabled(data.enabled); setManage(access.superAdmin || access.permissions.includes('payment_methods.manage'));
    } catch(e) { setError(e instanceof Error ? e.message : 'Chargement impossible.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const valid = /^ps_(test|live)_[A-Za-z0-9_-]+$/.test(key.trim()) && key.trim().length <= 512;
  const live = key.trim().startsWith('ps_live_');
  async function save() {
    if (!manage || !valid || saving || (live && enabled && !confirmLive)) return;
    setSaving(true); setError(''); setSuccess('');
    try { const data = await savePaySiraConfig(key.trim(), enabled); setConfig(data); setEnabled(data.enabled); setSuccess('Configuration enregistrée. La connexion PaySira reste à vérifier.'); }
    catch(e) { setError(e instanceof Error ? e.message : 'Enregistrement impossible.'); }
    finally { setKey(''); setConfirmLive(false); setSaving(false); }
  }
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-bold text-[#082354]">Moyens de paiement</h1><p className="text-sm text-slate-500">Configuration des recharges électroniques.</p></div><button type="button" disabled={loading || saving} onClick={() => void load()} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm"><RefreshCw size={16}/> Actualiser</button></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {success && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{success}</p>}
    {loading ? <p className="text-sm text-slate-500">Chargement...</p> : config && <section className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-orange-50 p-3 text-[#FF7800]"><CreditCard size={24}/></div><div className="flex-1"><h2 className="font-bold text-[#082354]">PaySira</h2><p className="text-xs text-slate-500">Orange Money et Moov Money</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs">{config.enabled ? 'Activé' : 'Désactivé'}</span></div>
      <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2"><div>Clé : <strong>{config.configured ? 'Enregistrée' : 'Non configurée'}</strong></div><div>Environnement : <strong>{config.mode === 'live' ? 'Production' : config.mode === 'test' ? 'Test' : 'Non défini'}</strong></div></div>
      <form autoComplete="off" onSubmit={e => {e.preventDefault(); void save();}} className="space-y-4">
        <label className="block text-sm font-semibold text-slate-700">Clé API marchand<input type="password" autoComplete="new-password" spellCheck={false} maxLength={512} value={key} disabled={!manage || saving} onChange={e => {setKey(e.target.value);setConfirmLive(false);}} placeholder="ps_test_..." className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal"/></label>
        <p className="flex items-start gap-2 text-xs text-slate-500"><Lock size={16}/> La clé enregistrée n'est jamais affichée. Le backend exige de la ressaisir pour toute modification, même une désactivation.</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} disabled={!manage || saving} onChange={e=>{setEnabled(e.target.checked);setConfirmLive(false);}}/> Activer les recharges PaySira</label>
        {live && enabled && <label className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><input type="checkbox" checked={confirmLive} onChange={e=>setConfirmLive(e.target.checked)}/> Je confirme l'activation des paiements réels.</label>}
        <button type="submit" disabled={!manage || !valid || saving || (live && enabled && !confirmLive)} className="flex items-center gap-2 rounded-xl bg-[#FF7800] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"><Save size={16}/>{saving ? 'Enregistrement...' : 'Enregistrer'}</button>
      </form>
      <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-800">Les paiements de test ne créditent pas le portefeuille réel. Le test de connexion automatique n'est pas encore disponible dans le backend.</p>
    </section>}
  </div>;
}
