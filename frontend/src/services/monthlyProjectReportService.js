import { secureFetch } from './secureFetch';
import { hasSession } from './authService';
const headers = () => ({ });
const parse = async (res) => { const data = await res.json(); if (!res.ok) throw new Error(data.error || 'Monthly report request failed.'); return data; };
export const fetchMonthlyProjectReports = async () => parse(await secureFetch('/api/monthly-project-reports', { headers: headers() }));
export const importMonthlyProjectReport = async ({ file, month }) => parse(await secureFetch(`/api/monthly-project-reports/import?month=${encodeURIComponent(month)}&filename=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { ...headers(), 'Content-Type': file.type || 'application/octet-stream' }, body: file }));
export const importMonthlyGoogleSheet = async ({ url, month }) => parse(await secureFetch('/api/monthly-project-reports/import-google-sheet', { method: 'POST', headers: { ...headers(), 'Content-Type': 'application/json' }, body: JSON.stringify({ url, month }) }));
export const deleteMonthlyProjectReport = async (month, sheet) => parse(await secureFetch(`/api/monthly-project-reports/${encodeURIComponent(month)}${sheet ? `?sheet=${encodeURIComponent(sheet)}` : ''}`, { method: 'DELETE', headers: headers() }));
