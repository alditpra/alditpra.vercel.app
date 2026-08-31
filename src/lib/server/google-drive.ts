import { createSign } from "node:crypto";
import type { DriveFolderPage, DriveItem } from "$lib/types/content";

const DRIVE_FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";
const DRIVE_READONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const MAX_DRIVE_ITEMS_PER_FOLDER = 2_000;
const MAX_FOLDER_DEPTH = 64;

type PrivateEnvironment = Record<string, string | undefined>;
type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

interface ServiceAccountJson {
  client_email?: unknown;
  private_key?: unknown;
}

interface GoogleDriveConfig {
  rootFolderId: string;
  rootName?: string;
  clientEmail: string;
  privateKey: string;
}

interface GoogleTokenResponse {
  access_token?: unknown;
}

interface GoogleDriveFile {
  id?: unknown;
  name?: unknown;
  mimeType?: unknown;
  parents?: unknown;
  size?: unknown;
  webViewLink?: unknown;
}

interface GoogleDriveFileList {
  nextPageToken?: unknown;
  files?: unknown;
}

export class GoogleDriveConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleDriveConfigurationError";
  }
}

export class GoogleDriveUpstreamError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleDriveUpstreamError";
  }
}

export class GoogleDriveFolderAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleDriveFolderAccessError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function requiredString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function parseServiceAccount(rawCredentials: string): ServiceAccountJson {
  let credentials: unknown;
  try {
    credentials = JSON.parse(rawCredentials);
  } catch {
    throw new GoogleDriveConfigurationError("GOOGLE_SERVICE_ACCOUNT_JSON bukan JSON yang valid.");
  }

  if (!isRecord(credentials)) {
    throw new GoogleDriveConfigurationError("GOOGLE_SERVICE_ACCOUNT_JSON harus berupa objek JSON.");
  }
  return credentials;
}

export function readGoogleDriveConfig(environment: PrivateEnvironment): GoogleDriveConfig {
  const rootFolderId = requiredString(environment.GOOGLE_DRIVE_FOLDER_ID);
  const rawCredentials = requiredString(environment.GOOGLE_SERVICE_ACCOUNT_JSON);

  if (!rootFolderId || !rawCredentials) {
    throw new GoogleDriveConfigurationError(
      "GOOGLE_DRIVE_FOLDER_ID dan GOOGLE_SERVICE_ACCOUNT_JSON wajib dikonfigurasi."
    );
  }
  if (!/^[A-Za-z0-9_-]+$/.test(rootFolderId)) {
    throw new GoogleDriveConfigurationError("GOOGLE_DRIVE_FOLDER_ID memiliki format yang tidak valid.");
  }

  const credentials = parseServiceAccount(rawCredentials);
  const clientEmail = requiredString(credentials.client_email);
  const privateKey = requiredString(credentials.private_key)?.replace(/\\n/g, "\n") ?? null;
  if (!clientEmail || !privateKey?.includes("BEGIN PRIVATE KEY")) {
    throw new GoogleDriveConfigurationError(
      "Service account harus memiliki client_email dan private_key yang valid."
    );
  }

  return {
    rootFolderId,
    rootName: requiredString(environment.GOOGLE_DRIVE_ROOT_NAME) ?? undefined,
    clientEmail,
    privateKey
  };
}

