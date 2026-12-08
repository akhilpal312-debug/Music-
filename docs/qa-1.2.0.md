# Comfort 1.2.0 — audit, changes, QA and known limitations

Four widgets and a full Liquid Glass app were already in the tree. This release
finishes the widgets (a fifth, Comfort Immersive) and adds the sign-in tutorial.
It does not rebuild anything: the playback engine, the audio effects, the
sources and the stored data are untouched.

## Phase 1 — what the app already was

Read before anything was changed. All of the following was already implemented
and was deliberately **not** touched:

| Area | Where it lives | Left alone |
| --- | --- | --- |
| Playback engine | `native/` (librespot fork), `playback/*`, `PlaybackService` | yes |
| Audio processing / DSP | `native-dsp/bungee`, `playback/AudioEffects`, `Equalizer`, `Stretcher`, `BungeeAudioProcessor`, `nativecore/NativeBridge` | yes |
| Audio focus | `playback/AudioFocusController` | yes |
| Media session | `playback/PlaybackService`, `SessionKeeper`, `MediaBrowseTree` | yes |
| Background playback | `PlaybackService` (foreground, mediaPlayback) | yes |
| Sources | `backend/SpotifyBackend`, `backend/youtube/*`, `innertube/`, InnerTube + NewPipe | yes |
| Queue / playlists | `playback/PlayQueue`, `PlayNextPlayer`, `data/Playlist*` | yes |
| Offline / downloads | `download/*`, `playback/OfflineMode`, `LocalLibrary` | yes |
| Data & profiles | `data/*Store.kt` (SharedPreferences-backed), `auth/*` | yes |
| Auth | `auth/SpotifyOAuth`, `TokenStore`, `backend/youtube/YouTubeAccount` (Google web sign-in) | yes |
| Updates | `update/Updater`, `UpdateService`, `InstallReceiver`, `PlayUpdates` | yes |
| Manifest / permissions / signing identity | `AndroidManifest.xml`, `app/build.gradle.kts` | yes (only version bumped) |

The design system, the five screens, the cinematic player, the recommendation
engine, repetition management, autoplay, lyrics, sleep timer, personalisation
and the update flow are all present already — `ui/glass/*` (Liquid Glass with
backdrop blur and refraction), `ui/home`, `ui/browse/NewScreen`,
`ui/browse/RadioScreen`, `ui/library`, `ui/search`,
`ui/player/{PlayerScreen,AmbientArtworkBackground,MiniPlayer,NowPlayingSheet}`,
`intelligence/{Recommender,Taste,Mood,RecentPlays}`, `data/SmartShuffle`,
`playback/SleepTimer`, `ui/settings`.

So this phase's real finding was a short list of genuine gaps, not a list of
things to rebuild:

1. Four of the five specified widgets existed; **Comfort Immersive (4×4) did
   not**.
2. There was **no sign-in tutorial** of any kind — only the Spotify setup guide
   (`OnboardingScreen`), which is a different thing.

Both are now implemented. Everything else on the specification's list was
verified present in the source and left as it was.

## What changed in 1.2.0

**Comfort Immersive, the fifth widget (4×4)**

- `res/layout/widget_comfort_immersive.xml` — the cover large, the wordmark
  above it, song and artist under it, the progress line with the time either
  side, then shuffle, previous, play/pause, next and repeat across the bottom.
- `res/xml/comfort_immersive_info.xml` — provider info: 4×4 target,
  `minWidth/minHeight` 250dp, resizable both ways, `updatePeriodMillis=0`
  (the service pushes; no wake-ups).
- `widget/ComfortWidget.kt` — `Immersive` provider, `Kind.IMMERSIVE`, its sleeve
  size, and shuffle/repeat now wired for both Classic and Immersive.
- `AndroidManifest.xml` — the fifth receiver, exported with the standard
  `APPWIDGET_UPDATE` filter and the provider meta-data.
- `strings.xml` — `widget_immersive_description`.

It is drawn exactly like the other four: same stored `NowPlaying`, same cached
glass (`SquareWidget.glass`), same presses through `SquareWidget.command`, so
its buttons drive the real playback service and there is no second code path.

**The sign-in tutorial**

- `ui/onboarding/SignInTutorialScreen.kt` — the seven steps, a player with
  play/pause, seek, replay and captions, the steps repeated as text where each
  is a way into that part of the walkthrough, and a folded help section for the
  three failures that actually happen.
