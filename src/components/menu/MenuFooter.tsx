export function MenuFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 mx-auto w-full max-w-[1240px] px-5 pb-8 lg:px-12">
      <div className="h-px w-full bg-olive/25" />
      <div className="flex flex-col items-center gap-3 pt-6 text-center sm:flex-row sm:justify-between sm:text-left">
        <p className="text-[0.7rem] tracking-[0.05em] text-ink-soft">
          © {year} NASH ARTISANAL BAKERY. All rights reserved
        </p>
        <p className="text-[0.7rem] tracking-[0.05em] text-ink-soft">
          Powered by <span className="font-semibold text-ink">Techno Solutions</span>
        </p>
      </div>
    </footer>
  );
}
