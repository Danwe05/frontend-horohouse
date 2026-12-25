'use client';

import { Suspense } from 'react';
import { useStudentMode } from '@/contexts/StudentModeContext';
import HomePage, { type FirstRows } from './homePage';
import StudentsPage from '@/app/[locale]/students/page';

export default function HomeWrapper({ first }: { first?: FirstRows | null }) {
  const { isStudentMode, isStudent } = useStudentMode();

  if (isStudentMode && isStudent) {   
    return <StudentsPage />;
  }

  return <Suspense><HomePage first={first} /></Suspense>;
}
