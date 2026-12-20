import React from 'react';
import { AppNotification } from '../types';
import { Icon } from './Icon';

interface NotificationsSheetProps {
  open: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
}

export const NotificationsSheet: React.FC<NotificationsSheetProps> = ({
  open,
  notifications,
  onClose,
  onMarkAllRead,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Notificações"
    >
      <div
        className="w-full max-w-[440px] bg-surface-container border border-outline rounded-t-3xl sm:rounded-2xl p-5 flex flex-col gap-4 animate-eduq-fade-in max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-outline mx-auto sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <h2 className="font-title text-[18px] font-bold text-on-surface">Notificações</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-[12px] font-semibold text-primary-light hover:underline px-2 py-1"
            >
              Marcar como lidas
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar notificações"
              className="min-h-[40px] min-w-[40px] rounded-full bg-surface-container-high text-on-surface inline-flex items-center justify-center"
            >
              <Icon name="close" size={20} />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 overflow-y-auto">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl p-3.5 border ${
                n.read
                  ? 'bg-surface-container-low border-outline-variant'
                  : 'bg-primary-container/50 border-primary-light/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-on-surface">{n.title}</span>
                <span className="text-[12px] text-on-surface-variant shrink-0">{n.time}</span>
              </div>
              <p className="text-[13px] text-on-surface-variant mt-1 leading-relaxed">{n.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
