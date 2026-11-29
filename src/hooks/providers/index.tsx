'use client';

import { ReactQueryProvider } from './react-query-provider';
import { Provider as FumedocsProvider } from '@/components/provider';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <FumedocsProvider>
      <ReactQueryProvider>{children}</ReactQueryProvider>
    </FumedocsProvider>
  );
}

