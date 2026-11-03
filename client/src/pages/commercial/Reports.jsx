import { useState, useEffect } from 'react';
import { Loader, AlertCircle, CheckCircle, Save, RotateCcw } from 'lucide-react';
import api from '../../services/api';

const MOODS = [
  { value: 'great', label: '😄 Excellente' },
  { value: 'good', label: '🙂 Bonne' },
  { value: 'neutral', label: '😐 Neutre' },
  { value: 'difficult', label: '😕 Difficile' },
];

const emptyForm = (date) => ({
  report_date: date || new Date().toISOString().slice(0, 10),
  visits_count: '',
  prospects_contacted: '',
  meetings_done: '',
  deals_signed: '',
  km_traveled: '',
  expenses: '',
  mood: 'good',
  blockers: '',
  summary: '',
});

const Reports = () => {
  const [form, setForm] = useState(emptyForm());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Recharge le point existant quand la date change
  useEffect(() => {
    let cancelled = false;
    const loadExisting = async () => {
      setLoading(true);
      setMessage({ type: '', text: '' });
      try {
        const res = await api.get(`/commercial/daily-report/${form.report_date}`);
        if (cancelled) return;
        if (res.data) {
          setForm({
            report_date: form.report_date,
            visits_count: res.data.visits_count ?? '',
            prospects_contacted: res.data.prospects_contacted ?? '',
            meetings_done: res.data.meetings_done ?? '',
            deals_signed: res.data.deals_signed ?? '',
            km_traveled: res.data.km_traveled ?? '',
            expenses: res.data.expenses ?? '',
            mood: res.data.mood || 'good',
            blockers: res.data.blockers || '',
            summary: res.data.summary || '',
          });
          setExisting(true);
        } else {
          setExisting(false);
        }
      } catch (err) {
        if (cancelled) return;
        // 404 = pas encore de point pour ce jour, c'est normal
        if (err.response?.status === 404) {
          setExisting(false);
        } else {
          console.error(err);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadExisting();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.report_date]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleDateChange = (e) => {
    // Reset immédiat pour éviter un flash de l'ancienne date
    setForm({ ...emptyForm(e.target.value) });
    setExisting(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      await api.post('/commercial/daily-report', form);
      setMessage({
        type: 'success',
        text: existing ? 'Point du jour mis à jour.' : 'Point du jour enregistré.',
      });
      setExisting(true);
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Erreur.' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setForm(emptyForm(form.report_date));
    setExisting(false);
    setMessage({ type: '', text: '' });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk">Mon point du jour</h1>
        <p className="text-slate-400 mt-1">Résumez votre activité pour ce jour</p>
      </div>

      {existing && (
        <div className="flex items-center gap-2 p-3 rounded-xl border bg-amber-500/20 border-amber-500/30 text-amber-300 text-sm">
          <AlertCircle size={16} />
          Un point existe déjà pour cette date. Enregistrer écrasera ces données.
        </div>
      )}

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

      <form onSubmit={handleSubmit} className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Date *</label>
          <input
            type="date"
            name="report_date"
            value={form.report_date}
            onChange={handleDateChange}
            required
            disabled={saving}
            className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader className="animate-spin text-violet-400" size={24} />
            <span className="ml-3 text-slate-400">Chargement du point existant…</span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Visites</label>
                <input
                  type="number"
                  name="visits_count"
                  value={form.visits_count}
                  onChange={handleChange}
                  min="0"
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Contacts</label>
                <input
                  type="number"
                  name="prospects_contacted"
                  value={form.prospects_contacted}
                  onChange={handleChange}
                  min="0"
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Réunions</label>
                <input
                  type="number"
                  name="meetings_done"
                  value={form.meetings_done}
                  onChange={handleChange}
                  min="0"
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Signatures</label>
                <input
                  type="number"
                  name="deals_signed"
                  value={form.deals_signed}
                  onChange={handleChange}
                  min="0"
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Km parcourus</label>
                <input
                  type="number"
                  name="km_traveled"
                  value={form.km_traveled}
                  onChange={handleChange}
                  min="0"
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Dépenses (FCFA)</label>
                <input
                  type="number"
                  name="expenses"
                  value={form.expenses}
                  onChange={handleChange}
                  min="0"
                  disabled={saving}
                  className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Ressenti de la journée</label>
              <select
                name="mood"
                value={form.mood}
                onChange={handleChange}
                disabled={saving}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
              >
                {MOODS.map((m) => (
                  <option key={m.value} value={m.value} className="bg-slate-900 text-white">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Blocages rencontrés</label>
              <textarea
                name="blockers"
                value={form.blockers}
                onChange={handleChange}
                rows={2}
                disabled={saving}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none disabled:opacity-50"
                placeholder="Ce qui vous a bloqué…"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Résumé libre</label>
              <textarea
                name="summary"
                value={form.summary}
                onChange={handleChange}
                rows={4}
                disabled={saving}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none disabled:opacity-50"
                placeholder="Racontez votre journée en quelques lignes…"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleReset}
                disabled={saving}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-white/10 text-slate-300 rounded-lg font-medium hover:bg-white/20 transition-colors disabled:opacity-50"
              >
                <RotateCcw size={16} />
                Réinitialiser
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-violet-700 hover:to-cyan-700 disabled:opacity-50 active:scale-[0.98] transition-all"
              >
                {saving ? <Loader size={18} className="animate-spin" /> : <Save size={18} />}
                {saving ? 'Enregistrement…' : existing ? 'Mettre à jour' : 'Enregistrer mon point'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
};

export default Reports;