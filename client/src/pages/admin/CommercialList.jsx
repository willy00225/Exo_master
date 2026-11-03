import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, Plus, Loader, AlertCircle, Search, Mail, Phone,
  MapPin, Percent, Calendar, CheckCircle, Clock, TrendingUp,
  KeyRound, Copy, Eye, X
} from 'lucide-react';
import api from '../../services/api';

const CommercialList = () => {
  const [commercials, setCommercials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [search, setSearch] = useState('');
  const [resetting, setResetting] = useState(null);
  const [resetResult, setResetResult] = useState(null); // { name, email, tempPassword }
  const [message, setMessage] = useState({ type: '', text: '' });
  const [copied, setCopied] = useState(false);

  const fetchCommercials = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.get('/admin/commercial/commercials');
      setCommercials(res.data);
    } catch (err) {
      console.error(err);
      setLoadError('Impossible de charger la liste des commerciaux. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommercials();
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return commercials;
    const q = search.toLowerCase();
    return commercials.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.zone?.toLowerCase().includes(q)
    );
  }, [commercials, search]);

  const handleResetPassword = async (commercial) => {
    if (resetting) return;
    if (!window.confirm(`Réinitialiser le mot de passe de ${commercial.name} ?\nUn email sera envoyé avec un nouveau mot de passe.`)) {
      return;
    }
    setResetting(commercial.id);
    setMessage({ type: '', text: '' });
    try {
      const res = await api.put(`/admin/commercial/${commercial.id}/reset-password`);
      setResetResult({
        name: commercial.name,
        email: commercial.email,
        tempPassword: res.data.tempPassword,
      });
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Erreur lors de la réinitialisation.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setResetting(null);
    }
  };

  const handleCopy = async () => {
    if (!resetResult) return;
    try {
      await navigator.clipboard.writeText(
        `Email: ${resetResult.email}\nMot de passe: ${resetResult.tempPassword}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error(err);
    }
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
          onClick={fetchCommercials}
          className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk flex items-center gap-2">
            <Users className="text-violet-400" size={28} />
            Mes commerciaux
          </h1>
          <p className="text-slate-400 mt-1">
            {commercials.length} commercial(aux) dans l'équipe
          </p>
        </div>
        <Link
          to="/admin/commercial/add"
          className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-4 py-2.5 rounded-lg font-medium hover:from-violet-700 hover:to-cyan-700 transition-colors active:scale-95 self-start"
        >
          <Plus size={18} />
          Ajouter un commercial
        </Link>
      </div>

      {/* Recherche */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par nom, email ou zone…"
          className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
      </div>

      {/* Message d'erreur action */}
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

      {/* Message de reset réussi */}
      {resetResult && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-emerald-300 font-medium">
              🔑 Nouveau mot de passe pour <strong>{resetResult.name}</strong>
            </p>
            <button
              onClick={() => setResetResult(null)}
              className="p-1 text-slate-400 hover:text-white"
              aria-label="Fermer"
            >
              <X size={16} />
            </button>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-slate-400">Email</p>
            <p className="text-white font-mono text-sm">{resetResult.email}</p>
            <p className="text-xs text-slate-400 mt-2">Mot de passe temporaire</p>
            <p className="text-white font-mono text-lg font-bold tracking-wider">
              {resetResult.tempPassword}
            </p>
          </div>
          <button
            onClick={handleCopy}
            className="w-full flex items-center justify-center gap-2 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-slate-200 text-sm transition-colors active:scale-95"
          >
            {copied ? (
              <><CheckCircle size={14} className="text-emerald-400" /> Copié !</>
            ) : (
              <><Copy size={14} /> Copier les identifiants</>
            )}
          </button>
          <p className="text-xs text-slate-500 text-center">
            📧 Un email a également été envoyé à {resetResult.email}
          </p>
        </div>
      )}

      {/* Liste */}
      {filtered.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
          <Users size={48} className="mx-auto text-slate-600 mb-4" />
          <p className="text-slate-400">
            {search.trim() ? 'Aucun commercial ne correspond à cette recherche.' : 'Aucun commercial pour le moment.'}
          </p>
          {!search.trim() && (
            <Link
              to="/admin/commercial/add"
              className="inline-flex items-center gap-1 mt-3 text-violet-400 hover:text-violet-300 hover:underline text-sm"
            >
              <Plus size={14} /> Créer le premier commercial
            </Link>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4 hover:border-violet-500/30 transition-colors"
            >
              {/* En-tête */}
              <div className="flex items-start gap-3 mb-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-white font-bold text-lg shrink-0">
                  {c.name?.charAt(0) || 'C'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold truncate">{c.name}</p>
                  {c.zone && (
                    <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                      <MapPin size={10} /> {c.zone}
                    </p>
                  )}
                </div>
              </div>

              {/* Infos */}
              <div className="space-y-1.5 text-xs mb-3">
                <p className="text-slate-400 flex items-center gap-1.5 truncate">
                  <Mail size={12} className="shrink-0" /> {c.email}
                </p>
                {c.phone && (
                  <p className="text-slate-400 flex items-center gap-1.5">
                    <Phone size={12} /> {c.phone}
                  </p>
                )}
                {c.commission_rate > 0 && (
                  <p className="text-slate-400 flex items-center gap-1.5">
                    <Percent size={12} /> Commission : {c.commission_rate}%
                  </p>
                )}
                {c.hired_at && (
                  <p className="text-slate-400 flex items-center gap-1.5">
                    <Calendar size={12} /> Depuis le{' '}
                    {new Date(c.hired_at).toLocaleDateString('fr-FR')}
                  </p>
                )}
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-2 py-2 border-t border-b border-white/10 mb-3">
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 text-cyan-400 mb-0.5">
                    <CheckCircle size={12} />
                    <span className="text-sm font-bold text-white">{c.visits_today}</span>
                  </div>
                  <p className="text-[10px] text-slate-500">Aujourd'hui</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 text-amber-400 mb-0.5">
                    <Clock size={12} />
                    <span className="text-sm font-bold text-white">{c.visits_pending}</span>
                  </div>
                  <p className="text-[10px] text-slate-500">En attente</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 text-emerald-400 mb-0.5">
                    <TrendingUp size={12} />
                    <span className="text-sm font-bold text-white">{c.schools_signed}</span>
                  </div>
                  <p className="text-[10px] text-slate-500">Signées</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Link
                  to={`/admin/commercial/visits?commercial_id=${c.id}`}
                  className="flex-1 flex items-center justify-center gap-1 py-2 bg-white/10 hover:bg-white/20 text-slate-200 rounded-lg text-xs font-medium transition-colors"
                >
                  <Eye size={14} /> Voir visites
                </Link>
                <button
                  onClick={() => handleResetPassword(c)}
                  disabled={resetting === c.id}
                  className="flex-1 flex items-center justify-center gap-1 py-2 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {resetting === c.id ? (
                    <Loader size={14} className="animate-spin" />
                  ) : (
                    <KeyRound size={14} />
                  )}
                  Reset mot de passe
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CommercialList;