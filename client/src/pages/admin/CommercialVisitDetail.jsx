import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Loader, AlertCircle, CheckCircle, XCircle, MapPin,
  Camera, User, Mail, Phone, FileText
} from 'lucide-react';
import api from '../../services/api';

// Parse sécurisé du JSON (answers peut être string, objet, ou invalide)
const safeParseAnswers = (answers) => {
  if (!answers) return {};
  if (typeof answers === 'object') return answers;
  try {
    const parsed = JSON.parse(answers);
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
};

const CommercialVisitDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [savingContract, setSavingContract] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // État contrôlé pour la valeur du contrat (initialisé dès que les données arrivent)
  const [contractValue, setContractValue] = useState('');

  const fetchDetail = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.get(`/admin/commercial/visits/${id}`);
      setData(res.data);
      setContractValue(res.data?.visit?.contract_value ?? '');
    } catch (err) {
      console.error(err);
      if (err.response?.status === 404) {
        setLoadError('Visite introuvable.');
      } else {
        setLoadError('Impossible de charger cette visite. Veuillez réessayer.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleValidate = async () => {
    if (actionLoading) return;
    setActionLoading(true);
    setMessage({ type: '', text: '' });
    try {
      await api.put(`/admin/commercial/visits/${id}/validate`);
      setMessage({ type: 'success', text: 'Visite validée.' });
      fetchDetail();
      setTimeout(() => setMessage({ type: '', text: '' }), 2500);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Erreur lors de la validation.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (actionLoading) return;
    const reason = window.prompt('Raison du rejet :');
    if (reason === null) return;
    setActionLoading(true);
    setMessage({ type: '', text: '' });
    try {
      await api.put(`/admin/commercial/visits/${id}/reject`, { reason });
      setMessage({ type: 'success', text: 'Visite rejetée.' });
      fetchDetail();
      setTimeout(() => setMessage({ type: '', text: '' }), 2500);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Erreur lors du rejet.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveContract = async () => {
    if (savingContract) return;
    setSavingContract(true);
    setMessage({ type: '', text: '' });
    try {
      await api.put(`/admin/commercial/visits/${id}/contract`, {
        contract_value: contractValue || null,
      });
      setMessage({ type: 'success', text: 'Valeur du contrat enregistrée.' });
      fetchDetail();
      setTimeout(() => setMessage({ type: '', text: '' }), 2500);
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Erreur lors de l\'enregistrement.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } finally {
      setSavingContract(false);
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

  if (loadError || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <AlertCircle size={48} className="text-red-400" />
        <p className="text-slate-400 text-lg">{loadError || 'Visite introuvable.'}</p>
        <div className="flex gap-3">
          <Link
            to="/admin/commercial/visits"
            className="px-4 py-2 bg-white/10 text-slate-300 rounded-lg hover:bg-white/20 transition-colors"
          >
            Retour
          </Link>
          <button
            onClick={fetchDetail}
            className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  const { visit, fields = [] } = data;
  const answers = safeParseAnswers(visit.answers);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* En-tête */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={() => navigate('/admin/commercial/visits')}
          className="p-2 rounded-lg bg-white/5 border border-white/10 text-slate-400 hover:text-white transition-colors"
          aria-label="Retour"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold text-white font-space-grotesk truncate">
            {visit.prospect_name || 'École inconnue'}
          </h1>
          <p className="text-slate-400 text-sm">
            Visite du {new Date(visit.visit_date).toLocaleString('fr-FR')}
          </p>
        </div>
        <span className={`text-sm px-3 py-1 rounded-full ${
          visit.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
          visit.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
          'bg-amber-500/20 text-amber-400'
        }`}>
          {visit.status === 'approved' ? 'Validée' :
           visit.status === 'rejected' ? 'Rejetée' : 'En attente'}
        </span>
      </div>

      {/* Message inline */}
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

      {/* Valeur du contrat (si signé) */}
      {visit.outcome === 'signed' && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4">
          <label className="block text-sm font-medium text-emerald-300 mb-2">
            Valeur du contrat signé (FCFA)
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              value={contractValue}
              onChange={(e) => setContractValue(e.target.value)}
              placeholder="Ex: 500000"
              disabled={savingContract}
              className="flex-1 px-4 py-2 bg-white/5 border border-white/20 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
            />
            <button
              onClick={handleSaveContract}
              disabled={savingContract}
              className="px-4 py-2 bg-emerald-500 text-white rounded-lg font-medium hover:bg-emerald-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {savingContract ? (
                <><Loader size={14} className="animate-spin" /> …</>
              ) : (
                'Enregistrer'
              )}
            </button>
          </div>
          {visit.contract_value && (
            <p className="text-xs text-emerald-400 mt-2">
              Enregistré : {parseInt(visit.contract_value).toLocaleString('fr-FR')} FCFA
            </p>
          )}
        </div>
      )}

      {/* Actions */}
      {visit.status === 'pending' && (
        <div className="flex gap-2">
          <button
            onClick={handleValidate}
            disabled={actionLoading}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {actionLoading ? (
              <><Loader size={18} className="animate-spin" /> Traitement…</>
            ) : (
              <><CheckCircle size={18} /> Valider</>
            )}
          </button>
          <button
            onClick={handleReject}
            disabled={actionLoading}
            className="flex-1 flex items-center justify-center gap-2 py-3 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <XCircle size={18} /> Rejeter
          </button>
        </div>
      )}

      {visit.rejection_reason && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 p-3 rounded-xl text-sm">
          <strong>Raison du rejet :</strong> {visit.rejection_reason}
        </div>
      )}

      {/* Commerçant + École */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-slate-300 mb-3 uppercase">Commercial</h2>
          <div className="space-y-2 text-sm">
            <p className="text-white flex items-center gap-2"><User size={14} className="text-slate-500" /> {visit.commercial_name}</p>
            <p className="text-slate-400 flex items-center gap-2"><Mail size={14} className="text-slate-500" /> {visit.commercial_email}</p>
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-slate-300 mb-3 uppercase">École</h2>
          <div className="space-y-2 text-sm">
            <p className="text-white flex items-center gap-2"><FileText size={14} className="text-slate-500" /> {visit.prospect_name}</p>
            {visit.prospect_city && <p className="text-slate-400 flex items-center gap-2"><MapPin size={14} className="text-slate-500" /> {visit.prospect_city}</p>}
            {visit.prospect_contact && <p className="text-slate-400 flex items-center gap-2"><User size={14} className="text-slate-500" /> {visit.prospect_contact}</p>}
            {visit.prospect_phone && <p className="text-slate-400 flex items-center gap-2"><Phone size={14} className="text-slate-500" /> {visit.prospect_phone}</p>}
          </div>
        </div>
      </div>

      {/* Photo */}
      {visit.photo_url && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-slate-300 mb-3 uppercase flex items-center gap-2">
            <Camera size={14} /> Photo de la visite
          </h2>
          <img
            src={`${api.defaults.baseURL.replace('/api', '')}${visit.photo_url}`}
            alt="Visite"
            className="rounded-lg max-h-96 mx-auto"
          />
        </div>
      )}

      {/* GPS */}
      {visit.gps_lat && visit.gps_lng && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-slate-300 mb-3 uppercase flex items-center gap-2">
            <MapPin size={14} /> Localisation GPS
          </h2>
          <p className="text-sm text-slate-300">
            Lat: {visit.gps_lat}, Lng: {visit.gps_lng}
            {visit.gps_accuracy && <span className="text-slate-500"> (±{Math.round(visit.gps_accuracy)}m)</span>}
          </p>
          <a
            href={`https://www.google.com/maps?q=${visit.gps_lat},${visit.gps_lng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-block mt-2 text-sm text-violet-400 hover:text-violet-300 hover:underline"
          >
            Ouvrir dans Google Maps →
          </a>
        </div>
      )}

      {/* Informations générales */}
      <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4">
        <h2 className="text-sm font-semibold text-slate-300 mb-3 uppercase">Informations</h2>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-slate-400">Type</p>
            <p className="text-white">{visit.visit_type || '—'}</p>
          </div>
          <div>
            <p className="text-slate-400">Issue</p>
            <p className="text-white">{visit.outcome || '—'}</p>
          </div>
          {visit.duration_minutes && (
            <div>
              <p className="text-slate-400">Durée</p>
              <p className="text-white">{visit.duration_minutes} min</p>
            </div>
          )}
        </div>
      </div>

      {/* Réponses au formulaire */}
      {fields.length > 0 && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-slate-300 mb-3 uppercase">
            Réponses ({visit.form_name || 'formulaire'})
          </h2>
          <div className="space-y-3">
            {fields.map((f) => {
              const val = answers[f.id];
              if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) return null;
              return (
                <div key={f.id} className="border-b border-white/10 pb-2 last:border-0">
                  <p className="text-xs text-slate-400 mb-0.5">{f.label}</p>
                  <p className="text-white text-sm">
                    {Array.isArray(val) ? val.join(', ') : String(val)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Notes */}
      {visit.notes && (
        <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-slate-300 mb-2 uppercase">Notes</h2>
          <p className="text-slate-300 text-sm whitespace-pre-wrap">{visit.notes}</p>
        </div>
      )}

      {/* Next action */}
      {visit.next_action && (
        <div className="bg-violet-500/10 border border-violet-500/30 rounded-2xl p-4">
          <h2 className="text-sm font-semibold text-violet-300 mb-1 uppercase">Prochaine action</h2>
          <p className="text-white">{visit.next_action}</p>
          {visit.next_action_date && (
            <p className="text-xs text-slate-400 mt-1">
              Prévue le {new Date(visit.next_action_date).toLocaleDateString('fr-FR')}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default CommercialVisitDetail;