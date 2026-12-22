// Next.js loads this once per server process: start Sentry for the server and edge runtimes,
// and report errors thrown while rendering pages or running route handlers.
import * as Sentry from '@sentry/nextjs';
import { sharedOptions } from './sentry.shared';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' || process.env.NEXT_RUNTIME === 'edge') {
    Sentry.init({ ...sharedOptions });
  }
}

export const onRequestError = Sentry.captureRequestError;
