import apk from "../../lib/apk.json";
import { json, type FunctionContext } from "../_lib/http";

/**
 * What the latest Comfort release is, for the app's own updater. The document
 * is generated from the same `apk.json` the download button reads, so the page
 * and the updater always agree about which build is current.
 */
export async function onRequestGet(context: FunctionContext): Promise<Response> {
  const origin = new URL(context.request.url).origin;

  return json(
    {
      app: "Comfort",
      developer: "Akhil",
      packageId: apk.packageId,
      versionName: apk.versionName,
      versionCode: apk.versionCode,
      minimumSupportedVersion: 1,
      mandatory: false,
      releaseNotes: apk.releaseNotes,
      downloadUrl: `${origin}${apk.path}`,
      sizeBytes: apk.sizeBytes,
      sha256: apk.sha256,
      releaseDate: apk.releaseDateISO,
      releaseDateLabel: apk.releaseDate,
      aab: null,
      compatibility: {
        minSdk: apk.minSdk,
        targetSdk: apk.targetSdk,
        packageId: apk.packageId,
        architectures: apk.architectures,
        abis: apk.abis,
      },
    },
    200,
    { "Cache-Control": "public, max-age=300, s-maxage=300" },
  );
}
