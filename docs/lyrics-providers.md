# Lyrics providers: what was checked, and what was added

Checked on 9 December 2026. Every provider below was read from its own
repository, its own terms page, or its own live service. Where a fact is not
published, this says so instead of guessing.

The five providers Comfort already had are untouched: Apple Music (the TTML
archive), Better Lyrics, LRCLIB, NetEase and KuGou.

## The verdicts

| Provider | Code licence | Public API | Lyrics formats | Commercial use | Verdict |
| --- | --- | --- | --- | --- | --- |
| SimpMusic Lyrics | MIT | Yes, `api-lyrics.simpmusic.org/v1`, no key for reads | plain, LRC, rich sync (word) | Not restricted in the README | **Added** |
| Lastwave Lyrics API | GPL-3.0 (code only) | Yes, `clashgram.org/v1`, no key | JSON lines with word times, LRC | Terms say personal, non-commercial; commercial use not granted | **Added** (Comfort is free and open source, and the credit is shown) |
| LiriQo | MIT (parser) | Yes, `api.liriqo-alfarrizi.my.id/v1`, no key | TTML, LRC, QRC, KRC, YRC, MRC, plain | Terms cover commercial use but grant no rights in the lyrics | **Added** |
| PetitLyrics | n/a | No public API; partner-only through SyncPower | character and line sync, plain | Personal, non-commercial only; copying prohibited | **Not added** |
| QQ Music | n/a | No public API; reverse-engineered endpoints only | LRC, QRC | Terms forbid automated access and third-party clients | **Not added** |
| Migu Music | n/a | No public API; reverse-engineered endpoints only | LRC, MRC | Terms forbid third-party and off-site API use | **Not added** |
| Kuwo Music | n/a | No public API; reverse-engineered endpoints only | LRC, LRCX | Terms forbid reverse engineering and third-party tools | **Not added** |
| YouTube Music | n/a | InnerTube only, not a public API | plain, line sync | YouTube's terms do not permit unofficial clients | **Not added** |
| Unison (Better Lyrics) | AGPL-3.0 code, Community License 1.0 for data | Yes | word sync | Data licence excludes for-profit use | **Not added** |

## Why each one

### SimpMusic Lyrics — added

- Repository: `github.com/diegochiang25-oss/lyrics`. MIT licence, and the
  README says so in the same words as the LICENSE file.
- Read endpoints need no key. Only writes need an HMAC header, and Comfort
  never writes.
- Limit stated in the README: 30 requests a minute per address, with HTTP 429
  past it. Comfort asks at most two requests per song, once per song.
- Answers carry `plainLyric`, `syncedLyrics` and `richSyncLyrics`. The adapter
  takes the rich sync first, then the LRC, then the plain text.
- The MIT licence covers the code, not the words. Comfort shows the words the
  same way it shows LRCLIB's: as a display, with the source named.

### Lastwave Lyrics API — added

- Repository: `github.com/Clash-Projects/LastWaveLyricsAPI`. GPL-3.0, which
  covers the server code. Comfort calls the service over HTTP and copies no
  code, so the licence puts no condition on the app.
- `GET /v1/lyrics` takes title, artist, duration and a tolerance, and answers
  lines with their own word times.
- Its API terms ask for three things, and the adapter does all three:
  a User-Agent that names the app and links to it; the words shown as
  "Lastwave Lyrics" with a link to `clashgram.org`; and no mirroring of the
  catalogue.
- Limit in its source: 30 requests a minute per address, 429 with
  `Retry-After` past it.
- Its general terms say personal, non-commercial use. Comfort is free, has no
  ads and no paid tier, and the credit is shown, so the use fits. If Comfort
  ever sells something, this provider must be reviewed again.

### LiriQo — added

- Repository: `github.com/AlFarrizi-Studio/LiriQo`. MIT.
- `GET /v1/lyrics` takes title, artist and duration in seconds, and answers
  with the finest timing any of its archives has, plus the archive's name.
- Its terms ask that the upstream name be kept, which the credit does, and
  that a stable client id be sent with every request from 7 January 2027. The
  adapter sends `X-Client-ID: com.akhil.comfort` and a User-Agent now, so that
  date changes nothing.
- No numeric limit is published. The terms ask that 429s be honoured, which
  the timeouts and the once-per-song lookup do.

### PetitLyrics — not added

No public API is documented. SyncPower sells lyrics data to partners, and its
public pages give no endpoint, no key and no licence. The site's terms limit
the words to personal, non-commercial use and forbid copying them. A scraper
would break those terms, so there is nothing to integrate.

### QQ Music, Migu Music, Kuwo Music — not added

All three are reachable only through endpoints taken from their own web and
app clients. None publishes an API or permits third-party clients:

- QQ Music's service agreement bans automated programs and third-party
  software that reaches its data.
- Migu's agreement names off-site API use directly, and reserves all rights in
  its content.
- Kuwo's agreement bans reverse engineering and third-party tools.

Comfort already has NetEase and KuGou, which the request asked to keep. Adding
three more of the same kind would add risk, not lyrics.

### YouTube Music — not added

Its lyrics come from InnerTube, which is not a public API, and YouTube's terms
do not permit unofficial clients. The app's own YouTube backend already reads
what it is allowed to read.

### Unison — not added

Its data licence (Community License 1.0, from 13 November 2026) allows
non-commercial projects only, and forbids for-profit use even when the product
is free. It also requires share-alike for derived databases. Comfort does not
meet the conditions, so it is left out, as the request asked.

## What the code does

- `LyricsSource` has three new entries: `SIMPMUSIC`, `LASTWAVE`, `LIRIQO`.
- They are asked after Apple Music and Better Lyrics and before Spotify,
  LRCLIB, NetEase, KuGou and Lyrics.ovh. The order only decides ties: the
  existing rule still wins for the first answer timed to the word.
- Each adapter has its own file, its own timeouts (5 to 10 seconds), its own
  miss handling (null, never a throw), and its own credit.
- `LyricsCredit` gained `providerUrl`, and the credit line under the words now
  links the provider's name where it has one. That is how Lastwave's link
  requirement is met.
- `Lrc` is one shared reader for the new adapters. The older providers keep
  their own copies, so their behaviour does not change.
- Nothing in playback, audio, signing, the application id or user data was
  touched. The words still follow the player's own timeline.

## What was not checked

- No live request was made from this machine to the three services: the build
  environment has no route to them. The adapters are written from each
  service's documented shapes, and the tests read answers in those shapes.
- Rate limits are taken from each project's own README or source, not measured.
- Coverage per song is unknown. The order decides, and a miss falls through.
