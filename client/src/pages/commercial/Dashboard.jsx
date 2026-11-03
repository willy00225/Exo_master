import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  School, PlusCircle, Target, TrendingUp, Wallet,
  Loader, AlertCircle, Clock, CheckCircle, Calendar
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const Dashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/commercial/dashboard');
      setData(res.data);
    } catch (err) {
      console.error(err);
      setError('Impossible de charger vos données.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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
          onClick={fetchData}
          className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
        >
          Réessayer
        </button>
      </div>
    );
  }

  // Sécurisation : valeurs par défaut si le backend omet un champ
  const prospects = data.prospects || { total: 0, in_progress: 0, signed: 0 };
  const commissions = data.commissions || { pending: 0, approved: 0, paid: 0 };
  const nextActions = data.next_actions || [];
  const recentVisits = data.recent_visits || [];

  const objectiveProgress = data.objective && data.objective.target_visits > 0
    ? Math.min(100, Math.round((data.visits_today / data.objective.target_visits) * 100))
    : 0;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* En-tête */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk">
          Bonjour {user?.name?.split(' ')[0] || 'commercial'} 👋
        </h1>
        <p className="text-slate-400 mt-1">
          Voici votre activité du jour et vos objectifs.
        </p>
      </div>

      {/* Actions rapides */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          to="/commercial/new-visit"
          className="flex items-center gap-3 bg-gradient-to-br from-violet-600 to-cyan-600 text-white p-4 rounded-2xl hover:shadow-lg active:scale-[0.98] transition-all"
        >
          <PlusCircle size={28} />
          <div>
            <p className="font-semibold">Nouvelle visite</p>
            <p className="text-xs opacity-80">Enregistrer une visite</p>
          </div>
        </Link>
        <Link
          to="/commercial/schools"
          className="flex items-center gap-3 bg-white/5 border border-white/10 text-white p-4 rounded-2xl hover:bg-white/10 active:scale-[0.98] transition-all"
        >
          <School size={28} className="text-cyan-400" />
          <div>
            <p className="font-semibold">Mes écoles</p>
            <p className="text-xs text-slate-400">{prospects.total} prospect(s)</p>
          </div>
        </Link>
      </div>

      {/* Stats du jour */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
            <Clock size={14} /> Visites aujourd'hui
          </div>
          <p className="text-2xl font-bold text-white">{data.visits_today}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
            <AlertCircle size={14} /> En attente
          </div>
          <p className="text-2xl font-bold text-amber-400">{data.pending_visits}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
            <TrendingUp size={14} /> En négociation
          </div>
          <p className="text-2xl font-bold text-cyan-400">{prospects.in_progress}</p>
        </div>
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
            <CheckCircle size={14} /> Signées
          </div>
          <p className="text-2xl font-bold text-emerald-400">{prospects.signed}</p>
        </div>
      </div>

      {/* Objectif en cours */}
      {data.objective && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Target size={20} className="text-violet-400" />
            <h2 className="text-lg font-semibold text-white">Objectif en cours</h2>
            <span className="text-xs text-slate-500 ml-auto">
              {new Date(data.objective.period_start).toLocaleDateString('fr-FR')} → {new Date(data.objective.period_end).toLocaleDateString('fr-FR')}
            </span>
          </div>

          <div className="space-y-4">
            {/* Visites */}
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-300">Visites</span>
                <span className="text-white font-medium">
                  {data.visits_today} / {data.objective.target_visits}
                </span>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-cyan-500 rounded-full transition-[width] duration-500"
                  style={{ width: `${objectiveProgress}%` }}
                />
              </div>
            </div>

            {/* Signatures */}
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-slate-300">Signatures</span>
                <span className="text-white font-medium">
                  {prospects.signed} / {data.objective.target_signings}
                </span>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 rounded-full transition-[width] duration-500"
                  style={{
                    width: `${data.objective.target_signings > 0
                      ? Math.min(100, Math.round((prospects.signed / data.objective.target_signings) * 100))
                      : 0}%`
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Commissions */}
      <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Wallet size={20} className="text-cyan-400" />
          <h2 className="text-lg font-semibold text-white">Commissions (mois en cours)</h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="text-center">
            <p className="text-xs text-slate-400 mb-1">En attente</p>
            <p className="text-lg font-bold text-amber-400">
              {commissions.pending.toLocaleString('fr-FR')} FCFA
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-400 mb-1">Approuvées</p>
            <p className="text-lg font-bold text-cyan-400">
              {commissions.approved.toLocaleString('fr-FR')} FCFA
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-400 mb-1">Payées</p>
            <p className="text-lg font-bold text-emerald-400">
              {commissions.paid.toLocaleString('fr-FR')} FCFA
            </p>
          </div>
        </div>
      </div>

      {/* Prochaines actions */}
      {nextActions.length > 0 && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Calendar size={20} className="text-violet-400" />
            <h2 className="text-lg font-semibold text-white">Prochaines actions</h2>
          </div>
          <div className="space-y-2">
            {nextActions.map((action) => (
              <div key={action.id} className="flex items-center justify-between bg-white/[0.03] border border-white/10 rounded-lg p-3">
                <div>
                  <p className="text-white text-sm font-medium">{action.prospect_name || 'École'}</p>
                  <p className="text-xs text-slate-400">{action.next_action}</p>
                </div>
                <span className="text-xs text-cyan-400">
                  {new Date(action.next_action_date).toLocaleDateString('fr-FR')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dernières visites */}
      {recentVisits.length > 0 && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Dernières visites</h2>
          <div className="space-y-2">
            {recentVisits.map((v) => (
              <div key={v.id} className="flex items-center justify-between bg-white/[0.03] border border-white/10 rounded-lg p-3">
                <div>
                  <p className="text-white text-sm font-medium">{v.prospect_name || 'École'}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(v.visit_date).toLocaleDateString('fr-FR', {
                      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                    })}
                  </p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full ${
                  v.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                  v.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                  'bg-amber-500/20 text-amber-400'
                }`}>
                  {v.status === 'approved' ? 'Validée' :
                   v.status === 'rejected' ? 'Rejetée' : 'En attente'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;