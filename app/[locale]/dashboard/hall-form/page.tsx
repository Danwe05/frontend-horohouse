'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import HallListingForm from '@/components/halls/HallListingForm';

// List a new event hall, or edit one with ?id=<listing id>.
function HallFormInner() {
  const id = useSearchParams().get('id') ?? undefined;
  return <HallListingForm key={id ?? 'new'} editId={id} />;
}

export default function HallFormPage() {
  return (
    <div className="min-h-screen bg-white">
      <Suspense fallback={null}>
        <HallFormInner />
      </Suspense>
    </div>
  );
}
