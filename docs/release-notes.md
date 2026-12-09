## What's new in 1.2.4

- **A rebuilt Radio page.** Spotify's own mixes come first, each under its own
  heading, and then a station for every artist the account plays. A section is
  a small spaced strap, its name in the display face and a See all pill that
  opens the rest of the row; the cards are two columns of portraits with the
  cover, a pane along the foot that names the station and what it is, a mark in
  one corner and a play button in the other.
- **Three more lyric sources.** SimpMusic, Lastwave and LiriQo sit after Apple
  Music and Better Lyrics and before the line-timed ones, because their
  archives carry word timings. Apple Music, Better Lyrics, LRCLIB, NetEase and
  KuGou are all still there, in the order they were.
- **One reader for the new three.** LRC, enhanced LRC, TTML, YRC, KRC and QRC
  are read into the same timed lines the player already scrolls, so the words
  follow the playback clock rather than a timer of their own. Each source has
  its own timeout, rate limit and error path, and the credit line under the
  lyrics links to the source that answered.
- Settings lists all eight lyric sources with those links.

## What's new in 1.2.3

- **The player's picture is a stack of cards now.** The playing sleeve sits in
  the middle as a card, and the tracks either side of it are tucked behind it —
  smaller, turned towards the middle, dimmed. Drag across them and the next card
  comes to the centre and starts playing; the blurred record underneath stays
  where it was.
- **It is the queue you are turning, not a picture of it.** The cards come from
  the tracks either side of the one playing, in play order, so a swipe can only
  land on a song that is actually next. The transport's next and previous move
  the same stack.
- The card follows a track change made anywhere else — the bar, the widgets, the
  end of a song — so the middle sleeve is always the one you are hearing.

## What's new in 1.2.2

