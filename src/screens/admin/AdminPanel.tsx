import React, { useEffect, useRef, useState } from 'react';
import { EduQLogo } from '../../components/EduQLogo';
import { Icon } from '../../components/Icon';
import { AdminQuestionItem, api } from '../../services/api';
import { QuestionSummary, UserProfile } from '../../types';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminImportExportView } from './AdminImportExportView';
import { AdminQuestionEditorView } from './AdminQuestionEditorView';
import { AdminQuestionsView } from './AdminQuestionsView';
import { AdminSystemHealthView } from './AdminSystemHealthView';
import { AdminUsersView } from './AdminUsersView';

type AdminTab = 'dashboard' | 'questions' | 'editor' | 'import-export' | 'users' | 'health';

interface AdminPanelProps {
  user: UserProfile;
  onViewAsStudent: () => void;
  onSignOut: () => void;
  onNotify: (msg: string) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  user,
  onViewAsStudent,
  onSignOut,
  onNotify,
}) => {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<AdminQuestionItem | null>(null);
  const [taxonomyPrefill, setTaxonomyPrefill] = useState<{
    specialtyId: string;
    subspecialtyId?: string | null;
    subjectId?: string | null;
    topic?: string;
  } | null>(null);
  const [exams, setExams] = useState<Array<{ slug: string; name: string; count: number }>>([]);
  const [specialties, setSpecialties] = useState<QuestionSummary['specialties']>([]);
  const [boards, setBoards] = useState<Array<{ board: string; count: number }>>([]);
  const [knownLabels, setKnownLabels] = useState<Record<string, string>>({});

  const loadFilters = () => {
    api
      .getAdminFilters()
      .then((res) => {
        setExams(res.exams || []);
        setSpecialties(res.specialties);
        setBoards(res.boards);
        setKnownLabels(res.knownSpecialtyLabels);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadFilters();
  }, []);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen]);

  const navItems: Array<{ id: AdminTab; label: string; icon: string; adminOnly?: boolean }> = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'questions', label: 'Questões', icon: 'quiz' },
    { id: 'editor', label: 'Editor de questão', icon: 'edit_square' },
    { id: 'import-export', label: 'Importar & Exportar', icon: 'sync_alt' },
    { id: 'users', label: 'Usuários', icon: 'group', adminOnly: true },
    { id: 'health', label: 'Saúde do sistema', icon: 'monitor_heart', adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || user.role === 'admin');

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      {/* Sidebar própria do Admin */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-surface-container-low border-r border-outline-variant sticky top-0 h-screen px-4 py-6 justify-between">
        <div className="flex flex-col gap-6">
          <div className="px-2 flex items-center justify-between gap-2">
            <EduQLogo size="md" />
            <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold uppercase">
              {user.role}
            </span>
          </div>

          <nav aria-label="Menu administrativo" className="flex flex-col gap-1.5">
            {visibleNav.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'editor' && tab !== 'editor') {
                      setEditingQuestion(null);
                    }
                    setTab(item.id);
                  }}
                  className={`min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-left transition-colors ${
                    active
                      ? 'bg-primary-container border border-primary-light/40 text-on-primary-container'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-transparent'
                  }`}
                >
                  <Icon
                    name={item.icon}
                    size={20}
                    filled={active}
                    className={active ? 'text-primary-light' : ''}
                  />
                  <span className="text-[14px] font-semibold">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 rounded-2xl bg-surface-container border border-outline-variant flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-on-surface truncate">{user.name}</span>
          <span className="text-[11px] text-on-surface-variant truncate">{user.email}</span>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar com Seletor de Modo + Botão Ver como aluno */}
        <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-outline-variant px-4 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 lg:hidden">
            <EduQLogo size="sm" />
            <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold">
              Admin
            </span>
          </div>

          {/* Seletor Modo Admin | Modo Aluno */}
          <div
            role="tablist"
            aria-label="Seletor de modo"
            className="inline-grid grid-cols-2 p-1 rounded-2xl bg-surface-container border border-outline-variant"
          >
            <button
              type="button"
              role="tab"
              aria-selected="true"
              className="min-h-[36px] px-3.5 rounded-xl bg-primary text-on-primary text-[12px] font-semibold"
            >
              Modo Admin
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="false"
              onClick={onViewAsStudent}
              className="min-h-[36px] px-3.5 rounded-xl text-on-surface-variant hover:text-on-surface text-[12px] font-semibold"
            >
              Modo Aluno
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onViewAsStudent}
              className="min-h-[38px] px-4 rounded-2xl bg-surface-container border border-outline text-on-surface text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container-high"
            >
              <Icon name="visibility" size={18} className="text-primary-light" />
              <span>Ver como aluno</span>
            </button>

            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                aria-label="Menu do perfil"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((open) => !open)}
                className="min-h-[38px] px-3 rounded-2xl bg-surface-container border border-outline text-on-surface text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container-high"
              >
                <Icon name="account_circle" size={19} className="text-primary-light" />
                <span className="hidden sm:inline max-w-[140px] truncate">{user.name}</span>
                <Icon name="expand_more" size={18} className="text-on-surface-variant" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  aria-label="Opções da conta"
                  className="absolute right-0 mt-2 w-60 rounded-2xl bg-surface-container border border-outline-variant shadow-xl p-2 z-50 flex flex-col gap-1"
                >
                  <div className="px-3 py-2 border-b border-outline-variant">
                    <div className="text-[13px] font-semibold text-on-surface truncate">{user.name}</div>
                    <div className="text-[11px] text-on-surface-variant truncate">{user.email}</div>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSignOut();
                    }}
                    className="min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-[13px] font-semibold text-error hover:bg-error-container/50 transition-colors text-left"
                  >
                    <Icon name="logout" size={18} className="text-error" />
                    <span>Sair</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Navegação mobile rápida */}
        <div className="lg:hidden px-4 pt-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {visibleNav.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold shrink-0 ${
                tab === item.id
                  ? 'bg-primary-container border border-primary-light text-on-primary-container'
                  : 'bg-surface-container border border-outline-variant text-on-surface-variant'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="w-full max-w-6xl mx-auto p-4 lg:p-8 flex-1">
          {tab === 'dashboard' && (
            <AdminDashboardView
              onOpenQuestions={() => setTab('questions')}
              onOpenNewQuestion={() => {
                setEditingQuestion(null);
                setTab('editor');
              }}
              onOpenImport={() => setTab('import-export')}
              onOpenUsers={() => setTab('users')}
            />
          )}

          {tab === 'questions' && (
            <AdminQuestionsView
              userId={user.id || user.email}
              userRole={user.role}
              onCreateNew={(prefill) => {
                setEditingQuestion(null);
                setTaxonomyPrefill(prefill || null);
                setTab('editor');
              }}
              onEditQuestion={(q) => {
                setEditingQuestion(q);
                setTaxonomyPrefill(null);
                setTab('editor');
              }}
              onOpenImport={() => setTab('import-export')}
              onNotify={onNotify}
            />
          )}

          {tab === 'editor' && (
            <AdminQuestionEditorView
              key={editingQuestion?.id || `new-${taxonomyPrefill?.specialtyId || ''}-${taxonomyPrefill?.subjectId || ''}`}
              initialQuestion={editingQuestion}
              initialTaxonomyPrefill={taxonomyPrefill}
              knownSpecialtyLabels={knownLabels}
              availableExams={exams}
              onSaved={() => {
                loadFilters();
                setTab('questions');
              }}
              onCancel={() => setTab('questions')}
              onNotify={onNotify}
            />
          )}

          {tab === 'import-export' && (
            <AdminImportExportView
              exams={exams}
              specialties={specialties}
              boards={boards}
              onImportFinished={loadFilters}
              onNotify={onNotify}
            />
          )}

          {tab === 'users' && user.role === 'admin' && (
            <AdminUsersView currentAdminId={user.id || ''} onNotify={onNotify} />
          )}

          {tab === 'health' && user.role === 'admin' && (
            <AdminSystemHealthView onNotify={onNotify} />
          )}
        </main>
      </div>
    </div>
  );
};
