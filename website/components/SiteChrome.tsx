"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PlayerDock } from "@/components/PlayerDock";
import { usePlayer } from "@/components/PlayerProvider";

/**
 * Shared page frame. The admin dashboard keeps its own minimal frame, and the
 * music dock sits above every public page so playback carries across routes.
 */
export function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const player = usePlayer();

  if (pathname.startsWith("/admin")) {
    return <>{children}</>;
  }

  const showDockSpace = Boolean(player.current) && pathname !== "/player";

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <div className="flex-1">{children}</div>
      <Footer />
      {showDockSpace ? <div className="h-24" aria-hidden /> : null}
      <PlayerDock />
    </div>
  );
}
