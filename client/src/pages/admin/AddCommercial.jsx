import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  UserPlus, ArrowLeft, Loader, AlertCircle, CheckCircle,
  Copy, Check, Mail, Phone, MapPin, Percent
} from 'lucide-react';
import api from '../../services/api';

const AddCommercial = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    zone: '',
    commission_rate: '',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [created, setCreated] = useState(null); // { user, tempPassword }
  const [copied, setCopied] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage({ type: '', text: '' });
    try {
      const payload = {
        ...form,
        commission_rate: form.commission_rate ? parseFloat(form.commission_rate) : 0,
      };
      const res = await api.post('/admin/commercial/create', payload);
      setCreated(res.data);
      setMessage({
        type: 'success',
        text: 'Compte créé. Les identifiants ont été envoyés par email.',
      });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || 'Erreur lors de la création.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(
        `Email: ${created.user.email}\nMot de passe: ${created.tempPassword}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error(err);
    }
  };

  const handleReset = () => {
    setCreated(null);
    setForm({ name: '', email: '', phone: '', zone: '', commission_rate: '' });
    setMessage({ type: '', text: '' });
    setCopied(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* En-tête */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/admin/commercial')}
          className="p-2 rounded-lg bg-white/5 border border-white/10 text-slate-400 hover:text-white transition-colors active:scale-95"
          aria-label="Retour"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white font-space-grotesk flex items-center gap-2">
            <UserPlus size={24} className="text-violet-400" />
            Ajouter un commercial
          </h1>
          <p className="text-slate-400 text-sm">
            Créez un compte et transmettez les identifiants à votre collaborateur.
          </p>
        </div>
      </div>

      {/* Message — masqué quand les identifiants sont affichés (redondance évitée) */}
      {message.text && !created && (
        <div className={`flex items-center gap-2 p-4 rounded-xl border ${
          message.type === 'success'
            ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
            : 'bg-red-500/20 border-red-500/30 text-red-300'
        }`}>
          {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      {/* Affichage des identifiants générés */}
      {created ? (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-white font-bold text-lg">
              {created.user.name?.charAt(0) || 'C'}
            </div>
            <div>
              <p className="text-white font-semibold">{created.user.name}</p>
              <p className="text-slate-400 text-sm">{created.user.email}</p>
            </div>
          </div>

          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4">
            <p className="text-sm text-emerald-300 font-medium mb-3">
              ⚠️ Notez ces identifiants — ils ne seront plus affichés
            </p>
            <div className="space-y-2">
              <div>
                <p className="text-xs text-slate-400">Email</p>
                <p className="text-white font-mono text-sm">{created.user.email}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Mot de passe temporaire</p>
                <p className="text-white font-mono text-lg font-bold tracking-wider">
                  {created.tempPassword}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="mt-3 w-full flex items-center justify-center gap-2 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-slate-200 text-sm transition-colors active:scale-95"
            >
              {copied ? (
                <><Check size={16} className="text-emerald-400" /> Copié !</>
              ) : (
                <><Copy size={16} /> Copier les identifiants</>
              )}
            </button>
          </div>

          <p className="text-xs text-slate-500 text-center">
            📧 Un email avec ces identifiants a été envoyé à <strong className="text-slate-300">{created.user.email}</strong>
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="flex-1 py-2.5 bg-white/10 hover:bg-white/20 text-slate-200 rounded-lg font-medium transition-colors active:scale-95"
            >
              Ajouter un autre
            </button>
            <Link
              to="/admin/commercial"
              className="flex-1 py-2.5 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-lg font-medium text-center hover:from-violet-700 hover:to-cyan-700 transition-colors active:scale-95"
            >
              Retour au dashboard
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Nom complet *
            </label>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              autoFocus
              autoComplete="name"
              placeholder="Ex: Jean Kouassi"
              disabled={loading}
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center gap-1">
              <Mail size={14} /> Email *
            </label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              required
              autoComplete="email"
              placeholder="jean.kouassi@exomaster.com"
              disabled={loading}
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
            />
            <p className="text-xs text-slate-500 mt-1">
              Le mot de passe temporaire sera envoyé à cette adresse.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center gap-1">
                <Phone size={14} /> Téléphone
              </label>
              <input
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="+225 07 00 00 00 00"
                disabled={loading}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center gap-1">
                <MapPin size={14} /> Zone
              </label>
              <input
                type="text"
                name="zone"
                value={form.zone}
                onChange={handleChange}
                placeholder="Ex: Abidjan Nord"
                disabled={loading}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1 flex items-center gap-1">
              <Percent size={14} /> Taux de commission (%)
            </label>
            <input
              type="number"
              name="commission_rate"
              value={form.commission_rate}
              onChange={handleChange}
              min="0"
              max="100"
              step="0.5"
              placeholder="Ex: 5"
              disabled={loading}
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 disabled:opacity-50"
            />
            <p className="text-xs text-slate-500 mt-1">
              Pourcentage appliqué sur la valeur des contrats signés.
            </p>
          </div>

          <div className="bg-violet-500/10 border border-violet-500/30 rounded-lg p-3 text-xs text-violet-300">
            💡 Un mot de passe temporaire sera généré automatiquement. Le commercial
            pourra le changer après sa première connexion.
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-lg font-semibold hover:from-violet-700 hover:to-cyan-700 transition-colors disabled:opacity-50 active:scale-[0.98]"
          >
            {loading ? (
              <><Loader size={18} className="animate-spin" /> Création…</>
            ) : (
              <><UserPlus size={18} /> Créer le compte</>
            )}
          </button>
        </form>
      )}
    </div>
  );
};

export default AddCommercial;