- **A hero card at the top of the home page.** The record that is playing, its
  artwork blown up and softened across a full-width card, the greeting over it
  ("Good evening, Akhil", by the phone's clock) and one Play button. Pressing
  it starts or pauses the same session the bar at the bottom drives — on this
  phone, or on the speaker it is connected to.
- **Nothing playing yet, and the card still has a song.** It falls back to the
  last track played here, so a first launch after an update opens on the record
  rather than on a blank frame.
- **The change of song is a change, not a cut.** The wash, the sleeve and the
  two lines cross-fade together when the track does, and the card itself never
  moves.
- The greeting has left the header for the card, so it is said once.

## What's new in 1.2.1

- **The home page greets you again.** "Good morning, Akhil" — or afternoon,
  or evening, by the phone's clock — now sits under the Comfort name, and
  folds away with the rest of the header as the list scrolls. It had been
  written and never drawn, so the header was saying which service this is and
  nothing about who it was for.

## What's new in 1.2.0

- **A fifth widget, Comfort Immersive at four by four.** The largest of the
  five: the cover takes the room the other widgets spend on chrome, the song
  sits under it, and the whole control row — shuffle, previous, play, next,
  repeat — is under that with the line the song has reached and the time either
  side. Drawn the same way as the other four, from the same glass and the same
  session, so every button still goes to the player.
- **A sign-in tutorial, in the settings.** Settings → Account → How to sign in
  walks through the seven steps of signing in to Google: which button, which
  screen, what Comfort can and cannot see, and what to check afterwards. It
  plays, pauses, seeks, replays, can be watched with or without captions, can
  be skipped, and the same seven steps are written out under it for anyone who
  would rather read them.
- **It shows no real account.** The walkthrough is drawn rather than filmed:
  the reference recording showed a real device, a real city, a real account and
  the digits of a live verification code, so none of it is used. The address in
  the tutorial is `you@example.com`, no password is ever typed, and Comfort
  states plainly that it never asks for a password or a verification code.

## What's new in 1.1.0

- **Four widgets, one for each size of home screen.** Comfort Mini, a capsule
  at two by one with the cover and a waveform that fills as the song plays;
  Comfort Classic at two by two, the cover above the song and shuffle, previous,
  play, next and repeat under it; Comfort Wide at four by two, the record on a
  turntable with the tonearm over it and the time either side; and Comfort Vinyl
  at two by two, the record alone with its three controls. All four are drawn
  with the app's own glass, over a blur of the cover playing.
- **They are the player, not a picture of it.** Every button goes to the same
  playback service the app does: play and pause, previous and next, and, in
  Comfort Classic, shuffle and repeat — whose state the widget shows back,
  repeat lit differently for one song or the whole queue.
- **The line moves.** The song, the artist, how far into it the song has got,
  how long it runs and what the queue is set to are read from the service once
  a second, so a widget is never showing the song before last. What it shows is
  kept on disk, so a widget added while the app is closed draws the last song.
- **Long titles keep their room.** Mini, Classic and Vinyl are drawn from the
  size the launcher reports and redrawn when they are resized.

## What's new in 1.0.0

- **Comfort has its own identity now.** The app ships as `com.akhil.comfort`
  under the namespace `dev.Akhil.comfort` instead of the fork's old package, so
  it installs and updates as Comfort and nothing else.
- **A fresh install, not an upgrade.** Because the package id changed, this
  is a separate app to Android: it does not replace the old `dev.lelonio.square`
  build, and the old build can be uninstalled whenever you like. Every Comfort
  release from here on updates this one in place.
- **Updates keep working the same way.** The app still asks the project's
  manifest first and GitHub releases second, verifies the published SHA-256
  before handing the file to Android, and shows Play's own flow for installs
  that came from Play. Nothing about the update path changed, only the package
  it is about.
- **Everything 0.0.12 brought is here.** The listening engine that picks the
  next song from what you actually play, skip, finish and like; the
  Music intelligence settings with reset; checksum-verified updates.

## Update information

- Version: 1.0.0 (versionCode 1)
- Application ID: `com.akhil.comfort`
- Signed with the project's release key, certificate SHA-256
  `9b3e6267f6617c4a623bd281d3e4093629fbb58c377828497a67a5f18ac920fb` — every
  Comfort release from 1.0.0 on is signed with this key, so they install over
  each other without an uninstall
- The notes you are reading are the ones the update sheet shows, under the
  version number

## What's new in 0.0.12

- **Comfort chooses the next song instead of shuffling a station.** When the
  queue runs out, what plays is ranked against what this listener actually
  plays, finishes and skips — on the phone, in the background, with nothing
  asked and nothing uploaded. Contexts are predicted from the hour and from how
  the last few songs went; they are a guess that reorders, never a
  questionnaire.
- **Repeats are the thing it fixes.** A song cannot come back within the last
  fifty (fewer in a small library), the same artist does not play twice in a
  row, one album cannot take over, and a song skipped a moment ago is not
  offered again. Repeat mode still means repeat.
- **A heart now counts.** Likes are learned separately from plays, so a song
  liked once outranks one skipped through in the background.
- **Settings → Playback → Music intelligence.** See how much has been learned,
  pick a listening context by hand for an evening, or reset all of it. The
  profile never leaves the phone and is deleted with the app.
- **Updates carry a checksum.** Releases are checked against a published
  SHA-256 before Android installs them, and required releases can no longer be
  dismissed. Installs that came from Google Play use Play's own update flow
  instead of the APK download.

## Update information

- Version: 0.0.12 (versionCode 81)
- Signed with the project's release key, certificate SHA-256
  `9b3e6267f6617c4a623bd281d3e4093629fbb58c377828497a67a5f18ac920fb` — the same
  key as every release since 0.0.4, so it installs over any of them without an
  uninstall
- The notes you are reading are the ones the update sheet shows, under the
  version number

## What's new in 0.0.11

- **The app asks for a star, once.** Comfort lives in one GitHub repository
  instead of a store, so there is no listing to rate and no ranking to climb —
  a star on the repository is what puts it in front of the next person looking
  for it. After a few openings, a sheet asks for one. Press **Star on GitHub**
  and the repository opens in the browser; press **Later** and the question goes
  away for a week.
- **Asked once, not repeatedly.** Once you have been taken to the repository the
  sheet stops for good, and a dismissed one stays quiet for the whole interval.
  It never appears over the update sheet, and never in the first opening, which
  belongs to setting the app up.
- **Changeable without an update.** How the ask behaves — on or off, after how
  many openings, how long "later" lasts, and its wording and page — is read
  from `docs/star.json` in this repository. Editing that file changes every
  installed copy within a few hours; nothing has to be built or installed for
  it.
- **Everything 0.0.10 fixed, unchanged.** The updater, the download that
  resumes, the verification and the named failure reasons all work exactly as
  before.

## Update information

- Version: 0.0.11 (versionCode 80)
- Signed with the project's release key, certificate SHA-256
  `9b3e6267f6617c4a623bd281d3e4093629fbb58c377828497a67a5f18ac920fb` — the same
  key as every release since 0.0.4, so it installs over any of them without an
  uninstall
- The notes you are reading are the ones the update sheet shows, under the
  version number

## What's new in 0.0.10

- **Same app as 0.0.8 and 0.0.9, with the updater's last rough edge filed off.**
  The fetched APK now sits in its own folder, which is the one folder the app
  shares with Android's installer — a single file is a narrower thing than the
  sharing mechanism states cleanly, and this is the path that decides whether
  the install goes in.
- **How an update goes from here on.** The sheet comes up when the app is
  opened and a newer release exists. The download runs in the background with a
  progress bar. Then Android's own confirmation appears — that one tap is the
  platform's, and no app outside the Play Store can skip it. Press Install and
  the app is replaced, with its data intact.
- **Nothing is fetched twice.** A finished download is kept until it is
  installed, and one that stopped continues from where it stopped.
- **Nothing comes back after it is done.** The app compares the version it is
  running with the release it found, so once you are on it the sheet stops.
  If the confirmation is put away, it returns at the next opening — with the
  APK already on disk, one tap from done — and never re-opens by itself the
  moment you come back from the dialog.
- **A failure is named.** An unfinished download, a file signed with another
  key, a file that is not this release, or a refusal by the installer each has
  its own line above the buttons.

## Update information

- Version: 0.0.10 (versionCode 79)
- Signed with the project's release key, certificate SHA-256
  `9b3e6267f6617c4a623bd281d3e4093629fbb58c377828497a67a5f18ac920fb` — the same
  key as every release since 0.0.4, so it installs over any of them without an
  uninstall
- The notes you are reading are the ones the update sheet shows, under the
  version number

## If the phone is still on 0.0.1, 0.1, 0.2 or 0.3

Those builds were signed with keys that no longer exist, so Android refuses to
install anything else over them — `INSTALL_FAILED_UPDATE_INCOMPATIBLE`. There is
no way around that check: an update must carry the same signing certificate as
the installed app, and only a rooted device can override it. Uninstall the old
copy once, install 0.0.6 or newer, and every release after that updates in place
with no uninstall again.
