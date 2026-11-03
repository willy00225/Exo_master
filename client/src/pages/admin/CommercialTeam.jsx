import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, School, Clock, CheckCircle, TrendingUp, Trophy,
  Loader, AlertCircle, RefreshCw, MapPin, Camera, Eye, Target,
  Wallet, UserPlus
} from 'lucide-react';
import api from '../../services/api';

const StatCard = ({ Icon, value, label, color = 'text-violet-400' }) => (
  <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
    <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
      <Icon size={14} className={color} /> {label}
    </div>
    <p className="text-2xl font-bold text-white">{value ?? 0}</p>
  </div>
);

const AdminCommercialTeam = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/admin/commercial/overview');
      setData(res.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Impossible de charger les données.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(true), 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="animate-spin text-violet-400" size={32} />
        <span className="ml-3 text-slate-400 text-lg">Chargement…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <AlertCircle size={48} className="text-red-400" />
        <p className="text-slate-400 text-lg">{error || 'Données indisponibles.'}</p>
        <button
          onClick={() => fetchData()}
          className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
        >
          Réessayer
        </button>
      </div>
    );
  }

  // Sécurisation des accès
  const stats = data.stats || {};
  const recentVisits = data.recent_visits || [];
  const leaderboard = data.leaderboard || [];
  const objectives = data.objectives || [];

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk flex items-center gap-2">
            <Users className="text-violet-400" size={28} />
            Équipe commerciale
          </h1>
          <p className="text-slate-400 mt-1">
            Vue temps réel — rafraîchissement automatique toutes les 30s
          </p>
        </div>
        <div className="flex gap-2 self-start">
          <Link
            to="/admin/commercial/add"
            className="inline-flex items-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-4 py-2 rounded-lg font-medium hover:from-violet-700 hover:to-cyan-700 transition-colors active:scale-95"
          >
            <UserPlus size={16} />
            Ajouter un commercial
          </Link>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-slate-300 hover:bg-white/10 transition-colors active:scale-95 disabled:opacity-50"
            aria-label="Actualiser"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Compteurs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          Icon={Users}
          value={stats.commercials_total}
          label="Commerciaux"
          color="text-violet-400"
        />
        <StatCard
          Icon={Clock}
          value={stats.visits_today}
          label="Visites aujourd'hui"
          color="text-cyan-400"
        />
        <StatCard
          Icon={AlertCircle}
          value={stats.visits_pending}
          label="En attente validation"
          color="text-amber-400"
        />
        <StatCard
          Icon={CheckCircle}
          value={stats.schools_signed}
          label="Écoles signées"
          color="text-emerald-400"
        />
      </div>

      {/* Raccourcis */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <Link
          to="/admin/commercial/list"
          className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl p-3 hover:bg-white/10 transition-colors"
        >
          <Users size={20} className="text-violet-400" />
          <span className="text-white text-sm font-medium">Tous les commerciaux</span>
        </Link>
        <Link
          to="/admin/commercial/objectives"
          className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl p-3 hover:bg-white/10 transition-colors"
        >
          <Target size={20} className="text-violet-400" />
          <span className="text-white text-sm font-medium">Objectifs</span>
        </Link>
        <Link
          to="/admin/commercial/commissions"
          className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl p-3 hover:bg-white/10 transition-colors"
        >
          <Wallet size={20} className="text-cyan-400" />
          <span className="text-white text-sm font-medium">Commissions</span>
        </Link>
      </div>

      {/* Feed live */}
      <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 flex-wrap">
            <TrendingUp size={20} className="text-violet-400" />
            Activité récente
            {stats.active_last_2h > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 ml-2">
                {stats.active_last_2h} active(s) dernière 2h
              </span>
            )}
          </h2>
          <Link
            to="/admin/commercial/visits"
            className="text-sm text-violet-400 hover:text-violet-300 flex items-center gap-1"
          >
            Tout voir <Eye size={14} />
          </Link>
        </div>

        {recentVisits.length === 0 ? (
          <p className="text-slate-500 text-center py-6 italic">
            Aucune visite enregistrée pour le moment.
          </p>
        ) : (
          <div className="space-y-2">
            {recentVisits.map((v) => (
              <Link
                key={v.id}
                to={`/admin/commercial/visits/${v.id}`}
                className="flex items-center justify-between bg-white/[0.03] border border-white/10 rounded-lg p-3 hover:bg-white/[0.06] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    v.status === 'approved' ? 'bg-emerald-500/20' :
                    v.status === 'rejected' ? 'bg-red-500/20' : 'bg-amber-500/20'
                  }`}>
                    {v.photo_url ? (
                      <Camera size={16} className="text-slate-300" />
                    ) : (
                      <School size={16} className="text-slate-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-white text-sm font-medium truncate">
                      {v.commercial_name} → {v.prospect_name || 'École inconnue'}
                    </p>
                    <div className="flex flex-wrap gap-x-3 text-xs text-slate-500 mt-0.5">
                      <span>{new Date(v.visit_date).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                      {v.prospect_city && (
                        <span className="flex items-center gap-1"><MapPin size={10} />{v.prospect_city}</span>
                      )}
                    </div>
                  </div>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${
                  v.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                  v.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                  'bg-amber-500/20 text-amber-400'
                }`}>
                  {v.status === 'approved' ? 'Validée' :
                   v.status === 'rejected' ? 'Rejetée' : 'En attente'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Classement + Objectifs */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Classement */}
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-5">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Trophy size={20} className="text-amber-400" />
            Classement du mois
          </h2>
          {leaderboard.length === 0 ? (
            <p className="text-slate-500 text-center py-4 italic">Aucune donnée.</p>
          ) : (
            <div className="space-y-2">
              {leaderboard.map((c, idx) => (
                <div key={c.id} className="flex items-center gap-3 bg-white/[0.03] rounded-lg p-2.5">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    idx === 0 ? 'bg-amber-500/20 text-amber-400' :
                    idx === 1 ? 'bg-slate-400/20 text-slate-300' :
                    idx === 2 ? 'bg-orange-500/20 text-orange-400' :
                    'bg-white/5 text-slate-400'
                  }`}>
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{c.name}</p>
                    {c.zone && <p className="text-xs text-slate-500">{c.zone}</p>}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-emerald-400 text-sm font-bold">{c.signed_count}</p>
                    <p className="text-xs text-slate-500">{c.visits_count} visites</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Objectifs */}
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-5">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Target size={20} className="text-violet-400" />
            Objectifs en cours
          </h2>
          {objectives.length === 0 ? (
            <p className="text-slate-500 text-center py-4 italic">Aucun objectif défini.</p>
          ) : (
            <div className="space-y-3">
              {objectives.slice(0, 4).map((o) => {
                const visitsPct = o.target_visits > 0
                  ? Math.min(100, Math.round((o.visits_done / o.target_visits) * 100))
                  : 0;
                const signingsPct = o.target_signings > 0
                  ? Math.min(100, Math.round((o.signings_done / o.target_signings) * 100))
                  : 0;
                return (
                  <div key={o.id} className="bg-white/[0.03] rounded-lg p-3">
                    <p className="text-white text-sm font-medium mb-2 truncate">
                      {o.commercial_name}
                    </p>
                    <div className="space-y-1.5">
                      <div>
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="text-slate-400">Visites</span>
                          <span className="text-slate-300">{o.visits_done} / {o.target_visits}</span>
                        </div>
                        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-violet-500 to-cyan-500 rounded-full"
                            style={{ width: `${visitsPct}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="text-slate-400">Signatures</span>
                          <span className="text-slate-300">{o.signings_done} / {o.target_signings}</span>
                        </div>
                        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full"
                            style={{ width: `${signingsPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminCommercialTeam;