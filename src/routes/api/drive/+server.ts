import { env } from "$env/dynamic/private";
import {
  fetchGoogleDriveFolder,
  GoogleDriveConfigurationError,
  GoogleDriveFolderAccessError
} from "$lib/server/google-drive";
import { json, type RequestHandler } from "@sveltejs/kit";

export const prerender = false;
export const config = {
  runtime: "nodejs22.x",
  maxDuration: 30,
  split: true
};

export const GET: RequestHandler = async ({ fetch, url }) => {
  try {
    const drive = await fetchGoogleDriveFolder(
      env,
      url.searchParams.get("folderId") ?? undefined,
      fetch
    );
    return json(drive, {
      headers: {
        "cache-control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600"
      }
    });
  } catch (error) {
    const configurationError = error instanceof GoogleDriveConfigurationError;
    const folderAccessError = error instanceof GoogleDriveFolderAccessError;
    console.error(
      "[drive-api]",
      error instanceof Error ? error.message : "Kesalahan Google Drive tidak dikenal."
    );
    return json(
      {
        error: {
          code: folderAccessError
            ? "DRIVE_FOLDER_NOT_ALLOWED"
            : configurationError
              ? "DRIVE_NOT_CONFIGURED"
              : "DRIVE_UNAVAILABLE",
          message: folderAccessError
            ? "Folder Drive tidak tersedia."
            : configurationError
              ? "Koneksi Google Drive belum dikonfigurasi."
              : "Google Drive sedang tidak dapat dihubungi. Silakan coba lagi."
        }
      },
      {
        status: folderAccessError ? 404 : configurationError ? 503 : 502,
        headers: { "cache-control": "no-store" }
      }
    );
  }
};
