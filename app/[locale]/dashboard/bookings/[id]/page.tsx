'use client';

import { useParams } from 'next/navigation';
import HostBookingView from '@/components/booking/HostBookingView';

export default function BookingPage() {
  const { id } = useParams<{ id: string }>();
  return <HostBookingView id={id} />;
}
