# Comfort updates

Comfort is installed from an APK, not from a store, so it updates itself. Two
channels exist and both are real:

- **Google Play in-app updates**, for a build that came from Play. Flexible or
  immediate, Play's own download and Play's own install.
- **The APK updater**, for every other install: a version manifest, a verified
  download, and Android's own install dialog.

Neither can install anything silently, and neither is allowed to try. Android's
confirmation is the last step of both.

## Identity that does not move

| | |
| --- | --- |
| Application ID | `dev.lelonio.square` |
| Namespace | `dev.lelonio.square` |
| Display name | Comfort |
| Developer | Akhil Pal |
| Signing | `comfort-release.jks` via `keystore.properties` |

The ID was already used for published builds before the Comfort branding, so it
is kept exactly as it was: changing it would make every install a different
app, which loses the login, playlists, downloads and saved queue. A new install
is not an update.

Do not generate a new signing key for a released app either. Android refuses an
update signed with a different key, and the only way past that is uninstalling
first — which is exactly what this system exists to avoid. `comfort-release.jks`
and `keystore.properties` are the distribution credentials: keep them out of
version control and back them up somewhere private. Losing them ends updates for
existing installs permanently.

## The version manifest

`GET https://comfort-akhilpal312-9636.vercel.app/api/update`

```json
{
  "app": "Comfort",
  "developer": "Akhil",
  "packageId": "dev.lelonio.square",
  "versionName": "0.0.11",
  "versionCode": 80,
  "minimumSupportedVersion": 70,
  "mandatory": false,
  "releaseNotes": "Comfort 0.0.11 — the current release.",
  "downloadUrl": "https://comfort-akhilpal312-9636.vercel.app/downloads/Comfort-v0.0.11.apk",
  "sizeBytes": 27323451,
  "sha256": "b2ddeb145e968151688b80c9564f83029cd5202e9de5ffd3dde7ec11263509f1",
  "releaseDate": "2026-11-23",
  "releaseDateLabel": "23 November 2026",
  "aab": null,
  "compatibility": {
    "minSdk": 26,
    "targetSdk": 35,
    "packageId": "dev.lelonio.square",
    "architectures": "arm64-v8a · armeabi-v7a",
    "abis": ["arm64-v8a", "armeabi-v7a"]
  }
}
```

It is generated from `website/lib/site.ts`, the same block the download button
reads, so the page and the updater cannot disagree about which build is current.

What the app does with it (`Updater.check`):

1. Reads the manifest. If it cannot be reached, falls back to the GitHub
   releases API, so a site outage never strands an install.
2. Compares `versionCode` with `BuildConfig.VERSION_CODE` — numerically, never as
   a string, so 1.10.0 is newer than 1.9.0.
3. Treats an install below `minimumSupportedVersion` as a mandatory update and
   does not let the sheet be dismissed.
4. Picks the APK for the phone's ABI in the fallback path; the manifest names
   the universal build.
5. Downloads through `UpdateService` — a foreground service, so leaving the app
   does not cancel it — resuming a half-finished file with a `Range` request.
6. Checks the size, the package name, the version name, the signing certificate
   *and* the published SHA-256 before the installer is called. A tampered or
   truncated file is refused here, with a reason on the sheet.
7. Hands the file to Android's installer. The confirmation is the platform's.

## Releasing

1. Bump both numbers in `app/build.gradle.kts`:

   ```kotlin
   versionCode = 81
   versionName = "0.0.12"
   ```

2. Build signed artefacts:

   ```bash
   ./gradlew :app:assembleRelease
   ./gradlew :app:bundleRelease -PdisableAbiSplits=true \
     -Pandroid.injected.signing.store.file=comfort-release.jks \
     -Pandroid.injected.signing.store.password=… \
     -Pandroid.injected.signing.key.alias=… \
     -Pandroid.injected.signing.key.password=…
   ```

   `assembleRelease` produces `app/build/outputs/apk/release/`:
   one APK per ABI plus the universal one. The bundle cannot be built with ABI
   splits on, hence `-PdisableAbiSplits=true` for the `.aab`.

3. Publish the APKs on the GitHub release for the tag (the workflow in
   `.github/workflows/attach-release-assets.yml` uploads `deliverables/`), so the
   fallback path keeps working.

4. Copy the universal APK to `website/public/downloads/Comfort-v<version>.apk`.

5. Update `website/lib/site.ts` — `versionName`, `versionCode`, `fileName`,
   `path`, `sizeBytes`, `sizeLabel`, `sha256`, `releaseDate` — and raise
   `minimumSupportedVersion` in `website/app/api/update/route.ts` only when
   older installs genuinely must move.

   ```bash
   sha256sum website/public/downloads/Comfort-v0.0.12.apk
   ```

6. Deploy the site. The manifest is a static route, built with the site, so the
   release is visible as soon as the deploy is.

Nothing about the update touches the database or the preference files: the
install replaces the code and leaves the data. Migrations, when a release needs
one, run at startup against the stored version — see
`Personalization.VERSION` for the pattern.

## What is not here

- The `.aab` is not distributed by this app; Play delivers bundles. The manifest
  carries an `aab` field so its shape does not change the day there is one.
- There is no silent install and no attempt at one. `REQUEST_INSTALL_PACKAGES`
  is the permission Android requires for the dialog, not for installing behind
  the listener's back.
