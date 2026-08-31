import Link from "next/link";

export default function PublicNotFound() {
  return (
    <main
      data-nash-surface
      className="flex min-h-svh items-center justify-center px-6 py-16 text-center"
    >
      <section className="max-w-xl rounded-[2rem] bg-cream/90 px-8 py-12 shadow-card backdrop-blur-sm sm:px-12">
        <p className="font-sans text-xs font-semibold uppercase tracking-[0.28em] text-olive">
          Nash Artisanal Bakery
        </p>
        <h1 className="mt-4 font-serif text-4xl font-semibold text-ink sm:text-5xl">
          Page not found
        </h1>
        <p className="mt-5 font-sans text-base leading-7 text-ink/75">
          This page is not part of the current NASH menu experience.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-full bg-olive px-6 py-3 font-sans text-sm font-semibold text-cream transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-olive motion-reduce:transform-none"
        >
          Return to the menu
        </Link>
      </section>
    </main>
  );
}
