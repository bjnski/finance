// The app's logo: a house of five bars, a green roof over three coloured
// bars. The files are in public/brand; each theme has its own colours, so both
// are drawn and the theme shows one. Decorative: a name always sits beside it.
const BRAND = `${import.meta.env.BASE_URL}brand`;

/** The bare symbol, for the sidebar and the phone's top bar. */
export function BrandMark({ className = 'size-8' }: { className?: string }) {
  return <ThemedImage name="symbol" className={`shrink-0 ${className}`} />;
}

/** The symbol on its tile, for the sign-in screen. */
export function BrandLogo({ className = 'size-12' }: { className?: string }) {
  return <ThemedImage name="logo" className={`shrink-0 ${className}`} />;
}

// The box takes the caller's size and visibility (e.g. lg:hidden); inside, the theme picks the image.
function ThemedImage({ name, className }: { name: 'symbol' | 'logo'; className: string }) {
  return (
    <span className={`inline-flex ${className}`}>
      <img src={`${BRAND}/${name}-dark.svg`} alt="" width={32} height={32} className="size-full light:hidden" />
      <img src={`${BRAND}/${name}-light.svg`} alt="" width={32} height={32} className="hidden size-full light:block" />
    </span>
  );
}
