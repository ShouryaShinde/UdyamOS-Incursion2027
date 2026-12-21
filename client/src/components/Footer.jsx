import Logo from './Logo';

export default function Footer({ t, apiStatus }) {
  const statusDot =
    apiStatus === 'online'
      ? 'bg-[#059669]'
      : apiStatus === 'loading'
      ? 'bg-[#94A3B8] animate-pulse-subtle'
      : 'bg-[#DC2626]';

  const statusLabel =
    apiStatus === 'online'
      ? t.brand.apiOnline
      : apiStatus === 'loading'
      ? t.brand.apiLoading
      : t.brand.apiOffline;

  return (
    <footer className="border-t border-[#E5E7EB] bg-[#FAF9F6] py-10">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="space-y-1.5">
          <Logo />
          <p className="text-xs text-[#475569]">{t.footer.sub}</p>
          <p className="text-[11px] text-[#64748B]">{t.footer.note}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 font-mono text-[10.5px] font-medium text-[#475569]">
            <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
            {statusLabel}
          </span>
        </div>
      </div>
    </footer>
  );
}
