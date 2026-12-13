import { request } from "./client";

export const authApi = {
  login: (credentials) => request("/auth/login", { method: "POST", body: credentials }),
  register: (data) => request("/auth/register", { method: "POST", body: data }),
  me: () => request("/auth/me"),
  updateProfile: (data) => request("/auth/me", { method: "PATCH", body: data }),
};

export const incidentsApi = {
  list: (query) => request("/incidents", { query }),
  get: (id) => request(`/incidents/${id}`),
  create: (data) => request("/incidents", { method: "POST", body: data }),
  update: (id, data) => request(`/incidents/${id}`, { method: "PATCH", body: data }),
  remove: (id) => request(`/incidents/${id}`, { method: "DELETE" }),
  transition: (id, status, note) => request(`/incidents/${id}/status`, { method: "POST", body: { status, note } }),
  assign: (id, assigneeId) => request(`/incidents/${id}/assign`, { method: "PATCH", body: { assigneeId } }),
  addNote: (id, message) => request(`/incidents/${id}/notes`, { method: "POST", body: { message } }),
};

export const usersApi = {
  list: (query) => request("/users", { query }),
  update: (id, data) => request(`/users/${id}`, { method: "PATCH", body: data }),
};

export const statsApi = {
  summary: (days = 30) =>
    request("/stats/summary", { query: { days, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } }),
};