function base64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function createServiceAccountAssertion(config: GoogleDriveConfig): string {
  const issuedAt = Math.floor(Date.now() / 1_000);
  const header = base64UrlJson({ alg: "RS256", typ: "JWT" });
  const claims = base64UrlJson({
    iss: config.clientEmail,
    scope: DRIVE_READONLY_SCOPE,
    aud: GOOGLE_TOKEN_URL,
    iat: issuedAt,
    exp: issuedAt + 3_600
  });
  const unsignedToken = `${header}.${claims}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsignedToken);
  signer.end();
  return `${unsignedToken}.${signer.sign(config.privateKey).toString("base64url")}`;
}

async function parseJsonResponse(response: Response, label: string): Promise<Record<string, unknown>> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new GoogleDriveUpstreamError(`${label} mengembalikan respons yang tidak valid.`);
  }
  if (!isRecord(payload)) {
    throw new GoogleDriveUpstreamError(`${label} mengembalikan struktur data yang tidak valid.`);
  }
  return payload;
}

async function fetchAccessToken(config: GoogleDriveConfig, fetcher: Fetcher): Promise<string> {
  const response = await fetcher(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: createServiceAccountAssertion(config)
    })
  });
  if (!response.ok) {
    throw new GoogleDriveUpstreamError(`Autentikasi Google gagal dengan status ${response.status}.`);
  }

  const payload = await parseJsonResponse(response, "Autentikasi Google") as GoogleTokenResponse;
  const accessToken = requiredString(payload.access_token);
  if (!accessToken) {
    throw new GoogleDriveUpstreamError("Autentikasi Google tidak mengembalikan access token.");
  }
  return accessToken;
}

async function fetchDriveJson(
  url: URL,
  accessToken: string,
  fetcher: Fetcher,
  label: string
): Promise<Record<string, unknown>> {
  const response = await fetcher(url, {
    headers: {
      accept: "application/json",
      authorization: `Bearer ${accessToken}`
    }
  });
  if (!response.ok) {
    throw new GoogleDriveUpstreamError(`${label} gagal dengan status ${response.status}.`);
  }
  return parseJsonResponse(response, label);
}

async function fetchRootFolder(
  rootFolderId: string,
  accessToken: string,
  fetcher: Fetcher
): Promise<GoogleDriveFile> {
  const url = new URL(`${GOOGLE_DRIVE_FILES_URL}/${encodeURIComponent(rootFolderId)}`);
  url.searchParams.set("fields", "id,name,mimeType,webViewLink");
  url.searchParams.set("supportsAllDrives", "true");
  return await fetchDriveJson(url, accessToken, fetcher, "Folder root Google Drive");
}

async function fetchFolderMetadata(
  folderId: string,
  accessToken: string,
  fetcher: Fetcher
): Promise<GoogleDriveFile> {
  const url = new URL(`${GOOGLE_DRIVE_FILES_URL}/${encodeURIComponent(folderId)}`);
  url.searchParams.set("fields", "id,name,mimeType,parents,webViewLink");
  url.searchParams.set("supportsAllDrives", "true");
  return await fetchDriveJson(url, accessToken, fetcher, "Folder Google Drive");
}

async function fetchFolderChildren(
  parentId: string,
  accessToken: string,
  fetcher: Fetcher
): Promise<GoogleDriveFile[]> {
  const files: GoogleDriveFile[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(GOOGLE_DRIVE_FILES_URL);
    url.searchParams.set("q", `'${parentId}' in parents and trashed = false`);
    url.searchParams.set("fields", "nextPageToken,files(id,name,mimeType,size,webViewLink)");
    url.searchParams.set("pageSize", "1000");
    url.searchParams.set("orderBy", "folder,name_natural");
    url.searchParams.set("supportsAllDrives", "true");
    url.searchParams.set("includeItemsFromAllDrives", "true");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const payload = await fetchDriveJson(url, accessToken, fetcher, "Daftar Google Drive") as GoogleDriveFileList;
    if (!Array.isArray(payload.files)) {
      throw new GoogleDriveUpstreamError("Daftar Google Drive tidak memiliki array files.");
    }
    files.push(...payload.files.filter(isRecord));
    pageToken = requiredString(payload.nextPageToken) ?? undefined;
  } while (pageToken);

  return files;
}

function stringParents(file: GoogleDriveFile): string[] {
  return Array.isArray(file.parents)
    ? file.parents.filter((parent): parent is string => typeof parent === "string" && Boolean(parent))
    : [];
}

async function assertFolderWithinRoot(
  folderId: string,
  rootFolderId: string,
  accessToken: string,
  fetcher: Fetcher
): Promise<void> {
  if (folderId === rootFolderId) return;

  let currentId = folderId;
  const seen = new Set<string>();
  for (let depth = 0; depth < MAX_FOLDER_DEPTH; depth += 1) {
    if (seen.has(currentId)) break;
    seen.add(currentId);

    const folder = await fetchFolderMetadata(currentId, accessToken, fetcher);
    if (requiredString(folder.mimeType) !== DRIVE_FOLDER_MIME_TYPE) {
      throw new GoogleDriveFolderAccessError("Item yang diminta bukan folder Google Drive.");
    }

    let parents = stringParents(folder);
    if (parents.length === 0) {
      const url = new URL(GOOGLE_DRIVE_FILES_URL);
      url.searchParams.set("q", `'${rootFolderId}' in parents and trashed = false`);
      url.searchParams.set("fields", "files(id)");
      url.searchParams.set("pageSize", "1000");
      url.searchParams.set("supportsAllDrives", "true");
      url.searchParams.set("includeItemsFromAllDrives", "true");
      const listPayload = await fetchDriveJson(url, accessToken, fetcher, "Verifikasi folder") as GoogleDriveFileList;
      if (Array.isArray(listPayload.files)) {
        const matchingChild = listPayload.files.find(
          (f) => isRecord(f) && requiredString(f.id) === currentId
        );
        if (matchingChild) {
          parents = [rootFolderId];
        }
      }
    }

    if (parents.includes(rootFolderId)) return;
    const parentId = parents[0];
    if (!parentId) break;
    currentId = parentId;
  }

  throw new GoogleDriveFolderAccessError(
    "Folder yang diminta tidak berada di dalam folder Drive yang diizinkan."
  );
}

function fallbackDriveUrl(id: string, kind: DriveItem["kind"]): string {
  return kind === "folder"
    ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`
    : `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;
}

function toDriveItem(file: GoogleDriveFile, parentId: string): DriveItem | null {
  const id = requiredString(file.id);
  const name = requiredString(file.name);
  const mimeType = requiredString(file.mimeType);
  if (!id || !name || !mimeType) return null;

  const kind: DriveItem["kind"] = mimeType === DRIVE_FOLDER_MIME_TYPE ? "folder" : "file";
  const webViewLink = requiredString(file.webViewLink);
  const item: DriveItem = {
    id,
    parentId,
    name,
    kind,
    url: webViewLink?.startsWith("https://") ? webViewLink : fallbackDriveUrl(id, kind)
  };

  if (kind === "file") {
    item.mimeType = mimeType;
    const size = typeof file.size === "string" ? Number(file.size) : file.size;
    if (typeof size === "number" && Number.isSafeInteger(size) && size >= 0) item.size = size;
  }
  return item;
}

export async function fetchGoogleDriveFolder(
  environment: PrivateEnvironment,
  folderId?: string,
  fetcher: Fetcher = globalThis.fetch
): Promise<DriveFolderPage> {
  const config = readGoogleDriveConfig(environment);
  const requestedFolderId = requiredString(folderId) ?? config.rootFolderId;
  if (!/^[A-Za-z0-9_-]+$/.test(requestedFolderId)) {
    throw new GoogleDriveFolderAccessError("ID folder Google Drive tidak valid.");
  }

  const accessToken = await fetchAccessToken(config, fetcher);
  const rootPromise = fetchRootFolder(config.rootFolderId, accessToken, fetcher);
  let root: GoogleDriveFile;
  let children: GoogleDriveFile[];

  if (requestedFolderId === config.rootFolderId) {
    [root, children] = await Promise.all([
      rootPromise,
      fetchFolderChildren(requestedFolderId, accessToken, fetcher)
    ]);
  } else {
    [root] = await Promise.all([
      rootPromise,
      assertFolderWithinRoot(
        requestedFolderId,
        config.rootFolderId,
        accessToken,
        fetcher
      )
    ]);
    children = await fetchFolderChildren(requestedFolderId, accessToken, fetcher);
  }

  if (requiredString(root.mimeType) !== DRIVE_FOLDER_MIME_TYPE) {
    throw new GoogleDriveConfigurationError("GOOGLE_DRIVE_FOLDER_ID harus menunjuk sebuah folder.");
  }

  const rootName = config.rootName ?? requiredString(root.name) ?? "Google Drive";
  const rootUrl = requiredString(root.webViewLink);
  const items: DriveItem[] = [];
  const seen = new Set<string>();

  for (const child of children) {
    const item = toDriveItem(child, requestedFolderId);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
    if (items.length > MAX_DRIVE_ITEMS_PER_FOLDER) {
      throw new GoogleDriveUpstreamError(
        `Folder Drive melebihi batas aman ${MAX_DRIVE_ITEMS_PER_FOLDER.toLocaleString("id-ID")} item.`
      );
    }
  }

  return {
    rootId: config.rootFolderId,
    rootName,
    rootUrl: rootUrl?.startsWith("https://")
      ? rootUrl
      : fallbackDriveUrl(config.rootFolderId, "folder"),
    folderId: requestedFolderId,
    items
  };
}
