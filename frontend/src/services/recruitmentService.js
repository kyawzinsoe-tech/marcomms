import { secureFetch } from './secureFetch';
import { hasSession } from './authService';

const headers = () => ({ 'Content-Type': 'application/json'});
const parse = async (response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to load recruitment data.');
  return data;
};

export const fetchRecruitmentCases = () => secureFetch('/api/recruitment', { headers: headers() }).then(parse).then((data) => data.records || []);
export const fetchRecruitmentCase = (id) => secureFetch(`/api/recruitment/${id}`, { headers: headers() }).then(parse).then((data) => data.record);
export const createRecruitmentCase = (payload) => secureFetch('/api/recruitment', { method: 'POST', headers: headers(), body: JSON.stringify(payload) }).then(parse).then((data) => data.record);
export const updateRecruitmentCase = (id, payload) => secureFetch(`/api/recruitment/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(payload) }).then(parse).then((data) => data.record);
export const deleteRecruitmentCase = (id) => secureFetch(`/api/recruitment/${id}`, { method: 'DELETE', headers: headers() }).then(parse);
export const fetchRecruitmentBusinessUnits = () => secureFetch('/api/recruitment/business-units', { headers: headers() }).then(parse).then((data) => data.businessUnits || []);
export const createRecruitmentBusinessUnit = (payload) => secureFetch('/api/recruitment/business-units', { method: 'POST', headers: headers(), body: JSON.stringify(payload) }).then(parse).then((data) => data.businessUnit);
export const updateRecruitmentBusinessUnit = (id, payload) => secureFetch(`/api/recruitment/business-units/${id}`, { method: 'PATCH', headers: headers(), body: JSON.stringify(payload) }).then(parse).then((data) => data.businessUnit);
export const deleteRecruitmentBusinessUnit = (id) => secureFetch(`/api/recruitment/business-units/${id}`, { method: 'DELETE', headers: headers() }).then(parse);
