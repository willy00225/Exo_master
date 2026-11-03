import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Plus, Trash2, ChevronUp, ChevronDown, Save,
  Loader, AlertCircle, CheckCircle, GripVertical, Eye,
  X, AlertTriangle
} from 'lucide-react';
import api from '../../services/api';

const FIELD_TYPES = [
  { value: 'text', label: 'Texte court' },
  { value: 'textarea', label: 'Texte long' },
  { value: 'number', label: 'Nombre' },
  { value: 'select', label: 'Liste déroulante' },
  { value: 'multiselect', label: 'Choix multiples' },
  { value: 'radio', label: 'Choix unique' },
  { value: 'checkbox', label: 'Case à cocher' },
  { value: 'date', label: 'Date' },
  { value: 'rating', label: 'Note (étoiles)' },
];

// Helper : normalise les options (array natif ou string JSON venant de pg)
const normalizeOptions = (options) => {
  if (!options) return [];
  if (Array.isArray(options)) return options;
  try {
    const parsed = JSON.parse(options);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const FormBuilder = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [newField, setNewField] = useState({
    label: '',
    field_type: 'text',
    options: [],
    placeholder: '',
    help_text: '',
    is_required: false,
  });
  const [showAddField, setShowAddField] = useState(false);
  const [addingField, setAddingField] = useState(false);
  const [optionsInput, setOptionsInput] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  // Garde-fou : fields peut être undefined si le backend renvoie un objet partiel
  const fields = form?.fields || [];

  const fetchForm = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.get(`/forms/${id}`);
      setForm(res.data);
    } catch (err) {
      console.error(err);
      if (err.response?.status === 404) {
        setLoadError('Formulaire introuvable.');
      } else {
        setLoadError('Impossible de charger le formulaire. Veuillez réessayer.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAddField = async (e) => {
    e.preventDefault();
    if (!newField.label.trim() || addingField) return;
    setAddingField(true);
    try {
      const fieldPayload = { ...newField };
      if (['select', 'multiselect', 'radio'].includes(newField.field_type)) {
        const opts = optionsInput.split(',').map(s => s.trim()).filter(Boolean);
        if (opts.length === 0) {
          setMessage({ type: 'error', text: 'Ajoutez au moins une option.' });
          return;
        }
        fieldPayload.options = opts;
      } else {
        fieldPayload.options = null;
      }

      await api.post(`/forms/${id}/fields`, fieldPayload);
      setNewField({ label: '', field_type: 'text', options: [], placeholder: '', help_text: '', is_required: false });
      setOptionsInput('');
      setShowAddField(false);
      setMessage({ type: 'success', text: 'Question ajoutée.' });
      await fetchForm();
      setTimeout(() => setMessage({ type: '', text: '' }), 2500);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || "Erreur lors de l'ajout." });
    } finally {
      setAddingField(false);
    }
  };

  const handleDeleteField = async (fieldId) => {
    if (!window.confirm('Supprimer cette question ?')) return;
    try {
      await api.delete(`/forms/fields/${fieldId}`);
      fetchForm();
    } catch (err) {
      setMessage({ type: 'error', text: 'Erreur lors de la suppression.' });
    }
  };

  const handleMoveField = async (fieldId, direction) => {
    const currentFields = form?.fields || [];
    const index = currentFields.findIndex(f => f.id === fieldId);
    if (index === -1) return;
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === currentFields.length - 1) return;

    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    const newFields = [...currentFields];
    [newFields[index], newFields[swapIndex]] = [newFields[swapIndex], newFields[index]];

    // Mise à jour optimiste (pas de re-fetch au succès → plus fluide)
    setForm(prev => (prev ? { ...prev, fields: newFields } : prev));

    const orders = newFields.map((f, idx) => ({ id: f.id, order_index: idx }));
    try {
      await api.post(`/forms/${id}/reorder`, { orders });
    } catch (err) {
      setMessage({ type: 'error', text: 'Erreur lors de la réorganisation.' });
      // Rollback en cas d'échec
      fetchForm();
    }
  };

  const handleSaveFormInfo = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/forms/${id}`, {
        name: form.name,
        description: form.description,
        is_active: form.is_active,
      });
      setMessage({ type: 'success', text: 'Formulaire enregistré.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 2500);
    } catch (err) {
      setMessage({ type: 'error', text: 'Erreur lors de la sauvegarde.' });
    } finally {
      setSaving(false);
    }
  };

  // ========== LOADING ==========
  if (loading) {
    return (
      <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl flex items-center justify-center py-12">
        <Loader className="animate-spin text-violet-400" size={32} />
        <span className="ml-3 text-slate-400 text-lg">Chargement…</span>
      </div>
    );
  }

  // ========== ERREUR (avec bouton Réessayer) ==========
  if (loadError || !form) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <AlertTriangle size={48} className="text-red-400" />
        <p className="text-slate-400 text-lg">{loadError || 'Formulaire introuvable.'}</p>
        <div className="flex gap-3">
          <Link
            to="/admin/forms"
            className="px-4 py-2 bg-white/10 text-slate-300 rounded-lg hover:bg-white/20 transition-colors"
          >
            Retour à la liste
          </Link>
          <button
            onClick={fetchForm}
            className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* En-tête */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-3"
      >
        <button
          type="button"
          onClick={() => navigate('/admin/forms')}
          className="p-2 rounded-lg bg-white/5 border border-white/10 text-slate-400 hover:text-white transition-colors"
          aria-label="Retour"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-2xl font-bold text-white font-space-grotesk flex-1 truncate">
          {form.name}
        </h1>
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 bg-white/10 text-slate-200 rounded-lg hover:bg-white/20 transition-colors text-sm"
        >
          <Eye size={16} />
          Prévisualiser
        </button>
      </motion.div>

      {/* Message (emerald pour succès) */}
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

      {/* Infos du formulaire */}
      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={handleSaveFormInfo}
        className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Nom du formulaire</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Description</label>
          <textarea
            value={form.description || ''}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
            placeholder="À quoi sert ce formulaire ?"
            className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none transition-all"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="is_active"
            checked={form.is_active}
            onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            className="w-4 h-4 accent-violet-500 cursor-pointer"
          />
          <label htmlFor="is_active" className="text-sm text-slate-300 cursor-pointer">
            Formulaire actif (visible par les commerciaux)
          </label>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-lg font-medium hover:from-violet-700 hover:to-cyan-700 hover:shadow-lg active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader size={16} className="animate-spin" /> : <Save size={16} />}
            Enregistrer
          </button>
        </div>
      </motion.form>

      {/* Liste des questions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">
            Questions ({fields.length})
          </h2>
          <button
            type="button"
            onClick={() => setShowAddField(!showAddField)}
            className="flex items-center gap-1 px-3 py-1.5 bg-violet-500/20 text-violet-300 rounded-lg hover:bg-violet-500/30 transition-colors text-sm"
          >
            <Plus size={14} />
            Ajouter
          </button>
        </div>

        {/* Formulaire d'ajout */}
        <AnimatePresence>
          {showAddField && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleAddField}
              className="bg-white/[0.03] border border-white/10 rounded-xl p-4 mb-4 space-y-3 overflow-hidden"
            >
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Question *</label>
                <input
                  type="text"
                  value={newField.label}
                  onChange={(e) => setNewField({ ...newField, label: e.target.value })}
                  placeholder="Ex: Quelles ont été les difficultés rencontrées ?"
                  required
                  disabled={addingField}
                  className="w-full px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all disabled:opacity-50"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Type</label>
                  <select
                    value={newField.field_type}
                    onChange={(e) => setNewField({ ...newField, field_type: e.target.value })}
                    disabled={addingField}
                    className="w-full px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all disabled:opacity-50"
                  >
                    {FIELD_TYPES.map(t => (
                      <option key={t.value} value={t.value} className="bg-slate-900 text-white">
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">Placeholder</label>
                  <input
                    type="text"
                    value={newField.placeholder}
                    onChange={(e) => setNewField({ ...newField, placeholder: e.target.value })}
                    disabled={addingField}
                    className="w-full px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all disabled:opacity-50"
                  />
                </div>
              </div>
              {['select', 'multiselect', 'radio'].includes(newField.field_type) && (
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1">
                    Options (séparées par des virgules) *
                  </label>
                  <input
                    type="text"
                    value={optionsInput}
                    onChange={(e) => setOptionsInput(e.target.value)}
                    placeholder="Oui, Non, Pas sûr"
                    disabled={addingField}
                    className="w-full px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all disabled:opacity-50"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  Texte d'aide <span className="text-slate-500">(optionnel)</span>
                </label>
                <input
                  type="text"
                  value={newField.help_text}
                  onChange={(e) => setNewField({ ...newField, help_text: e.target.value })}
                  placeholder="Ex: Précisez la matière concernée"
                  disabled={addingField}
                  className="w-full px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 transition-all disabled:opacity-50"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_required_new"
                  checked={newField.is_required}
                  onChange={(e) => setNewField({ ...newField, is_required: e.target.checked })}
                  disabled={addingField}
                  className="w-4 h-4 accent-violet-500 cursor-pointer"
                />
                <label htmlFor="is_required_new" className="text-sm text-slate-300 cursor-pointer">
                  Question obligatoire
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => { setShowAddField(false); setNewField({ label: '', field_type: 'text', options: [], placeholder: '', help_text: '', is_required: false }); setOptionsInput(''); }}
                  disabled={addingField}
                  className="px-3 py-1.5 text-sm text-slate-300 hover:text-white disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={addingField || !newField.label.trim()}
                  className="px-3 py-1.5 text-sm bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-lg hover:from-violet-700 hover:to-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {addingField ? (
                    <>
                      <Loader size={14} className="animate-spin" />
                      Ajout…
                    </>
                  ) : (
                    'Ajouter'
                  )}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Liste */}
        {fields.length === 0 ? (
          <p className="text-slate-500 text-center py-6 italic">
            Aucune question. Cliquez sur "Ajouter" pour créer la première.
          </p>
        ) : (
          <div className="space-y-2">
            {fields.map((field, idx) => (
              <div
                key={field.id}
                className="flex items-start gap-3 bg-white/[0.03] border border-white/10 rounded-lg p-3 hover:border-violet-500/30 transition-colors"
              >
                <div className="text-slate-500 pt-1">
                  <GripVertical size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-medium">
                    {field.label}
                    {field.is_required && <span className="text-red-400 ml-1">*</span>}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {FIELD_TYPES.find(t => t.value === field.field_type)?.label || field.field_type}
                    {(() => {
                      const opts = normalizeOptions(field.options);
                      return opts.length > 0 ? ` · ${opts.length} option(s)` : '';
                    })()}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => handleMoveField(field.id, 'up')}
                    disabled={idx === 0}
                    className="p-1 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    aria-label="Monter"
                  >
                    <ChevronUp size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveField(field.id, 'down')}
                    disabled={idx === fields.length - 1}
                    className="p-1 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    aria-label="Descendre"
                  >
                    <ChevronDown size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteField(field.id)}
                    className="p-1 text-slate-400 hover:text-red-400 transition-colors"
                    aria-label="Supprimer"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      {/* Modal de prévisualisation */}
      <AnimatePresence>
        {previewOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPreviewOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 border border-white/10 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col"
            >
              <div className="flex items-center justify-between p-4 border-b border-white/10">
                <h3 className="text-white font-semibold flex items-center gap-2">
                  <Eye size={18} className="text-violet-400" />
                  Prévisualisation — {form.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/10"
                  aria-label="Fermer"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-4">
                {form.description && (
                  <p className="text-sm text-slate-400 italic">{form.description}</p>
                )}
                {fields.length === 0 ? (
                  <p className="text-slate-500 text-center py-6 italic">
                    Aucune question dans ce formulaire.
                  </p>
                ) : (
                  fields.map((field) => (
                    <div key={field.id} className="space-y-1.5">
                      <label className="block text-sm font-medium text-white">
                        {field.label}
                        {field.is_required && <span className="text-red-400 ml-1">*</span>}
                      </label>
                      {field.help_text && (
                        <p className="text-xs text-slate-500">{field.help_text}</p>
                      )}
                      {field.field_type === 'textarea' ? (
                        <textarea
                          rows={3}
                          placeholder={field.placeholder || ''}
                          disabled
                          className="w-full px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 resize-none"
                        />
                      ) : field.field_type === 'select' ? (
                        <select disabled className="w-full px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white">
                          <option>— Sélectionner —</option>
                          {normalizeOptions(field.options).map((opt, i) => (
                            <option key={i} className="bg-slate-900">{opt}</option>
                          ))}
                        </select>
                      ) : field.field_type === 'radio' || field.field_type === 'multiselect' ? (
                        <div className="space-y-1">
                          {normalizeOptions(field.options).map((opt, i) => (
                            <label key={i} className="flex items-center gap-2 text-sm text-slate-300">
                              <input
                                type={field.field_type === 'radio' ? 'radio' : 'checkbox'}
                                disabled
                                name={`preview-${field.id}`}
                              />
                              {opt}
                            </label>
                          ))}
                        </div>
                      ) : field.field_type === 'checkbox' ? (
                        <label className="flex items-center gap-2 text-sm text-slate-300">
                          <input type="checkbox" disabled />
                          {field.placeholder || 'Cocher'}
                        </label>
                      ) : (
                        <input
                          type={
                            field.field_type === 'number' ? 'number'
                            : field.field_type === 'date' ? 'date'
                            : 'text'
                          }
                          placeholder={field.placeholder || ''}
                          disabled
                          className="w-full px-3 py-2 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500"
                        />
                      )}
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FormBuilder;