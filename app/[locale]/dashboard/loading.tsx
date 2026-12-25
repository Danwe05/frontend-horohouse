import { Skeleton } from '@/components/account/ui';
import { DashPage } from '@/components/dashboard/DashPage';

// The menu stays in place; only the page's own content is grey while it loads
export default function Loading() {
  return <DashPage><Skeleton rows={4} height={120} /></DashPage>;
}
