import { Suspense } from 'react';
import { PageLoading } from '@/components/feedback/PageLoading';
import StudentsPage from '@/components/students/StudentsPage';

export default function Page() {
  return <Suspense fallback={<PageLoading cards />}><StudentsPage /></Suspense>;
}
