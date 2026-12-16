"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Menu, Search, X } from "lucide-react";
import { mobileExtraNav, primaryNav, site } from "@/lib/site";

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || open
          ? "border-b border-white/10 bg-ink-950/85 backdrop-blur-2xl"
          : "bg-transparent"
      }`}
    >
      <nav
        aria-label="Main navigation"
        className="container-x flex h-[72px] items-center justify-between gap-3"
      >
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label={`${site.name} home`}>
          <span className="relative h-10 w-10 overflow-hidden rounded-xl border border-white/10">
            <Image src="/img/logo.png" alt="" fill sizes="40px" className="object-cover" priority />
          </span>
          <span className="font-display text-[1.55rem] leading-none tracking-tight">
            {site.name}
          </span>
        </Link>

        <ul className="hidden items-center gap-0.5 xl:flex">
          {primaryNav.map((link) => {
            const active = isActive(link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-full px-3 py-2 text-[13px] transition ${
                    active
                      ? "bg-white/[0.08] text-pearl"
                      : "text-silver hover:bg-white/[0.04] hover:text-pearl"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-1.5">
          <Link
            href="/search"
            aria-label="Search music"
            className={`grid h-10 w-10 place-items-center rounded-full border transition ${
              isActive("/search")
                ? "border-champagne/30 bg-champagne/10 text-champagne"
                : "border-white/[0.1] bg-white/[0.04] text-silver hover:text-pearl"
            }`}
          >
            <Search className="h-4 w-4" />
          </Link>

          <Link href="/download" className="btn-primary hidden px-4 py-2 text-xs sm:inline-flex">
            <Download className="h-3.5 w-3.5" />
            Download
          </Link>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="grid h-10 w-10 place-items-center rounded-full border border-white/[0.12] bg-white/[0.04] text-pearl xl:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open ? (
          <motion.div
            id="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="overflow-hidden border-t border-white/10 bg-ink-950/95 backdrop-blur-2xl xl:hidden"
          >
            <div className="container-x max-h-[calc(100vh-72px)] overflow-y-auto py-4">
              <ul className="grid grid-cols-2 gap-1.5">
                {[...primaryNav, ...mobileExtraNav].map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={isActive(link.href) ? "page" : undefined}
                      className={`flex items-center rounded-xl px-3.5 py-3 text-sm transition ${
                        isActive(link.href)
                          ? "bg-white/[0.07] text-pearl"
                          : "text-silver hover:bg-white/[0.05] hover:text-pearl"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/download" className="btn-primary mt-3 w-full">
                <Download className="h-4 w-4" />
                Download Comfort for Android
              </Link>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
