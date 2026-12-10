import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Swords, Clock, Trophy, Loader, Check, X, Play, History, User,
  CheckCircle2, Trash2, AlertTriangle
} from 'lucide-react';
import api from '../../services/api';
import QuizGame from '../../components/student/QuizGame';
import OpponentList from '../../components/student/OpponentList';

const Challenges = () => {
  const [challenges, setChallenges] = useState({ received: [], sent: [] });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeChallenge, setActiveChallenge] = useState(null);
  const [activeTab, setActiveTab] = useState('pending');
  const [actionLoading, setActionLoading] = useState({});
  // [GAME] États pour la modale d'annulation
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState(null);

  const fetchChallenges = useCallback(async () => {
    try {
      const [pendingRes, historyRes] = await Promise.all([
        api.get('/challenges/pending'),
        api.get('/challenges/history'),
      ]);
      setChallenges(pendingRes.data);
      setHistory(historyRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChallenges();
    const interval = setInterval(fetchChallenges, 30000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchChallenges();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchChallenges]);

  const handleAccept = async (id) => {
    setActionLoading(prev => ({ ...prev, [id]: 'accept' }));
    try {
      await api.put(`/challenges/${id}/accept`);
      await fetchChallenges();
    } finally {
      setActionLoading(prev => ({ ...prev, [id]: null }));
    }
  };

  const handleDecline = async (id) => {
    setActionLoading(prev => ({ ...prev, [id]: 'decline' }));
    try {
      await api.put(`/challenges/${id}/decline`);
      await fetchChallenges();
    } finally {
      setActionLoading(prev => ({ ...prev, [id]: null }));
    }
  };

  // [GAME] Ouvre la modale de confirmation
  const handleCancelRequest = (challenge) => {
    setCancelError(null);
    setCancelTarget(challenge);
  };

  // [GAME] Confirme l'annulation → DELETE + refresh
  const handleCancelConfirm = async () => {
    if (!cancelTarget) return;
    setCancelLoading(true);
    setCancelError(null);
    try {
      await api.delete(`/challenges/${cancelTarget.id}`);
      setCancelTarget(null);
      await fetchChallenges();
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.error || "Erreur lors de l'annulation.";
      setCancelError(msg);
    } finally {
      setCancelLoading(false);
    }
  };

  if (activeChallenge) {
    return (
      <QuizGame
        challengeId={activeChallenge}
        onBack={() => {
          setActiveChallenge(null);
          fetchChallenges();
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="animate-spin text-violet-400" size={32} />
        <span className="ml-3 text-slate-400 text-lg">Chargement des défis…</span>
      </div>
    );
  }

  const pendingCount = (challenges.received?.length || 0) + (challenges.sent?.length || 0);
  const historyCount = history.length;

  // [GAME] Détermine si un défi envoyé peut être annulé.
  // `!= null` couvre null ET undefined : robuste si l'API n'envoie pas les scores.
  const canCancel = (c) => {
    if (c.status !== 'pending' && c.status !== 'accepted') return false;
    const challengerPlayed = c.challenger_score != null;
    const challengedPlayed = c.challenged_score != null;
    return !challengerPlayed && !challengedPlayed;
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto px-4 sm:px-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-3xl font-bold text-white font-space-grotesk">Challenges</h1>
        <p className="text-slate-400 mt-1">
          Affrontez vos camarades, grimpez au classement et prouvez votre niveau. Chaque duel est une chance de progresser.
        </p>

        <div className="flex gap-4 mt-4">
          <div className="flex items-center gap-2 bg-white/5 rounded-xl px-4 py-2 border border-white/10">
            <Swords size={18} className="text-violet-400" />
            <span className="text-sm text-slate-300">En cours : <strong className="text-white">{pendingCount}</strong></span>
          </div>
          <div className="flex items-center gap-2 bg-white/5 rounded-xl px-4 py-2 border border-white/10">
            <History size={18} className="text-cyan-400" />
            <span className="text-sm text-slate-300">Terminés : <strong className="text-white">{historyCount}</strong></span>
          </div>
        </div>
      </motion.div>

      <OpponentList onChallengeCreated={fetchChallenges} />

      <div className="flex gap-2 border-b border-white/10 pb-1">
        {['pending', 'history'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`relative px-4 py-2 rounded-t-lg font-medium transition-colors ${
              activeTab === tab ? 'text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab === 'pending' ? (
              <>
                <Swords size={16} className="inline mr-1" /> En cours
                {pendingCount > 0 && (
                  <span className="ml-2 bg-violet-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {pendingCount}
                  </span>
                )}
              </>
            ) : (
              <>
                <History size={16} className="inline mr-1" /> Historique
                {historyCount > 0 && (
                  <span className="ml-2 bg-slate-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {historyCount}
                  </span>
                )}
              </>
            )}
            <span
              className={`absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-violet-500 to-cyan-500 transition-opacity duration-200 ${
                activeTab === tab ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </button>
        ))}
      </div>

      {activeTab === 'pending' ? (
        <div className="space-y-8">
          {/* Défis reçus */}
          <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2 font-space-grotesk">
              <Swords size={20} className="text-amber-400" />
              Défis reçus ({challenges.received?.length || 0})
            </h2>
            {challenges.received?.length === 0 ? (
              <p className="text-slate-400 text-center py-6 italic">
                Aucun défi reçu pour l'instant. Reste prêt — l'arène t'attend !
              </p>
            ) : (
              <div className="space-y-3">
                {challenges.received.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between bg-white/5 p-4 rounded-xl border border-white/5 hover:border-violet-500/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 mb-2 sm:mb-0">
                      <div className="w-10 h-10 rounded-full bg-violet-500/20 flex items-center justify-center text-violet-400 font-semibold">
                        {c.challenger_name?.charAt(0) || '?'}
                      </div>
                      <div>
                        <p className="text-white font-medium">{c.challenger_name}</p>
                        <p className="text-sm text-slate-400">{c.quiz_title}</p>
                        {c.has_played && (
                          <span className="text-xs text-slate-500 flex items-center gap-1">
                            <CheckCircle2 size={12} className="text-emerald-400" /> Vous avez déjà joué
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 self-end sm:self-center">
                      {c.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleAccept(c.id)}
                            disabled={actionLoading[c.id] === 'accept'}
                            className="flex items-center gap-1 bg-gradient-to-r from-emerald-600 to-green-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:shadow-md active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
                          >
                            {actionLoading[c.id] === 'accept' ? (
                              <Loader size={16} className="animate-spin" />
                            ) : (
                              <Check size={16} />
                            )}
                            Accepter
                          </button>
                          <button
                            onClick={() => handleDecline(c.id)}
                            disabled={actionLoading[c.id] === 'decline'}
                            className="flex items-center gap-1 bg-white/10 text-slate-300 px-4 py-2 rounded-xl text-sm font-medium hover:bg-red-500/20 hover:text-red-300 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
                          >
                            {actionLoading[c.id] === 'decline' ? (
                              <Loader size={16} className="animate-spin" />
                            ) : (
                              <X size={16} />
                            )}
                            Refuser
                          </button>
                        </>
                      )}
                      {c.status === 'accepted' && !c.has_played && (
                        <button
                          onClick={() => setActiveChallenge(c.id)}
                          className="flex items-center gap-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:shadow-md active:scale-95 transition-all min-h-[44px]"
                        >
                          <Play size={16} /> Jouer
                        </button>
                      )}
                      {c.status === 'accepted' && c.has_played && (
                        <span className="flex items-center gap-1 text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-3 py-2 rounded-full">
                          <Clock size={14} /> Vous avez joué — en attente de son score
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Défis envoyés */}
          <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2 font-space-grotesk">
              <Trophy size={20} className="text-violet-400" />
              Défis envoyés ({challenges.sent?.length || 0})
            </h2>
            {challenges.sent?.length === 0 ? (
              <p className="text-slate-400 text-center py-6 italic">
                Aucun défi envoyé. Choisis un adversaire ci-dessus et lance la première manche !
              </p>
            ) : (
              <div className="space-y-3">
                {challenges.sent.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between bg-white/5 p-4 rounded-xl border border-white/5 hover:border-violet-500/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 mb-2 sm:mb-0">
                      <div className="w-10 h-10 rounded-full bg-violet-500/20 flex items-center justify-center text-violet-400 font-semibold">
                        {c.challenged_name?.charAt(0) || '?'}
                      </div>
                      <div>
                        <p className="text-white font-medium">{c.challenged_name}</p>
                        <p className="text-sm text-slate-400">{c.quiz_title}</p>
                        {c.has_played && (
                          <span className="text-xs text-slate-500 flex items-center gap-1">
                            <CheckCircle2 size={12} className="text-emerald-400" /> Vous avez déjà joué
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 self-end sm:self-center items-center">
                      {!c.has_played && c.status === 'accepted' && (
                        <button
                          onClick={() => setActiveChallenge(c.id)}
                          className="flex items-center gap-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:shadow-md active:scale-95 transition-all min-h-[44px]"
                        >
                          <Play size={16} /> Jouer
                        </button>
                      )}
                      {c.has_played && (
                        <span className="flex items-center gap-1 text-sm text-cyan-400 bg-cyan-500/10 px-3 py-2 rounded-full">
                          <Clock size={14} /> Vous avez joué — en attente de son score
                        </span>
                      )}
                      {!c.has_played && c.status === 'pending' && (
                        <span className="flex items-center gap-1 text-sm text-violet-400 bg-violet-500/10 px-3 py-2 rounded-full">
                          <Clock size={14} /> En attente d'acceptation
                        </span>
                      )}

                      {/* [GAME] Bouton Annuler — visible si aucun joueur n'a encore joué */}
                      {canCancel(c) && (
                        <button
                          onClick={() => handleCancelRequest(c)}
                          className="flex items-center gap-1 bg-white/5 text-slate-400 hover:bg-red-500/15 hover:text-red-300 border border-white/10 hover:border-red-500/30 px-3 py-2 rounded-xl text-sm font-medium active:scale-95 transition-all min-h-[44px]"
                          title="Retirer ce défi"
                        >
                          <Trash2 size={15} />
                          Annuler
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div>
          <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2 font-space-grotesk">
              <History size={20} className="text-cyan-400" />
              Historique des défis terminés
            </h2>
            {history.length === 0 ? (
              <p className="text-slate-400 text-center py-6 italic">
                Aucun duel terminé pour le moment. À toi d'écrire la première victoire !
              </p>
            ) : (
              <div className="space-y-3">
                {history.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between bg-white/5 p-4 rounded-xl border border-white/5 hover:border-cyan-500/30 transition-colors"
                  >
                    <div className="mb-2 sm:mb-0">
                      <p className="text-white font-medium">
                        <User size={14} className="inline mr-1" />
                        {c.challenger_name} vs {c.challenged_name}
                      </p>
                      <p className="text-sm text-slate-400">{c.quiz_title}</p>
                      <div className="flex gap-2 mt-1 text-xs">
                        <span className="text-slate-500">{c.challenger_score} pts</span>
                        <span className="text-slate-500">-</span>
                        <span className="text-slate-500">{c.challenged_score} pts</span>
                      </div>
                    </div>
                    <div className="flex gap-2 self-end sm:self-center items-center">
                      {c.winner_id ? (
                        <span className="flex items-center gap-1 text-sm text-emerald-400 bg-emerald-500/10 px-3 py-2 rounded-full">
                          <Trophy size={14} />
                          Gagnant : {c.winner_id === c.challenger_id ? c.challenger_name : c.challenged_name}
                        </span>
                      ) : (
                        <span className="text-sm text-slate-500 bg-white/5 px-3 py-2 rounded-full">Égalité</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* [GAME] Modale de confirmation d'annulation */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => { if (!cancelLoading) setCancelTarget(null); }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.15 }}
            className="bg-slate-900 border border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-4">
              <div className="shrink-0 w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                <AlertTriangle size={20} className="text-red-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Annuler ce défi ?</h3>
                <p className="text-sm text-slate-400 mt-1">
                  <strong className="text-white">{cancelTarget.challenged_name}</strong> ne verra plus ce défi.
                  Tu pourras en lancer un autre immédiatement.
                </p>
              </div>
            </div>

            {cancelError && (
              <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2 mb-3">
                {cancelError}
              </p>
            )}

            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setCancelTarget(null)}
                disabled={cancelLoading}
                className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-slate-300 text-sm font-medium hover:bg-white/10 active:scale-95 transition-all disabled:opacity-50"
              >
                Non, garder
              </button>
              <button
                onClick={handleCancelConfirm}
                disabled={cancelLoading}
                className="flex items-center gap-1 px-4 py-2 rounded-lg bg-gradient-to-r from-red-600 to-rose-600 text-white text-sm font-semibold hover:shadow-lg active:scale-95 transition-all disabled:opacity-50"
              >
                {cancelLoading ? <Loader size={15} className="animate-spin" /> : <Trash2 size={15} />}
                {cancelLoading ? 'Annulation…' : 'Oui, annuler'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default Challenges;