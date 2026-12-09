import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CheckCircle, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { translateStatic, useI18n } from '../i18n/I18nContext';

const NotificationContext = createContext(null);

export const useToast = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useToast must be used within NotificationProvider');
  return context.toast;
};

export const useConfirm = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useConfirm must be used within NotificationProvider');
  return context.confirm;
};

export const NotificationProvider = ({ children }) => {
  const { t: tr } = useI18n();
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null); // { message, title, resolve }

  const toast = useCallback((messageOrObj, type = 'info', duration = 4000) => {
    const id = Date.now() + Math.random().toString(36).substr(2, 9);
    let resolvedTitle = '';
    let resolvedMessage = '';
    let resolvedType = type;

    if (typeof messageOrObj === 'object' && messageOrObj !== null) {
      resolvedTitle = messageOrObj.title || '';
      resolvedMessage = messageOrObj.description || messageOrObj.message || (typeof messageOrObj.error === 'string' ? messageOrObj.error : '');
      if (messageOrObj.variant === 'destructive' || messageOrObj.type === 'error' || messageOrObj.title === 'Error') {
        resolvedType = 'error';
      } else if (messageOrObj.variant === 'warning' || messageOrObj.type === 'warning') {
        resolvedType = 'warning';
      } else if (messageOrObj.variant === 'success' || messageOrObj.type === 'success' || messageOrObj.title === 'Saved' || messageOrObj.title === 'Success' || messageOrObj.title === 'Copied' || messageOrObj.title === 'Deleted') {
        resolvedType = 'success';
      } else if (messageOrObj.type) {
        resolvedType = messageOrObj.type;
      }
    } else {
      resolvedMessage = String(messageOrObj ?? '');
    }

    setToasts((prev) => [
      ...prev,
      {
        id,
        title: resolvedTitle ? translateStatic(resolvedTitle) : '',
        message: resolvedMessage ? translateStatic(resolvedMessage) : '',
        type: resolvedType,
      },
    ]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  // Helpers for toast types
  toast.success = useCallback((msg, dur) => toast(msg, 'success', dur), [toast]);
  toast.error = useCallback((msg, dur) => toast(msg, 'error', dur), [toast]);
  toast.warning = useCallback((msg, dur) => toast(msg, 'warning', dur), [toast]);
  toast.info = useCallback((msg, dur) => toast(msg, 'info', dur), [toast]);

  const confirm = useCallback((message, title = 'Confirm Action') => {
    return new Promise((resolve) => {
      setConfirmState({
        message: translateStatic(message),
        title: translateStatic(title),
        resolve,
      });
    });
  }, []);

  const handleConfirmResolve = (val) => {
    if (confirmState) {
      confirmState.resolve(val);
      setConfirmState(null);
    }
  };

  // Keyboard navigation for confirm modal
  useEffect(() => {
    if (!confirmState) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleConfirmResolve(false);
      } else if (e.key === 'Enter') {
        handleConfirmResolve(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmState]);

  return (
    <NotificationContext.Provider value={{ toast, confirm }}>
      {children}

      {/* Toast Notifications Container */}
      {toasts.length > 0 && (
        <div className="toast-container">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item ${t.type}`}>
              {t.type === 'success' && <CheckCircle className="toast-icon" />}
              {t.type === 'error' && <AlertCircle className="toast-icon" />}
              {t.type === 'warning' && <AlertTriangle className="toast-icon" />}
              {t.type === 'info' && <Info className="toast-icon" />}
              <div className="toast-content">
                {t.title && <div className="toast-title font-semibold text-xs mb-0.5">{t.title}</div>}
                <div className="toast-message">{t.message}</div>
              </div>
              <button
                className="toast-close"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                aria-label="Close notification"
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Confirmation Modal Overlay */}
      {confirmState && (
        <div className="confirm-overlay" onClick={() => handleConfirmResolve(false)}>
          <div className="confirm-card" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-header">
              <div className="confirm-icon-wrapper">
                <AlertTriangle size={22} />
              </div>
              <h3 className="confirm-title">{confirmState.title}</h3>
            </div>
            <div className="confirm-body">
              {confirmState.message}
            </div>
            <div className="confirm-actions">
              <button
                className="confirm-btn confirm-btn-cancel"
                onClick={() => handleConfirmResolve(false)}
              >
                {tr('Cancel')}
              </button>
              <button
                className="confirm-btn confirm-btn-confirm"
                onClick={() => handleConfirmResolve(true)}
              >
                {tr('Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
};
