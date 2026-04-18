import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("syscohada_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const setAuth = (token) => localStorage.setItem("syscohada_token", token);
export const clearAuth = () => localStorage.removeItem("syscohada_token");
export const getToken = () => localStorage.getItem("syscohada_token");
