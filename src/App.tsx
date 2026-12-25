import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { AuthPromptModal } from './components/AuthPromptModal';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { FormBuilderPage } from './pages/FormBuilderPage';
import { SubmitIdeaPage } from './pages/SubmitIdeaPage';
import { ReviewQueuePage } from './pages/ReviewQueuePage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-[#F8FAFC] text-ink-900">
          <Navbar />
          <main>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/forms/new" element={<FormBuilderPage />} />
              <Route path="/forms/:id/edit" element={<FormBuilderPage />} />
              <Route path="/forms/:id/review" element={<ReviewQueuePage />} />
              <Route path="/submit/:shareCode" element={<SubmitIdeaPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <AuthPromptModal />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
