import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin, Camera, Loader, AlertCircle, CheckCircle,
  ArrowLeft, Send, Navigation, School
} from 'lucide-react';
import api from '../../services/api';

// Helper : normalise options (array natif ou string JSON venant de pg)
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

const NewVisit = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // Données chargées
  const [prospects, setProspects] = useState([]);
  const [formTemplate, setFormTemplate] = useState(null);
  const [formFields, setFormFields] = useState([]);

  // État du formulaire
  const [prospectId, setProspectId] = useState('');
  const [visitType, setVisitType] = useState('cold_call');
  const [outcome, setOutcome] = useState('neutral');
  const [duration, setDuration] = useState('');
  const [answers, setAnswers] = useState({});
  const [notes, setNotes] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [nextActionDate, setNextActionDate] = useState('');
  const [photo, setPhoto] = useState(null);

  // GPS
  const [gps, setGps] = useState({ lat: null, lng: null, accuracy: null, status: 'idle' });

  // UI
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // ----------------------------------------------------------------
  // Chargement des données
  // ----------------------------------------------------------------
  const fetchData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [prospectsRes, formRes] = await Promise.all([
        api.get('/commercial/prospects'),
        api.get('/commercial/forms/active'),
      ]);
      setProspects(prospectsRes.data);
      setFormTemplate(formRes.data.template);
      setFormFields(formRes.data.fields || []);
    } catch (err) {
      console.error(err);
      setLoadError('Impossible de charger les données. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----------------------------------------------------------------
  // GPS automatique au chargement
  // ----------------------------------------------------------------
  useEffect(() => {
    if (!navigator.geolocation) {
      setGps({ lat: null, lng: null, accuracy: null, status: 'unavailable' });
      return;
    }
    setGps((g) => ({ ...g, status: 'loading' }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          status: 'ok',
        });
      },
      (err) => {
        console.error('GPS error:', err);
        setGps({ lat: null, lng: null, accuracy: null, status: 'error' });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, []);

  // ----------------------------------------------------------------
  // Handlers
  // ----------------------------------------------------------------
  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) setPhoto(file);
  };

  const handleAnswerChange = (fieldId, value) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleMultiSelectToggle = (fieldId, option) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[fieldId]) ? prev[fieldId] : [];
      const next = current.includes(option)
        ? current.filter((v) => v !== option)
        : [...current, option];
      return { ...prev, [fieldId]: next };
    });
  };

  const refreshGps = () => {
    if (!navigator.geolocation) return;
    setGps({ lat: null, lng: null, accuracy: null, status: 'loading' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          status: 'ok',
        });
      },
      () => setGps({ lat: null, lng: null, accuracy: null, status: 'error' }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  // ----------------------------------------------------------------
  // Soumission
  // ----------------------------------------------------------------
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });

    // Validations
    if (!prospectId) {
      return setMessage({ type: 'error', text: 'Veuillez sélectionner une école.' });
    }
    if (!photo) {
      return setMessage({ type: 'error', text: 'La photo est obligatoire.' });
    }
    if (gps.status !== 'ok') {
      return setMessage({ type: 'error', text: 'Le GPS doit être capté avant de soumettre.' });
    }
    // Champs obligatoires du formulaire
    const missing = formFields.filter(
      (f) => f.is_required && (answers[f.id] === undefined || answers[f.id] === '' ||
        (Array.isArray(answers[f.id]) && answers[f.id].length === 0))
    );
    if (missing.length > 0) {
      return setMessage({
        type: 'error',
        text: `Question(s) obligatoire(s) non remplie(s) : ${missing.map((f) => f.label).join(', ')}`,
      });
    }

    setSubmitting(true);
    try {
      const data = new FormData();
      data.append('prospect_id', prospectId);
      if (formTemplate) data.append('form_template_id', formTemplate.id);
      data.append('visit_type', visitType);
      data.append('outcome', outcome);
      if (duration) data.append('duration_minutes', duration);
      data.append('gps_lat', gps.lat);
      data.append('gps_lng', gps.lng);
      if (gps.accuracy !== null && gps.accuracy !== undefined) {
        data.append('gps_accuracy', gps.accuracy);
      }
      data.append('answers', JSON.stringify(answers));
      if (notes) data.append('notes', notes);
      if (nextAction) data.append('next_action', nextAction);
      if (nextActionDate) data.append('next_action_date', nextActionDate);
      data.append('photo', photo);

      await api.post('/commercial/visits', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setMessage({ type: 'success', text: 'Visite enregistrée avec succès.' });
      setTimeout(() => navigate('/commercial'), 1200);
    } catch (err) {
      console.error(err);
      setMessage({
        type: 'error',
        text: err.response?.data?.error || "Erreur lors de l'enregistrement.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ----------------------------------------------------------------
  // Rendu d'un champ selon son type
  // ----------------------------------------------------------------
  const renderField = (field) => {
    const value = answers[field.id];
    const baseInputClass =
      'w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500';
    const options = normalizeOptions(field.options);

    switch (field.field_type) {
      case 'text':
        return (
          <input
            type="text"
            value={value || ''}
            onChange={(e) => handleAnswerChange(field.id, e.target.value)}
            placeholder={field.placeholder || ''}
            className={baseInputClass}
          />
        );
      case 'textarea':
        return (
          <textarea
            value={value || ''}
            onChange={(e) => handleAnswerChange(field.id, e.target.value)}
            placeholder={field.placeholder || ''}
            rows={3}
            className={`${baseInputClass} resize-none`}
          />
        );
      case 'number':
        return (
          <input
            type="number"
            value={value || ''}
            onChange={(e) => handleAnswerChange(field.id, e.target.value)}
            placeholder={field.placeholder || ''}
            className={baseInputClass}
          />
        );
      case 'date':
        return (
          <input
            type="date"
            value={value || ''}
            onChange={(e) => handleAnswerChange(field.id, e.target.value)}
            className={baseInputClass}
          />
        );
      case 'select':
        return (
          <select
            value={value || ''}
            onChange={(e) => handleAnswerChange(field.id, e.target.value)}
            className={baseInputClass}
          >
            <option value="">Sélectionner…</option>
            {options.map((opt) => (
              <option key={opt} value={opt} className="bg-slate-900 text-white">
                {opt}
              </option>
            ))}
          </select>
        );
      case 'radio':
        return (
          <div className="space-y-2">
            {options.map((opt) => (
              <label key={opt} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name={`field-${field.id}`}
                  checked={value === opt}
                  onChange={() => handleAnswerChange(field.id, opt)}
                  className="w-4 h-4 accent-violet-500"
                />
                <span className="text-slate-300 text-sm">{opt}</span>
              </label>
            ))}
          </div>
        );
      case 'multiselect':
        return (
          <div className="space-y-2">
            {options.map((opt) => {
              const checked = Array.isArray(value) && value.includes(opt);
              return (
                <label key={opt} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleMultiSelectToggle(field.id, opt)}
                    className="w-4 h-4 accent-violet-500"
                  />
                  <span className="text-slate-300 text-sm">{opt}</span>
                </label>
              );
            })}
          </div>
        );
      case 'checkbox':
        return (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={value === true}
              onChange={(e) => handleAnswerChange(field.id, e.target.checked)}
              className="w-4 h-4 accent-violet-500"
            />
            <span className="text-slate-300 text-sm">Oui</span>
          </label>
        );
      case 'rating':
        return (
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => handleAnswerChange(field.id, star)}
                className={`w-8 h-8 rounded-lg text-sm font-bold transition-colors ${
                  value >= star
                    ? 'bg-amber-500 text-white'
                    : 'bg-white/10 text-slate-400 hover:bg-white/20'
                }`}
              >
                {star}
              </button>
            ))}
          </div>
        );
      default:
        return null;
    }
  };

  // ----------------------------------------------------------------
  // Écrans de chargement / erreur
  // ----------------------------------------------------------------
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
          onClick={fetchData}
          className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (prospects.length === 0) {
    return (
      <div className="text-center py-12 space-y-4">
        <School size={48} className="mx-auto text-slate-600" />
        <p className="text-slate-400">Aucune école ne vous est assignée pour le moment.</p>
        <p className="text-slate-500 text-sm">Ajoutez-en une depuis l'onglet "Écoles".</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* En-tête */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/commercial')}
          className="p-2 rounded-lg bg-white/5 border border-white/10 text-slate-400 hover:text-white transition-colors"
          aria-label="Retour"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-white font-space-grotesk">Nouvelle visite</h1>
          <p className="text-slate-400 text-sm">Enregistrez votre passage dans une école</p>
        </div>
      </div>

      {message.text && (
        <div
          className={`flex items-center gap-2 p-4 rounded-xl border ${
            message.type === 'success'
              ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/20 border-red-500/30 text-red-300'
          }`}
        >
          {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* ---------------------------------------------------------- */}
        {/* GPS + Photo — bloc obligatoire                             */}
        {/* ---------------------------------------------------------- */}
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4 space-y-3">
          {/* GPS */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-violet-400" />
              <span className="text-sm text-slate-300">Position GPS</span>
            </div>
            {gps.status === 'ok' ? (
              <span className="text-xs text-emerald-400 flex items-center gap-1">
                <CheckCircle size={12} /> Capté (±{Math.round(gps.accuracy)}m)
              </span>
            ) : gps.status === 'loading' ? (
              <span className="text-xs text-amber-400 flex items-center gap-1">
                <Loader size={12} className="animate-spin" /> Localisation…
              </span>
            ) : (
              <button
                type="button"
                onClick={refreshGps}
                className="text-xs text-violet-300 flex items-center gap-1 hover:text-violet-200"
              >
                <Navigation size={12} /> Réessayer
              </button>
            )}
          </div>

          {/* Photo */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Camera size={18} className="text-cyan-400" />
              <span className="text-sm text-slate-300">Photo de l'école *</span>
            </div>
            {photo ? (
              <span className="text-xs text-emerald-400 flex items-center gap-1 truncate max-w-[150px]">
                <CheckCircle size={12} /> {photo.name}
              </span>
            ) : (
              <span className="text-xs text-red-400">Obligatoire</span>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-white/5 border border-dashed border-white/20 rounded-lg text-slate-300 hover:bg-white/10 transition-colors"
          >
            <Camera size={16} />
            {photo ? 'Changer la photo' : 'Prendre une photo'}
          </button>
        </div>

        {/* ---------------------------------------------------------- */}
        {/* École + type + issue                                       */}
        {/* ---------------------------------------------------------- */}
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">École *</label>
            <select
              value={prospectId}
              onChange={(e) => setProspectId(e.target.value)}
              required
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="">Sélectionner une école…</option>
              {prospects.map((p) => (
                <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                  {p.school_name} {p.city ? `— ${p.city}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Type</label>
              <select
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                <option value="cold_call" className="bg-slate-900">Visite à froid</option>
                <option value="follow_up" className="bg-slate-900">Relance</option>
                <option value="closing" className="bg-slate-900">Négociation finale</option>
                <option value="support" className="bg-slate-900">Support</option>
                <option value="other" className="bg-slate-900">Autre</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Issue</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                <option value="positive" className="bg-slate-900">Positif</option>
                <option value="neutral" className="bg-slate-900">Neutre</option>
                <option value="negative" className="bg-slate-900">Négatif</option>
                <option value="signed" className="bg-slate-900">Signé</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Durée (minutes)</label>
            <input
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="Ex: 30"
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
        </div>

        {/* ---------------------------------------------------------- */}
        {/* Questions dynamiques                                       */}
        {/* ---------------------------------------------------------- */}
        {formTemplate && formFields.length > 0 && (
          <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4 space-y-4">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">
              {formTemplate.name}
            </h2>
            {formFields.map((field) => (
              <div key={field.id}>
                <label className="block text-sm font-medium text-slate-300 mb-1">
                  {field.label}
                  {field.is_required && <span className="text-red-400 ml-1">*</span>}
                </label>
                {field.help_text && (
                  <p className="text-xs text-slate-500 mb-1">{field.help_text}</p>
                )}
                {renderField(field)}
              </div>
            ))}
          </div>
        )}

        {/* ---------------------------------------------------------- */}
        {/* Notes + suite                                              */}
        {/* ---------------------------------------------------------- */}
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Notes libres</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Tout ce qui te semble utile…"
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Prochaine action</label>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="Ex: Rappeler le directeur"
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Date de relance</label>
            <input
              type="date"
              value={nextActionDate}
              onChange={(e) => setNextActionDate(e.target.value)}
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
        </div>

        {/* ---------------------------------------------------------- */}
        {/* Submit                                                     */}
        {/* ---------------------------------------------------------- */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-violet-600 to-cyan-600 text-white rounded-xl font-semibold hover:from-violet-700 hover:to-cyan-700 transition-colors disabled:opacity-50 active:scale-[0.98]"
        >
          {submitting ? (
            <><Loader size={18} className="animate-spin" /> Envoi…</>
          ) : (
            <><Send size={18} /> Soumettre la visite</>
          )}
        </button>
      </form>
    </div>
  );
};

export default NewVisit;