import { Loader2 } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { pingHealth, subscribeWarmup } from './api/client.js';
import AdminRoute from './components/AdminRoute.jsx';
import AnimatedBackground from './components/AnimatedBackground.jsx';
import CursorGlow from './components/CursorGlow.jsx';
import Footer from './components/Footer.jsx';
import IntroSplash from './components/IntroSplash.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

const About = lazy(() => import('./pages/About.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const History = lazy(() => import('./pages/History.jsx'));
const Home = lazy(() => import('./pages/Home.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const Results = lazy(() => import('./pages/Results.jsx'));
const Rules = lazy(() => import('./pages/Rules.jsx'));
const Scan = lazy(() => import('./pages/Scan.jsx'));
const Signup = lazy(() => import('./pages/Signup.jsx'));

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="flex items-center gap-2.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
        <span>Loading view...</span>
      </div>
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const [serverWaking, setServerWaking] = useState(false);
  const [introActive, setIntroActive] = useState(() => {
    if (typeof window === 'undefined') return false;
    const entryPath = window.location.pathname;
    const isEntry = entryPath === '/' || entryPath === '/login';
    const seen = sessionStorage.getItem('leaklens-intro-seen') === '1';
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return isEntry && !seen && !reduced;
  });

  useEffect(() => {
    const unsubscribe = subscribeWarmup(setServerWaking);
    pingHealth();
    return unsubscribe;
  }, []);

  return (
    <>
      {introActive && <IntroSplash onFinish={() => setIntroActive(false)} />}

      <div className="relative flex min-h-screen flex-col text-zinc-900 transition-colors dark:text-zinc-100">
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-20 bg-zinc-50 transition-colors dark:bg-black"
        />

        <AnimatedBackground />
        <CursorGlow />

        <Navbar />

        {serverWaking && (
          <div
            role="status"
            aria-live="polite"
            className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs font-medium text-amber-800 dark:text-amber-200"
          >
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-500" />
              Waking up the LeakLens backend (cold start)... First response may take up to 30
              seconds.
            </span>
          </div>
        )}

        <main className="flex-1">
          <div key={location.pathname} className="ll-page-enter">
            <Suspense fallback={<PageFallback />}>
              <Routes location={location}>
                <Route path="/login" element={<Login introActive={introActive} />} />
                <Route path="/signup" element={<Signup introActive={introActive} />} />
                <Route
                  path="/"
                  element={
                    <ProtectedRoute>
                      <Home introActive={introActive} />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/scan"
                  element={
                    <ProtectedRoute>
                      <Scan />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/history"
                  element={
                    <ProtectedRoute requireLogin>
                      <History />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/results/:scanId"
                  element={
                    <ProtectedRoute>
                      <Results />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/rules"
                  element={
                    <ProtectedRoute>
                      <Rules />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/about"
                  element={
                    <ProtectedRoute>
                      <About />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <Admin />
                    </AdminRoute>
                  }
                />
                <Route
                  path="*"
                  element={
                    <ProtectedRoute>
                      <NotFound />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Suspense>
          </div>
        </main>

        <Footer />
      </div>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
        <Toaster
          position="bottom-right"
          toastOptions={{
            className:
              '!bg-zinc-950 !text-zinc-100 !border !border-zinc-800 !text-sm !shadow-lg',
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}
