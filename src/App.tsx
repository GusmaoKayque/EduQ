/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveExamState,
  AppNotification,
  ExamConfig,
  ExamResultSummary,
  NoteItem,
  OptionLetter,
  Question,
  QuestionSummary,
  ScreenId,
  Specialty,
  StudentPerformanceData,
  UserAnswerRecord,
  UserProfile,
} from './types';
import { DEFAULT_LEGAL_DOCUMENTS_VERSION } from '../shared/legal';
import { INITIAL_NOTIFICATIONS } from './data/questions';
import {
  api,
  computeDaysUntilExam,
  computeStreak,
  mapServerUserToProfile,
  ServerStudentState,
  ServerUser,
  setUnauthorizedHandler,
} from './services/api';
import { AppShell } from './components/AppShell';
import { NotificationsSheet } from './components/NotificationsSheet';
import { SplashScreen } from './screens/SplashScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { AuthScreen } from './screens/AuthScreen';
import { ForcePasswordChangeScreen } from './screens/ForcePasswordChangeScreen';
import { ConsentRequiredScreen } from './screens/ConsentRequiredScreen';
import { LegalDocumentScreen } from './screens/LegalDocumentScreen';
import { GoalsScreen } from './screens/GoalsScreen';
import { HomeScreen } from './screens/HomeScreen';
import { QuestionBankScreen } from './screens/QuestionBankScreen';
import { QuestionSolveScreen } from './screens/QuestionSolveScreen';
import { ExplanationScreen } from './screens/ExplanationScreen';
import { ExamBuilderScreen } from './screens/ExamBuilderScreen';
import { ExamActiveScreen } from './screens/ExamActiveScreen';
import { ExamResultScreen } from './screens/ExamResultScreen';
import { PerformanceScreen } from './screens/PerformanceScreen';
import { ErrorNotebookScreen } from './screens/ErrorNotebookScreen';
import { FavoritesScreen } from './screens/FavoritesScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AdminPanel } from './screens/admin/AdminPanel';

const ONBOARDING_KEY = 'eduq_onboarding_done';
const CACHE_PREFIX = 'eduq_user_cache_v2_';

function getLegalRouteFromPath(pathname: string): 'terms' | 'privacy' | null {
  if (pathname === '/termos') return 'terms';
  if (pathname === '/privacidade') return 'privacy';
  return null;
}

