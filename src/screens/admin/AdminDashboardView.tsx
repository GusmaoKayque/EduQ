import React, { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { AdminDashboardData, api } from '../../services/api';

interface AdminDashboardViewProps {
  onOpenQuestions: () => void;
  onOpenNewQuestion: () => void;
  onOpenImport: () => void;
  onOpenUsers: () => void;
}

const ACTION_LABELS: Record<string, string> = {
  'seed.admin_created': 'Seed: administrador criado',
  'seed.admin_updated': 'Seed: administrador atualizado',
  'auth.password_changed': 'Senha atualizada pelo usuário',
  'questions.cli_import': 'Importação CLI do banco de questões',
  'questions.web_import': 'Importação JSON pelo painel',
  'questions.exported': 'Exportação de questões',
  'question.created': 'Nova questão criada',
  'question.updated': 'Questão editada',
  'question.reported': 'Questão reportada por aluno',
  'question.bulk_activate': 'Ativação em massa de questões',
  'question.bulk_deactivate': 'Desativação em massa de questões',
  'question.bulk_set_specialty': 'Alteração em massa de especialidade',
  'question.bulk_set_difficulty': 'Alteração em massa de dificuldade',
  'question.bulk_add_exam': 'Prova adicionada em massa',
  'question.bulk_remove_exam': 'Prova removida em massa',
  'question.bulk_delete': 'Exclusão em massa de questões',
  'user.updated_by_admin': 'Usuário atualizado pelo admin',
  'user.password_reset_by_admin': 'Senha redefinida pelo admin',
};

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  onOpenQuestions,
  onOpenNewQuestion,
  onOpenImport,
  onOpenUsers,
}) => {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Erro ao carregar dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="bg-surface-container border border-outline-variant rounded-3xl p-8 text-center text-[14px] text-on-surface-variant">
        Carregando métricas do painel...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-error-container border border-error/40 rounded-3xl p-6 text-on-error-container text-[14px]">
        {error || 'Não foi possível carregar os dados.'}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">
            Visão geral da plataforma
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Indicadores em tempo real do banco de questões e atividade dos usuários.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenNewQuestion}
            className="min-h-[42px] px-4 rounded-2xl bg-primary border border-primary-light/40 text-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 hover:opacity-95"
          >
            <Icon name="add" size={18} />
            Nova questão
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="min-h-[42px] px-4 rounded-2xl bg-surface-container border border-outline text-on-surface text-[13px] font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container-high"
          >
            <Icon name="upload_file" size={18} className="text-primary-light" />
            Importar JSON
          </button>
        </div>
      </div>

      {/* KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={onOpenUsers}
          className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-2 text-left hover:border-primary-light/40 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-on-surface-variant">Usuários totais</span>
            <Icon name="group" size={20} className="text-primary-light" />
          </div>
          <span className="font-headline text-[28px] font-bold text-on-surface tabular-nums">
            {data.totalUsers.toLocaleString('pt-BR')}
          </span>
          <span className="text-[12px] text-success font-semibold tabular-nums">
            {data.activeUsersToday.toLocaleString('pt-BR')} ativos hoje
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenQuestions}
          className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-2 text-left hover:border-primary-light/40 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-on-surface-variant">Questões no banco</span>
            <Icon name="quiz" size={20} className="text-primary-light" />
          </div>
          <span className="font-headline text-[28px] font-bold text-on-surface tabular-nums">
            {data.totalQuestions.toLocaleString('pt-BR')}
          </span>
          <span className="text-[12px] text-on-surface-variant font-semibold tabular-nums">
            {data.activeQuestions.toLocaleString('pt-BR')} ativas · {data.draftQuestions} rascunhos
          </span>
        </button>

        <article className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-on-surface-variant">Respondidas hoje</span>
            <Icon name="task_alt" size={20} className="text-success" />
          </div>
          <span className="font-headline text-[28px] font-bold text-on-surface tabular-nums">
            {data.answeredToday.toLocaleString('pt-BR')}
          </span>
          <span className="text-[12px] text-on-surface-variant font-semibold">
            Resoluções registradas no servidor
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-on-surface-variant">Fila de revisão</span>
            <Icon name="flag" size={20} className="text-warning" />
          </div>
          <span className="font-headline text-[28px] font-bold text-on-surface tabular-nums">
            {data.reviewQueueCount.toLocaleString('pt-BR')}
          </span>
          <span className="text-[12px] text-warning font-semibold">
            Reportadas e aguardando revisão
          </span>
        </article>
      </section>

      {/* Atividade Recente */}
      <section className="bg-surface-container border border-outline-variant rounded-3xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-on-surface">Atividade recente</h2>
          <span className="text-[12px] text-on-surface-variant">Log de auditoria</span>
        </div>

        {data.recentActivity.length === 0 ? (
          <p className="text-[14px] text-on-surface-variant">Nenhuma atividade registrada ainda.</p>
        ) : (
          <div className="divide-y divide-outline-variant">
            {data.recentActivity.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-[14px] font-medium text-on-surface truncate">
                    {ACTION_LABELS[item.action] || item.action}
                  </span>
                  <span className="text-[12px] text-on-surface-variant truncate">
                    {item.actorEmail || 'Sistema'}
                    {item.targetId ? ` · ${item.targetId}` : ''}
                  </span>
                </div>
                <span className="text-[12px] font-mono text-on-surface-variant shrink-0 tabular-nums">
                  {new Date(item.createdAt).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
