import { Lock, ScanSearch } from "lucide-react";

export function TopBar() {
  return (
    <header className="border-b border-line bg-surface/80 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-6 py-3">
        <ScanSearch className="text-accent" size={28} aria-hidden="true" />
        <div className="mr-auto">
          <h1 className="text-lg font-semibold leading-tight">
            IOC Extractor <span className="text-muted">&amp; Converter</span>
          </h1>
          <p className="text-xs text-muted">SOC Toolkit</p>
        </div>
        <span className="badge badge-ok">
          <Lock size={12} aria-hidden="true" />
          Privacy: runs locally
        </span>
        <a
          href="https://github.com/notraceworm-dev/ioc-extractor"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-ghost"
          aria-label="Source code on GitHub"
        >
          Source
        </a>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-10 border-t border-line py-6 text-center text-xs text-muted">
      Part of the SOC Toolkit · All processing happens in your browser
    </footer>
  );
}
