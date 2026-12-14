import { secureFetch } from './secureFetch';
import { hasSession } from './authService';
import { handleApiResponse } from './api';
import { fetchWithRetry } from '../utils/fetchWithRetry';

/**
 * Fetch list of active sessions from the server
 * Super Admin receives all active sessions; regular users receive their own.
 * @returns {Promise<Array>} Array of active session objects
 */
export async function fetchSessions() {
  const token = hasSession();
  if (!token) {
    return [];
  }

  try {
    const res = await fetchWithRetry('/api/sessions', {
      headers: {
        }
    }).then(handleApiResponse);

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    return Array.isArray(data.sessions) ? data.sessions : [];
  } catch (err) {
    console.warn('[Session Service] Failed to fetch active sessions:', err.message);
    return [];
  }
}

/**
 * Revoke a specific active session by ID
 * @param {string} sessionId
 * @returns {Promise<Object>}
 */
export async function revokeSession(sessionId) {
  const token = hasSession();
  if (!token) {
    throw new Error('Authentication required.');
  }

  const res = await secureFetch(`/api/sessions/${sessionId}`, {
    method: 'DELETE',
    headers: {
      }
  }).then(handleApiResponse);

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to terminate session.');
  }

  return data;
}

/**
 * Terminate all active sessions for a user (Super Admin only)
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function revokeAllUserSessions(userId) {
  const token = hasSession();
  if (!token) {
    throw new Error('Authentication required.');
  }

  const res = await secureFetch(`/api/sessions/user/${userId}`, {
    method: 'DELETE',
    headers: {
      }
  }).then(handleApiResponse);

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to terminate user sessions.');
  }

  return data;
}
