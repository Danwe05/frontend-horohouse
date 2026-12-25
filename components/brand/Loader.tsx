// The app's own loading mark: three dots that rise in turn, with a little house over them for whole screens.
import { cn } from '@/lib/utils';

export function Loader({ size = 'small', className, label = 'Loading' }: { size?: 'small' | 'large'; /** The dots take the text colour: white on a black button, brand blue elsewhere */ className?: string; label?: string }) {
  const large = size === 'large';
  return (
    <span role="progressbar" aria-label={label} aria-busy className={cn('inline-flex flex-col items-center justify-center gap-1.5 text-[#155dfc]', className)}>
      {large && (
        <svg width="47" height="47" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M8 22 24 9l16 13" /><path d="M12 19.5V38a2 2 0 0 0 2 2h20a2 2 0 0 0 2-2V19.5" />
          <rect className="hh-glow" x="19.2" y="24" width="9.6" height="9.6" rx="2.4" fill="currentColor" stroke="none" />
        </svg>
      )}
      <span aria-hidden className={cn('flex items-end', large ? 'h-[17px] gap-[5px]' : 'h-[14px] gap-1')}>
        {[0, 1, 2].map((i) => <span key={i} className={cn('hh-dot rounded-full bg-current', large ? 'h-[7px] w-[7px]' : 'h-1.5 w-1.5')} style={{ animationDelay: `${i * 140}ms` }} />)}
      </span>
    </span>
  );
}
