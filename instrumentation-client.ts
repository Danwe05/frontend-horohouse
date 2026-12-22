// Sentry in the visitor's browser: errors only (no replays, no speed tracing).
import * as Sentry from '@sentry/nextjs';
import { sharedOptions } from './sentry.shared';

Sentry.init({ ...sharedOptions });

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
