import { request } from "./client";

export const authApi = {
  login: (credentials) => request("/auth/login", { method: "POST", body: credentials }),
  register: (data) => request("/auth/register", { method: "POST", body: data }),
  me: (options) => request("/auth/me", options),
  updateProfile: (data) => request("/auth/me", { method: "PATCH", body: data }),
};

export const incidentsApi = {
  list: (query, options) => request("/incidents", { ...options, query }),
  get: (id, options) => request(`/incidents/${id}`, options),
  create: (data) => request("/incidents", { method: "POST", body: data }),
  update: (id, data) => request(`/incidents/${id}`, { method: "PATCH", body: data }),
  remove: (id) => request(`/incidents/${id}`, { method: "DELETE" }),
  transition: (id, status, note) => request(`/incidents/${id}/status`, { method: "POST", body: { status, note } }),
  assign: (id, assigneeId) => request(`/incidents/${id}/assign`, { method: "PATCH", body: { assigneeId } }),
  addNote: (id, message) => request(`/incidents/${id}/notes`, { method: "POST", body: { message } }),
};

export const usersApi = {
  list: (query, options) => request("/users", { ...options, query }),
  update: (id, data) => request(`/users/${id}`, { method: "PATCH", body: data }),
};

export const statsApi = {
  summary: (days = 30, options) =>
    request("/stats/summary", { ...options, query: { days, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } }),
};
