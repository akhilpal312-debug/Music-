# Predictive music intelligence

Comfort chooses what plays next from what the listener has actually done, on the
phone, without asking. This document is what it learns, how it decides, and
where the limits are.

Code: `app/src/main/java/dev/lelonio/square/intelligence/`

| File | What it is |
| --- | --- |
| `Taste.kt` | The profile: per-track, per-artist, per-album and per-hour weights, with decay. |
| `Mood.kt` | The context model: a probability distribution over listening contexts. |
| `RecentPlays.kt` | The last 200 plays, with skips and completions. |
| `Recommender.kt` | The ranking and anti-repeat rules. |
| `Personalization.kt` | The store: reads and writes the profile, feeds the engine, resets it. |

## What is learned

- Plays, completions, skips and likes, per track, artist and album.
- How each hour of the day has gone: how much was played, how much skipped.
- The last two hundred plays in order, which is what the anti-repeat rules read.
- Whatever the listener does with the heart, separately from plays: a like is
  worth several completions because it is a decision.

Every weight decays with a thirty-day half-life, so taste can move. Nothing is
asked for: there is no questionnaire here, and there is no prompt before a
session.

## How a song is chosen

`Recommender.score` adds up named parts, all visible in tests and in the log:

| Part | From |
| --- | --- |
| preference | the track's learned weight |
| artist, album | the strongest affinity of the credited artists, and of the record |
| liked | the listener's own heart |
| context | how well the track fits the predicted context |
| genre, language | only when the source supplies them; Spotify's catalogue here does not, so they are zero rather than invented |
| popularity | plays in this listener's own history, not anyone else's |
| outcome | completions against skips |
| recentSkip | a skip in the last half hour |
| discovery | a bonus for something never heard, so the profile keeps learning |
| recency | a fading penalty for everything outside the cooldown |

Tempo is used when a source provides `bpm`; no tempo, energy or genre is
guessed.

## Anti-repeat

In `RankingConfig`, all policy and all tested:

- A track cannot come back within the last **50** songs — or half the library,
  whichever is smaller, and never fewer than two, so a small library is not
  starved by its own rules.
- The artist playing now is not played again while there is an alternative.
- No more than two songs from one album in the last twelve.
- A song skipped in the last thirty minutes is not played at all.
- Repeat mode switches every rule off: the listener meant it.
- If the rules would leave nothing to play, they are eased and the queue plays
  anyway. Relevance beats a diversity number.

## Context prediction

`MoodModel.infer` combines two things: how the clock usually maps to contexts,
and how this listener's own history at this hour has gone. A session being
skipped through pulls the guess away from energetic contexts; one heard out
leaves it where it is.

The result is a **distribution**, and it is treated as such — a 0.35 mood moves
a ranking, it does not decide one. Contexts are listening preferences: "this
sounds like an evening", never a claim about anyone's feelings, and never an
inference about health. A context can be chosen by hand in Settings → Playback →
Music intelligence, and "Predict automatically" is the default.

## Continuous playback

When the queue is within two songs of its end and autoplay is on, the source's
station (Spotify's `spotify:station:track:` or YouTube Music's radio) is fetched
and then **ranked before anything is queued**. The songs that play are the ones
the engine chose, in the order it chose them, with anything already queued
dropped afterwards.

The player feeds the engine in `PlaybackService.startListeningRecorder`: a
change of song settles the previous one — auto-advance counts as a completion, a
skip counts as a skip — and starts the new one, which puts it inside the
cooldown immediately. This runs in the service, so it works with the screen off
and with no activity alive.

## Privacy

The profile is one JSON document in this app's own `SharedPreferences`
(`comfort_personalization`). It never leaves the phone: no upload, no account,
no cloud copy. Settings → Playback → Music intelligence shows how much has been
learned and deletes all of it with **Reset personalization**. Deleting the app
deletes it too.

Nothing is inferred from other apps, contacts, location or the microphone.

## Performance

- Ranking is pure arithmetic over a small map: hundreds of candidates in
  microseconds, once per queue extension.
- The profile is capped at 600 tracks, 400 artists and 300 albums; it is
  written on change, not on a timer.
- No background service, no polling, no database: the recorder already ran once
  a second for the listening history, and this reuses it.
- Playback is offline-first: every input is local, so a queue can be chosen with
  no network at all.

## Tuning

Numbers worth changing are gathered in `Taste` (weights, decay, caps),
`MoodModel.peaks` (the clock priors) and `RankingConfig` (cooldowns, diversity).
`RecommenderTest` pins the behaviour: change a weight, run
`./gradlew :app:testDebugUnitTest`, and see which rule moved.
