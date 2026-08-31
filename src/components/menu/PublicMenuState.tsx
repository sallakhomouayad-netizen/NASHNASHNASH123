export function PublicMenuGlobalEmptyState() {
  return (
    <section
      id="menu"
      aria-labelledby="menu-empty-heading"
      role="status"
      className="mx-auto flex min-h-[24rem] max-w-2xl flex-col items-center justify-center px-5 py-20 text-center lg:px-12"
    >
      <span className="nash-label text-olive">Our menu</span>
      <h2
        id="menu-empty-heading"
        className="mt-3 font-serif text-[2rem] leading-tight text-ink sm:text-[2.5rem]"
      >
        The shelves are being prepared
      </h2>
      <p className="mt-4 max-w-lg text-[0.95rem] leading-relaxed text-ink-soft">
        Our current menu is empty. Please check back soon for the next Nash bake.
      </p>
    </section>
  );
}

export function PublicMenuCategoryEmptyState({
  categoryName,
}: {
  readonly categoryName: string;
}) {
  return (
    <div
      role="status"
      className="rounded-[1.4rem] border border-olive/15 bg-cream-soft/65 px-6 py-10 text-center shadow-card"
    >
      <p className="nash-label text-olive">{categoryName}</p>
      <p className="mt-3 font-serif text-[1.25rem] leading-snug text-ink">
        No products are available in this category yet.
      </p>
    </div>
  );
}

export function PublicMenuRetryButton() {
  return (
    <form action="/" method="get" className="mt-7">
      <button
        type="submit"
        className="min-h-11 cursor-pointer rounded-full bg-olive px-6 py-3 text-sm font-medium text-cream shadow-card transition-all duration-300 ease-nash hover:-translate-y-0.5 hover:bg-olive-dark hover:shadow-lift"
      >
        Try again
      </button>
    </form>
  );
}

export function PublicMenuErrorState() {
  return (
    <section
      id="menu"
      aria-labelledby="menu-error-heading"
      role="alert"
      className="mx-auto flex min-h-[28rem] max-w-2xl flex-col items-center justify-center px-5 py-20 text-center lg:px-12"
    >
      <span className="nash-label text-olive">Our menu</span>
      <h2
        id="menu-error-heading"
        className="mt-3 font-serif text-[2rem] leading-tight text-ink sm:text-[2.5rem]"
      >
        We could not set the table
      </h2>
      <p className="mt-4 max-w-lg text-[0.95rem] leading-relaxed text-ink-soft">
        The Nash menu is temporarily unavailable. Please try again in a moment.
      </p>
      <PublicMenuRetryButton />
    </section>
  );
}
