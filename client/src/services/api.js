// Set VITE_API_URL to the backend Vercel origin when the frontend and API are
// deployed as separate Vercel projects. Same-origin /api remains supported.
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const API_BASE = (configuredApiUrl || (import.meta.env.DEV ? "http://localhost:5000" : "https://ecotrack-api-gamma.vercel.app")).replace(/\/$/, "");
const TOKEN_KEY = "ecotrack-access-token";

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export const api = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  setToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  },

  async request(path, { method = "GET", body, token = this.getToken(), contentType, rawBody = false } = {}) {
    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        method,
        headers: {
          Accept: "application/json",
          ...(contentType ? { "Content-Type": contentType } : body ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body ? { body: rawBody ? body : JSON.stringify(body) } : {}),
      });
    } catch {
      throw new ApiError("Cannot reach the EcoTrack server. Check that the API is running and VITE_API_URL is correct.");
    }

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new ApiError(payload.message || "The request could not be completed.", response.status);
    }
    return payload;
  },

  get(path) {
    return this.request(path);
  },

  post(path, body) {
    return this.request(path, { method: "POST", body });
  },

  postImage(path, image) {
    return this.request(path, { method: "POST", body: image, contentType: image.type, rawBody: true });
  },

  patch(path, body) {
    return this.request(path, { method: "PATCH", body });
  },

  delete(path) {
    return this.request(path, { method: "DELETE" });
  },
};
