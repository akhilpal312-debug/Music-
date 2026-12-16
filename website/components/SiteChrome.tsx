"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { LegacyNavbar } from "@/components/LegacyNavbar";
import { LegacyFooter } from "@/components/LegacyFooter";
import { PlayerDock } from "@/components/PlayerDock";
import { usePlayer } from "@/components/PlayerProvider";

/**
 * Shared page frame. The admin dashboard keeps its own minimal frame, and the
 * music dock sits above every public page so playback carries across routes.
 * The home page keeps the original Comfort landing header and footer.
 */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const player = usePlayer();

  if (pathname.startsWith("/admin")) {
    return <>{children}</>;
  }

  const isHome = pathname === "/";
  const showDockSpace = Boolean(player.current) && pathname !== "/player";

  return (
    <div className="flex min-h-screen flex-col">
      {isHome ? <LegacyNavbar /> : <Navbar />}
      <div className="flex-1">{children}</div>
      {isHome ? <LegacyFooter /> : <Footer />}
      {showDockSpace ? <div className="h-24" aria-hidden /> : null}
      <PlayerDock />
    </div>
  );
}
