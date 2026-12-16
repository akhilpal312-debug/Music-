"use client";

import { usePlayer } from "@/components/PlayerProvider";
import { PlayerView } from "@/components/PlayerView";

export function PlayerPageClient() {
  const { current } = usePlayer();

  return (
    <main id="main-content" className="relative overflow-hidden pb-16 pt-24 sm:pt-28">
      {current ? (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div
            className="absolute inset-0 scale-110 bg-cover bg-center opacity-20 blur-3xl"
            style={{ backgroundImage: `url(${current.artwork || "/img/logo.png"})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-ink-950/70 via-ink-950/85 to-ink-950" />
        </div>
      ) : (
        <div
          aria-hidden
          className="aurora pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60 blur-3xl"
        />
      )}

      <div className="container-x relative">
        <div className="overflow-hidden rounded-[2.2rem] border border-white/[0.1] bg-ink-900/55 shadow-[0_40px_100px_-45px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
          <PlayerView variant="page" />
        </div>
      </div>
    </main>
  );
}
