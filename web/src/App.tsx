import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components';
import { TodayPage } from './features/today/TodayPage';
import { PlanPage } from './features/plan/PlanPage';
import { StuffPage } from './features/stuff/StuffPage';
import { ProgressPage } from './features/progress/ProgressPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { GuidePage } from './features/guide/GuidePage';
import { isOnboardingDone, markOnboardingDone } from './features/welcome/onboarding';
import { WelcomePage } from './features/welcome/WelcomePage';
import { persistOptions, queryClient } from './lib/queryClient';
import { ThemeProvider } from './theme/ThemeProvider';

function RootRedirect() {
  if (isOnboardingDone()) {
    return <Navigate to="/today" replace />;
  }
  const cachedTasks = queryClient.getQueryData<unknown[]>(['tasks']);
  const cachedRoutines = queryClient.getQueryData<unknown[]>(['routines']);
  if ((cachedTasks && cachedTasks.length > 0) || (cachedRoutines && cachedRoutines.length > 0)) {
    markOnboardingDone();
    return <Navigate to="/today" replace />;
  }
  return <Navigate to="/welcome" replace />;
}

export function App() {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <ThemeProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route element={<AppShell />}>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/today" element={<TodayPage />} />
              <Route path="/plan" element={<PlanPage />} />
              <Route path="/stuff" element={<StuffPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/guide" element={<GuidePage />} />
              <Route path="/about" element={<GuidePage />} />
              <Route path="*" element={<Navigate to="/today" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ThemeProvider>
    </PersistQueryClientProvider>
  );
}

export default App;
