"use client";

import { create } from "zustand";

export interface TransmissionEvent {
  id: string;
  timestamp: string;
  endpoint: string;
  provider: string;
  byteSize: number;
}

interface SessionStoreState {
  // Strictly in-memory short-lived server-issued consent token (NEVER persisted)
  consentToken: string | null;
  consentExpiresAt: string | null;
  consentProvider: string | null;
  // Non-PII operational telemetry (counts & endpoints only — NEVER prompts/resume text)
  transmissions: TransmissionEvent[];

  setServerConsent: (params: {
    token: string;
    expiresAt: string;
    provider: string;
  }) => void;
  clearServerConsent: () => void;
  hasValidConsentToken: () => boolean;
  recordTransmission: (endpoint: string, provider: string, byteSize: number) => void;
  resetSession: () => void;
}

export const useSessionStore = create<SessionStoreState>()((set, get) => ({
  consentToken: null,
  consentExpiresAt: null,
  consentProvider: null,
  transmissions: [],

  setServerConsent: ({ token, expiresAt, provider }) =>
    set({
      consentToken: token,
      consentExpiresAt: expiresAt,
      consentProvider: provider,
    }),

  clearServerConsent: () =>
    set({
      consentToken: null,
      consentExpiresAt: null,
      consentProvider: null,
    }),

  hasValidConsentToken: () => {
    const { consentToken, consentExpiresAt } = get();
    if (!consentToken || !consentExpiresAt) return false;
    return Date.parse(consentExpiresAt) > Date.now() + 10_000;
  },

  recordTransmission: (endpoint, provider, byteSize) =>
    set((s) => ({
      transmissions: [
        ...s.transmissions.slice(-29),
        {
          id: `tx_${Date.now()}_${s.transmissions.length}`,
          timestamp: new Date().toISOString(),
          endpoint,
          provider,
          byteSize,
        },
      ],
    })),

  resetSession: () =>
    set({
      consentToken: null,
      consentExpiresAt: null,
      consentProvider: null,
      transmissions: [],
    }),
}));

/**
 * Helper for calling AI API routes with the server-issued x-consent-token header
 * and recording non-PII transmission metadata for the Privacy Dashboard.
 */
export async function aiFetch(
  url: string,
  init: RequestInit = {}
): Promise<Response> {
  const session = useSessionStore.getState();
  const headers = new Headers(init.headers);
  if (session.consentToken) {
    headers.set("x-consent-token", session.consentToken);
  }
  const bodyStr = typeof init.body === "string" ? init.body : "";
  session.recordTransmission(
    url,
    session.consentProvider ?? "configured",
    bodyStr.length
  );
  return fetch(url, { ...init, headers });
}
