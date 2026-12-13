import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5050/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 65000,
});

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

export async function scanZipFile(file, onProgress) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post('/scan/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        onProgress(Math.round((evt.loaded * 100) / evt.total));
      }
    },
  });
  return response.data.data;
}

export async function scanTextSnippet(content, filename = 'snippet.txt') {
  const response = await api.post('/scan/text', { content, filename });
  return response.data.data;
}

export async function scanGithubRepo(repoUrl) {
  const response = await api.post('/scan/github', { repoUrl });
  return response.data.data;
}

export async function fetchScanResult(scanId) {
  const response = await api.get(`/scan/${encodeURIComponent(scanId)}`);
  return response.data.data;
}

export async function fetchRules() {
  const response = await api.get('/rules');
  return response.data.data;
}

export function getJsonReportUrl(scanId) {
  return `${API_BASE_URL}/scan/${encodeURIComponent(scanId)}/report.json`;
}

export function getMarkdownReportUrl(scanId) {
  return `${API_BASE_URL}/scan/${encodeURIComponent(scanId)}/report.md`;
}
