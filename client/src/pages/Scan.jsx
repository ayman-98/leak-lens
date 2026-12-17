import { AlertCircle, Code2, FileArchive, Github, History, Info, Package, Play, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  extractApiError,
  scanGithubRepo,
  scanTextSnippet,
  scanZipFile,
} from '../api/client.js';
import Dropzone from '../components/Dropzone.jsx';
import ProgressSteps from '../components/ProgressSteps.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { usePageMeta } from '../utils/usePageMeta.js';

const TABS = [
  { id: 'zip', label: 'Upload ZIP', icon: FileArchive },
  { id: 'github', label: 'GitHub Repo', icon: Github },
  { id: 'text', label: 'Paste Code', icon: Code2 },
];

const GITHUB_URL_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?(?:\/tree\/[A-Za-z0-9_./-]+)?\/?$/;
const STRICT_GITHUB_HISTORY_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9_.-]+(?:\.git)?\/?$/;
const HISTORY_STAGES = ['Validating URL', 'Cloning repository', 'Scanning commits', 'Building report'];

const SAMPLE_SNIPPET = `// Example test snippet with fake credentials (safe for demo)
export const config = {
  awsAccessKey: "${'AKIA' + 'FAKE99887766TEST'}",
  githubToken: "${'ghp_' + 'LeakLensFakeToken9876543210abcdefghijkl'}",
  dbUrl: "${'postgres://' + 'demo_user:FakePass9876!@db.internal:5432/app'}",
  placeholder: "your_api_key_here",
};
`;

