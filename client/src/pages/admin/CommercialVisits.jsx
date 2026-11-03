import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Loader, AlertCircle, CheckCircle, XCircle, Eye, MapPin,
  Calendar, Filter, ChevronLeft, ChevronRight, Camera
} from 'lucide-react';
import api from '../../services/api';

const STATUS_OPTIONS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'pending', label: 'En attente' },
  { value: 'approved', label: 'Validées' },
  { value: 'rejected', label: 'Rejetées' },
];

const CommercialVisits = () => {
  const [visits, setVisits] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [validatingId, setValidatingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [filters, setFilters] = useState({
    status: 'pending',
    commercial_id: '',
    from: '',
    to: '',
  });

  const [commercials, setCommercials] = useState([]);

  const fetchCommercials = async () => {
    try {
      const res = await api.get('/admin/commercial/commercials');
      setCommercials(res.data);
    } catch (err) {
      console.error(err);
      // Silencieux : ne pas bloquer l'UI si la liste des commerciaux échoue
    }
  };

  const fetchVisits = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      params.append('page', page);
      params.append('limit', 20);
      if (filters.status) params.append('status', filters.status);
      if (filters.commercial_id) params.append('commercial_id', filters.commercial_id);
      if (filters.from) params.append('from', filters.from);
      if (filters.to) params.append('to', filters.to);

      const res = await api.get(`/admin/commercial/visits?${params.toString()}`);
      setVisits(res.data.visits);
      setTotal(res.data.total);
      setTotalPages(res.data.totalPages);
    } catch (err) {
      console.error(err);
      setLoadError('Impossible de charger les visites. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    fetchCommercials();
  }, []);

  useEffect(() => {
    fetchVisits();
  }, [fetchVisits]);

  const handleValidate = async (id) => {
    if (validatingId || rejectingId) return;
    setValidatingId(id);
    try {
      await api.put(`/admin/commercial/visits/${id}/validate`);
      setMessage({ type: 'success', text: 'Visite validée.' });
      fetchVisits();
      setTimeout(() => setMessage({ type: '', text: '' }), 2500);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Erreur lors de la validation.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setValidatingId(null);
    }
  };

  const handleReject = async (id) => {
    if (validatingId || rejectingId) return;
    const reason = window.prompt('Raison du rejet (optionnel) :');
    if (reason === null) return; // cancelled
    setRejectingId(id);
    try {
      await api.put(`/admin/commercial/visits/${id}/reject`, { reason });
      setMessage({ type: 'success', text: 'Visite rejetée.' });
      fetchVisits();
      setTimeout(() => setMessage({ type: '', text: '' }), 2500);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Erreur lors du rejet.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setRejectingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk">
          Visites terrain
        </h1>
        <p className="text-slate-400 mt-1">{total} visite(s) au total</p>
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

      {/* Filtres */}
      <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm text-slate-300 mb-2">
          <Filter size={14} /> Filtres
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            value={filters.status}
            onChange={(e) => { setFilters({ ...filters, status: e.target.value }); setPage(1); }}
            className="px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="bg-slate-900 text-white">
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={filters.commercial_id}
            onChange={(e) => { setFilters({ ...filters, commercial_id: e.target.value }); setPage(1); }}
            className="px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          >
            <option value="" className="bg-slate-900">Tous les commerciaux</option>
            {commercials.map((c) => (
              <option key={c.id} value={c.id} className="bg-slate-900 text-white">{c.name}</option>
            ))}
          </select>

          <input
            type="date"
            value={filters.from}
            onChange={(e) => { setFilters({ ...filters, from: e.target.value }); setPage(1); }}
            placeholder="Du"
            className="px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />

          <input
            type="date"
            value={filters.to}
            onChange={(e) => { setFilters({ ...filters, to: e.target.value }); setPage(1); }}
            placeholder="Au"
            className="px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
      </div>

      {/* Liste */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader className="animate-spin text-violet-400" size={32} />
          <span className="ml-3 text-slate-400 text-lg">Chargement…</span>
        </div>
      ) : loadError ? (
        <div className="flex flex-col items-center justify-center py-12 gap-4">
          <AlertCircle size={48} className="text-red-400" />
          <p className="text-slate-400 text-lg">{loadError}</p>
          <button
            onClick={fetchVisits}
            className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
          >
            Réessayer
          </button>
        </div>
      ) : visits.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
          <AlertCircle size={48} className="mx-auto text-slate-600 mb-4" />
          <p className="text-slate-400">Aucune visite ne correspond à ces filtres.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visits.map((v) => (
            <div key={v.id} className="bg-white/5 border border-white/10 rounded-2xl p-4">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-white font-semibold truncate">
                      {v.prospect_name || 'École inconnue'}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      v.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                      v.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                      'bg-amber-500/20 text-amber-400'
                    }`}>
                      {v.status === 'approved' ? 'Validée' :
                       v.status === 'rejected' ? 'Rejetée' : 'En attente'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400 mt-1">
                    Par <span className="text-white">{v.commercial_name}</span>
                  </p>
                  <div className="flex flex-wrap gap-x-3 text-xs text-slate-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Calendar size={12} />
                      {new Date(v.visit_date).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {v.prospect_city && (
                      <span className="flex items-center gap-1">
                        <MapPin size={12} />{v.prospect_city}
                      </span>
                    )}
                    {v.photo_url && (
                      <span className="flex items-center gap-1 text-emerald-400">
                        <Camera size={12} /> Photo
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 self-end">
                  {v.status === 'pending' && (
                    <>
                      <button
                        onClick={() => handleValidate(v.id)}
                        disabled={validatingId === v.id || rejectingId === v.id}
                        className="flex items-center gap-1 px-3 py-2 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {validatingId === v.id ? (
                          <><Loader size={14} className="animate-spin" /> Validation…</>
                        ) : (
                          <><CheckCircle size={14} /> Valider</>
                        )}
                      </button>
                      <button
                        onClick={() => handleReject(v.id)}
                        disabled={validatingId === v.id || rejectingId === v.id}
                        className="flex items-center gap-1 px-3 py-2 bg-red-500/20 text-red-300 hover:bg-red-500/30 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {rejectingId === v.id ? (
                          <><Loader size={14} className="animate-spin" /> Rejet…</>
                        ) : (
                          <><XCircle size={14} /> Rejeter</>
                        )}
                      </button>
                    </>
                  )}
                  <Link
                    to={`/admin/commercial/visits/${v.id}`}
                    className="flex items-center gap-1 px-3 py-2 bg-white/10 text-slate-200 hover:bg-white/20 rounded-lg text-sm font-medium transition-colors"
                  >
                    <Eye size={14} /> Détails
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-2 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Page précédente"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-slate-400 text-sm">Page {page} / {totalPages}</span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="p-2 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Page suivante"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
};

export default CommercialVisits;