- `ui/settings/SettingsScreen.kt` — **Settings → Account → How to sign in**,
  shown on both sources (it is not Spotify's setup).
- `ui/SquareApp.kt` — the screen itself, over the settings it was opened from.
- `strings.xml` — about forty strings for the above.

**Privacy.** The supplied recording (`Edited_video.mp4`, 34 s, 1280×624) was
inspected frame by frame before deciding anything. It shows a real device
(*"Check your Galaxy A14 5G"*), a real place (*"Nexa, Uttar Pradesh, India"*),
the real Google account picker and the digits of a live two-step code
(*"Match the number 42 81 57"*). It cannot be embedded, and blurring it
frame-by-frame cannot be done reliably. So the tutorial is **drawn, not
filmed**: what the recording was good for — the order of the steps and which
screen the user is on — is kept, and every private detail is replaced with an
example. The address shown is `you@example.com`, no password is ever typed, no
code appears, and the tutorial says outright that Comfort never asks for
either.

**Version.** `versionCode 3`, `versionName 1.2.0`; `docs/release-notes.md`
gained the 1.2.0 section the release page and the in-app update sheet read.

**Shipped as 1.2.1.** After this report was first written, the Home greeting
(defined and never drawn) was wired up and the version moved to
`versionCode 4` / `1.2.1` so the published artifact matches the source. See
`docs/spec-audit.md` for the full brief-against-code picture.

## What was actually verified

| Check | Result |
| --- | --- |
| `:app:compileDebugKotlin` + `:app:processDebugResources` | **BUILD SUCCESSFUL** (Kotlin 2.x, AGP, JDK 21, SDK 37) |
| `:app:assembleRelease` (R8, resource shrinking, signed) | **BUILD SUCCESSFUL** in 3m47s |
| `:app:bundleRelease -PdisableAbiSplits=true` | **BUILD SUCCESSFUL** in 2m12s |
| `aapt2 dump badging` on the universal APK | `com.akhil.comfort`, versionCode **3**, versionName **1.2.0**, minSdk 26, targetSdk 35 |
| `aapt2 dump xmltree AndroidManifest.xml` | all five receivers present: `ComfortWidget$Mini`, `$Classic`, `$Wide`, `$Immersive`, `$Vinyl` |
| `aapt2 dump resources` | `xml/comfort_immersive_info`, `layout/widget_comfort_immersive`, `string/tutorial_title` all compiled into the APK |
| `apksigner verify --print-certs` | signed; **but with the workspace keystore** — see below |

**Not verified:** nothing was run on a phone. There is no device or emulator in
this environment, so the Immersive widget has not been seen on a launcher, its
resize behaviour has not been tried, its buttons have not been pressed, and the
tutorial has not been watched or measured for layout at different font scales.
Those are the checks a real device is for, and they are still owed.

## Known limitations

1. **Signing identity — resolved by shipping through CI.** The APKs built
   locally are signed with `comfort-release.jks` from this workspace, whose
   certificate is `da2e2d92…`, and Android would refuse them as an update to an
   installed Comfort. The released builds come from the `Release` workflow
   instead, which signs with `SIGNING_KEYSTORE_BASE64` and checks the
   certificate before publishing: v1.2.0 and v1.2.1 are both
   `9b3e6267…`, the same key as 1.1.0, so they install over it in place. The
   `.aab` here is still a local build and carries that local signature.
2. **The release workflow publishes APKs, not an AAB.** It builds
   `square-<version>-{arm64-v8a,armeabi-v7a,universal}.apk` and uploads those.
   The `.aab` here was built locally and carries the same signing caveat.
3. **The website must follow every release.** `website/lib/site.ts` and
   `api/update/route.ts` carry one version, size and SHA-256; they were moved
   to 1.2.1 with its published digest, and must be moved again with each
   release, or the updater falls back to GitHub without a checksum.
4. **The tutorial is English only.** The app has twelve languages; the new
   strings fall back to English rather than being translated, which is the
   existing behaviour for untranslated strings.
5. **Comfort Wide draws a tonearm; Vinyl and Immersive do not.** That is by
   design (the tonearm is the wide widget's), but it means the vinyl disc is
   static everywhere — RemoteViews cannot animate a spin.
6. **The widget images are bitmaps.** A widget is drawn from a description by
   the launcher, so there is no backdrop blur and no animation; the glass is a
   pre-rendered picture of a blurred cover, cached per song and per size.

## Files changed

- `app/build.gradle.kts`
- `app/src/main/AndroidManifest.xml`
- `app/src/main/java/dev/lelonio/square/ui/SquareApp.kt`
- `app/src/main/java/dev/lelonio/square/ui/settings/SettingsScreen.kt`
- `app/src/main/java/dev/lelonio/square/ui/onboarding/SignInTutorialScreen.kt` *(new)*
- `app/src/main/java/dev/lelonio/square/widget/ComfortWidget.kt`
- `app/src/main/res/layout/widget_comfort_immersive.xml` *(new)*
- `app/src/main/res/xml/comfort_immersive_info.xml` *(new)*
- `app/src/main/res/values/strings.xml`
- `docs/release-notes.md`
- `docs/qa-1.2.0.md` *(this file)*
