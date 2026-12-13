import { AlertCircle, Code2, FileArchive, Github, Play, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import {
  extractApiError,
  scanGithubRepo,
  scanTextSnippet,
  scanZipFile,
} from '../api/client.js';
import Dropzone from '../components/Dropzone.jsx';
import ProgressSteps from '../components/ProgressSteps.jsx';

const TABS = [
  { id: 'zip', label: 'Upload ZIP', icon: FileArchive },
  { id: 'github', label: 'GitHub Repo', icon: Github },
  { id: 'text', label: 'Paste Code', icon: Code2 },
];

const GITHUB_URL_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?(?:\/tree\/[A-Za-z0-9_./-]+)?\/?$/;

const SAMPLE_SNIPPET = `// Example test snippet with fake credentials (safe for demo)
export const config = {
  awsAccessKey: "${'AKIA' + 'FAKE99887766TEST'}",
  githubToken: "${'ghp_' + 'LeakLensFakeToken9876543210abcdefghijkl'}",
  dbUrl: "${'postgres://' + 'demo_user:FakePass9876!@db.internal:5432/app'}",
  placeholder: "your_api_key_here",
};
`;

export default function Scan() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('zip');
  const [zipFile, setZipFile] = useState(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [codeContent, setCodeContent] = useState('');
  const [filename, setFilename] = useState('snippet.txt');

  const [scanning, setScanning] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!scanning) return undefined;
    const t1 = setTimeout(() => setProgressStep((s) => Math.max(s, 1)), 450);
    const t2 = setTimeout(() => setProgressStep((s) => Math.max(s, 2)), 1100);
    const t3 = setTimeout(() => setProgressStep((s) => Math.max(s, 3)), 1900);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [scanning]);

  const trimmedRepo = repoUrl.trim();
  const isRepoValid = trimmedRepo.length > 0 && GITHUB_URL_RE.test(trimmedRepo);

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
        result = await scanZipFile(zipFile, (pct) => {
          if (pct >= 100) setProgressStep((s) => Math.max(s, 1));
        });
      } else if (activeTab === 'github') {
        if (!isRepoValid) {
          setErrorMsg(
            'Enter a valid public GitHub URL like https://github.com/owner/repo or .../tree/branch.'
          );
          return;
        }
        setScanning(true);
        setProgressStep(0);
        result = await scanGithubRepo(trimmedRepo);
      } else {
        if (!codeContent.trim()) {
          setErrorMsg('Please paste some code or configuration text to scan.');
          return;
        }
        setScanning(true);
        setProgressStep(1);
        result = await scanTextSnippet(codeContent, filename.trim() || 'snippet.txt');
      }

      setProgressStep(4);
      toast.success('Scan complete!');
      navigate(`/results/${result.scanId}`, { state: { scanResult: result } });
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
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Scan for Leaked Secrets
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Choose an input method below. Files are processed strictly in memory and never saved to disk.
        </p>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-100 p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabSwitch(tab.id)}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-white text-emerald-600 shadow-sm dark:bg-slate-950 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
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
        className="ll-glass-card mt-5 space-y-5 rounded-2xl border border-slate-200/80 bg-white/80 p-5 sm:p-6 dark:border-slate-800/80"
      >
        {activeTab === 'zip' && (
          <Dropzone
            file={zipFile}
            onFileSelect={(picked) => {
              setZipFile(picked);
              setErrorMsg('');
            }}
            maxMb={20}
          />
        )}

        {activeTab === 'github' && (
          <div className="space-y-3">
            <label
              htmlFor="github-repo-url"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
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
              placeholder="https://github.com/owner/repo or https://github.com/owner/repo/tree/main"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 font-mono text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span
                className={
                  trimmedRepo.length === 0
                    ? 'text-slate-500 dark:text-slate-400'
                    : isRepoValid
                      ? 'font-medium text-emerald-500'
                      : 'font-medium text-amber-500'
                }
              >
                {trimmedRepo.length === 0
                  ? 'Public repositories only (host must be github.com).'
                  : isRepoValid
                    ? 'Valid public GitHub repository URL.'
                    : 'Expected format: https://github.com/owner/repo'}
              </span>

              <button
                type="button"
                onClick={() => {
                  setRepoUrl('https://github.com/octocat/Hello-World');
                  setErrorMsg('');
                }}
                className="font-medium text-cyan-600 hover:underline dark:text-cyan-400"
              >
                Try octocat/Hello-World
              </button>
            </div>
          </div>
        )}

        {activeTab === 'text' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex-1 min-w-[200px]">
                <label
                  htmlFor="snippet-filename"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Filename (optional)
                </label>
                <input
                  id="snippet-filename"
                  type="text"
                  value={filename}
                  onChange={(e) => setFilename(e.target.value)}
                  placeholder="snippet.txt"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setCodeContent(SAMPLE_SNIPPET);
                  setFilename('config.js');
                  setErrorMsg('');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-600 transition hover:bg-cyan-500/20 dark:text-cyan-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Load fake sample
              </button>
            </div>

            <div>
              <label
                htmlFor="snippet-content"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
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
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-600 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {scanning && <ProgressSteps currentStep={progressStep} />}

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={scanning}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-md shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Play className="h-4 w-4" />
            {scanning ? 'Scanning...' : 'Run Secret Scan'}
          </button>
        </div>
      </form>
    </div>
  );
}
