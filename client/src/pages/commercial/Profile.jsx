import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Phone, MapPin, Percent, Calendar, Loader, LogOut, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const Profile = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/commercial/profile');
      setProfile(res.data);
    } catch (err) {
      console.error(err);
      setError('Impossible de charger votre profil.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="animate-spin text-violet-400" size={32} />
        <span className="ml-3 text-slate-400 text-lg">Chargement…</span>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <AlertCircle size={48} className="text-red-400" />
        <p className="text-slate-400 text-lg">{error || 'Profil introuvable.'}</p>
        <button
          onClick={fetchProfile}
          className="bg-gradient-to-r from-violet-600 to-cyan-600 text-white px-5 py-2.5 rounded-lg font-medium hover:shadow-lg active:scale-95 transition-all"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white font-space-grotesk">Mon profil</h1>
      </div>

      <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-600 to-cyan-600 flex items-center justify-center text-white text-2xl font-bold">
            {profile.name?.charAt(0) || 'C'}
          </div>
          <div>
            <p className="text-xl font-bold text-white">{profile.name}</p>
            <p className="text-sm text-slate-400">Commercial</p>
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/10">
          <div className="flex items-center gap-3 text-slate-300">
            <Mail size={18} className="text-slate-500" />
            <span>{profile.email}</span>
          </div>
          {profile.phone && (
            <div className="flex items-center gap-3 text-slate-300">
              <Phone size={18} className="text-slate-500" />
              <span>{profile.phone}</span>
            </div>
          )}
          {profile.zone && (
            <div className="flex items-center gap-3 text-slate-300">
              <MapPin size={18} className="text-slate-500" />
              <span>{profile.zone}</span>
            </div>
          )}
          {profile.commission_rate > 0 && (
            <div className="flex items-center gap-3 text-slate-300">
              <Percent size={18} className="text-slate-500" />
              <span>Commission : {profile.commission_rate}%</span>
            </div>
          )}
          {profile.hired_at && (
            <div className="flex items-center gap-3 text-slate-300">
              <Calendar size={18} className="text-slate-500" />
              <span>Depuis le {new Date(profile.hired_at).toLocaleDateString('fr-FR')}</span>
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 rounded-xl font-semibold transition-colors active:scale-95"
      >
        <LogOut size={18} />
        Se déconnecter
      </button>
    </div>
  );
};

export default Profile;