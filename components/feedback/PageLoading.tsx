// What shows the moment a page is opened, before its content: grey shapes where things will be
import { Skeleton } from '@/components/account/ui';

export function PageLoading({ cards = false }: { cards?: boolean }) {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-5 pb-24 pt-10 sm:px-8" aria-busy>
      <div className="mb-8 h-9 w-56 max-w-full animate-pulse rounded-full bg-line/70" />
      {cards ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" aria-hidden>
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-square animate-pulse rounded-[24px] bg-line/70" />)}
        </div>
      ) : <Skeleton rows={5} height={96} />}
    </div>
  );
}
