'use client';

// Add a listing. Admins: ?forHost=<user id>&forHostName= sets it up for that host.
import { Suspense } from 'react';
import { HostGate } from '@/components/listing-form/HostGate';
import ListingWizard from '@/components/listing-form/ListingWizard';

export default function NewListingPage() {
  return <Suspense fallback={null}><HostGate art="house">{(user, forHost) => <ListingWizard key={forHost?.id ?? 'mine'} userId={String(user.id ?? user._id)} forHost={forHost} />}</HostGate></Suspense>;
}
