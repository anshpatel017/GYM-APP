import { useEffect, useState } from 'react';
import { LoginPage } from './components/LoginPage';
import { MembersDashboard } from './components/MembersDashboard';
import {
  clearAuthSession,
  getStoredAdmin,
  getStoredToken,
  setUnauthorizedHandler,
} from './lib/api';
import type { Member } from './types';

export function App() {
  const [admin, setAdmin] = useState<Member | null>(() => {
    const token = getStoredToken();
    const user = getStoredAdmin();
    return token && user ? user : null;
  });

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuthSession();
      setAdmin(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  function handleLogout() {
    clearAuthSession();
    setAdmin(null);
  }

  if (!admin) {
    return <LoginPage onLoginSuccess={(user) => setAdmin(user)} />;
  }

  return <MembersDashboard admin={admin} onLogout={handleLogout} />;
}

export default App;
