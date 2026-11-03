import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard, Users, BookOpen, FileText, HelpCircle, CreditCard, Settings,
  LogOut, ChevronRight, Swords, Ticket, Menu, X, Mail, Lightbulb, Database, GraduationCap,
  Eye, Target, Wallet, Gauge, UserCircle, UserPlus
} from 'lucide-react';
import logo from '../../assets/exo_master_logo.png';
import NotificationBell from '../../components/common/NotificationBell';
import AdminSupportButton from '../../components/common/AdminSupportButton';

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({});

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    // =========================
    // Tableau de bord (item)
    // =========================
    { type: 'item', path: '/admin', icon: LayoutDashboard, label: 'Tableau de bord', end: true },

    // =========================
    // Groupe PÉDAGOGIE
    // =========================
    {
      type: 'group',
      key: 'pedagogy',
      icon: BookOpen,
      label: 'Pédagogie',
      basePaths: [
        '/admin/students',
        '/admin/groups',
        '/admin/subjects',
        '/admin/schools',
        '/admin/chapters',
        '/admin/exercises',
        '/admin/quizzes',
        '/admin/question-bank',
        '/admin/challenges',
        '/admin/tips',
      ],
      children: [
        { path: '/admin/students', icon: Users, label: 'Élèves' },
        { path: '/admin/groups', icon: Users, label: 'Classes' },
        { path: '/admin/subjects', icon: GraduationCap, label: 'Matières' },
        { path: '/admin/schools', icon: GraduationCap, label: 'Écoles' },
        { path: '/admin/chapters', icon: BookOpen, label: 'Chapitres' },
        { path: '/admin/exercises', icon: FileText, label: 'Exercices' },
        { path: '/admin/quizzes', icon: HelpCircle, label: 'Quiz' },
        { path: '/admin/question-bank', icon: Database, label: 'Banque de questions' },
        { path: '/admin/challenges', icon: Swords, label: 'Challenges' },
        { path: '/admin/tips', icon: Lightbulb, label: 'Astuces' },
      ],
    },

    // =========================
    // Groupe COMMERCIAUX (regroupe tout ce qui concerne les commerciaux, y compris les formulaires terrain)
    // =========================
    {
      type: 'group',
      key: 'commercial',
      icon: Users,
      label: 'Commerciaux',
      basePaths: ['/admin/commercial', '/admin/forms'],
      children: [
        { path: '/admin/commercial', icon: Gauge, label: "Vue d'ensemble", end: true },
        { path: '/admin/commercial/list', icon: UserCircle, label: 'Mes commerciaux' },
        { path: '/admin/commercial/add', icon: UserPlus, label: 'Ajouter un commercial' },
        { path: '/admin/commercial/visits', icon: Eye, label: 'Visites terrain' },
        { path: '/admin/commercial/objectives', icon: Target, label: 'Objectifs' },
        { path: '/admin/commercial/commissions', icon: Wallet, label: 'Commissions' },
        { path: '/admin/forms', icon: FileText, label: 'Formulaires terrain' },
      ],
    },

    // =========================
    // Groupe SYSTÈME
    // =========================
    {
      type: 'group',
      key: 'system',
      icon: Settings,
      label: 'Système',
      basePaths: [
        '/admin/payments',
        '/admin/invitations',
        '/admin/settings',
        '/admin/support',
      ],
      children: [
        { path: '/admin/payments', icon: CreditCard, label: 'Paiements' },
        { path: '/admin/invitations', icon: Mail, label: 'Invitations' },
        { path: '/admin/settings', icon: Settings, label: 'Paramètres' },
        { path: '/admin/support', icon: Ticket, label: 'Support' },
      ],
    },
  ];

  // Auto-ouvrir le(s) groupe(s) correspondant à la route courante
  useEffect(() => {
    navItems.forEach((item) => {
      if (item.type === 'group') {
        const paths = item.basePaths || (item.basePath ? [item.basePath] : []);
        if (paths.some((p) => location.pathname.startsWith(p))) {
          setOpenGroups((prev) => ({ ...prev, [item.key]: true }));
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const toggleGroup = (key) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const NavContent = () => (
    <>
      {/* Logo */}
      <div className="p-6 border-b border-white/10 flex flex-col items-center">
        <img src={logo} alt="EXO MASTER" className="h-14 w-auto mb-2" />
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
          DEVENEZ LE MEILLEUR
        </p>
      </div>

      {/* Profil utilisateur + notifications */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-r from-violet-600 to-cyan-600 flex items-center justify-center text-white font-semibold shadow-lg">
            {user?.name?.charAt(0) || 'A'}
          </div>
          <div>
            <p className="font-medium text-slate-200">{user?.name}</p>
            <p className="text-xs text-slate-400">Administrateur</p>
          </div>
        </div>
        <NotificationBell />
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          // ---- Item simple ----
          if (item.type === 'item') {
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-gradient-to-r from-violet-600/20 to-cyan-600/20 text-violet-200 border-l-2 border-violet-400 shadow-sm'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                  }`
                }
              >
                <item.icon size={20} />
                <span className="flex-1">{item.label}</span>
                <ChevronRight size={16} className="opacity-50" />
              </NavLink>
            );
          }

          // ---- Groupe accordéon ----
          const isOpen = !!openGroups[item.key];
          const paths = item.basePaths || (item.basePath ? [item.basePath] : []);
          const isGroupActive = paths.some((p) => location.pathname.startsWith(p));

          return (
            <div key={item.key}>
              {/* Parent */}
              <button
                type="button"
                onClick={() => toggleGroup(item.key)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors w-full text-left ${
                  isGroupActive
                    ? 'text-violet-200'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
                aria-expanded={isOpen}
              >
                <item.icon size={20} className={isGroupActive ? 'text-violet-400' : ''} />
                <span className="flex-1">{item.label}</span>
                <ChevronRight
                  size={16}
                  className={`opacity-60 transition-transform duration-200 ${
                    isOpen ? 'rotate-90' : ''
                  }`}
                />
              </button>

              {/* Enfants */}
              {isOpen && (
                <div className="mt-1 ml-4 pl-3 border-l border-white/10 space-y-1">
                  {item.children.map((child) => (
                    <NavLink
                      key={child.path}
                      to={child.path}
                      end={child.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                          isActive
                            ? 'bg-gradient-to-r from-violet-600/20 to-cyan-600/20 text-violet-200 border-l-2 border-violet-400 -ml-[13px] pl-[11px]'
                            : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                        }`
                      }
                    >
                      <child.icon size={14} />
                      <span className="flex-1">{child.label}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Déconnexion */}
      <div className="p-4 border-t border-white/10">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-4 py-3 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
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
          className="p-2 bg-white/10 rounded-lg text-white active:scale-95 transition-transform"
          aria-label={sidebarOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
        >
          {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Overlay mobile */}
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
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-slate-900/95 backdrop-blur-xl border-r border-white/10 flex flex-col shadow-2xl lg:hidden transition-transform duration-300 ease-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-hidden={!sidebarOpen}
      >
        <NavContent />
      </aside>

      {/* Zone principale */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0B0E1A] lg:pl-0 pt-14 lg:pt-0">
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </main>

        <footer className="border-t border-white/10 bg-white/5 backdrop-blur-md px-4 md:px-8 py-4">
          <div className="flex flex-col md:flex-row md:justify-between items-center text-sm text-slate-400 gap-2">
            <p>© 2026 EXO MASTER. Tous droits réservés.</p>
            <p className="flex items-center gap-2">
              <span>par <strong className="font-semibold text-violet-400">CREATIX</strong></span>
              <span className="hidden md:inline w-1 h-1 bg-slate-600 rounded-full"></span>
              <span className="hidden md:inline">Version 1.0.0</span>
            </p>
          </div>
        </footer>
      </div>

      {/* Support technique admin */}
      <AdminSupportButton />
    </div>
  );
};

export default AdminLayout;