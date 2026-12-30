'use client';

import { ErrorScreen } from '@/components/ui/ErrorScreen';

export default function AppError({ error }: { error: Error }) {
  return <ErrorScreen error={error} />;
}
