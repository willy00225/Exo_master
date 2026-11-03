import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import {
  LogIn, Mail, Lock, ArrowLeft, UserPlus, Send, CheckCircle,
  Eye, EyeOff, AlertCircle, Loader
} from 'lucide-react';
import logo from '../../assets/exo_master_logo.png';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [resending, setResending] = useState(false);
  const [emailNotVerified, setEmailNotVerified] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const expired = searchParams.get('expired');
  const verified = searchParams.get('verified');
  const urlError = searchParams.get('error');

  const handleResendVerification = async () => {
    if (!email) return;
    setResending(true);
    try {
      await api.post('/auth/resend-verification', { email });
      setVerificationSent(true);
      setEmailNotVerified(false);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Erreur lors du renvoi.');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setVerificationSent(false);
    setEmailNotVerified(false);
    setLoading(true);
    try {
      const loggedUser = await login(email, password);
      // Redirection explicite par rôle (admin / commercial / student)
      // Si login() ne renvoie pas l'utilisateur, on retombe sur '/' qui
      // déclenche la redirection automatique définie dans App.jsx.
      const target = loggedUser
        ? loggedUser.role === 'admin'
          ? '/admin'
          : loggedUser.role === 'commercial'
            ? '/commercial'
            : '/student'
        : '/';
      navigate(target, { replace: true });
    } catch (err) {
      const data = err.response?.data;
      if (data?.code === 'EMAIL_NOT_VERIFIED' || data?.error?.includes('Email non vérifié')) {
        setEmailNotVerified(true);
        setError(data.error);
      } else {
        setError(data?.error || 'Erreur de connexion');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0E1A] flex items-center justify-center p-4 font-sans relative overflow-hidden">
      {/* Fond décoratif — sans animate-pulse pour éviter le tremblement */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-1/3 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl w-full max-w-md p-8"
      >
        {/* Logo */}
        <div className="flex flex-col items-center mb-6">
          <img src={logo} alt="EXO MASTER" className="h-14 w-auto mb-2" />
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            DEVENEZ LE MEILLEUR
          </p>
        </div>

        <h1 className="text-2xl font-bold text-white text-center mb-6 font-space-grotesk">
          Connexion
        </h1>

        {/* Message session expirée */}
        {expired && (
          <div className="bg-amber-500/20 border border-amber-500/30 text-amber-300 p-3 rounded-xl mb-4 text-sm flex items-center gap-2">
            <AlertCircle size={16} />
            Votre session a expiré. Veuillez vous reconnecter.
          </div>
        )}

        {/* Message email vérifié */}
        {verified === 'true' && (
          <div className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 p-3 rounded-xl mb-4 text-sm flex items-center gap-2">
            <CheckCircle size={16} />
            Votre email a été vérifié. Vous pouvez maintenant vous connecter.
          </div>
        )}

        {/* Message lien de vérification invalide */}
        {urlError === 'invalid_token' && (
          <div className="bg-red-500/20 border border-red-500/40 text-red-300 p-3 rounded-xl mb-4 text-sm flex items-center gap-2">
            <AlertCircle size={16} />
            Lien de vérification invalide ou expiré.
          </div>
        )}

        {/* Messages dynamiques — rendu conditionnel simple (plus d'AnimatePresence) */}
        {error && (
          <div className="bg-red-500/20 border border-red-500/50 text-red-200 p-3 rounded-xl mb-4 text-sm flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {verificationSent && (
          <div className="bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 p-3 rounded-xl mb-4 text-sm flex items-center gap-2">
            <CheckCircle size={16} />
            Un nouveau lien de vérification a été envoyé.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              <Mail size={16} className="inline mr-1" />
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all"
              placeholder="exemple@email.com"
              required
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              <Lock size={16} className="inline mr-1" />
              Mot de passe
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition-all pr-12"
                placeholder="Votre mot de passe"
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <div className="text-right">
            <Link to="/forgot-password" className="text-xs text-violet-400 hover:text-violet-300 transition-colors">
              Mot de passe oublié ?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 text-white py-3 rounded-xl font-semibold hover:from-violet-700 hover:to-cyan-700 transition-all disabled:opacity-50 shadow-lg hover:shadow-xl active:scale-[0.98]"
          >
            {loading ? (
              <>
                <Loader size={20} className="animate-spin" /> Connexion...
              </>
            ) : (
              <>
                <LogIn size={20} /> Se connecter
              </>
            )}
          </button>
        </form>

        {/* Bouton renvoyer l'email de vérification */}
        {emailNotVerified && (
          <div className="mt-4 text-center">
            <button
              onClick={handleResendVerification}
              disabled={resending}
              className="inline-flex items-center gap-2 text-sm bg-violet-500/10 hover:bg-violet-500/20 text-violet-300 px-4 py-2 rounded-xl transition-colors disabled:opacity-50"
            >
              <Send size={16} />
              {resending ? 'Envoi...' : 'Renvoyer le lien de vérification'}
            </button>
          </div>
        )}

        <p className="text-slate-400 text-sm text-center mt-6">
          Pas encore de compte ?{' '}
          <Link to="/register" className="text-violet-400 hover:text-violet-300 font-medium transition-colors">
            Inscrivez-vous <UserPlus size={14} className="inline ml-1" />
          </Link>
        </p>

        <div className="mt-4 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-300 transition-colors"
          >
            <ArrowLeft size={14} />
            Retour à l'accueil
          </Link>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;