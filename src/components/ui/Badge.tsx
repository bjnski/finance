// A small count, e.g. new entries from the household. Shows "9+" past nine.
export function CountBadge({ count, className = '' }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span className={`inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-none text-on-accent ${className}`}>
      {count > 9 ? '9+' : count}
    </span>
  );
}
