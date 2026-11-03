import { useState, useEffect, useCallback } from 'react';
import {
  Wallet, Loader, AlertCircle, CheckCircle, Zap, Download,
  Check, X, Banknote, Filter
} from 'lucide-react';
import api from '../../services/api';

const STATUS_LABELS = {
  pending: { label: 'En attente', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  approved: { label: 'Approuvée', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  paid: { label: 'Payée', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  cancelled: { label: 'Annulée', color: 'bg-red-500/20 text-red-400 border-red-500/30' },
};

const CommercialCommissions = () => {
  const [data, setData] = useState({ commissions: [], totals: { pending: 0, approved: 0, paid: 0 } });
  const [commercials, setCommercials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [actioningId, setActioningId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [filters, setFilters] = useState({ status: '', commercial_id: '' });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.commercial_id) params.append('commercial_id', filters.commercial_id);
      const [cRes, comRes] = await Promise.all([
        api.get(`/admin/commercial/commissions?${params.toString()}`),
        api.get('/admin/commercial/commercials'),
      ]);
      setData(cRes.data);
      setCommercials(comRes.data);
    } catch (err) {
      console.error(err);
      setLoadError('Impossible de charger les commissions. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleAutoGenerate = async () => {
    if (generating) return;
    if (!window.confirm('Générer les commissions pour toutes les visites signées sans commission ?')) return;
    setGenerating(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await api.post('/admin/commercial/commissions/auto-generate');
      setMessage({ type: 'success', text: res.data.message });
      fetchAll();
      setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Erreur lors de la génération.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setGenerating(false);
    }
  };

  const handleAction = async (id, action) => {
    if (actioningId) return;
    const label = { approve: 'approuver', pay: 'payer', cancel: 'annuler' }[action];
    if (!window.confirm(`Voulez-vous ${label} cette commission ?`)) return;
    setActioningId(id);
    setMessage({ type: '', text: '' });
    try {
      await api.put(`/admin/commercial/commissions/${id}/${action}`);
      const messages = {
        approve: 'Commission approuvée.',
        pay: 'Commission marquée comme payée.',
        cancel: 'Commission annulée.',
      };
      setMessage({ type: 'success', text: messages[action] || 'Action effectuée.' });
      fetchAll();
      setTimeout(() => setMessage({ type: '', text: '' }), 2500);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: `Erreur lors de l'action "${label}".` });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setActioningId(null);
    }
  };

  const handleExport = () => {
    const url = `${api.defaults.baseURL}/admin/commercial/export/commissions.csv`;
    const token = localStorage.getItem('token');
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `commissions-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
      })
      .catch((err) => {
        console.error(err);
        setMessage({ type: 'error', text: "Erreur lors de l'export." });
        setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      });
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
          onClick={fetchAll}
          className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk flex items-center gap-2">
            <Wallet className="text-violet-400" size={28} />
            Commissions
          </h1>
          <p className="text-slate-400 mt-1">Gérez et payez les commissions de vos commerciaux</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-1 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-slate-300 hover:bg-white/10 text-sm active:scale-95 transition-all"
          >
            <Download size={16} /> Exporter CSV
          </button>
          <button
            onClick={handleAutoGenerate}
            disabled={generating}
            className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-4 py-2 rounded-lg font-medium hover:from-violet-700 hover:to-cyan-700 transition-colors active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {generating ? <Loader size={16} className="animate-spin" /> : <Zap size={16} />}
            Générer automatiquement
          </button>
        </div>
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

      {/* Totaux */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <p className="text-xs text-slate-400 mb-1">En attente</p>
          <p className="text-xl font-bold text-amber-400">{parseInt(data.totals.pending).toLocaleString('fr-FR')} FCFA</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <p className="text-xs text-slate-400 mb-1">Approuvées</p>
          <p className="text-xl font-bold text-emerald-400">{parseInt(data.totals.approved).toLocaleString('fr-FR')} FCFA</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <p className="text-xs text-slate-400 mb-1">Payées</p>
          <p className="text-xl font-bold text-emerald-400">{parseInt(data.totals.paid).toLocaleString('fr-FR')} FCFA</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
        <div className="flex items-center gap-2 text-sm text-slate-300 mb-2">
          <Filter size={14} /> Filtres
        </div>
        <div className="grid grid-cols-2 gap-3">
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          >
            <option value="" className="bg-slate-900">Tous les statuts</option>
            <option value="pending" className="bg-slate-900">En attente</option>
            <option value="approved" className="bg-slate-900">Approuvées</option>
            <option value="paid" className="bg-slate-900">Payées</option>
            <option value="cancelled" className="bg-slate-900">Annulées</option>
          </select>
          <select
            value={filters.commercial_id}
            onChange={(e) => setFilters({ ...filters, commercial_id: e.target.value })}
            className="px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          >
            <option value="" className="bg-slate-900">Tous les commerciaux</option>
            {commercials.map((c) => (
              <option key={c.id} value={c.id} className="bg-slate-900 text-white">{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Liste */}
      {data.commissions.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
          <Wallet size={48} className="mx-auto text-slate-600 mb-4" />
          <p className="text-slate-400">Aucune commission.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.commissions.map((c) => {
            const status = STATUS_LABELS[c.status] || STATUS_LABELS.pending;
            const isActioning = actioningId === c.id;
            return (
              <div key={c.id} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-white font-semibold truncate">{c.commercial_name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${status.color}`}>{status.label}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {c.prospect_name ? `🏫 ${c.prospect_name} · ` : ''}
                      {new Date(c.created_at).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right">
                      <p className="text-lg font-bold text-white">{parseInt(c.amount).toLocaleString('fr-FR')} FCFA</p>
                      {c.rate_applied && <p className="text-xs text-slate-500">Taux : {c.rate_applied}%</p>}
                    </div>
                    <div className="flex gap-1">
                      {c.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleAction(c.id, 'approve')}
                            disabled={isActioning}
                            className="p-2 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            aria-label="Approuver"
                          >
                            {isActioning ? <Loader size={14} className="animate-spin" /> : <Check size={14} />}
                          </button>
                          <button
                            onClick={() => handleAction(c.id, 'cancel')}
                            disabled={isActioning}
                            className="p-2 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            aria-label="Annuler"
                          >
                            <X size={14} />
                          </button>
                        </>
                      )}
                      {c.status === 'approved' && (
                        <button
                          onClick={() => handleAction(c.id, 'pay')}
                          disabled={isActioning}
                          className="p-2 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                          aria-label="Payer"
                        >
                          {isActioning ? <Loader size={14} className="animate-spin" /> : <Banknote size={14} />}
                        </button>
                      )}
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

export default CommercialCommissions;