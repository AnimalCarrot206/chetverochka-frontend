export const DEFAULT_POLL_INTERVAL_MS = 30_000;

export function readPollIntervalMs(): number {
  const raw = import.meta.env.VITE_POLL_INTERVAL_MS;
  if (raw === undefined) {
    return DEFAULT_POLL_INTERVAL_MS;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1000 ? parsed : DEFAULT_POLL_INTERVAL_MS;
}

export const POLL_INTERVAL_MS = readPollIntervalMs();