export default function Scan() {
  usePageMeta({
    title: 'Scan Code or Repository',
    description:
      'Upload a ZIP archive, paste code, or link a GitHub repository to scan for secrets and dependency vulnerabilities.',
    path: '/scan',
  });

  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(location.state?.prefillTab || 'zip');
  const [zipFile, setZipFile] = useState(null);
  const [zipProjectName, setZipProjectName] = useState(location.state?.rescanProjectName || '');
  const [repoUrl, setRepoUrl] = useState(location.state?.repoUrl || '');
  const [scanHistory, setScanHistory] = useState(Boolean(location.state?.scanHistory));
  const [scanDependencies, setScanDependencies] = useState(
    Boolean(location.state?.scanDependencies)
  );
  const [codeContent, setCodeContent] = useState('');
  const [filename, setFilename] = useState('snippet.txt');

  const [scanning, setScanning] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [historyCommitHint, setHistoryCommitHint] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!scanning) return undefined;
    if (activeTab === 'github' && scanHistory) {
      setHistoryCommitHint('Cloning repository...');
      const t1 = setTimeout(() => {
        setProgressStep((s) => Math.max(s, 1));
        setHistoryCommitHint('Cloning bare repository...');
      }, 450);
      const t2 = setTimeout(() => {
        setProgressStep((s) => Math.max(s, 2));
        setHistoryCommitHint('Scanning commits (up to 500)...');
      }, 2200);
      const t3 = setTimeout(() => {
        setProgressStep((s) => Math.max(s, 3));
        setHistoryCommitHint('Building report...');
      }, 6500);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }

    setHistoryCommitHint('');
    const t1 = setTimeout(() => setProgressStep((s) => Math.max(s, 1)), 450);
    const t2 = setTimeout(() => setProgressStep((s) => Math.max(s, 2)), 1100);
    const t3 = setTimeout(() => setProgressStep((s) => Math.max(s, 3)), 1900);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [scanning, activeTab, scanHistory]);

  const trimmedRepo = repoUrl.trim();
  const isRepoValid =
    trimmedRepo.length > 0 &&
    (scanHistory ? STRICT_GITHUB_HISTORY_RE.test(trimmedRepo) : GITHUB_URL_RE.test(trimmedRepo));

  const handleTabSwitch = (tabId) => {
    if (scanning) return;
    setActiveTab(tabId);
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    try {
      let result;

      if (activeTab === 'zip') {
        if (!zipFile) {
          setErrorMsg('Please select a .zip archive to scan.');
          return;
        }
        if (!zipFile.name.toLowerCase().endsWith('.zip')) {
          setErrorMsg('Only .zip archives are supported.');
          return;
        }
        if (zipFile.size > 20 * 1024 * 1024) {
          setErrorMsg('Archive exceeds the 20 MB upload limit.');
          return;
        }
        setScanning(true);
        setProgressStep(0);
        result = await scanZipFile(
          zipFile,
          (pct) => {
            if (pct >= 100) setProgressStep((s) => Math.max(s, 1));
          },
          zipProjectName,
          scanDependencies
        );
      } else if (activeTab === 'github') {
        if (!isRepoValid) {
          setErrorMsg(
            scanHistory
              ? 'For git history scanning, enter a clean URL like https://github.com/owner/repo (no /tree/branch or query params).'
              : 'Enter a valid public GitHub URL like https://github.com/owner/repo or .../tree/branch.'
          );
          return;
        }
        setScanning(true);
        setProgressStep(0);
        result = await scanGithubRepo(trimmedRepo, scanHistory, scanDependencies);
      } else {
        if (!codeContent.trim()) {
          setErrorMsg('Please paste some code or configuration text to scan.');
          return;
        }
        setScanning(true);
        setProgressStep(1);
        result = await scanTextSnippet(
          codeContent,
          filename.trim() || 'snippet.txt',
          scanDependencies
        );
      }

      setProgressStep(4);
      toast.success('Scan complete!');
      navigate(`/results/${result.scanId}`, {
        state: { scanResult: result, ownerUserId: user?.id || null },
      });
    } catch (err) {
      const msg = extractApiError(err);
      setErrorMsg(msg);
      toast.error(msg);
      setScanning(false);
      setProgressStep(0);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
          In-Memory Scanner
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
          Scan for Leaked Secrets
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Choose an input method below. Files are processed strictly in memory and never saved to disk.
        </p>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabSwitch(tab.id)}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-emerald-400'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-5 space-y-5 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-950"
      >
        {activeTab === 'zip' && (
          <div className="space-y-4">
            {zipProjectName && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                <div>
                  <span className="font-semibold">Rescan mode:</span> Re-upload your archive to compare
                  against previous findings for{' '}
                  <span className="font-mono font-semibold">{zipProjectName}</span>.
                </div>
                <button
                  type="button"
                  onClick={() => setZipProjectName('')}
                  className="text-xs font-medium text-emerald-600 underline hover:text-emerald-500 dark:text-emerald-400"
                >
                  Clear project link
                </button>
              </div>
            )}
            <Dropzone
              file={zipFile}
              onFileSelect={(picked) => {
                setZipFile(picked);
                setErrorMsg('');
              }}
              maxMb={20}
            />
          </div>
        )}

        {activeTab === 'github' && (
          <div className="space-y-3">
            <label
              htmlFor="github-repo-url"
              className="block text-sm font-semibold text-zinc-800 dark:text-zinc-200"
            >
              Public GitHub Repository URL
            </label>
            <input
              id="github-repo-url"
              type="url"
              value={repoUrl}
              onChange={(e) => {
                setRepoUrl(e.target.value);
                setErrorMsg('');
              }}
              placeholder="https://github.com/owner/repo"
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2.5 font-mono text-sm text-zinc-900 outline-none transition focus:border-emerald-500 dark:border-zinc-800 dark:bg-black dark:text-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span
                className={
                  trimmedRepo.length === 0
                    ? 'text-zinc-500 dark:text-zinc-400'
                    : isRepoValid
                      ? 'font-medium text-emerald-500'
                      : 'font-medium text-amber-500'
                }
              >
                {trimmedRepo.length === 0
                  ? 'Public repositories only (host must be github.com).'
                  : isRepoValid
                    ? 'Valid GitHub repository URL.'
                    : 'Expected format: https://github.com/owner/repo'}
              </span>

              <button
                type="button"
                onClick={() => {
                  setRepoUrl('https://github.com/octocat/Hello-World');
                  setErrorMsg('');
                }}
                className="font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Try octocat/Hello-World
              </button>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-black">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={scanHistory}
                  disabled={scanning}
                  onChange={(e) => {
                    setScanHistory(e.target.checked);
                    setErrorMsg('');
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-500 focus:ring-emerald-500"
                />
                <div className="flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    <History className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Also scan git history (finds secrets deleted from the code)</span>
                    <span
                      title="Clones the repository temporarily and scans up to 500 commits for secrets removed in later commits."
                      className="inline-flex cursor-help text-zinc-400 hover:text-zinc-200"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {scanHistory
                      ? 'History scans take longer (typically 10–60 seconds) and scan up to 500 commits.'
                      : 'Off by default for fast latest-file scans. Enable to catch deleted secrets still readable in past commits.'}
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}

        {activeTab === 'text' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-[200px] flex-1">
                <label
                  htmlFor="snippet-filename"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                >
                  Filename (optional)
                </label>
                <input
                  id="snippet-filename"
                  type="text"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  placeholder="snippet.txt"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-black dark:text-white"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setCodeContent(SAMPLE_SNIPPET);
                  setFilename('config.js');
                  setErrorMsg('');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:border-emerald-500/40 hover:text-emerald-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-emerald-400"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                Load fake sample
              </button>
            </div>

            <div>
              <label
                htmlFor="snippet-content"
                className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                Code or Config Content (max 500 KB)
              </label>
              <textarea
                id="snippet-content"
                rows={10}
                value={codeContent}
                onChange={(e) => {
                  setCodeContent(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Paste .env contents, config files, or source code here..."
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-zinc-50 p-3.5 font-mono text-xs leading-relaxed text-zinc-900 outline-none transition focus:border-emerald-500 dark:border-zinc-800 dark:bg-black dark:text-zinc-100"
              />
            </div>
          </div>
        )}

        {/* Dependency Scanning Toggle */}
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-black">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={scanDependencies}
              disabled={scanning}
              onChange={(e) => {
                setScanDependencies(e.target.checked);
                setErrorMsg('');
              }}
              className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-emerald-500 focus:ring-emerald-500"
            />
            <div className="flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                <Package className="h-3.5 w-3.5 text-emerald-500" />
                <span>Scan dependencies for known CVEs (OSV.dev)</span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Parses <span className="font-mono">package.json</span>,{' '}
                <span className="font-mono">package-lock.json</span>,{' '}
                <span className="font-mono">requirements.txt</span>, and{' '}
                <span className="font-mono">pom.xml</span>. Sends package names and versions only —
                never source code or secrets.
              </p>
            </div>
          </label>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 p-3.5 text-xs font-medium text-red-600 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {scanning && (
          <ProgressSteps
            currentStep={progressStep}
            stages={activeTab === 'github' && scanHistory ? HISTORY_STAGES : undefined}
            statusMessage={activeTab === 'github' && scanHistory ? historyCommitHint : ''}
          />
        )}

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={scanning}
            className="ll-btn-primary inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Play className="h-4 w-4" />
            {scanning ? 'Scanning...' : 'Run Secret Scan'}
          </button>
        </div>
      </form>
    </div>
  );
}
