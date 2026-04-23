import React, { useContext } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import { AuthContext, AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import ImportKeys from './components/Auth/ImportKeys';
import ChatLayout from './components/Layout/ChatLayout';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useContext(AuthContext);
  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-500">Loading...</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <Routes>
          <Route
            path="/"
            element={
              <RootRedirect />
            }
          />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <ChatLayout />
              </ProtectedRoute>
            }
          />
          <Route
            path="/import-keys"
            element={
              <ProtectedRoute>
                <ImportKeys />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SocketProvider>
    </AuthProvider>
  );
}

function RootRedirect() {
  const { isAuthenticated, loading } = useContext(AuthContext);
  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-500">Loading...</div>;
  if (isAuthenticated) return <Navigate to="/chat" replace />;
  return <Navigate to="/login" replace />;
}

