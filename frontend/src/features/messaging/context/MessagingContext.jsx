import { useAuth } from '../../../context/AuthContext';
/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext } from 'react';
import { useToast } from '../../../components/NotificationContext';
import { useOutletContext } from 'react-router-dom';

const MessagingContext = createContext(null);

export const MessagingProvider = ({ children }) => {
  const toast = useToast();

  let activeRole = 'Admin/Manager';
  let activeAgent = 'Emily Davis';
  try {
    const context = useOutletContext();
    if (context) {
      activeRole = context.activeRole || activeRole;
      activeAgent = context.activeAgent || activeAgent;
    }
  } catch {
    // Not in outlet context
  }

  const { user } = useAuth();
  const tenantId = localStorage.getItem('crm_tenant_id') || '1';

  return (
    <MessagingContext.Provider value={{
      tenantId,
      user,
      activeRole,
      activeAgent,
      toast
    }}>
      {children}
    </MessagingContext.Provider>
  );
};

export const useMessaging = () => {
  const context = useContext(MessagingContext);
  if (!context) {
    throw new Error('useMessaging must be used within a MessagingProvider');
  }
  return context;
};
