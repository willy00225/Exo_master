import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Home, School, PlusCircle, FileText, User, LogOut,
  Menu, X, ChevronRight
} from 'lucide-react';
import logo from '../../assets/exo_master_logo.png';
import NotificationBell from '../common/NotificationBell';

const CommercialLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { path: '/commercial', icon: Home, label: "Aujourd'hui", shortLabel: "Auj.", end: true },
    { path: '/commercial/schools', icon: School, label: 'Écoles', shortLabel: 'Écoles' },
    { path: '/commercial/new-visit', icon: PlusCircle, label: 'Nouvelle visite', shortLabel: 'Visite' },
    { path: '/commercial/reports', icon: FileText, label: 'Mon point', shortLabel: 'Point' },
    { path: '/commercial/profile', icon: User, label: 'Profil', shortLabel: 'Profil' },
  ];

  const NavContent = () => (
    <>
      <div className="p-6 border-b border-white/10 flex flex-col items-center">
        <img src={logo} alt="EXO MASTER" className="h-14 w-auto mb-2" />
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
          ESPACE COMMERCIAL
        </p>
      </div>

      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 flex items-center justify-center text-white font-semibold shadow-lg">
            {user?.name?.charAt(0) || 'C'}
          </div>
          <div>
            <p className="font-medium text-slate-200 truncate max-w-[120px]">{user?.name}</p>
            <p className="text-xs text-slate-400">Commercial</p>
          </div>
        </div>
        <NotificationBell />
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `relative flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                isActive
                  ? 'bg-gradient-to-r from-violet-600/20 to-cyan-600/20 text-violet-200'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r bg-violet-400" />
                )}
                <item.icon size={20} />
                <span className="flex-1">{item.label}</span>
                <ChevronRight size={16} className="opacity-50" />
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-4 py-3 text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
        >
          <LogOut size={20} />
          <span>Déconnexion</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-full bg-[#0B0E1A] text-white font-sans overflow-hidden">
      {/* Bouton hamburger mobile */}
      <div className="lg:hidden fixed top-0 left-0 z-50 p-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 bg-white/10 rounded-lg text-white active:scale-95"
          aria-label={sidebarOpen ? 'Fermer' : 'Ouvrir'}
        >
          {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar desktop */}
      <aside className="hidden lg:flex w-72 bg-white/5 backdrop-blur-xl border-r border-white/10 flex-col shadow-2xl">
        <NavContent />
      </aside>

      {/* Drawer mobile */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-slate-900/95 backdrop-blur-xl border-r border-white/10 flex flex-col shadow-2xl lg:hidden transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <NavContent />
      </aside>

      {/* Zone principale */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0B0E1A] lg:pl-0 pt-[calc(env(safe-area-inset-top)+3.5rem)] lg:pt-0 pb-20 lg:pb-0">
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </main>
      </div>

      {/* Bottom nav mobile — app-native */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#0B0E1A]/90 backdrop-blur-xl border-t border-white/10 lg:hidden pb-[env(safe-area-inset-bottom)]">
        <div className="flex justify-around items-stretch h-16">
          {navItems.map(({ path, icon: Icon, shortLabel, end }) => (
            <NavLink
              key={path}
              to={path}
              end={end}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center flex-1 h-full text-xs active:scale-95 ${
                  isActive ? 'text-violet-400' : 'text-slate-400'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-1 w-1.5 h-1.5 rounded-full bg-violet-400" />
                  )}
                  <Icon size={20} />
                  <span className="mt-1 whitespace-nowrap">{shortLabel}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};

export default CommercialLayout;