function clearUserLocalCache(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (
        key.startsWith('eduq_user_cache') ||
        key.includes('token') ||
        key === 'eduq_state' ||
        key === 'eduq_user'
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

interface AppState {
  hasCompletedOnboarding: boolean;
  isAuthenticated: boolean;
  user: UserProfile;
  answers: Record<string, UserAnswerRecord>;
  favorites: string[];
  flagged: string[];
  errorIds: string[];
  notes: NoteItem[];
  lastExamResult: ExamResultSummary | null;
}

const GUEST_USER: UserProfile = {
  name: '',
  email: '',
  role: 'aluno',
  mustChangePassword: false,
  plan: 'Plano Gratuito',
  targetExam: 'ainda-nao-sei',
  examDate: '',
  daysUntilExam: 0,
  streak: 0,
  dailyGoal: 20,
  dailySolvedBase: 0,
  reminderEnabled: true,
  reminderTime: '19:30',
  showTimer: true,
  fontSize: 16,
  theme: 'dark',
  defaultCorrectionMode: 'immediate',
  removeErrorOnCorrect: true,
  selectedSpecialties: ['Clínica Médica', 'Pediatria', 'Ginecologia e Obstetrícia'],
};

const EMPTY_STATE: AppState = {
  hasCompletedOnboarding: localStorage.getItem(ONBOARDING_KEY) === 'true',
  isAuthenticated: false,
  user: GUEST_USER,
  answers: {},
  favorites: [],
  flagged: [],
  errorIds: [],
  notes: [],
  lastExamResult: null,
};

function buildStateFromServer(serverUser: ServerUser, serverState: ServerStudentState): AppState {
  const answers = serverState.answers || {};
  const user = mapServerUserToProfile(serverUser, answers);
  return {
    hasCompletedOnboarding: serverUser.hasCompletedOnboarding,
    isAuthenticated: true,
    user,
    answers,
    favorites: serverState.favorites || [],
    flagged: serverState.flagged || [],
    errorIds: serverState.errorIds || [],
    notes: serverState.notes || [],
    lastExamResult: serverState.lastExamResult || null,
  };
}

export default function App() {
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [authReady, setAuthReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [screen, setScreen] = useState<ScreenId>('splash');
  const [isStudentPreviewBanner, setIsStudentPreviewBanner] = useState(false);

  const [summary, setSummary] = useState<QuestionSummary | null>(null);
  const [performance, setPerformance] = useState<StudentPerformanceData | null>(null);
  const [perfExamFilter, setPerfExamFilter] = useState<string>('all');
  const [pendingNextPath, setPendingNextPath] = useState<string | null>(() => {
    const next = new URLSearchParams(window.location.search).get('next');
    return next && next.startsWith('/admin') ? next : null;
  });

  const questionCacheRef = useRef<Map<string, Question>>(new Map());
  const [questionCacheVersion, setQuestionCacheVersion] = useState(0);

  const [bankInitialSpecialty, setBankInitialSpecialty] = useState<Specialty | 'Todas'>('Todas');
  const [bankInitialTaxonomyNode, setBankInitialTaxonomyNode] = useState<{
    id: string;
    displayName: string;
  } | null>(null);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(0);
  const [lastSelectedOption, setLastSelectedOption] = useState<OptionLetter>('A');
  const [activeExam, setActiveExam] = useState<ActiveExamState | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);
  const [legalVersion, setLegalVersion] = useState<string>(DEFAULT_LEGAL_DOCUMENTS_VERSION);
  const [legalDocRoute, setLegalDocRoute] = useState<'terms' | 'privacy' | null>(() =>
    getLegalRouteFromPath(window.location.pathname)
  );

  const isAuthenticatedRef = useRef(state.isAuthenticated);
  isAuthenticatedRef.current = state.isAuthenticated;
  const userRoleRef = useRef(state.user.role);
  userRoleRef.current = state.user.role;
  const signingOutRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const cacheQuestions = useCallback((items: Question[]) => {
    if (items.length === 0) return;
    let changed = false;
    for (const q of items) {
      if (!questionCacheRef.current.has(q.id)) {
        changed = true;
      }
      questionCacheRef.current.set(q.id, q);
    }
    if (changed) {
      setQuestionCacheVersion((v) => v + 1);
    } else {
      setQuestionCacheVersion((v) => v + 1);
    }
  }, []);

  const ensureQuestionsLoaded = useCallback(
    async (ids: string[]) => {
      const missing = ids.filter((id) => !questionCacheRef.current.has(id));
      if (missing.length === 0) return;
      try {
        const { items } = await api.getQuestionsByIds(missing);
        cacheQuestions(items);
      } catch {
        // ignore
      }
    },
    [cacheQuestions]
  );

  const refreshStudentMetrics = useCallback(() => {
    api.getQuestionSummary().then(setSummary).catch(() => {});
    api.getPerformance(perfExamFilter).then(setPerformance).catch(() => {});
  }, [perfExamFilter]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const resetToLoggedOut = useCallback((noticeMessage: string | null) => {
    clearUserLocalCache();
    questionCacheRef.current.clear();
    setSummary(null);
    setPerformance(null);
    setActiveExam(null);
    setQueueIds([]);
    setIsStudentPreviewBanner(false);
    setNotificationsOpen(false);
    setSessionExpiredMessage(noticeMessage);
    setState({
      ...EMPTY_STATE,
      hasCompletedOnboarding: true,
    });
    if (window.location.pathname.startsWith('/admin')) {
      window.history.replaceState({}, '', '/');
    }
    setScreen('auth');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (signingOutRef.current || !isAuthenticatedRef.current) return;
      resetToLoggedOut('Sua sessão expirou. Entre novamente.');
    });
    return () => setUnauthorizedHandler(null);
  }, [resetToLoggedOut]);

  // Hydrate real session from server & legal version
  useEffect(() => {
    let active = true;
    api
      .getLegalConfig()
      .then((cfg) => {
        if (active && cfg.version) setLegalVersion(cfg.version);
      })
      .catch(() => {});

    api
      .getMe()
      .then((res) => {
        if (!active) return;
        if (res.authenticated && res.user && res.state) {
          setState(buildStateFromServer(res.user, res.state));
        } else {
          setState({
            ...EMPTY_STATE,
            hasCompletedOnboarding: localStorage.getItem(ONBOARDING_KEY) === 'true',
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Revalidate session on focus/visibility/pageshow (detects logout in another tab or BFCache) and handle popstate
  useEffect(() => {
    const checkSessionAlive = () => {
      if (!isAuthenticatedRef.current || signingOutRef.current) return;
      api
        .getMe()
        .then((res) => {
          if (!res.authenticated && isAuthenticatedRef.current && !signingOutRef.current) {
            resetToLoggedOut('Sua sessão expirou. Entre novamente.');
          }
        })
        .catch(() => {});
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkSessionAlive();
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        checkSessionAlive();
      }
    };

    const handlePopState = () => {
      const legalFromUrl = getLegalRouteFromPath(window.location.pathname);
      setLegalDocRoute(legalFromUrl);
      if (legalFromUrl) return;

      if (!isAuthenticatedRef.current) {
        if (window.location.pathname.startsWith('/admin')) {
          window.history.replaceState({}, '', '/');
        }
        setScreen('auth');
        return;
      }

      if (window.location.pathname.startsWith('/admin') && userRoleRef.current !== 'aluno') {
        setScreen('admin');
      } else {
        checkSessionAlive();
      }
    };

    window.addEventListener('focus', checkSessionAlive);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('focus', checkSessionAlive);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [resetToLoggedOut]);

  // Load real question summary and performance whenever authenticated
  useEffect(() => {
    if (!state.isAuthenticated) return;
    refreshStudentMetrics();
  }, [state.isAuthenticated, refreshStudentMetrics]);

  // Hydrate errorIds, favorites, and lastExamResult questions on demand
  useEffect(() => {
    if (!state.isAuthenticated) return;
    const needed = new Set<string>([
      ...state.errorIds,
      ...state.favorites,
      ...(state.lastExamResult?.questionIds || []),
    ]);
    if (needed.size > 0) {
      ensureQuestionsLoaded(Array.from(needed));
    }
  }, [state.isAuthenticated, state.errorIds, state.favorites, state.lastExamResult, ensureQuestionsLoaded]);

  // Cache authenticated user's state in localStorage (cache only)
  useEffect(() => {
    if (!state.isAuthenticated || !state.user.id) return;
    try {
      localStorage.setItem(`${CACHE_PREFIX}${state.user.id}`, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Apply light/dark/auto theme cleanly on <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      let resolved: 'dark' | 'light' = 'dark';
      if (state.user.theme === 'light') {
        resolved = 'light';
      } else if (state.user.theme === 'auto') {
        resolved = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      }
      root.classList.remove('dark', 'light');
      root.classList.add(resolved);
    };
    apply();
    if (state.user.theme === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [state.user.theme]);

  // Transition away from splash once both timer and /api/auth/me finish
  useEffect(() => {
    if (!splashDone || !authReady || screen !== 'splash') return;
    if (state.isAuthenticated) {
      if (state.user.mustChangePassword) {
        setScreen('change-password');
      } else if (state.user.needsTermsAcceptance) {
        setScreen('consent-required');
      } else if (
        (pendingNextPath?.startsWith('/admin') || window.location.pathname.startsWith('/admin')) &&
        state.user.role !== 'aluno'
      ) {
        setPendingNextPath(null);
        if (!window.location.pathname.startsWith('/admin')) {
          window.history.replaceState({}, '', '/admin');
        }
        setScreen('admin');
      } else {
        setScreen('home');
      }
    } else if (state.hasCompletedOnboarding) {
      setScreen('auth');
    } else {
      setScreen('onboarding');
    }
  }, [
    splashDone,
    authReady,
    screen,
    state.isAuthenticated,
    state.user.mustChangePassword,
    state.user.needsTermsAcceptance,
    state.user.role,
    state.hasCompletedOnboarding,
  ]);

  // Ensure current question & next couple questions in queue are hydrated
  useEffect(() => {
    if (queueIds.length === 0) return;
    const slice = queueIds.slice(Math.max(0, queueIndex), Math.min(queueIds.length, queueIndex + 5));
    ensureQuestionsLoaded(slice);
  }, [queueIds, queueIndex, ensureQuestionsLoaded]);

  const currentQuestion = useMemo(() => {
    void questionCacheVersion;
    const id = queueIds[queueIndex];
    if (!id) return null;
    return questionCacheRef.current.get(id) || null;
  }, [queueIds, queueIndex, questionCacheVersion]);

  const dailySolved = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const ts = startOfToday.getTime();
    return Object.values(state.answers).filter((a) => a.answeredAt >= ts).length;
  }, [state.answers]);

  const visibleNotifications = useMemo(() => {
    if (state.user.marketingConsent) return notifications;
    return notifications.filter((n) => n.id !== 'notif-3');
  }, [notifications, state.user.marketingConsent]);

  const unreadNotifications = useMemo(
    () => visibleNotifications.filter((n) => !n.read).length,
    [visibleNotifications]
  );

  const handleSplashFinish = useCallback(() => {
    setSplashDone(true);
  }, []);

  const openAdminPanel = useCallback(() => {
    if (state.user.role === 'aluno') return;
    setIsStudentPreviewBanner(false);
    if (!window.location.pathname.startsWith('/admin')) {
      window.history.pushState({}, '', '/admin');
    }
    setScreen('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [state.user.role]);

  const switchToStudentMode = useCallback(() => {
    setIsStudentPreviewBanner(true);
    if (window.location.pathname.startsWith('/admin')) {
      window.history.pushState({}, '', '/');
    }
    setScreen('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartQueue = async (ids: string[], startAtId?: string) => {
    if (ids.length === 0) {
      showToast('Nenhuma questão encontrada para esta seleção.');
      return;
    }
    const idx = startAtId ? Math.max(0, ids.indexOf(startAtId)) : 0;
    await ensureQuestionsLoaded(ids.slice(idx, idx + 5));
    setQueueIds(ids);
    setQueueIndex(idx);
    setScreen('question');
  };

  const handleContinueStudy = async () => {
    try {
      const { ids } = await api.getQuestionQueue({ onlyUnanswered: true });
      if (ids.length > 0) {
        await handleStartQueue(ids);
        return;
      }
      const all = await api.getQuestionQueue({});
      await handleStartQueue(all.ids);
    } catch {
      showToast('Não foi possível carregar questões.');
    }
  };

  const handleRandomQuestion = async () => {
    try {
      const { question } = await api.getRandomQuestion();
      cacheQuestions([question]);
      setQueueIds([question.id]);
      setQueueIndex(0);
      setScreen('question');
    } catch {
      showToast('Nenhuma questão disponível.');
    }
  };

  const handleAnswerQuestion = (letter: OptionLetter, timeSpentSeconds: number) => {
    if (!currentQuestion) return;
    const q = currentQuestion;
    const isCorrect = letter === q.correctLetter;
    setLastSelectedOption(letter);

    setState((prev) => {
      const nextErrors = isCorrect
        ? prev.user.removeErrorOnCorrect
          ? prev.errorIds.filter((id) => id !== q.id)
          : prev.errorIds
        : prev.errorIds.includes(q.id)
        ? prev.errorIds
        : [...prev.errorIds, q.id];

      const nextAnswers = {
        ...prev.answers,
        [q.id]: {
          questionId: q.id,
          selectedLetter: letter,
          isCorrect,
          answeredAt: Date.now(),
          timeSpentSeconds,
        },
      };

      return {
        ...prev,
        answers: nextAnswers,
        errorIds: nextErrors,
        user: {
          ...prev.user,
          streak: computeStreak(nextAnswers),
        },
      };
    });

    api
      .saveAnswer({
        questionId: q.id,
        selectedLetter: letter,
        isCorrect,
        timeSpentSeconds,
      })
      .then(() => {
        api.getPerformance().then(setPerformance).catch(() => {});
      })
      .catch(() => {});

    setScreen('explanation');
  };

  const handleToggleFavorite = (questionId: string) => {
    setState((prev) => {
      const exists = prev.favorites.includes(questionId);
      showToast(exists ? 'Removida das favoritas.' : 'Questão salva em favoritas!');
      return {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((id) => id !== questionId)
          : [questionId, ...prev.favorites],
      };
    });
    api.toggleFavorite(questionId).catch(() => {});
  };

  const handleToggleFlag = (questionId: string) => {
    setState((prev) => {
      const exists = prev.flagged.includes(questionId);
      showToast(exists ? 'Marcação removida.' : 'Marcada para revisão.');
      return {
        ...prev,
        flagged: exists
          ? prev.flagged.filter((id) => id !== questionId)
          : [...prev.flagged, questionId],
      };
    });
    api.toggleFlagged(questionId).catch(() => {});
  };

  const handleSaveNote = (questionId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const q = questionCacheRef.current.get(questionId);
    const title = `${q?.specialty || 'Questão'} • ${q?.code || ''}`;
    setState((prev) => {
      const existing = prev.notes.find((n) => n.questionId === questionId);
      if (existing) {
        return {
          ...prev,
          notes: prev.notes.map((n) =>
            n.id === existing.id ? { ...n, content: clean, updatedAt: Date.now() } : n
          ),
        };
      }
      const newNote: NoteItem = {
        id: `note-${Date.now()}`,
        questionId,
        title,
        content: clean,
        updatedAt: Date.now(),
      };
      return { ...prev, notes: [newNote, ...prev.notes] };
    });

    api
      .upsertNote({ questionId, title, content: clean })
      .then(({ note }) => {
        setState((prev) => ({
          ...prev,
          notes: prev.notes.some((n) => n.questionId === questionId)
            ? prev.notes.map((n) => (n.questionId === questionId ? note : n))
            : [note, ...prev.notes],
        }));
      })
      .catch(() => {});

    showToast('Anotação salva com sucesso!');
  };

  const handleStartExam = async (config: ExamConfig) => {
    try {
      const { items } = await api.buildExamPool({
        type: config.type,
        specialty: config.specialty,
        specialties: config.specialties,
        taxonomyNodeId: config.taxonomyNodeId,
        board: config.board,
        boards: config.boards,
        exams: config.exams,
        includeGeneral: config.includeGeneral,
        year: config.year,
        count: config.count,
      });
      if (items.length === 0) {
        showToast('Nenhuma questão encontrada para este simulado.');
        return;
      }
      cacheQuestions(items);
      const chosen = items.map((q) => q.id);
      const totalSeconds = Math.max(300, chosen.length * 180);

      setActiveExam({
        id: `exam-${Date.now()}`,
        config,
        questionIds: chosen,
        currentIndex: 0,
        answers: {},
        flagged: [],
        remainingSeconds: totalSeconds,
        elapsedSeconds: 0,
        startedAt: Date.now(),
      });
      setScreen('exam-active');
    } catch {
      showToast('Erro ao montar simulado.');
    }
  };

  const handleTickExam = useCallback(() => {
    setActiveExam((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        elapsedSeconds: prev.elapsedSeconds + 1,
        remainingSeconds: Math.max(0, prev.remainingSeconds - 1),
      };
    });
  }, []);

  const handleFinishExam = () => {
    if (!activeExam) return;
    const summaryResult: ExamResultSummary = {
      id: activeExam.id,
      config: activeExam.config,
      questionIds: activeExam.questionIds,
      answers: activeExam.answers,
      elapsedSeconds: activeExam.elapsedSeconds,
      finishedAt: Date.now(),
    };

    const avgSeconds = Math.round(
      activeExam.elapsedSeconds / Math.max(1, activeExam.questionIds.length)
    );

    setState((prev) => {
      const nextAnswers = { ...prev.answers };
      const nextErrors = new Set(prev.errorIds);
      activeExam.questionIds.forEach((qid) => {
        const sel = activeExam.answers[qid];
        const q = questionCacheRef.current.get(qid);
        if (!sel || !q) return;
        const ok = sel === q.correctLetter;
        nextAnswers[qid] = {
          questionId: qid,
          selectedLetter: sel,
          isCorrect: ok,
          answeredAt: Date.now(),
          timeSpentSeconds: avgSeconds,
        };
        if (!ok) nextErrors.add(qid);
        else if (prev.user.removeErrorOnCorrect) nextErrors.delete(qid);

        api
          .saveAnswer({
            questionId: qid,
            selectedLetter: sel,
            isCorrect: ok,
            timeSpentSeconds: avgSeconds,
          })
          .catch(() => {});
      });

      return {
        ...prev,
        answers: nextAnswers,
        errorIds: Array.from(nextErrors),
        lastExamResult: summaryResult,
        user: {
          ...prev.user,
          streak: computeStreak(nextAnswers),
        },
      };
    });

    api
      .saveExamResult(summaryResult)
      .then(() => {
        api.getPerformance().then(setPerformance).catch(() => {});
      })
      .catch(() => {});

    setActiveExam(null);
    setScreen('exam-result');
  };

  const handleSignOut = async () => {
    signingOutRef.current = true;
    try {
      await api.logout();
    } catch {
      // ignore
    } finally {
      resetToLoggedOut(null);
      window.history.pushState({}, '', '/');
      showToast('Você saiu da conta.');
      signingOutRef.current = false;
    }
  };

  const openLegalDoc = useCallback((docType: 'terms' | 'privacy') => {
    const targetPath = docType === 'terms' ? '/termos' : '/privacidade';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setLegalDocRoute(docType);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const closeLegalDoc = useCallback(() => {
    const backPath = state.isAuthenticated && screen === 'admin' ? '/admin' : '/';
    window.history.pushState({}, '', backPath);
    setLegalDocRoute(null);
  }, [state.isAuthenticated, screen]);

  const resolvePostAuthScreen = useCallback(
    (user: ServerUser, isSignup: boolean) => {
      setSessionExpiredMessage(null);
      if (user.mustChangePassword) {
        setScreen('change-password');
        return;
      }
      if (user.needsTermsAcceptance) {
        setScreen('consent-required');
        return;
      }
      if (pendingNextPath?.startsWith('/admin') && user.role !== 'aluno') {
        setPendingNextPath(null);
        window.history.replaceState({}, '', '/admin');
        setScreen('admin');
        showToast(`Bem-vindo(a), ${user.name}!`);
        return;
      }
      setPendingNextPath(null);
      if (window.location.search.includes('next=')) {
        window.history.replaceState({}, '', '/');
      } else {
        window.history.pushState({}, '', '/');
      }
      setScreen(isSignup ? 'goals' : 'home');
      showToast(
        isSignup ? 'Conta criada! Personalize suas metas.' : `Bem-vindo(a), ${user.name}!`
      );
    },
    [pendingNextPath, showToast]
  );

  const navigateWithReset = (target: ScreenId) => {
    if (target === 'bank') {
      setBankInitialSpecialty('Todas');
      setBankInitialTaxonomyNode(null);
    }
    if (window.location.pathname.startsWith('/admin') && target !== 'admin') {
      window.history.pushState({}, '', '/');
    }
    setScreen(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hydratedErrorQuestions = useMemo(() => {
    void questionCacheVersion;
    return state.errorIds
      .map((id) => questionCacheRef.current.get(id))
      .filter((q): q is Question => Boolean(q));
  }, [state.errorIds, questionCacheVersion]);

  const hydratedFavoriteQuestions = useMemo(() => {
    void questionCacheVersion;
    return state.favorites
      .map((id) => questionCacheRef.current.get(id))
      .filter((q): q is Question => Boolean(q));
  }, [state.favorites, questionCacheVersion]);

  const renderContent = () => {
    if (legalDocRoute) {
      return (
        <LegalDocumentScreen
          docType={legalDocRoute}
          onSwitchDoc={(nextDoc) => openLegalDoc(nextDoc)}
          onBack={closeLegalDoc}
        />
      );
    }

    if (screen === 'splash') {
      return <SplashScreen onFinish={handleSplashFinish} />;
    }

    if (screen === 'onboarding') {
      return (
        <OnboardingScreen
          onComplete={() => {
            localStorage.setItem(ONBOARDING_KEY, 'true');
            setState((prev) => ({ ...prev, hasCompletedOnboarding: true }));
            setScreen('auth');
          }}
        />
      );
    }

    if (screen === 'auth' || !state.isAuthenticated) {
      return (
        <AuthScreen
          sessionExpiredMessage={sessionExpiredMessage}
          onNotify={showToast}
          onSuccess={({ isSignup, user, state: serverState }) => {
            localStorage.setItem(ONBOARDING_KEY, 'true');
            setState(buildStateFromServer(user, serverState));
            resolvePostAuthScreen(user, isSignup);
          }}
        />
      );
    }

    if (state.user.mustChangePassword || screen === 'change-password') {
      return (
        <ForcePasswordChangeScreen
          userEmail={state.user.email}
          onSignOut={handleSignOut}
          onSuccess={(updatedUser) => {
            setState((prev) => ({
              ...prev,
              user: mapServerUserToProfile(updatedUser, prev.answers),
            }));
            if (updatedUser.needsTermsAcceptance) {
              setScreen('consent-required');
            } else if (pendingNextPath?.startsWith('/admin') && updatedUser.role !== 'aluno') {
              setPendingNextPath(null);
              window.history.replaceState({}, '', '/admin');
              setScreen('admin');
            } else {
              setScreen('home');
            }
            showToast('Senha atualizada com sucesso!');
          }}
        />
      );
    }

    if (state.user.needsTermsAcceptance || screen === 'consent-required') {
      return (
        <ConsentRequiredScreen
          userEmail={state.user.email}
          currentVersion={legalVersion}
          initialMarketingConsent={Boolean(state.user.marketingConsent)}
          onSignOut={handleSignOut}
          onSuccess={(updatedUser) => {
            setState((prev) => ({
              ...prev,
              user: mapServerUserToProfile(updatedUser, prev.answers),
            }));
            if (pendingNextPath?.startsWith('/admin') && updatedUser.role !== 'aluno') {
              setPendingNextPath(null);
              window.history.replaceState({}, '', '/admin');
              setScreen('admin');
            } else {
              setScreen('home');
            }
            showToast('Consentimento registrado com sucesso!');
          }}
        />
      );
    }

    if (screen === 'admin' && state.user.role !== 'aluno') {
      return (
        <AdminPanel
          user={state.user}
          onViewAsStudent={switchToStudentMode}
          onSignOut={handleSignOut}
          onNotify={(msg) => {
            showToast(msg);
            refreshStudentMetrics();
          }}
        />
      );
    }

    if (screen === 'goals') {
      return (
        <GoalsScreen
          initialSpecialties={state.user.selectedSpecialties}
          initialDailyGoal={state.user.dailyGoal}
          initialReminderTime={state.user.reminderTime}
          initialTargetExam={state.user.targetExam}
          initialExamDate={state.user.examDate}
          onBack={() => setScreen(state.isAuthenticated ? 'profile' : 'auth')}
          onSave={(data) => {
            setState((prev) => ({
              ...prev,
              user: {
                ...prev.user,
                ...data,
                examDate: data.examDate || '',
                daysUntilExam: computeDaysUntilExam(data.examDate),
              },
            }));
            api.updatePreferences(data).catch(() => {});
            setScreen('home');
            showToast('Metas salvas com sucesso!');
          }}
        />
      );
    }

    if (screen === 'question') {
      if (!currentQuestion) {
        return (
          <main className="min-h-screen bg-surface flex items-center justify-center p-6 text-on-surface-variant text-[14px]">
            Carregando questão...
          </main>
        );
      }
      return (
        <QuestionSolveScreen
          question={currentQuestion}
          index={queueIndex}
          total={queueIds.length}
          fontSize={state.user.fontSize}
          showTimer={state.user.showTimer}
          isFlagged={state.flagged.includes(currentQuestion.id)}
          isFavorite={state.favorites.includes(currentQuestion.id)}
          onBack={() => setScreen('bank')}
          onToggleFlag={() => handleToggleFlag(currentQuestion.id)}
          onToggleFavorite={() => handleToggleFavorite(currentQuestion.id)}
          onSkip={() => {
            if (queueIndex + 1 < queueIds.length) {
              setQueueIndex((i) => i + 1);
            } else {
              setScreen('bank');
              showToast('Fim da lista de questões.');
            }
          }}
          onAnswer={handleAnswerQuestion}
          onSelectTaxonomyNode={(node) => {
            setBankInitialSpecialty('Todas');
            setBankInitialTaxonomyNode({ id: node.id, displayName: node.displayName });
            setScreen('bank');
          }}
        />
      );
    }

    if (screen === 'explanation' && currentQuestion) {
      const existingNote = state.notes.find((n) => n.questionId === currentQuestion.id)?.content || '';
      return (
        <ExplanationScreen
          question={currentQuestion}
          selectedLetter={lastSelectedOption}
          index={queueIndex}
          total={queueIds.length}
          isFavorite={state.favorites.includes(currentQuestion.id)}
          existingNote={existingNote}
          onBack={() => setScreen('question')}
          onToggleFavorite={() => handleToggleFavorite(currentQuestion.id)}
          onSaveNote={(text) => handleSaveNote(currentQuestion.id, text)}
          onAddToErrors={() => {
            setState((prev) => ({
              ...prev,
              errorIds: prev.errorIds.includes(currentQuestion.id)
                ? prev.errorIds
                : [...prev.errorIds, currentQuestion.id],
            }));
            api.addError(currentQuestion.id).catch(() => {});
            showToast('Questão adicionada ao Caderno de Erros.');
          }}
          onReport={() => {
            api.reportQuestion(currentQuestion.id).catch(() => {});
            showToast('Obrigado! Nossa equipe médica revisará esta questão.');
          }}
          onNext={() => {
            if (queueIndex + 1 < queueIds.length) {
              setQueueIndex((i) => i + 1);
              setScreen('question');
            } else {
              setScreen('bank');
              showToast('Sessão concluída! Excelente estudo.');
            }
          }}
          onSelectTaxonomyNode={(node) => {
            setBankInitialSpecialty('Todas');
            setBankInitialTaxonomyNode({ id: node.id, displayName: node.displayName });
            setScreen('bank');
          }}
        />
      );
    }

    if (screen === 'exam-active' && activeExam) {
      const examQuestions = activeExam.questionIds
        .map((id) => questionCacheRef.current.get(id))
        .filter((q): q is Question => Boolean(q));

      return (
        <ExamActiveScreen
          exam={activeExam}
          questions={examQuestions}
          fontSize={state.user.fontSize}
          onSelectAnswer={(qid, letter) =>
            setActiveExam((prev) =>
              prev ? { ...prev, answers: { ...prev.answers, [qid]: letter } } : prev
            )
          }
          onToggleFlag={(qid) =>
            setActiveExam((prev) =>
              prev
                ? {
                    ...prev,
                    flagged: prev.flagged.includes(qid)
                      ? prev.flagged.filter((id) => id !== qid)
                      : [...prev.flagged, qid],
                  }
                : prev
            )
          }
          onJumpTo={(idx) => setActiveExam((prev) => (prev ? { ...prev, currentIndex: idx } : prev))}
          onTick={handleTickExam}
          onFinish={handleFinishExam}
        />
      );
    }

    if (screen === 'exam-result' && state.lastExamResult) {
      const examQuestions = state.lastExamResult.questionIds
        .map((id) => questionCacheRef.current.get(id))
        .filter((q): q is Question => Boolean(q));

      return (
        <ExamResultScreen
          result={state.lastExamResult}
          questions={examQuestions}
          onBack={() => setScreen('exam-builder')}
          onRedo={() => handleStartExam(state.lastExamResult!.config)}
          onReviewErrors={(errIds) => {
            if (errIds.length > 0) {
              handleStartQueue(errIds);
            } else {
              showToast('Nenhum erro neste simulado!');
            }
          }}
          onOpenQuestionReview={async (qid) => {
            await ensureQuestionsLoaded([qid]);
            const ans = state.lastExamResult?.answers[qid];
            const q = questionCacheRef.current.get(qid);
            if (!q) return;
            setQueueIds(state.lastExamResult!.questionIds);
            setQueueIndex(Math.max(0, state.lastExamResult!.questionIds.indexOf(qid)));
            setLastSelectedOption(ans || q.correctLetter);
            setScreen('explanation');
          }}
        />
      );
    }

    return (
      <AppShell
        currentScreen={screen}
        onNavigate={navigateWithReset}
        onOpenAdmin={openAdminPanel}
        onSignOut={handleSignOut}
        isStudentPreviewBanner={isStudentPreviewBanner}
        onReturnToAdmin={openAdminPanel}
        user={state.user}
        unreadNotifications={unreadNotifications}
        errorCount={state.errorIds.length}
      >
        {screen === 'home' && (
          <HomeScreen
            user={state.user}
            dailySolved={dailySolved}
            summary={summary}
            performance={performance}
            perfExamFilter={perfExamFilter}
            onChangePerfExamFilter={setPerfExamFilter}
            unreadNotifications={unreadNotifications}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onNavigate={navigateWithReset}
            onContinueStudy={handleContinueStudy}
            onRandomQuestion={handleRandomQuestion}
            onQuickExam={() =>
              handleStartExam({
                type: 'misto',
                count: 10,
                timed: true,
                correctionMode: 'end',
              })
            }
            onSelectSpecialty={(spec) => {
              setBankInitialSpecialty(spec);
              setScreen('bank');
            }}
            onReviewWeakTopic={(qids) => handleStartQueue(qids)}
          />
        )}

        {screen === 'bank' && (
          <QuestionBankScreen
            key={`${bankInitialSpecialty}-${bankInitialTaxonomyNode?.id || ''}`}
            summary={summary}
            answers={state.answers}
            initialSpecialty={bankInitialSpecialty}
            initialTaxonomyNode={bankInitialTaxonomyNode}
            onOpenQuestion={(qid, list) => handleStartQueue(list, qid)}
            onStartQueue={(list) => handleStartQueue(list)}
            onStartExamForNode={(nodeId) =>
              handleStartExam({
                type: 'misto',
                taxonomyNodeId: nodeId,
                count: 20,
                timed: true,
                correctionMode: state.user.defaultCorrectionMode,
              })
            }
          />
        )}

        {screen === 'exam-builder' && (
          <ExamBuilderScreen
            summary={summary}
            defaultCorrectionMode={state.user.defaultCorrectionMode}
            onStartExam={handleStartExam}
          />
        )}

        {screen === 'performance' && (
          <PerformanceScreen
            performance={performance}
            summary={summary}
            examFilter={perfExamFilter}
            onChangeExamFilter={setPerfExamFilter}
            streak={state.user.streak}
          />
        )}

        {screen === 'errors' && (
          <ErrorNotebookScreen
            errorIds={state.errorIds}
            questions={hydratedErrorQuestions}
            removeOnCorrect={state.user.removeErrorOnCorrect}
            onToggleRemoveOnCorrect={() =>
              setState((prev) => {
                const nextVal = !prev.user.removeErrorOnCorrect;
                api.updatePreferences({ removeErrorOnCorrect: nextVal }).catch(() => {});
                return {
                  ...prev,
                  user: {
                    ...prev.user,
                    removeErrorOnCorrect: nextVal,
                  },
                };
              })
            }
            onBack={() => setScreen('profile')}
            onReviewAll={() => handleStartQueue(state.errorIds)}
            onReviewSpecialty={(spec) => {
              const ids = hydratedErrorQuestions
                .filter((q) => q.specialty === spec)
                .map((q) => q.id);
              handleStartQueue(ids);
            }}
          />
        )}

        {screen === 'favorites' && (
          <FavoritesScreen
            favoriteIds={state.favorites}
            questions={hydratedFavoriteQuestions}
            notes={state.notes}
            onBack={() => setScreen('profile')}
            onOpenQuestion={(qid) => handleStartQueue([qid], qid)}
            onRemoveFavorite={handleToggleFavorite}
            onUpdateNote={(noteId, content) => {
              const target = state.notes.find((n) => n.id === noteId);
              setState((prev) => ({
                ...prev,
                notes: prev.notes.map((n) =>
                  n.id === noteId ? { ...n, content, updatedAt: Date.now() } : n
                ),
              }));
              if (target) {
                api
                  .upsertNote({ questionId: target.questionId, title: target.title, content })
                  .catch(() => {});
              }
            }}
            onDeleteNote={(noteId) => {
              setState((prev) => ({
                ...prev,
                notes: prev.notes.filter((n) => n.id !== noteId),
              }));
              api.deleteNote(noteId).catch(() => {});
              showToast('Anotação excluída.');
            }}
          />
        )}

        {screen === 'profile' && (
          <ProfileScreen
            user={state.user}
            onNavigate={navigateWithReset}
            onOpenAdmin={state.user.role !== 'aluno' ? openAdminPanel : undefined}
            onSignOut={handleSignOut}
            onNotify={showToast}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            user={state.user}
            onBack={() => setScreen('profile')}
            onUpdate={(patch) => {
              setState((prev) => {
                const nextExamDate = patch.examDate !== undefined ? patch.examDate : prev.user.examDate;
                return {
                  ...prev,
                  user: {
                    ...prev.user,
                    ...patch,
                    daysUntilExam: computeDaysUntilExam(nextExamDate || null),
                  },
                };
              });
              api.updatePreferences(patch).catch(() => {});
              showToast('Preferência atualizada.');
            }}
            onUserRefreshed={(updatedUser) => {
              setState((prev) => ({
                ...prev,
                user: mapServerUserToProfile(updatedUser, prev.answers),
              }));
            }}
            onAccountDeleted={() => {
              resetToLoggedOut(null);
              showToast('Sua conta e seus dados pessoais foram excluídos.');
            }}
            onOpenLegal={openLegalDoc}
            onReplayOnboarding={() => setScreen('splash')}
            onSignOut={handleSignOut}
            onNotify={showToast}
          />
        )}
      </AppShell>
    );
  };

  return (
    <>
      {renderContent()}

      <NotificationsSheet
        open={notificationsOpen}
        notifications={visibleNotifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkAllRead={() => {
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          showToast('Todas as notificações marcadas como lidas.');
        }}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] px-4 py-2.5 rounded-2xl bg-surface-container-high border border-primary-light/50 text-on-surface text-[13px] font-semibold shadow-2xl animate-eduq-fade-in whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}
