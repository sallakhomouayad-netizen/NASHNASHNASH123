import Link from "next/link";
import { HeaderLogoButton } from "@/components/menu/HeaderLogoButton";
import { HeaderSearchToggle } from "@/components/menu/HeaderSearchToggle";

/**
 * Marketing routes are not part of this deliverable yet — the hrefs are the
 * intended destinations and only `#menu` resolves today.
 */
const navigation = [
  { label: "Our Bake", href: "/our-bake" },
  { label: "Our Story", href: "/our-story" },
  { label: "Our Menu", href: "#menu" },
  { label: "Visit Us", href: "/visit-us" },
];

export function MenuHeader() {
  return (
    <header
      data-reveal="header"
      className="relative z-30 mx-auto flex h-[var(--nash-header-h)] w-full max-w-[1240px] flex-col px-5 lg:px-12"
    >
      {/* The header's height is the `--nash-header-h` token rather than the sum
          of its paddings, because the decorative surface has to begin exactly
          at this element's bottom edge. One number, two consumers — see
          globals.css. Content is optically centred in whatever height the token
          declares, and the divider is pinned to the bottom edge. */}
      <div className="flex flex-1 items-center justify-between gap-6">
        {/* Carries `data-nash-header-logo`, the intro's handoff target, and
            doubles as the control that replays the intro. */}
        <HeaderLogoButton />

        <nav aria-label="Primary" className="hidden md:block">
          <ul className="flex items-center gap-8">
            {navigation.map((item) => (
              <li key={item.label} data-nash-header-item>
                <Link
                  href={item.href}
                  className="group relative inline-block py-1 text-[0.9rem] font-normal text-ink/85 transition-colors duration-300 hover:text-olive-dark"
                >
                  {item.label}
                  <span className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-olive transition-transform duration-400 ease-nash group-hover:scale-x-100" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div data-nash-header-item className="flex items-center gap-3">
          <HeaderSearchToggle className="md:hidden" />
          <Link
            href="#menu"
            className="hidden rounded-full bg-olive px-7 py-2.5 text-[0.85rem] font-medium tracking-[0.02em] text-cream shadow-card transition-all duration-400 ease-nash hover:-translate-y-0.5 hover:bg-olive-dark hover:shadow-lift md:inline-flex"
          >
            Order Now
          </Link>
        </div>
      </div>

      <div
        data-nash-header-divider
        className="h-px w-full shrink-0 bg-olive/30"
      />
    </header>
  );
}
