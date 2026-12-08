import { useEffect, useRef, useState, type FormEvent } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  CheckCircle2,
  ClipboardEdit,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  Lock,
  LogOut,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  User as UserIcon,
  Users,
  XCircle,
} from 'lucide-react';
import {
  FIREBASE_CONNECTION_INFO,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../services/firebase';
import {
  checkAdminAuthorization,
  saveTournamentConfig,
  seedSampleTournament,
} from '../services/tournamentService';
import type {
  ActiveGroupFilter,
  AdminUser,
  AuditLogEntry,
  MatchDocument,
  Standing,
  Team,
  TournamentConfig,
  TournamentStage,
} from '../types/tournament';
import {
  DEFAULT_ADMIN_ID,
  formatAdminDisplayId,
  resolveAdminLoginEmail,
} from '../utils/adminAuth';
import {
  DEFAULT_POINTS_TABLE,
  DEFAULT_TOURNAMENT_CONFIG,
  compareStandings,
  getPlacementPoints,
  normalizeActiveGroup,
} from '../utils/scoring';
import { AuditLogPanel } from './admin/AuditLogPanel';
import { MatchEntryPanel } from './admin/MatchEntryPanel';
import { SettingsAndExportPanel } from './admin/SettingsAndExportPanel';
import { TeamManagementPanel } from './admin/TeamManagementPanel';
import { WinnerControlPanel } from './admin/WinnerControlPanel';

type AdminTab = 'matches' | 'teams' | 'settings' | 'audit' | 'winner';

interface AdminDashboardProps {
  onNavigateLive: () => void;
}

export function AdminDashboard({ onNavigateLive }: AdminDashboardProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminIdentifier, setAdminIdentifier] = useState(DEFAULT_ADMIN_ID);
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('matches');
  const [config, setConfig] = useState<TournamentConfig>(DEFAULT_TOURNAMENT_CONFIG);
  const [teams, setTeams] = useState<Team[]>([]);
  const [matches, setMatches] = useState<MatchDocument[]>([]);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [dbLoaded, setDbLoaded] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [applying10Pt, setApplying10Pt] = useState(false);
  const migrated10PtRef = useRef(false);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3600);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setIsAuthorized(false);
        setAuthReady(true);
        setCheckingAuth(false);
        return;
      }

      setCheckingAuth(true);
      try {
        const ok = await checkAdminAuthorization(nextUser.email);
        const isPasswordProvider = nextUser.providerData.some((p) => p.providerId === 'password');
        setIsAuthorized(ok && (Boolean(nextUser.emailVerified) || isPasswordProvider));
      } catch (err) {
        setIsAuthorized(false);
        setAuthError(err instanceof Error ? err.message : 'Authorization check failed.');
      } finally {
        setAuthReady(true);
        setCheckingAuth(false);
      }
    });
    return unsub;
  }, []);

  // Attach Firestore listeners only when auth is ready and user is an authorized admin
  useEffect(() => {
    if (!authReady || !user || !isAuthorized) return;

    const unsubConfig = onSnapshot(
      doc(db, 'tournament', 'config'),
      (snap) => {
        if (snap.exists()) {
          setConfig({
            ...DEFAULT_TOURNAMENT_CONFIG,
            ...(snap.data() as Partial<TournamentConfig>),
          });
        } else {
          setConfig(DEFAULT_TOURNAMENT_CONFIG);
        }
        setDbLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'tournament/config')
    );

    const unsubTeams = onSnapshot(
      query(collection(db, 'teams'), limit(60)),
      (snap) => {
        setTeams(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Team, 'id'>) })));
        setDbLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'teams')
    );

    const unsubMatches = onSnapshot(
      query(collection(db, 'matches'), orderBy('matchNumber', 'asc'), limit(60)),
      (snap) => {
        setMatches(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MatchDocument, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'matches')
    );

    const unsubStandings = onSnapshot(
      query(collection(db, 'standings'), limit(60)),
      (snap) => {
        const sorted = snap.docs
          .map((d) => d.data() as Standing)
          .sort(compareStandings)
          .map((s, idx) => ({ ...s, rank: idx + 1 }));
        setStandings(sorted);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'standings')
    );

    const unsubAdmins = onSnapshot(
      query(collection(db, 'admins'), limit(30)),
      (snap) => {
        setAdmins(snap.docs.map((d) => d.data() as AdminUser));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'admins')
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setAuditLogs(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs')
    );

    return () => {
      unsubConfig();
      unsubTeams();
      unsubMatches();
      unsubStandings();
      unsubAdmins();
      unsubLogs();
    };
  }, [authReady, user, isAuthorized]);

  // Automatically upgrade legacy 15-pt Firestore config to Official BGMI 10-Point System
  useEffect(() => {
    if (!dbLoaded || !isAuthorized || !user?.email || migrated10PtRef.current) return;
    if (getPlacementPoints(1, config.pointsTable) === 15) {
      migrated10PtRef.current = true;
      void saveTournamentConfig(
        { ...config, pointsTable: { ...DEFAULT_POINTS_TABLE }, killPoint: 1 },
        user.email,
        'Updated scoring to Official BGMI 10-Point System (10,6,5,4,3,2,1,1 + 1 pt/kill)',
        { teams, matches }
      )
        .then(() => {
          showToast('Updated scoring to BGMI 10-Pt System (1st = 10 pts)', 'success');
        })
        .catch(() => {
          migrated10PtRef.current = false;
        });
    }
  }, [dbLoaded, isAuthorized, user?.email, config, teams, matches]);

  const handleManualSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const resolvedEmail = resolveAdminLoginEmail(adminIdentifier);
    if (!resolvedEmail || !adminPassword) {
      setAuthError('Enter both Admin ID and password.');
      return;
    }

    setSigningIn(true);
    try {
      await signInWithEmailAndPassword(auth, resolvedEmail, adminPassword);
      setAdminPassword('');
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: string }).code) : '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Email/Password login is not enabled yet in Firebase Console -> Authentication -> Sign-in method.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAuthError('Invalid Admin ID or password. Please verify your credentials and try again.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Too many failed attempts. Wait a minute before trying again.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while signing in. Check your internet connection.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Admin sign-in failed.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleQuickSeed = async () => {
    if (!user?.email || seeding) return;
    setSeeding(true);
    try {
      await seedSampleTournament(teams, matches, user.email);
      showToast('18 sample teams and 3 matches published to Firestore', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Seed failed', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleStageSwitch = async (stage: TournamentStage) => {
    if (!user?.email || stage === config.stage) return;
    try {
      const nextActiveGroup: ActiveGroupFilter = stage === 'Final' ? 'ALL' : normalizeActiveGroup(config.activeGroup, 'ALL');
      await saveTournamentConfig(
        { ...config, stage, activeGroup: nextActiveGroup },
        user.email,
        `Switched tournament stage to ${stage}`
      );
      showToast(`Live display switched to ${stage} stage`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to switch stage', 'error');
    }
  };

  const handleGroupBroadcastSwitch = async (nextGroup: ActiveGroupFilter) => {
    if (!user?.email || nextGroup === normalizeActiveGroup(config.activeGroup, 'ALL')) return;
    try {
      await saveTournamentConfig(
        { ...config, activeGroup: nextGroup },
        user.email,
        nextGroup === 'ALL'
          ? 'Switched Qualifier live display to All Groups'
          : `Switched Qualifier live display to Group ${nextGroup}`
      );
      showToast(
        nextGroup === 'ALL' ? 'Live display showing All Groups' : `Live display showing Group ${nextGroup}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to switch group', 'error');
    }
  };

  const handleQuickToggleLiveVisible = async () => {
    if (!user?.email) return;
    const nextLive = !config.liveVisible;
    try {
      await saveTournamentConfig(
        { ...config, liveVisible: nextLive },
        user.email,
        nextLive
          ? 'Switched public display to LIVE leaderboard'
          : 'Switched public display to STARTING SOON screen'
      );
      showToast(
        nextLive ? 'Public display is now LIVE' : 'Public display switched to Starting Soon',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to toggle public screen', 'error');
    }
  };

  const handleApplyOfficial10Pt = async () => {
    if (!user?.email || applying10Pt) return;
    setApplying10Pt(true);
    try {
      await saveTournamentConfig(
        { ...config, pointsTable: { ...DEFAULT_POINTS_TABLE }, killPoint: 1 },
        user.email,
        'Applied Official BGMI 10-Point System (10,6,5,4,3,2,1,1 + 1 pt/kill)',
        { teams, matches }
      );
      showToast('Applied 10-Point System (1st = 10 pts, 1 pt/kill) & recalculated standings', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to apply 10-point system', 'error');
    } finally {
      setApplying10Pt(false);
    }
  };

  // Auth loading state
  if (!authReady || checkingAuth) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-neutral-100 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#E6007E] border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-neutral-400">Verifying admin session...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated gate (Manual Admin ID & Password login)
  if (!user) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-neutral-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-neutral-800 bg-neutral-900/95 p-7 space-y-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/CEWHITE_cf95a697.png"
              alt="Coreegin logo"
              className="h-10 w-auto bg-white rounded-md px-2 py-1"
            />
            <div>
              <h1 className="font-esports font-bold text-lg text-white">Tournament Admin Desk</h1>
              <p className="text-xs text-neutral-400">BGMI College Carnival 2026</p>
            </div>
          </div>

          <p className="text-sm text-neutral-300 leading-relaxed">
            Enter your organizer Admin ID and password to manage squads, enter match placements, and publish live standings.
          </p>

          {authError && (
            <div
              role="alert"
              data-testid="admin-auth-error"
              className="rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleManualSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-id-input" className="block text-xs font-semibold text-neutral-300">
                Admin ID
              </label>
              <div className="relative">
                <UserIcon
                  className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-id-input"
                  data-testid="admin-id-input"
                  type="text"
                  autoComplete="username"
                  value={adminIdentifier}
                  onChange={(e) => setAdminIdentifier(e.target.value)}
                  placeholder="carnivaladmin"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-neutral-950 border border-neutral-700 focus:border-[#E6007E] focus:outline-none text-sm text-white placeholder:text-neutral-600"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-password-input" className="block text-xs font-semibold text-neutral-300">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="admin-password-input"
                  data-testid="admin-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-neutral-950 border border-neutral-700 focus:border-[#E6007E] focus:outline-none text-sm text-white placeholder:text-neutral-600"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="submit"
                data-testid="admin-login-submit"
                disabled={signingIn}
                className="w-full py-3 px-4 rounded-xl bg-[#E6007E] hover:bg-pink-500 disabled:opacity-60 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                {signingIn ? 'Signing in...' : 'Sign In to Admin Desk'}
              </button>
              <button
                type="button"
                onClick={onNavigateLive}
                className="w-full py-2.5 px-4 rounded-xl border border-neutral-700 hover:bg-neutral-800 text-neutral-300 text-xs font-semibold transition-colors"
              >
                Return to Public Live Display
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Unauthorized signed-in user gate
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-neutral-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-red-900/50 bg-neutral-900/90 p-7 space-y-5">
          <div className="flex items-center gap-3 text-red-400">
            <ShieldAlert className="w-7 h-7 shrink-0" aria-hidden="true" />
            <h1 className="text-lg font-bold">Access Restricted</h1>
          </div>
          <p className="text-sm text-neutral-300 leading-relaxed">
            Signed in as <strong className="text-white">{user.email}</strong>, which is not on the tournament administrator allowlist.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 py-2.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-bold text-white"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={onNavigateLive}
              className="flex-1 py-2.5 rounded-lg border border-neutral-700 hover:bg-neutral-800 text-xs font-semibold text-neutral-300"
            >
              View Live Display
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof ClipboardEdit }> = [
    { id: 'matches', label: 'Match Entry', icon: ClipboardEdit },
    { id: 'teams', label: `Teams (${teams.length}/40)`, icon: Users },
    { id: 'settings', label: 'Settings & Export', icon: Settings },
    { id: 'audit', label: 'Audit Log', icon: History },
    { id: 'winner', label: 'Winner Reveal', icon: Trophy },
  ];

  return (
    <div className="min-h-screen bg-[#0B0D12] text-neutral-100 flex flex-col lg:flex-row">
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-xl flex items-center gap-2.5 text-sm font-semibold ${
            toast.type === 'error'
              ? 'bg-red-950 border-red-500/60 text-red-200'
              : 'bg-neutral-900 border-emerald-500/60 text-emerald-300'
          }`}
        >
          {toast.type === 'error' ? (
            <XCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Sidebar */}
      <aside className="no-print w-full lg:w-[250px] bg-[#10131B] border-b lg:border-b-0 lg:border-r border-neutral-800 p-4 flex flex-col justify-between gap-4 shrink-0">
        <div className="space-y-5">
          <div className="flex items-center gap-3 px-1">
            <img
              src="/assets/aistudio/CEWHITE_cf95a697.png"
              alt="Coreegin logo"
              className="h-9 w-auto bg-white rounded px-1.5 py-0.5"
            />
            <div className="min-w-0">
              <div className="font-esports text-xs font-bold text-pink-400 truncate">
                CARNIVAL 2026
              </div>
              <div className="text-xs font-semibold text-neutral-300 truncate">Admin Control</div>
            </div>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto" aria-label="Admin navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#E6007E]/15 text-pink-300 border border-[#E6007E]/40'
                      : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block border-t border-neutral-800 pt-4 space-y-2.5">
          <div className="rounded-lg bg-neutral-950 border border-neutral-800 p-2.5 space-y-1 text-[11px]">
            <div className="font-semibold text-emerald-400">Firebase Live Sync</div>
            <div className="text-neutral-400 truncate" title={FIREBASE_CONNECTION_INFO.projectId}>
              Project: <span className="text-neutral-200 font-mono">{FIREBASE_CONNECTION_INFO.projectId}</span>
            </div>
            <div className="text-neutral-400 truncate" title={FIREBASE_CONNECTION_INFO.databaseId}>
              DB: <span className="text-neutral-200 font-mono">{FIREBASE_CONNECTION_INFO.databaseId}</span>
            </div>
          </div>
          <div className="text-xs text-neutral-400 truncate" title={user.email || ''}>
            Admin: <span className="text-neutral-200 font-semibold">{formatAdminDisplayId(user.email)}</span>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-2 px-3 rounded-lg border border-neutral-800 hover:bg-neutral-800 text-xs font-semibold text-neutral-300 inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="no-print flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="border-b border-neutral-800 bg-[#0E1118] px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
            <span className="text-white font-bold">{config.name}</span>
            <span aria-hidden="true">/</span>
            <span>Match {config.currentMatch} of {config.totalMatches}</span>
            <span aria-hidden="true">/</span>
            <span className={config.liveVisible ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
              {config.liveVisible ? 'Live Screen Active' : 'Starting Soon Active'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Qualifier vs Final Stage Switcher */}
            <div
              className="inline-flex items-center rounded-lg bg-neutral-950 border border-neutral-800 p-0.5"
              role="group"
              aria-label="Tournament stage"
            >
              {(['Qualifier', 'Final'] as const).map((stageOption) => {
                const active = config.stage === stageOption;
                return (
                  <button
                    key={stageOption}
                    type="button"
                    onClick={() => handleStageSwitch(stageOption)}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? stageOption === 'Final'
                          ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-neutral-950'
                          : 'bg-[#E6007E] text-white'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {stageOption}
                  </button>
                );
              })}
            </div>

            {/* Qualifier Group Broadcast Switcher */}
            {config.stage === 'Qualifier' && (
              <div
                className="inline-flex items-center rounded-lg bg-neutral-950 border border-neutral-800 p-0.5"
                role="group"
                aria-label="Broadcast group"
              >
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'A', label: 'Grp A' },
                    { id: 'B', label: 'Grp B' },
                  ] as const
                ).map((gOpt) => {
                  const currentGroup = normalizeActiveGroup(config.activeGroup, 'ALL');
                  const active = currentGroup === gOpt.id;
                  return (
                    <button
                      key={gOpt.id}
                      type="button"
                      onClick={() => handleGroupBroadcastSwitch(gOpt.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#D4AF37] text-neutral-950'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      {gOpt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 1-Click Live Leaderboard vs Starting Soon Switch */}
            <button
              type="button"
              onClick={handleQuickToggleLiveVisible}
              title="Toggle public display between Live Leaderboard and Starting Soon stand-by screen"
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                config.liveVisible
                  ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-600/30'
                  : 'bg-amber-500/20 border-amber-500/60 text-amber-300 hover:bg-amber-500/30'
              }`}
            >
              {config.liveVisible ? (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Live Screen: ON
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  Starting Soon: ON
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onNavigateLive}
              className="px-3.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900 hover:border-pink-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-pink-400" aria-hidden="true" />
              Open Live Display
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="lg:hidden px-3 py-2 rounded-lg border border-neutral-700 text-xs text-neutral-300"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-5 max-w-[1440px] w-full mx-auto">
          {/* Prompt to apply Official 10-Point System if Firestore still uses another table */}
          {dbLoaded && (getPlacementPoints(1, config.pointsTable) !== 10 || config.killPoint !== 1) && (
            <div className="rounded-xl border border-pink-500/50 bg-pink-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-neutral-200">
                <strong className="text-pink-300">
                  Scoring mismatch (1st = {getPlacementPoints(1, config.pointsTable)} pts, Kill = {config.killPoint} pt):
                </strong>{' '}
                Switch your live database to the BGMI Official 10-Point System (10, 6, 5, 4, 3, 2, 1, 1 + 1 pt/kill).
              </div>
              <button
                type="button"
                onClick={handleApplyOfficial10Pt}
                disabled={applying10Pt}
                className="px-4 py-2 rounded-lg bg-[#E6007E] hover:bg-pink-500 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {applying10Pt ? 'Updating...' : 'Apply 10-Pt System (1st = 10 pts)'}
              </button>
            </div>
          )}

          {/* Prompt to seed Firestore if empty */}
          {dbLoaded && teams.length === 0 && (
            <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-neutral-200">
                <strong className="text-[#F5D77F]">Firestore database is empty.</strong> Initialize the 18 sample Carnival 2026 teams and 3 completed matches to start testing immediately.
              </div>
              <button
                type="button"
                onClick={handleQuickSeed}
                disabled={seeding}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e5c150] text-neutral-950 text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {seeding ? 'Seeding...' : 'Seed 18 Sample Teams'}
              </button>
            </div>
          )}

          {activeTab === 'matches' && (
            <MatchEntryPanel
              config={config}
              teams={teams}
              matches={matches}
              actorEmail={user.email || ''}
              onToast={showToast}
            />
          )}

          {activeTab === 'teams' && (
            <TeamManagementPanel
              teams={teams}
              matches={matches}
              config={config}
              actorEmail={user.email || ''}
              onToast={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsAndExportPanel
              config={config}
              teams={teams}
              matches={matches}
              standings={standings}
              admins={admins}
              actorEmail={user.email || ''}
              onToast={showToast}
            />
          )}

          {activeTab === 'audit' && <AuditLogPanel logs={auditLogs} />}

          {activeTab === 'winner' && (
            <WinnerControlPanel
              config={config}
              teams={teams}
              standings={standings}
              actorEmail={user.email || ''}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Print-Only Clean Standings Table for PDF Export */}
      <div className="hidden print:block p-8 text-black bg-white w-full">
        <h1 className="text-2xl font-bold">{config.name} — Official Standings</h1>
        <p className="text-sm mb-4">
          SIES (Nerul) College Carnival 2026 · Powered by Coreegin · Prize Pool {config.prizePool}
        </p>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th className="py-2">Rank</th>
              <th className="py-2">Tag</th>
              <th className="py-2">Team Name</th>
              <th className="py-2 text-right">MP</th>
              <th className="py-2 text-right">WWCD</th>
              <th className="py-2 text-right">Place Pts</th>
              <th className="py-2 text-right">Kill Pts</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((s) => (
              <tr key={s.teamId} className="border-b border-neutral-300">
                <td className="py-1.5 font-bold">#{s.rank}</td>
                <td className="py-1.5">{s.teamTag}</td>
                <td className="py-1.5">{s.teamName}</td>
                <td className="py-1.5 text-right">{s.matchesPlayed}</td>
                <td className="py-1.5 text-right">{s.chickenDinners}</td>
                <td className="py-1.5 text-right">{s.placementPoints}</td>
                <td className="py-1.5 text-right">{s.killPoints}</td>
                <td className="py-1.5 text-right font-bold">{s.totalPoints}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
