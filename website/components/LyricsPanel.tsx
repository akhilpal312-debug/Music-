"use client";

import { useCallback, useEffect, useState } from "react";
import { Mic2, RefreshCw } from "lucide-react";
import { usePlayer } from "@/components/PlayerProvider";
import { getLyrics, type LyricsResult } from "@/lib/music";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; data: LyricsResult }
  | { status: "error"; message: string };

export function LyricsPanel() {
  const { current } = usePlayer();
  const [state, setState] = useState<State>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    if (!current) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading" });

    getLyrics(current, controller.signal)
      .then((data) => setState({ status: "done", data }))
      .catch((failure: unknown) => {
        if (failure instanceof Error && failure.name === "AbortError") return;
        setState({
          status: "error",
          message:
            failure instanceof Error
              ? failure.message
              : "Lyrics could not be loaded right now.",
        });
      });

    return () => controller.abort();
  }, [current, attempt]);

  if (!current) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-6 py-10 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-champagne">
          <Mic2 className="h-5 w-5" />
        </span>
        <p className="text-sm text-pearl">No song is playing.</p>
        <p className="max-w-[240px] text-xs leading-relaxed text-silver/75">
          Play a song and its lyrics will be looked up here.
        </p>
      </div>
    );
  }

  if (state.status === "loading" || state.status === "idle") {
    return (
      <div className="space-y-3 px-3 py-4" aria-busy="true" aria-label="Loading lyrics">
        {[82, 64, 90, 70, 78, 58, 88, 66].map((width, position) => (
          <div
            key={position}
            className="h-3.5 animate-pulse rounded-full bg-white/[0.07]"
            style={{ width: `${width}%` }}
          />
        ))}
        <p className="pt-2 text-[11px] text-silver/55">Looking up lyrics on LRCLIB…</p>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-6 py-10 text-center">
        <p className="text-sm text-pearl">Lyrics could not be loaded.</p>
        <p className="max-w-[260px] text-xs leading-relaxed text-silver/75">{state.message}</p>
        <button type="button" onClick={reload} className="btn-ghost px-4 py-2 text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </button>
      </div>
    );
  }

  if (!state.data.found || state.data.lines.length === 0) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 px-6 py-10 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-champagne">
          <Mic2 className="h-5 w-5" />
        </span>
        <p className="text-sm text-pearl">Lyrics are not available for this song.</p>
        <p className="max-w-[270px] text-xs leading-relaxed text-silver/75">
          LRCLIB is an open, community-built lyrics database. Not every track has an entry yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pb-2 pt-1">
        <p className="text-[11px] leading-relaxed text-silver/65">
          {state.data.synced ? "Timed lyrics" : "Plain lyrics"} from{" "}
          <a
            href={state.data.sourceUrl ?? "https://lrclib.net"}
            target="_blank"
            rel="noreferrer"
            className="text-champagne/90 underline-offset-4 hover:underline"
          >
            {state.data.provider}
          </a>
          . Preview clips are about 30 seconds, so lines are not highlighted in time with the clip.
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <div className="space-y-2.5 text-center">
          {state.data.lines.map((line, position) => (
            <p
              key={`${position}-${line.slice(0, 12)}`}
              className="text-[13px] leading-relaxed text-pearl/90 sm:text-sm"
            >
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
