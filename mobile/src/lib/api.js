// JSON client for the Express API. Same endpoints as frontend/src/api.js.
// Set EXPO_PUBLIC_API_URL in mobile/.env to point at the deployed server,
// e.g. EXPO_PUBLIC_API_URL=https://your-domain.com
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://mern.lampkaushalpagadala.com').replace(/\/$/, '');

// Login token, set by lib/auth.js after login and on app start. Sent as
// "Authorization: Bearer <token>" so the server knows who is asking.
let authToken = null;
export const setAuthToken = (t) => { authToken = t || null; };

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const q = (params) => {
  const s = Object.entries(params)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  return s ? `?${s}` : '';
};
const enc = encodeURIComponent;

export const api = {
  // Accounts
  register: (u) => request('/api/register', { method: 'POST', body: u }),
  login: (Login, Password) => request('/api/login', { method: 'POST', body: { Login, Password } }),
  resendVerification: (Email) => request('/api/resend-verification', { method: 'POST', body: { Email } }),
  forgotPassword: (Email) => request('/api/forgot-password', { method: 'POST', body: { Email } }),
  me: () => request('/api/me'),

  // Clubs. `mine` is member | officer.
  listClubs: (userId, { search, category, mine } = {}) => request(`/api/clubs${q({ userId, search, category, mine })}`),
  getClub: (id, userId) => request(`/api/clubs/${enc(id)}${q({ userId })}`),
  joinClub: (id, UserId) => request(`/api/clubs/${enc(id)}/join`, { method: 'POST', body: { UserId } }),
  leaveClub: (id, UserId) => request(`/api/clubs/${enc(id)}/leave`, { method: 'POST', body: { UserId } }),
  // Club leaders / officers
  createClub: (UserId, fields) => request('/api/clubs', { method: 'POST', body: { ...fields, UserId } }),
  updateClub: (id, UserId, fields) => request(`/api/clubs/${enc(id)}`, { method: 'PUT', body: { ...fields, UserId } }),
  deleteClub: (id, UserId) => request(`/api/clubs/${enc(id)}`, { method: 'DELETE', body: { UserId } }),
  setRole: (id, UserId, MemberId, Role) => request(`/api/clubs/${enc(id)}/role`, { method: 'POST', body: { UserId, MemberId, Role } }),

  // Events. `view` is all | clubs | going | past.
  listEvents: (userId, view) => request(`/api/events${q({ userId, view })}`),
  getEvent: (code, userId) => request(`/api/events/${enc(code)}${q({ userId })}`),
  createEvent: (UserId, fields) => request('/api/events', { method: 'POST', body: { ...fields, UserId } }),
  cancelEvent: (code, UserId) => request(`/api/events/${enc(code)}`, { method: 'DELETE', body: { UserId } }),

  // RSVP. Status is going | maybe | no.
  rsvp: (code, UserId, Status, PlusOnes = 0) =>
    request(`/api/events/${enc(code)}/rsvp`, { method: 'POST', body: { UserId, Status, PlusOnes } }),

  // Comments
  listComments: (code) => request(`/api/events/${enc(code)}/comments`),
  addComment: (code, UserId, Text) =>
    request(`/api/events/${enc(code)}/comments`, { method: 'POST', body: { UserId, Text } }),

  // Admin (Role admin only). Role is student | leader | admin.
  adminStats: () => request('/api/admin/stats'),
  adminUsers: ({ search, role } = {}) => request(`/api/admin/users${q({ search, role })}`),
  adminCreateUser: (fields) => request('/api/admin/users', { method: 'POST', body: fields }),
  adminUpdateUser: (id, fields) => request(`/api/admin/users/${enc(id)}`, { method: 'PUT', body: fields }),
  adminSetRole: (id, Role) => request(`/api/admin/users/${enc(id)}/role`, { method: 'PUT', body: { Role } }),
  adminDeleteUser: (id) => request(`/api/admin/users/${enc(id)}`, { method: 'DELETE' }),
  adminClubs: () => request('/api/admin/clubs'),
  adminDeleteClub: (id) => request(`/api/admin/clubs/${enc(id)}`, { method: 'DELETE' }),
};
