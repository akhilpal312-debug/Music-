import { NextResponse } from "next/server";
import { site } from "@/lib/site";

/**
 * What the latest Comfort release is, for the app's own updater.
 *
 * The APK installs itself, so this document is the version management: bump it
 * with the release and every install older than it is offered the new one. It
 * is generated from the same `site.apk` block the download button reads, so the
 * page and the updater can never disagree about which build is current.
 *
 * The digest is the point of serving this rather than pointing the app at
 * GitHub's releases API: that API has no checksum, and Android's signature
 * check only proves the file is signed with the same key, not that it is the
 * file that was published.
 */
export const dynamic = "force-static";

export function GET() {
  const { apk } = site;

  return NextResponse.json(
    {
      app: site.name,
      developer: site.developer.name,
      packageId: apk.packageId,
      versionName: apk.versionName,
      versionCode: apk.versionCode,
      /**
       * The oldest build still worth supporting. An install below this is
       * offered the update as mandatory rather than optional.
       */
      minimumSupportedVersion: 1,
      mandatory: false,
      releaseNotes: `${site.name} ${apk.versionName} — five home-screen widgets: Mini, Classic, Wide, Immersive and Vinyl, with the song, its controls and the line it has reached; a sign-in tutorial in the settings that walks through Google's own screens without showing a real account; and the home page greeting you again, by the hour.`,
      downloadUrl: `${site.url}${apk.path}`,
      sizeBytes: apk.sizeBytes,
      sha256: apk.sha256,
      releaseDate: "2026-12-08",
      releaseDateLabel: apk.releaseDate,
      /**
       * Google Play builds are delivered by Play itself, through the in-app
       * updates API. This project publishes to GitHub releases and this site,
       * so there is no AAB to point at; the field is here so the document's
       * shape does not change the day there is one.
       */
      aab: null,
      compatibility: {
        minSdk: apk.minSdk,
        targetSdk: apk.targetSdk,
        packageId: apk.packageId,
        architectures: apk.architectures,
        abis: ["arm64-v8a", "armeabi-v7a"],
      },
    },
    {
      headers: {
        // Short enough that a release is seen the same hour, long enough that
        // the app's ten-minute check does not go to the origin each time.
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    },
  );
}
