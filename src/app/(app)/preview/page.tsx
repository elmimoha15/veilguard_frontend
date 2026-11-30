import { Suspense } from 'react';
import FlowPreview from '@/components/preview/FlowPreview';

/** Local design preview of the new flow (dummy data, no sign-in). Empty on the live site. */
export default function PreviewPage() {
  if (process.env.NODE_ENV === 'production') return null;
  return (
    <Suspense>
      <FlowPreview />
    </Suspense>
  );
}
