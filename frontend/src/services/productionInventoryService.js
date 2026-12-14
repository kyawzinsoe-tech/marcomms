import { secureFetch } from './secureFetch';
import { hasSession } from './authService';
import { handleApiResponse } from './api';

const headers = (json = false) => ({  ...(json ? { 'Content-Type': 'application/json' } : {}) });
async function result(response, key) { const text = await response.text(); let data = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text }; } if (!response.ok) throw new Error(data.error || `Production inventory request failed (${response.status}).`); return key ? data[key] : data; }

export async function fetchProductionItems() {
  return result(await secureFetch('/api/production-inventory', { headers: headers() }).then(handleApiResponse), 'items');
}
export async function createProductionItem(payload) {
  return result(await secureFetch('/api/production-inventory', { method: 'POST', headers: headers(true), body: JSON.stringify(payload) }).then(handleApiResponse), 'item');
}
export async function uploadProductionItemImage(id, file) {
  if (!['image/png', 'image/jpeg'].includes(file?.type)) throw new Error('Please select a PNG or JPEG image.');
  if (file.size > 8 * 1024 * 1024) throw new Error('Item photo must be 8 MB or smaller.');
  const response = await secureFetch(`/api/production-inventory/${id}/image`, { method: 'PUT', headers: { ...headers(), 'Content-Type': file.type, 'X-File-Name': file.name }, body: file }).then(handleApiResponse);
  return result(response, 'item');
}
export async function updateProductionItem(id, payload) {
  return result(await secureFetch(`/api/production-inventory/${id}`, { method: 'PUT', headers: headers(true), body: JSON.stringify(payload) }).then(handleApiResponse), 'item');
}
export async function deleteProductionItem(id) {
  return result(await secureFetch(`/api/production-inventory/${id}`, { method: 'DELETE', headers: headers() }).then(handleApiResponse));
}
export async function addStockMovement(id, payload) {
  return result(await secureFetch(`/api/production-inventory/${id}/movements`, { method: 'POST', headers: headers(true), body: JSON.stringify(payload) }).then(handleApiResponse), 'item');
}
export async function updateStockMovement(id, movementId, payload) {
  return result(await secureFetch(`/api/production-inventory/${id}/movements/${movementId}`, { method: 'PUT', headers: headers(true), body: JSON.stringify(payload) }).then(handleApiResponse), 'item');
}
export async function deleteStockMovement(id, movementId) {
  return result(await secureFetch(`/api/production-inventory/${id}/movements/${movementId}`, { method: 'DELETE', headers: headers() }).then(handleApiResponse), 'item');
}
