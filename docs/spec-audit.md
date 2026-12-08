# Comfort — the rework brief against the code

What the brief asked for, what is in the tree, and what is genuinely missing.
Checked by reading the source (file and line references below), not by running
the app: there is no device in this environment.

Legend: **exists** — implemented and wired to real data; **partly** — present
but not in the shape the brief describes; **missing** — not there.

## Screens

| Brief | Status | Where it lives / what is actually there |
| --- | --- | --- |
| Home | **exists** | `ui/home/HomeScreen.kt`. Collapsing header with the Comfort lockup, the source-and-account line (tap to switch source), friends' faces, avatar → settings, the greeting by the hour (added in 1.2.1), chips, and shelves: On repeat, Jump back in, New from your artists, Listening artists, All-time favourites, Recently played, Trending now. |
| — mood navigation (Home / Podcasts / Sleep / Relax / Sad / Focus / Energy) | **partly** | The chip row is `Feed.ALL/FOR_YOU/ARTISTS/PODCASTS` (`HomeScreen.kt:108`), filtered to the chips that actually have shelves under them. There are no Sleep/Relax/Sad/Focus/Energy chips. A mood engine does exist (`intelligence/Mood.kt`) and can be overridden by hand in Settings → Music intelligence; it steers recommendations, it is not a nav bar. |
| — cinematic hero card with dynamic artwork, greeting, Play | **exists** | `ui/components/HomeHeroCard.kt`, first item of the Home feed (added in 1.2.2): the current artwork as a full-width wash, the greeting by the hour, and one Play/Pause that drives the same session as the bar. Falls back to the last track played here when nothing is loaded. |
| New | **exists** | `ui/browse/NewScreen.kt`: New songs, New episodes, New from followed artists, New this week, New releases, plus a hero row that carries "New" / "Trending" labels. |
| Radio | **partly** | `ui/browse/RadioScreen.kt` renders Spotify's own browse shelves, then "Stations for you" — one station per artist the account has actually played. It is not the fixed Chill / Commute / Focus / Sleep / Relax / Energy / Sad / Instrumental grid: those came from the mock, and inventing categories the catalogue does not supply would be dummy content. |
| Library | **partly** | `ui/library/LibraryScreen.kt`: filters All / Playlists / Artists / Albums / Podcasts (`:113`), search field, followed-artists carousel, grid/list switch, sort, counts, empty and loading states. Songs, Favourites, Downloaded songs, Local files and Recently played are **not** filter chips: Liked Songs and Local files are pseudo-playlists (`MainViewModel.kt:2722, 2764`), the downloaded shelf is built in `MainViewModel.kt:4385`, and recently played is a Home shelf. |
| Search | **partly** | `ui/search/SearchScreen.kt`: tracks, videos, artists, albums, playlists, with search history, clear-all and swipe-to-delete, debounced in `MainViewModel.kt:1643`. No trending searches and no query suggestions (the `SuggestionsState` in the ViewModel is playlist suggestions, something else). |
| Now Playing | **exists** | `ui/player/PlayerScreen.kt` + `components/AmbientArtworkBackground.kt`: the playing artwork as a blurred background that crossfades per track, heart (Liked Songs), lyrics stage, queue, device picker, shuffle, repeat, progress, swipe on the cover for next/previous (`player/CoverGestures.kt`). |
| — album-art carousel / parallax | **exists** | `ui/player/CoverCarousel.kt`, in the player's stage (added in 1.2.3): the playing sleeve as a card, the tracks either side of it tucked behind it (smaller, turned, dimmed), a horizontal drag that turns to them and plays the card that arrives, and the stack following any track change. The sleeves come from the queue's own `artworkUri` (`ui/player/PlayerState.kt`). |
| Five widgets | **exists** | `widget/ComfortWidget.kt`: Mini 2×1, Classic 2×2, Wide 4×2, Immersive 4×4 (added in 1.2.0), Vinyl 2×2. All real `RemoteViews`, real playback data, real presses. |

## Features

| Brief | Status | Notes |
| --- | --- | --- |
| Recommendation engine | **exists** | `intelligence/{Recommender,Taste,Mood,Personalization,RecentPlays}.kt`, `playback/Mixes.kt`. |
| Repetition prevention | **exists** | `data/SmartShuffle.kt` (+ its tests), `intelligence/RecentPlays.kt`. Repeat-one is untouched. |
| Smart autoplay | **exists** | `playback/PlayNextPlayer.kt`, `data/SmartShuffleQueue` tests. |
| Lyrics: synced, auto-scroll, current line, full screen | **exists** | `player/LyricsView.kt`, `ClassicLyricsView.kt`, `KaraokeDial.kt`, translation toggle. |
| Offline: downloads, status, management, indicators | **exists** | `download/*`, `playback/OfflineMode`, `components/OfflineNotice.kt`, `settings`. |
| Smart queue: add, play next, remove, reorder | **exists** | `player/QueueList.kt` (`onRemove`, `onMove`, `onPlayNext`, `onUndo`). |
| — save the queue as a playlist | **missing** | No such action anywhere. |
| Sleep timer: minutes, end of track, cancel | **exists** | `playback/SleepTimer.kt`. |
| Personalisation: light/dark, accents, widgets, home sections, playback prefs | **partly** | Theme (system/light/dark), pure black, the glass settings, twelve languages, mood override and the playback/effects settings all exist (`data/PreferencesStore.kt`, `ui/settings/*`). There is **no** in-app widget picker (widgets are chosen from the launcher, which is how Android does it) and **no** home-section customisation. |
| Google sign-in | **exists** | `backend/youtube/YouTubeLoginScreen.kt` + `YouTubeAccount` (optional, for the YouTube Music library). |
| Email/password sign-in | **missing** | Spotify's sign-in is OAuth in a browser; there is no email/password form in the app, and there should not be one — the password belongs to the provider. |
| Guest browsing | **exists** | YouTube Music needs no account at all; the Spotify pages offer "use YouTube Music" and "settings" when signed out (`components/SignedOutOptions.kt`). |
| Login tutorial | **exists** | Added in 1.2.0: Settings → Account → How to sign in (`ui/onboarding/SignInTutorialScreen.kt`). Drawn, not the supplied recording, which showed a real account, device and live code. |
| Update system: same id, same signature, in-app + APK flow | **exists** | `update/Updater`, `UpdateService`, `InstallReceiver`, `PlayUpdates`; package stays `com.akhil.comfort`, signed with the same release key as 1.1.0. |
| Accessibility: descriptions, targets, scalable text | **partly** | `contentDescription` throughout the player and widgets, `sp` type, large hit areas. **No** reduced-motion support: `Settings.Global.ANIMATOR_DURATION_SCALE` is not read anywhere. |
| Listen Together | **absent, as required** | No group-session code, no listen-together strings, no such widget. |

## What this release changed

- 1.2.0 — Comfort Immersive (5th widget) and the sign-in tutorial.
- 1.2.1 — the Home greeting, which had been written and never drawn.
- 1.2.2 — the Home hero card: the current artwork as a wash, the greeting, one
  Play. The greeting moved out of the header into the card.
- 1.2.3 — the player's cover carousel: the playing sleeve as a card with the
  queue's tracks tucked behind it either side, and a horizontal drag that turns
  to them.
- Site: 1.2.0→1.2.1 digest and download, and the download header no longer
  names a release from three versions ago.

## Still open, in the order I would take them

1. Mood chips on Home, if the catalogue can actually fill Sleep/Relax/Sad/
   Focus/Energy; otherwise the current chips are the honest version.
2. Save-queue-as-playlist.
3. Reduced-motion support.
