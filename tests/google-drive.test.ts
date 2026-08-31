import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  fetchGoogleDriveFolder,
  GoogleDriveConfigurationError,
  GoogleDriveFolderAccessError,
  readGoogleDriveConfig
} from "../src/lib/server/google-drive";

const folderMimeType = "application/vnd.google-apps.folder";

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" }
  });
}

describe("Google Drive server integration", () => {
  it("menolak konfigurasi yang tidak lengkap sebelum menghubungi Google", () => {
    expect(() => readGoogleDriveConfig({}))
      .toThrow(GoogleDriveConfigurationError);
    expect(() => readGoogleDriveConfig({
      GOOGLE_DRIVE_FOLDER_ID: "folder-root",
      GOOGLE_SERVICE_ACCOUNT_JSON: "bukan-json"
    })).toThrow(/bukan JSON/);
  });

  it("memuat satu folder per permintaan dan menjaga batas root", async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2_048 });
    const privateKeyPem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const environment = {
      GOOGLE_DRIVE_FOLDER_ID: "folder-root",
      GOOGLE_DRIVE_ROOT_NAME: "Pustaka Saya",
      GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({
        client_email: "drive-reader@example.iam.gserviceaccount.com",
        private_key: privateKeyPem
      })
    };
    const driveRequests: URL[] = [];

    const fetcher: typeof fetch = async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input.toString());
      if (url.href === "https://oauth2.googleapis.com/token") {
        expect(init?.method).toBe("POST");
        const body = init?.body as URLSearchParams;
        expect(body.get("grant_type")).toContain("jwt-bearer");
        expect(body.get("assertion")?.split(".")).toHaveLength(3);
        return jsonResponse({ access_token: "test-token" });
      }

      driveRequests.push(url);
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-token");
      if (url.pathname.endsWith("/folder-root")) {
        return jsonResponse({
          id: "folder-root",
          name: "Nama dari Google",
          mimeType: folderMimeType,
          webViewLink: "https://drive.google.com/drive/folders/folder-root"
        });
      }
      if (url.pathname.endsWith("/folder-child")) {
        return jsonResponse({
          id: "folder-child",
          name: "Materi",
          mimeType: folderMimeType,
          parents: ["folder-root"],
          webViewLink: "https://drive.google.com/drive/folders/folder-child"
        });
      }
      if (url.pathname.endsWith("/folder-outside")) {
        return jsonResponse({
          id: "folder-outside",
          name: "Di luar root",
          mimeType: folderMimeType,
          parents: []
        });
      }

      const query = url.searchParams.get("q");
      if (query?.includes("'folder-root'")) {
        return jsonResponse({
          files: [
            {
              id: "folder-child",
              name: "Materi",
              mimeType: folderMimeType,
              webViewLink: "https://drive.google.com/drive/folders/folder-child",
              modifiedTime: "2026-08-04T00:00:00Z"
            },
            {
              id: "doc-child",
              name: "Silabus",
              mimeType: "application/vnd.google-apps.document",
              webViewLink: "https://docs.google.com/document/d/doc-child/edit"
            }
          ]
        });
      }
      if (query?.includes("'folder-child'")) {
        return jsonResponse({
          files: [{
            id: "pdf-child",
            name: "Modul.pdf",
            mimeType: "application/pdf",
            size: "1572864",
            webViewLink: "https://drive.google.com/file/d/pdf-child/view"
          }]
        });
      }
      return jsonResponse({ files: [] });
    };

    const rootPage = await fetchGoogleDriveFolder(environment, undefined, fetcher);
    expect(rootPage.rootName).toBe("Pustaka Saya");
    expect(rootPage.folderId).toBe("folder-root");
    expect(rootPage.items).toHaveLength(2);
    expect(rootPage.items.find((item) => item.id === "folder-child")).toMatchObject({
      parentId: "folder-root",
      kind: "folder"
    });
    expect(rootPage.items.some((item) => item.id === "pdf-child")).toBe(false);
    expect(driveRequests).toHaveLength(2);

    const childPage = await fetchGoogleDriveFolder(environment, "folder-child", fetcher);
    expect(childPage.folderId).toBe("folder-child");
    expect(childPage.items).toHaveLength(1);
    expect(childPage.items.find((item) => item.id === "pdf-child")).toMatchObject({
      parentId: "folder-child",
      kind: "file",
      size: 1572864
    });
    expect(JSON.stringify({ rootPage, childPage })).not.toContain("modifiedTime");
    expect(driveRequests).toHaveLength(5);

    await expect(fetchGoogleDriveFolder(environment, "folder-outside", fetcher))
      .rejects.toBeInstanceOf(GoogleDriveFolderAccessError);
  });
});
