import '@fontsource-variable/fraunces';
import '@fontsource-variable/inter';
import './shadcn.css';
import { TranscriptSync } from '../features/media/audio/TranscriptSync';
import { PwaStatus } from '../components/PwaStatus';
import { initializeAccent } from '../hooks/useAccent';
import { initializeTheme } from '../hooks/useTheme';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './query-client';
import { RouterProvider } from '@tanstack/react-router';
import { router } from './router';
import '@rodkisten/girassol/react/theme.css';
import './shell.css';
import './motion.css';
import posthog from 'posthog-js';
import { PostHogProvider } from '@posthog/react';
import { StartupBoundary } from '../app/StartupBoundary';
import { initializeTelemetry } from '../app/telemetry';
initializeTheme();
initializeAccent();
initializeTelemetry();
const root = document.getElementById('root');
if (!root) throw new Error('Missing React root');
createRoot(root).render(
  <StartupBoundary>
    <PostHogProvider client={posthog}>
      <QueryClientProvider client={queryClient}>
        <PwaStatus />
        <TranscriptSync />
        <RouterProvider router={router} />
      </QueryClientProvider>
    </PostHogProvider>
  </StartupBoundary>,
);
