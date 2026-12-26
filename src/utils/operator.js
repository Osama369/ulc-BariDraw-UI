import axios from "axios";

// Operator accounts punch entries into their distributor's clients' accounts.
// The chosen client is kept on this device; every request then carries its id
// in X-Act-As and the server runs entry requests as that client (it checks the
// client belongs to the operator's distributor).

const KEY = "pbts-operator-client";
const LIST_KEY = "pbts-operator-clients";

const tokenData = () => {
  try {
    const part = localStorage.getItem("token").split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part)) || {};
  } catch {
    return {};
  }
};

export const tokenUserId = () => tokenData().id || null;
export const isOperator = () => tokenData().role === "operator";

// { _id, username, dealerId } of the client the operator is entering for, or null.
export const operatorClient = () => {
  if (!isOperator()) return null;
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    return c && c._id && c.operatorId === tokenUserId() ? c : null;
  } catch {
    return null;
  }
};

export const chooseClient = (client) => {
  localStorage.setItem(KEY, JSON.stringify({
    operatorId: tokenUserId(), _id: client._id, username: client.username, dealerId: client.dealerId || "",
  }));
};

export const forgetClient = () => localStorage.removeItem(KEY);

// The last client list, so the operator can still pick a client without internet.
export const rememberClients = (list) => {
  try { localStorage.setItem(LIST_KEY, JSON.stringify({ operatorId: tokenUserId(), list })); } catch { /* only a copy */ }
};
export const rememberedClients = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(LIST_KEY));
    return saved?.operatorId === tokenUserId() && Array.isArray(saved.list) ? saved.list : null;
  } catch {
    return null;
  }
};

axios.interceptors.request.use((config) => {
  const client = operatorClient();
  if (client) {
    if (config.headers?.set) config.headers.set("X-Act-As", client._id);
    else config.headers = { ...(config.headers || {}), "X-Act-As": client._id };
  }
  return config;
});
