import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import AnimatedBackground from './components/AnimatedBackground.jsx';
import CursorGlow from './components/CursorGlow.jsx';
import Footer from './components/Footer.jsx';
import IntroSplash from './components/IntroSplash.jsx';
import Navbar from './components/Navbar.jsx';
import About from './pages/About.jsx';
import Home from './pages/Home.jsx';
import NotFound from './pages/NotFound.jsx';
import Results from './pages/Results.jsx';
import Rules from './pages/Rules.jsx';
import Scan from './pages/Scan.jsx';

function AppShell() {
  const location = useLocation();
  const [introActive, setIntroActive] = useState(() => {
    if (typeof window === 'undefined') return false;
    const isHome = window.location.pathname === '/';
    const seen = sessionStorage.getItem('leaklens-intro-seen') === '1';
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return isHome && !seen && !reduced;
  });

  return (
    <>
      {introActive && <IntroSplash onFinish={() => setIntroActive(false)} />}

      <div className="relative flex min-h-screen flex-col text-slate-900 transition-colors dark:text-slate-100">
        {/* Base deep navy / light slate backdrop behind the animated canvas */}
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-20 bg-slate-50 transition-colors dark:bg-slate-950"
        />

        <AnimatedBackground />
        <CursorGlow />

        <Navbar />

        <main className="flex-1">
          <div key={location.pathname} className="ll-page-enter">
            <Routes location={location}>
              <Route path="/" element={<Home introActive={introActive} />} />
              <Route path="/scan" element={<Scan />} />
              <Route path="/results/:scanId" element={<Results />} />
              <Route path="/rules" element={<Rules />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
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
      <AppShell />
      <Toaster
        position="bottom-right"
        toastOptions={{
          className:
            'border border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100',
        }}
      />
    </BrowserRouter>
  );
}
