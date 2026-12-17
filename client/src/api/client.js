import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050/api';
export const AUTH_TOKEN_KEY = 'leaklens-token';
const GUEST_SCAN_TOKENS_KEY = 'leaklens-scan-tokens';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 65000,
});

let unauthorizedHandler = null;
const warmupListeners = new Set();
let isServerWaking = false;
let activeRequests = 0;
let wakeupTimer = null;

function notifyWarmup(nextState) {
  if (isServerWaking === nextState) return;
  isServerWaking = nextState;
  for (const listener of warmupListeners) {
    listener(nextState);
  }
}

function trackRequestStart() {
  activeRequests += 1;
  if (!wakeupTimer && !isServerWaking) {
    wakeupTimer = setTimeout(() => {
      wakeupTimer = null;
      if (activeRequests > 0) {
        notifyWarmup(true);
      }
    }, 2500);
  }
}

function trackRequestEnd() {
  activeRequests = Math.max(0, activeRequests - 1);
  if (activeRequests === 0) {
    if (wakeupTimer) {
      clearTimeout(wakeupTimer);
      wakeupTimer = null;
    }
    notifyWarmup(false);
  }
}

export function subscribeWarmup(listener) {
  warmupListeners.add(listener);
  listener(isServerWaking);
  return () => warmupListeners.delete(listener);
}

export async function pingHealth() {
  try {
    await api.get('/health', { timeout: 30000 });
    return true;
  } catch {
    return false;
  }
}

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

