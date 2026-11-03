import { useState, useEffect } from 'react';
import {
  School, Plus, Loader, AlertCircle, CheckCircle, X, MapPin, Phone
} from 'lucide-react';
import api from '../../services/api';

const STATUS_LABELS = {
  new: { label: 'Nouveau', color: 'bg-slate-500/20 text-slate-400 border-slate-500/30' },
  contacted: { label: 'Contacté', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  meeting: { label: 'En négociation', color: 'bg-violet-500/20 text-violet-400 border-violet-500/30' },
  trial: { label: 'En essai', color: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' },
  signed: { label: 'Signé', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  lost: { label: 'Perdu', color: 'bg-red-500/20 text-red-400 border-red-500/30' },
};

const Schools = () => {
  const [prospects, setProspects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    school_name: '',
    city: '',
    address: '',
    contact_name: '',
    contact_phone: '',
    contact_email: '',
    expected_students: '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchProspects = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.get('/commercial/prospects');
      setProspects(res.data);
    } catch (err) {
      console.error(err);
      setLoadError('Impossible de charger les écoles. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProspects();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.school_name.trim() || saving) return;
    setSaving(true);
    try {
      await api.post('/commercial/prospects', form);
      setMessage({ type: 'success', text: 'École ajoutée.' });
      setForm({ school_name: '', city: '', address: '', contact_name: '', contact_phone: '', contact_email: '', expected_students: '' });
      setShowForm(false);
      fetchProspects();
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || "Erreur lors de l'ajout." });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelForm = () => {
    setShowForm(false);
    setForm({ school_name: '', city: '', address: '', contact_name: '', contact_phone: '', contact_email: '', expected_students: '' });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="animate-spin text-violet-400" size={32} />
        <span className="ml-3 text-slate-400 text-lg">Chargement…</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <AlertCircle size={48} className="text-red-400" />
        <p className="text-slate-400 text-lg">{loadError}</p>
        <button
          onClick={fetchProspects}
          className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk">Mes écoles</h1>
          <p className="text-slate-400 mt-1">{prospects.length} école(s) assignée(s)</p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-4 py-2.5 rounded-lg font-medium hover:from-violet-700 hover:to-cyan-700 transition-colors active:scale-95"
          >
            <Plus size={18} /> Ajouter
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

      {/* Formulaire ajout */}
      {showForm && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">Ajouter une école</h2>
            <button
              type="button"
              onClick={handleCancelForm}
              disabled={saving}
              className="p-1.5 bg-white/10 text-slate-300 rounded-full hover:bg-white/20 disabled:opacity-50"
              aria-label="Fermer"
            >
              <X size={16} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Nom de l'école *</label>
              <input
                type="text"
                value={form.school_name}
                onChange={(e) => setForm({ ...form, school_name: e.target.value })}
                required
                disabled={saving}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                placeholder="Ex: Collège Sainte-Marie"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Ville</label>
                <input
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Élèves attendus</label>
                <input
                  type="number"
                  value={form.expected_students}
                  onChange={(e) => setForm({ ...form, expected_students: e.target.value })}
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Contact</label>
              <input
                type="text"
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                disabled={saving}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                placeholder="Nom du directeur"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Téléphone</label>
                <input
                  type="text"
                  value={form.contact_phone}
                  onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                  placeholder="Ex: +225 01 02 03 04 05"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  value={form.contact_email}
                  onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                  placeholder="contact@ecole.ci"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving || !form.school_name.trim()}
              className="w-full py-3 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader size={18} className="animate-spin" />
                  Enregistrement…
                </>
              ) : (
                'Ajouter'
              )}
            </button>
          </form>
        </div>
      )}

      {/* Liste */}
      {prospects.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
          <School size={48} className="mx-auto text-slate-600 mb-4" />
          <p className="text-slate-400">Aucune école assignée.</p>
          <p className="text-slate-500 text-sm mt-2">Cliquez sur "Ajouter" pour commencer.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {prospects.map((p) => {
            const status = STATUS_LABELS[p.status] || STATUS_LABELS.new;
            return (
              <div key={p.id} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-white font-semibold truncate">{p.school_name}</h3>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${status.color}`}>
                        {status.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-400">
                      {p.city && (
                        <span className="flex items-center gap-1">
                          <MapPin size={12} /> {p.city}
                        </span>
                      )}
                      {p.contact_phone && (
                        <span className="flex items-center gap-1">
                          <Phone size={12} /> {p.contact_phone}
                        </span>
                      )}
                    </div>
                    {p.contact_name && (
                      <p className="text-xs text-slate-500 mt-1">Contact : {p.contact_name}</p>
                    )}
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

export default Schools;