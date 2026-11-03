import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Plus, Edit, Trash2, FileText, Loader, AlertCircle, CheckCircle,
  AlertTriangle, ChevronLeft, ChevronRight
} from 'lucide-react';
import api from '../../services/api';

const Forms = () => {
  const [forms, setForms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [newForm, setNewForm] = useState({ name: '', description: '' });
  const [message, setMessage] = useState({ type: '', text: '' });

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 10;

  const fetchForms = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.get(`/forms?page=${page}&limit=${limit}`);
      if (Array.isArray(res.data)) {
        // Fallback client-side si le backend renvoie un tableau simple (pas de pagination serveur)
        const allForms = res.data;
        const start = (page - 1) * limit;
        setForms(allForms.slice(start, start + limit));
        setTotal(allForms.length);
        setTotalPages(Math.max(1, Math.ceil(allForms.length / limit)));
      } else {
        setForms(res.data.forms || []);
        setTotal(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
      }
    } catch (err) {
      console.error(err);
      if (err.code === 'ECONNABORTED' || err.message.includes('timeout')) {
        setLoadError('Le serveur met trop de temps à répondre. Veuillez réessayer.');
      } else {
        setLoadError('Impossible de charger les formulaires. Veuillez réessayer.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newForm.name.trim() || submitting) return;
    setSubmitting(true);
    try {
      await api.post('/forms', newForm);
      setNewForm({ name: '', description: '' });
      setCreating(false);
      setMessage({ type: 'success', text: 'Formulaire créé.' });
      // Revenir en page 1 pour voir le nouveau formulaire
      if (page !== 1) setPage(1); // déclenche le useEffect
      else fetchForms();
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error || 'Erreur lors de la création.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer ce formulaire et toutes ses questions ?')) return;
    setDeletingId(id);
    try {
      await api.delete(`/forms/${id}`);
      setMessage({ type: 'success', text: 'Formulaire supprimé.' });
      // Si on supprime le dernier item de la dernière page, reculer d'une page
      if (forms.length === 1 && page > 1) {
        setPage(page - 1); // déclenche le useEffect
      } else {
        fetchForms();
      }
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (err) {
      setMessage({ type: 'error', text: 'Erreur lors de la suppression.' });
    } finally {
      setDeletingId(null);
    }
  };

  const handleCancelCreate = () => {
    setCreating(false);
    setNewForm({ name: '', description: '' });
  };

  // ========== ÉTAT D'ERREUR DÉDIÉ (comme Exercises.jsx) ==========
  if (loadError && !loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <AlertTriangle size={48} className="text-red-400" />
        <p className="text-slate-400 text-lg">{loadError}</p>
        <button
          onClick={fetchForms}
          className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ========== EN-TÊTE ========== */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-bold text-white font-space-grotesk flex items-center gap-2">
            <FileText className="text-violet-400" size={28} />
            Formulaires terrain
          </h1>
          <p className="text-slate-400 mt-1">
            Créez et modifiez les formulaires que vos commerciaux remplissent lors des visites d'écoles.
          </p>
        </div>
        {!creating && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-4 py-2.5 rounded-lg font-medium hover:from-violet-700 hover:to-cyan-700 hover:shadow-lg active:scale-95 transition-all"
          >
            <Plus size={18} />
            Nouveau formulaire
          </button>
        )}
      </motion.div>

      {/* ========== MESSAGE (emerald pour succès) ========== */}
      {message.text && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-center gap-2 p-4 rounded-xl border ${
            message.type === 'success'
              ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/20 border-red-500/30 text-red-300'
          }`}
        >
          {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </motion.div>
      )}

      {/* ========== FORMULAIRE DE CRÉATION ========== */}
      {creating && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-lg font-semibold text-white">Créer un nouveau formulaire</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Nom *</label>
              <input
                type="text"
                value={newForm.name}
                onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                placeholder="Ex: Visite d'école"
                required
                disabled={submitting}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Description</label>
              <textarea
                value={newForm.description}
                onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                rows={2}
                placeholder="À quoi sert ce formulaire ?"
                disabled={submitting}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none transition-all disabled:opacity-50"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelCreate}
                disabled={submitting}
                className="px-4 py-2 bg-white/10 text-slate-300 rounded-lg hover:bg-white/20 transition-colors disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting || !newForm.name.trim()}
                className="px-4 py-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-lg font-medium hover:from-violet-700 hover:to-cyan-700 hover:shadow-lg active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader size={16} className="animate-spin" />
                    Création…
                  </>
                ) : (
                  'Créer'
                )}
              </button>
            </div>
          </form>
        </motion.div>
      )}

      {/* ========== LISTE / LOADING / EMPTY ========== */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        {loading ? (
          <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl flex items-center justify-center py-12">
            <Loader className="animate-spin text-violet-400" size={32} />
            <span className="ml-3 text-slate-400 text-lg">Chargement…</span>
          </div>
        ) : forms.length === 0 ? (
          <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-12 text-center">
            <FileText size={48} className="mx-auto text-slate-600 mb-4" />
            <p className="text-slate-400 text-lg">Aucun formulaire pour le moment.</p>
            <p className="text-slate-500 text-sm mt-2">
              Cliquez sur "Nouveau formulaire" pour commencer.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4">
              {forms.map((form) => (
                <div
                  key={form.id}
                  className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-5 hover:border-violet-500/30 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-white font-semibold">{form.name}</h3>
                        {form.is_active ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            Actif
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-500/20 text-slate-400 border border-slate-500/30">
                            Inactif
                          </span>
                        )}
                      </div>
                      {form.description && (
                        <p className="text-sm text-slate-400 mt-1">{form.description}</p>
                      )}
                      <p className="text-xs text-slate-500 mt-2">
                        {form.fields_count} question{form.fields_count !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="flex gap-2 self-end sm:self-center">
                      <Link
                        to={`/admin/forms/${form.id}`}
                        className="flex items-center gap-1 px-3 py-2 bg-white/10 text-slate-200 rounded-lg hover:bg-white/20 transition-colors text-sm"
                      >
                        <Edit size={14} />
                        Éditer
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(form.id)}
                        disabled={deletingId === form.id}
                        className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50"
                        aria-label="Supprimer"
                      >
                        {deletingId === form.id ? (
                          <Loader size={16} className="animate-spin" />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ========== PAGINATION ========== */}
            {totalPages > 1 && (
              <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4 flex items-center justify-between">
                <span className="text-sm text-slate-400">
                  Page {page} sur {totalPages} ({total} formulaire{total !== 1 ? 's' : ''})
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-1 bg-white/10 rounded-lg text-white disabled:opacity-30 hover:bg-white/20 transition"
                    aria-label="Page précédente"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-3 py-1 bg-white/10 rounded-lg text-white disabled:opacity-30 hover:bg-white/20 transition"
                    aria-label="Page suivante"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default Forms;