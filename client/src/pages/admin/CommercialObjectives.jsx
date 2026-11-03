import { useState, useEffect } from 'react';
import {
  Target, Plus, Edit, Trash2, Loader, AlertCircle, CheckCircle,
  X, TrendingUp, Trophy
} from 'lucide-react';
import api from '../../services/api';

const CommercialObjectives = () => {
  const [objectives, setObjectives] = useState([]);
  const [commercials, setCommercials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    commercial_id: '',
    period_start: '',
    period_end: '',
    target_visits: '',
    target_signings: '',
    target_schools: '',
    target_revenue: '',
  });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchAll = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [objRes, comRes] = await Promise.all([
        api.get('/admin/commercial/objectives'),
        api.get('/admin/commercial/commercials'),
      ]);
      setObjectives(objRes.data);
      setCommercials(comRes.data);
    } catch (err) {
      console.error(err);
      setLoadError('Impossible de charger les objectifs. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({
      commercial_id: '', period_start: '', period_end: '',
      target_visits: '', target_signings: '', target_schools: '', target_revenue: '',
    });
    setShowForm(true);
  };

  const openEdit = (obj) => {
    setEditing(obj);
    setForm({
      commercial_id: obj.commercial_id,
      period_start: obj.period_start?.slice(0, 10) || '',
      period_end: obj.period_end?.slice(0, 10) || '',
      target_visits: obj.target_visits || '',
      target_signings: obj.target_signings || '',
      target_schools: obj.target_schools || '',
      target_revenue: obj.target_revenue || '',
    });
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditing(null);
    setForm({
      commercial_id: '', period_start: '', period_end: '',
      target_visits: '', target_signings: '', target_schools: '', target_revenue: '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      if (editing) {
        await api.put(`/admin/commercial/objectives/${editing.id}`, form);
        setMessage({ type: 'success', text: 'Objectif mis à jour.' });
      } else {
        await api.post('/admin/commercial/objectives', form);
        setMessage({ type: 'success', text: 'Objectif créé.' });
      }
      setShowForm(false);
      setEditing(null);
      fetchAll();
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Erreur.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cet objectif ?')) return;
    setDeletingId(id);
    try {
      await api.delete(`/admin/commercial/objectives/${id}`);
      setMessage({ type: 'success', text: 'Objectif supprimé.' });
      fetchAll();
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Erreur lors de la suppression.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader className="animate-spin text-violet-400" size={32} />
      <span className="ml-3 text-slate-400 text-lg">Chargement…</span>
    </div>
  );

  if (loadError) return (
    <div className="flex flex-col items-center justify-center py-12 gap-4">
      <AlertCircle size={48} className="text-red-400" />
      <p className="text-slate-400 text-lg">{loadError}</p>
      <button
        onClick={fetchAll}
        className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
      >
        Réessayer
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk flex items-center gap-2">
            <Target className="text-violet-400" size={28} />
            Objectifs commerciaux
          </h1>
          <p className="text-slate-400 mt-1">Fixez et suivez les objectifs de vos commerciaux</p>
        </div>
        {!showForm && (
          <button
            onClick={openCreate}
            className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-4 py-2.5 rounded-lg font-medium hover:from-violet-700 hover:to-cyan-700 transition-colors active:scale-95"
          >
            <Plus size={18} /> Nouvel objectif
          </button>
        )}
      </div>

      {message.text && (
        <div className={`flex items-center gap-2 p-4 rounded-xl border ${
          message.type === 'success'
            ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
            : 'bg-red-500/20 border-red-500/30 text-red-300'
        }`}>
          {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      {showForm && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">
              {editing ? "Modifier l'objectif" : 'Nouvel objectif'}
            </h2>
            <button
              onClick={handleCancel}
              disabled={saving}
              className="p-1.5 bg-white/10 text-slate-300 rounded-full hover:bg-white/20 disabled:opacity-50"
              aria-label="Fermer"
            >
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3">
            {!editing && (
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Commercial *</label>
                <select
                  value={form.commercial_id}
                  onChange={(e) => setForm({ ...form, commercial_id: e.target.value })}
                  required
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                >
                  <option value="" className="bg-slate-900">Sélectionner…</option>
                  {commercials.map((c) => (
                    <option key={c.id} value={c.id} className="bg-slate-900 text-white">{c.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Début *</label>
                <input
                  type="date"
                  value={form.period_start}
                  onChange={(e) => setForm({ ...form, period_start: e.target.value })}
                  required
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Fin *</label>
                <input
                  type="date"
                  value={form.period_end}
                  onChange={(e) => setForm({ ...form, period_end: e.target.value })}
                  required
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Visites</label>
                <input
                  type="number" min="0"
                  value={form.target_visits}
                  onChange={(e) => setForm({ ...form, target_visits: e.target.value })}
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Signatures</label>
                <input
                  type="number" min="0"
                  value={form.target_signings}
                  onChange={(e) => setForm({ ...form, target_signings: e.target.value })}
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Écoles</label>
                <input
                  type="number" min="0"
                  value={form.target_schools}
                  onChange={(e) => setForm({ ...form, target_schools: e.target.value })}
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">CA (FCFA)</label>
                <input
                  type="number" min="0"
                  value={form.target_revenue}
                  onChange={(e) => setForm({ ...form, target_revenue: e.target.value })}
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-lg font-semibold active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {saving ? (
                <><Loader size={18} className="animate-spin" /> {editing ? 'Mise à jour…' : 'Création…'}</>
              ) : (
                editing ? 'Mettre à jour' : 'Créer'
              )}
            </button>
          </form>
        </div>
      )}

      {objectives.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
          <Target size={48} className="mx-auto text-slate-600 mb-4" />
          <p className="text-slate-400">Aucun objectif défini.</p>
          <p className="text-slate-500 text-sm mt-2">Cliquez sur "Nouvel objectif" pour commencer.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {objectives.map((o) => {
            const visitsPct = o.target_visits > 0 ? Math.min(100, Math.round((o.visits_done / o.target_visits) * 100)) : 0;
            const signingsPct = o.target_signings > 0 ? Math.min(100, Math.round((o.signings_done / o.target_signings) * 100)) : 0;
            return (
              <div key={o.id} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="min-w-0">
                    <p className="text-white font-semibold truncate">{o.commercial_name}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(o.period_start).toLocaleDateString('fr-FR')} → {new Date(o.period_end).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      onClick={() => openEdit(o)}
                      disabled={deletingId === o.id}
                      className="p-1.5 text-slate-400 hover:text-violet-400 disabled:opacity-50"
                      aria-label="Modifier"
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(o.id)}
                      disabled={deletingId === o.id}
                      className="p-1.5 text-slate-400 hover:text-red-400 disabled:opacity-50"
                      aria-label="Supprimer"
                    >
                      {deletingId === o.id ? (
                        <Loader size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400 flex items-center gap-1"><TrendingUp size={12} /> Visites</span>
                      <span className="text-slate-300">{o.visits_done} / {o.target_visits}</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-violet-500 to-cyan-500 rounded-full transition-[width] duration-500" style={{ width: `${visitsPct}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400 flex items-center gap-1"><Trophy size={12} /> Signatures</span>
                      <span className="text-slate-300">{o.signings_done} / {o.target_signings}</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full transition-[width] duration-500" style={{ width: `${signingsPct}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CommercialObjectives;