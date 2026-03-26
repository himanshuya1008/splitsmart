import axios from 'axios';

const BASE = process.env.REACT_APP_API_URL
  ? `${process.env.REACT_APP_API_URL}/api`
  : '/api';

const api = axios.create({ baseURL: BASE });

api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('ss_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// Auth
export const register      = d  => api.post('/auth/register', d);
export const login         = d  => api.post('/auth/login', d);
export const logout        = () => api.post('/auth/logout');
export const getMe         = () => api.get('/auth/me');
export const updateProfile = d  => api.put('/auth/profile', d); // supports qrImage base64

// Dashboard
export const getDashboard  = () => api.get('/dashboard');

// Friends
export const getFriends    = ()   => api.get('/friends');
export const searchFriend  = c    => api.get(`/friends/search/${c}`);
export const addFriend     = c    => api.post('/friends/add', { friendCode: c });
export const removeFriend  = id   => api.delete(`/friends/${id}`);

// Groups
export const getGroups     = ()   => api.get('/groups');
export const createGroup   = d    => api.post('/groups', d);
export const deleteGroup   = id   => api.delete(`/groups/${id}`);

// Members
export const getGroupMembers  = id              => api.get(`/groups/${id}/members`);
export const addGroupMember   = (gid, userId)   => api.post(`/groups/${gid}/members`, { userId });
export const removeGroupMember = (gid, userId)  => api.delete(`/groups/${gid}/members/${userId}`);

// Expenses
export const getExpenses   = gid  => api.get(`/groups/${gid}/expenses`);
export const addExpense    = (gid, d) => api.post(`/groups/${gid}/expenses`, d);
export const deleteExpense = id   => api.delete(`/expenses/${id}`);

// Settlements
export const getSettlements = gid => api.get(`/groups/${gid}/settlements`);

// Payments
export const createOrder   = d    => api.post('/payments/create-order', d);
export const verifyPayment = d    => api.post('/payments/verify', d);
export const markPaid      = d    => api.post('/payments/mark-paid', d);
export const getPayments   = gid  => api.get(`/groups/${gid}/payments`);

export default api;
