// The app's mark: the denar's "д" on an accent tile.
export function BrandMark({ className = 'size-8 text-[17px]' }: { className?: string }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-[30%] bg-accent font-bold leading-none text-on-accent ${className}`}>
      д
    </span>
  );
}