function readGuestScanTokens() {
  try {
    const raw = sessionStorage.getItem(GUEST_SCAN_TOKENS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveGuestScanToken(scanId, guestToken) {
  if (!scanId || !guestToken) return;
  try {
    const map = readGuestScanTokens();
    map[scanId] = guestToken;
    sessionStorage.setItem(GUEST_SCAN_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage access issues
  }
}

export function getGuestScanToken(scanId) {
  if (!scanId) return '';
  const map = readGuestScanTokens();
  return map[scanId] || '';
}

/**
 * Clears all per-user / per-session scan tokens and cached scan state from browser storage.
 */
export function clearClientScanState() {
  const shouldClearKey = (key) =>
    key === GUEST_SCAN_TOKENS_KEY ||
    key.startsWith('leaklens-scan') ||
    key.startsWith('leaklens-last-scan') ||
    key.startsWith('leaklens-results');

  for (const storage of [window.sessionStorage, window.localStorage]) {
    try {
      const keysToRemove = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k && shouldClearKey(k)) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        storage.removeItem(k);
      }
    } catch {
      // ignore storage errors
    }
  }
}

api.interceptors.request.use((reqConfig) => {
  trackRequestStart();
  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      reqConfig.headers.Authorization = `Bearer ${token}`;
    }

    const reqUrl = String(reqConfig.url || '');
    const scanIdMatch = reqUrl.match(/^\/scan\/([^/?#]+)/);
    if (scanIdMatch) {
      const guestToken = getGuestScanToken(decodeURIComponent(scanIdMatch[1]));
      if (guestToken) {
        reqConfig.headers['X-Scan-Token'] = guestToken;
      }
    }
  } catch {
    // ignore storage access issues
  }
  return reqConfig;
});

api.interceptors.response.use(
  (response) => {
    trackRequestEnd();
    return response;
  },
  (error) => {
    trackRequestEnd();
    const status = error?.response?.status;
    const reqUrl = String(error?.config?.url || '');
    const isAuthEndpoint =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/signup') ||
      reqUrl.includes('/auth/me');

    if (status === 401 && !isAuthEndpoint && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error) {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.code === 'ECONNABORTED') {
    return 'The request timed out. Please try a smaller archive or check your connection.';
  }
  if (error?.message) {
    return error.message;
  }
  return 'An unexpected error occurred.';
}

function handleScanCreationPayload(data) {
  if (!data) return data;
  if (data.guestToken) {
    saveGuestScanToken(data.scanId, data.guestToken);
    const { guestToken: _omit, ...sanitized } = data;
    return sanitized;
  }
  return data;
}

export async function scanZipFile(
  file,
  onProgress,
  projectName = '',
  scanDependencies = false
) {
  const formData = new FormData();
  formData.append('file', file);
  if (projectName && projectName.trim()) {
    formData.append('projectName', projectName.trim());
  }
  if (scanDependencies) {
    formData.append('scanDependencies', 'true');
  }

  const response = await api.post('/scan/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        onProgress(Math.round((evt.loaded * 100) / evt.total));
      }
    },
  });
  return handleScanCreationPayload(response.data.data);
}

export async function scanTextSnippet(
  content,
  filename = 'snippet.txt',
  scanDependencies = false
) {
  const response = await api.post('/scan/text', {
    content,
    filename,
    scanDependencies: Boolean(scanDependencies),
  });
  return handleScanCreationPayload(response.data.data);
}

export async function scanGithubRepo(
  repoUrl,
  scanHistory = false,
  scanDependencies = false
) {
  const response = await api.post(
    '/scan/github',
    {
      repoUrl,
      scanHistory,
      scanDependencies: Boolean(scanDependencies),
    },
    { timeout: scanHistory ? 120000 : 65000 }
  );
  return handleScanCreationPayload(response.data.data);
}

export async function fetchScanResult(scanId) {
  const response = await api.get(`/scan/${encodeURIComponent(scanId)}`);
  return response.data.data;
}

export async function fetchRules() {
  const response = await api.get('/rules');
  return response.data.data;
}

async function downloadReportBlob(pathSuffix, filename) {
  const response = await api.get(pathSuffix, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(response.data);
  try {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  }
}

export async function downloadJsonReport(scanId) {
  const safeId = String(scanId || '').replace(/[^a-zA-Z0-9-]/g, '');
  return downloadReportBlob(
    `/scan/${encodeURIComponent(scanId)}/report.json`,
    `leaklens-report-${safeId}.json`
  );
}

export async function downloadMarkdownReport(scanId) {
  const safeId = String(scanId || '').replace(/[^a-zA-Z0-9-]/g, '');
  return downloadReportBlob(
    `/scan/${encodeURIComponent(scanId)}/report.md`,
    `leaklens-report-${safeId}.md`
  );
}

export async function downloadCsvReport(scanId) {
  const safeId = String(scanId || '').replace(/[^a-zA-Z0-9-]/g, '');
  return downloadReportBlob(
    `/scan/${encodeURIComponent(scanId)}/report.csv`,
    `leaklens-report-${safeId}.csv`
  );
}

// Auth API
export async function signupUser({ name, email, password }) {
  const response = await api.post('/auth/signup', { name, email, password });
  return response.data.data;
}

export async function loginUser({ email, password }) {
  const response = await api.post('/auth/login', { email, password });
  return response.data.data;
}

export async function fetchCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data.data.user;
}

export async function logoutUser() {
  const response = await api.post('/auth/logout');
  return response.data.data;
}

// Admin API
export async function fetchAdminStats() {
  const response = await api.get('/admin/stats');
  return response.data.data;
}

export async function fetchAdminUsers({ page = 1, limit = 15, search = '' } = {}) {
  const response = await api.get('/admin/users', {
    params: { page, limit, search: search.trim() || undefined },
  });
  return response.data.data;
}

export async function fetchAdminLogins() {
  const response = await api.get('/admin/logins');
  return response.data.data.logins;
}

// Scan History & Dismissals API
export async function fetchScanHistory(limit = 50) {
  const response = await api.get('/history', { params: { limit } });
  return response.data.data.scans;
}

export async function fetchScanHistoryDetail(scanId) {
  const response = await api.get(`/history/${encodeURIComponent(scanId)}`);
  return response.data.data;
}

export async function fetchDismissals(projectName = '') {
  const response = await api.get('/dismissals', {
    params: projectName ? { projectName } : undefined,
  });
  return response.data.data.dismissals;
}

export async function createDismissal({ projectName, fingerprint, status, reason = '' }) {
  const response = await api.post('/dismissals', {
    projectName,
    fingerprint,
    status,
    reason,
  });
  return response.data.data.dismissal;
}

export async function deleteDismissal(dismissalId) {
  const response = await api.delete(`/dismissals/${encodeURIComponent(dismissalId)}`);
  return response.data.data.restored;
}
