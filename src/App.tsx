import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { SiteStatusProvider, useSiteStatus } from './context/SiteStatusContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SiteOfflineScreen } from './components/SiteOfflineScreen';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { ProfilePage } from './pages/ProfilePage';
import { FriendsPage } from './pages/FriendsPage';
import { TimetablePage } from './pages/TimetablePage';
import { TripsPage } from './pages/TripsPage';
import { ChatPage } from './pages/ChatPage';
import { AdminPage } from './pages/AdminPage';

const SiteGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, loading } = useAuth();
  const { isOnline } = useSiteStatus();

  if (!loading && !isOnline && !isAdmin) {
    return <SiteOfflineScreen />;
  }

  return <>{children}</>;
};

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SiteStatusProvider>
          <SiteGate>
            <BrowserRouter>
              <Routes>
                {/* Public Auth Route */}
                <Route path="/login" element={<LoginPage />} />

                {/* Protected Application Routes */}
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<HomePage />} />
                  <Route path="friends" element={<FriendsPage />} />
                  <Route path="timetable" element={<TimetablePage />} />
                  <Route path="trips" element={<TripsPage />} />
                  <Route path="chat" element={<ChatPage />} />
                  <Route path="chat/:conversationId" element={<ChatPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                  <Route path="admin" element={<AdminPage />} />
                  {/* Catch-all redirect to Home */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </SiteGate>
        </SiteStatusProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
