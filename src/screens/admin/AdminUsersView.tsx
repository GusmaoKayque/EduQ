import React, { useCallback, useEffect, useState } from 'react';
import type { ConsentLogEntry } from '../../../shared/legal';
import { Icon } from '../../components/Icon';
import { AdminUserItem, api } from '../../services/api';
import { StudentPerformanceData, UserRole, UserStatus } from '../../types';

interface AdminUsersViewProps {
  currentAdminId: string;
  onNotify: (msg: string) => void;
}

const PLANS = ['Plano Gratuito', 'Plano Mensal', 'Plano Premium Anual', 'Administrador'];
const ROLES: UserRole[] = ['aluno', 'moderador', 'editor', 'admin'];

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({ currentAdminId, onNotify }) => {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const [selectedUser, setSelectedUser] = useState<{
    user: AdminUserItem;
    performance: StudentPerformanceData | null;
    consents: ConsentLogEntry[];
  } | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(() => {
    setLoading(true);
    api
      .listAdminUsers({ search: search || undefined, role: roleFilter })
      .then((res) => {
        setUsers(res.users);
        setTotal(res.total);
      })
      .catch((err) => onNotify(err instanceof Error ? err.message : 'Erro ao listar usuários.'))
      .finally(() => setLoading(false));
  }, [search, roleFilter, onNotify]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openDetail = async (u: AdminUserItem) => {
    setSelectedUser({ user: u, performance: null, consents: [] });
    setTempPassword('');
    try {
      const detail = await api.getAdminUserDetail(u.id);
      setSelectedUser({
        user: { ...detail.user, stats: detail.stats },
        performance: detail.performance,
        consents: detail.consents || [],
      });
    } catch {
      // keep summary
    }
  };

  const handlePatchUser = async (
    id: string,
    patch: { role?: UserRole; status?: UserStatus; plan?: string }
  ) => {
    setSaving(true);
    try {
      const res = await api.updateAdminUser(id, patch);
      onNotify('Usuário atualizado.');
      loadUsers();
      setSelectedUser((prev) =>
        prev && prev.user.id === id
          ? { ...prev, user: { ...prev.user, ...res.user } }
          : prev
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar usuário.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (id: string) => {
    if (tempPassword.length < 8) {
      onNotify('A senha temporária deve ter pelo menos 8 caracteres.');
      return;
    }
    setSaving(true);
    try {
      await api.resetAdminUserPassword(id, tempPassword);
      setTempPassword('');
      onNotify('Senha temporária definida (troca obrigatória no próximo login).');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao redefinir senha.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-[24px] font-bold text-on-surface">Gestão de usuários</h1>
        <p className="text-[14px] text-on-surface-variant tabular-nums">
          {total.toLocaleString('pt-BR')} conta(s) cadastrada(s)
        </p>
      </div>

      {/* Busca e filtro */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Icon name="search" size={18} className="text-on-surface-variant absolute left-3.5 top-3" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou e-mail..."
            className="min-h-[42px] w-full rounded-xl bg-surface-container border border-outline pl-10 pr-3 text-[13px] text-on-surface"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="min-h-[42px] rounded-xl bg-surface-container border border-outline px-3 text-[13px] text-on-surface"
        >
          <option value="all">Todos os papéis</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Lista */}
        <div className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-3xl overflow-hidden">
          <div className="divide-y divide-outline-variant">
            {loading ? (
              <div className="p-6 text-center text-[13px] text-on-surface-variant">
                Carregando usuários...
              </div>
            ) : users.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-on-surface-variant">
                Nenhum usuário encontrado.
              </div>
            ) : (
              users.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => openDetail(u)}
                  className={`w-full p-4 flex items-center justify-between gap-3 text-left transition-colors hover:bg-surface-container-high ${
                    selectedUser?.user.id === u.id ? 'bg-primary-container/30' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-semibold text-on-surface truncate">
                        {u.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold">
                        {u.role}
                      </span>
                      {u.status === 'suspended' && (
                        <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold">
                          Suspenso
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-on-surface-variant truncate">{u.email}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[12px] font-semibold text-on-surface tabular-nums">
                      {u.stats.answeredCount} resp. ({u.stats.accuracyPct}%)
                    </div>
                    <div className="text-[11px] text-on-surface-variant">{u.plan}</div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Detalhe do usuário */}
        <div className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-3xl p-5">
          {!selectedUser ? (
            <div className="py-10 text-center text-[13px] text-on-surface-variant">
              Selecione um usuário para ver desempenho e gerenciar permissões.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="font-title text-[18px] font-bold text-on-surface">
                  {selectedUser.user.name}
                </h2>
                <p className="text-[13px] text-on-surface-variant">{selectedUser.user.email}</p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-surface-container-low p-3">
                  <div className="text-[11px] text-on-surface-variant">Respostas</div>
                  <div className="font-title text-[18px] font-bold tabular-nums">
                    {selectedUser.user.stats.answeredCount}
                  </div>
                </div>
                <div className="rounded-2xl bg-surface-container-low p-3">
                  <div className="text-[11px] text-on-surface-variant">Acerto</div>
                  <div className="font-title text-[18px] font-bold text-success tabular-nums">
                    {selectedUser.user.stats.accuracyPct}%
                  </div>
                </div>
                <div className="rounded-2xl bg-surface-container-low p-3">
                  <div className="text-[11px] text-on-surface-variant">Erros/Fav</div>
                  <div className="font-title text-[18px] font-bold tabular-nums">
                    {selectedUser.user.stats.errorsCount}/{selectedUser.user.stats.favoritesCount}
                  </div>
                </div>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-variant">Papel</span>
                <select
                  disabled={saving || selectedUser.user.id === currentAdminId}
                  value={selectedUser.user.role}
                  onChange={(e) =>
                    handlePatchUser(selectedUser.user.id, { role: e.target.value as UserRole })
                  }
                  className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface disabled:opacity-60"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-variant">Plano</span>
                <select
                  disabled={saving}
                  value={selectedUser.user.plan}
                  onChange={(e) =>
                    handlePatchUser(selectedUser.user.id, { plan: e.target.value })
                  }
                  className="min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
                >
                  {PLANS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>

              {selectedUser.user.id !== currentAdminId && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    handlePatchUser(selectedUser.user.id, {
                      status: selectedUser.user.status === 'active' ? 'suspended' : 'active',
                    })
                  }
                  className={`min-h-[42px] rounded-2xl text-[13px] font-semibold ${
                    selectedUser.user.status === 'active'
                      ? 'bg-error-container text-on-error-container border border-error/40'
                      : 'bg-success-container text-on-success-container border border-success/40'
                  }`}
                >
                  {selectedUser.user.status === 'active' ? 'Suspender usuário' : 'Reativar usuário'}
                </button>
              )}

              <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Redefinir senha (temporária)
                </span>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    className="flex-1 min-h-[40px] rounded-xl bg-surface-container-low border border-outline px-3 text-[13px] text-on-surface"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleResetPassword(selectedUser.user.id)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-primary text-on-primary text-[12px] font-semibold"
                  >
                    Redefinir
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Histórico de consentimentos (LGPD · somente leitura)
                </span>
                {selectedUser.consents.length === 0 ? (
                  <p className="text-[12px] text-on-surface-variant">
                    Nenhum registro de consentimento ainda.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2 max-h-52 overflow-y-auto pr-1">
                    {selectedUser.consents.map((c) => (
                      <li
                        key={c.id}
                        className="rounded-2xl bg-surface-container-low border border-outline-variant px-3 py-2 flex flex-col gap-0.5 text-[12px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-on-surface">
                            {c.tipo === 'termos_privacidade'
                              ? 'Termos e Privacidade'
                              : 'Comunicados'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              c.aceito
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-surface-container-highest text-on-surface-variant'
                            }`}
                          >
                            {c.aceito ? 'Aceito' : 'Não aceito / Revogado'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                          <span>Versão {c.versao}</span>
                          <span className="tabular-nums">
                            {new Date(c.createdAtUtc).toLocaleString('pt-BR', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
