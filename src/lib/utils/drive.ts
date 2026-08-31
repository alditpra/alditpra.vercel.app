import type { DriveData, DriveFolderPage, DriveItem } from "$lib/types/content";

export interface DriveCrumb {
  id: string;
  name: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export function isDriveData(value: unknown): value is DriveData {
  if (!isRecord(value)
    || typeof value.rootId !== "string"
    || typeof value.rootName !== "string"
    || typeof value.rootUrl !== "string"
    || !Array.isArray(value.items)) return false;

  return value.items.every((item) => {
    if (!isRecord(item)) return false;
    const validBase = typeof item.id === "string"
      && typeof item.parentId === "string"
      && typeof item.name === "string"
      && typeof item.url === "string"
      && (item.kind === "folder" || item.kind === "file");
    if (!validBase) return false;
    if (item.mimeType !== undefined && typeof item.mimeType !== "string") return false;
    return item.size === undefined
      || (typeof item.size === "number" && Number.isSafeInteger(item.size) && item.size >= 0);
  });
}

export function isDriveFolderPage(value: unknown): value is DriveFolderPage {
  return isDriveData(value)
    && "folderId" in value
    && typeof value.folderId === "string"
    && Boolean(value.folderId)
    && value.items.every((item) => item.parentId === value.folderId);
}

export function mergeDriveFolderPage(
  current: DriveData,
  page: DriveFolderPage
): DriveData {
  return {
    rootId: page.rootId,
    rootName: page.rootName,
    rootUrl: page.rootUrl,
    items: [
      ...current.items.filter((item) => item.parentId !== page.folderId),
      ...page.items
    ]
  };
}

const GOOGLE_MIME_LABELS: Record<string, string> = {
  "application/vnd.google-apps.document": "Google Docs",
  "application/vnd.google-apps.spreadsheet": "Google Sheets",
  "application/vnd.google-apps.presentation": "Google Slides",
  "application/vnd.google-apps.drawing": "Google Drawing",
  "application/vnd.google-apps.form": "Google Form",
  "application/vnd.google-apps.script": "Apps Script",
  "application/vnd.google-apps.site": "Google Sites",
  "application/vnd.google-apps.shortcut": "Pintasan Drive",
  "application/vnd.google-apps.vid": "Google Vids",
  "application/vnd.google-gemini.conversation": "Percakapan Gemini",
  "application/vnd.google-gemini.gem": "Gemini Gem"
};

const GOOGLE_MIME_BADGES: Record<string, string> = {
  "application/vnd.google-apps.document": "DOCS",
  "application/vnd.google-apps.spreadsheet": "SHEET",
  "application/vnd.google-apps.presentation": "SLIDE",
  "application/vnd.google-apps.drawing": "DRAW",
  "application/vnd.google-apps.form": "FORM",
  "application/vnd.google-apps.script": "SCRIPT",
  "application/vnd.google-apps.site": "SITES",
  "application/vnd.google-apps.shortcut": "LINK",
  "application/vnd.google-apps.vid": "VIDS",
  "application/vnd.google-gemini.conversation": "GEMINI",
  "application/vnd.google-gemini.gem": "GEM"
};

const MIME_LABELS: Array<[string, string]> = [
  ["application/pdf", "PDF"],
  ["presentation", "PPTX"],
  ["spreadsheet", "XLSX"],
  ["wordprocessing", "DOCX"],
  ["image/", "Gambar"],
  ["video/", "Video"],
  ["audio/", "Audio"],
  ["zip", "Arsip"]
];

export function driveTypeLabel(item: DriveItem): string {
  if (item.kind === "folder") return "Folder";
  const mimeType = item.mimeType?.toLocaleLowerCase("id-ID") ?? "";
  const googleLabel = GOOGLE_MIME_LABELS[mimeType];
  if (googleLabel) return googleLabel;
  const known = MIME_LABELS.find(([fragment]) => mimeType.includes(fragment));
  if (known) return known[1];
  const extension = item.name.split(".").pop();
  return extension && extension !== item.name
    ? extension.toLocaleUpperCase("id-ID").slice(0, 6)
    : "File";
}

export function driveBadgeLabel(item: DriveItem): string {
  const mimeType = item.mimeType?.toLocaleLowerCase("id-ID") ?? "";
  return GOOGLE_MIME_BADGES[mimeType] ?? driveTypeLabel(item);
}

export function driveTypeClass(item: DriveItem): string {
  const mimeType = item.mimeType?.toLocaleLowerCase("id-ID") ?? "";
  if (mimeType === "application/vnd.google-apps.document") return "doc";
  if (mimeType === "application/vnd.google-apps.spreadsheet") return "sheet";
  if (mimeType === "application/vnd.google-apps.presentation") return "slide";
  if (mimeType === "application/vnd.google-apps.drawing") return "image";
  const label = driveTypeLabel(item).toLocaleLowerCase("id-ID");
  if (label === "pdf") return "pdf";
  if (["doc", "docx"].includes(label)) return "doc";
  if (["xls", "xlsx", "csv"].includes(label)) return "sheet";
  if (["ppt", "pptx"].includes(label)) return "slide";
  if (label === "gambar") return "image";
  return "file";
}

export function formatDriveSize(bytes?: number): string {
  if (!Number.isFinite(bytes) || (bytes ?? 0) < 0) return "Ukuran tidak tersedia";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes as number) / Math.log(1024)), units.length - 1);
  const value = (bytes as number) / (1024 ** index);
  const decimals = index === 0 || value >= 10 ? 0 : 1;
  return `${value.toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })} ${units[index]}`;
}

export function driveItemMeta(item: DriveItem): string {
  if (item.kind === "folder") return "Folder";
  const type = driveTypeLabel(item);
  return item.size === undefined ? type : `${type} · ${formatDriveSize(item.size)}`;
}

export function filterDriveItems(
  items: DriveItem[],
  folderId: string,
  query: string
): DriveItem[] {
  const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
  return items
    .filter((item) => item.parentId === folderId)
    .filter((item) => !normalizedQuery || item.name.toLocaleLowerCase("id-ID").includes(normalizedQuery))
    .sort((left, right) => {
      if (left.kind !== right.kind) return left.kind === "folder" ? -1 : 1;
      return left.name.localeCompare(right.name, "id-ID", { sensitivity: "base" });
    });
}

export function getDriveBreadcrumbs(data: DriveData, folderId: string): DriveCrumb[] {
  const path: DriveCrumb[] = [{ id: data.rootId, name: data.rootName }];
  if (folderId === data.rootId) return path;

  const parents: DriveItem[] = [];
  const seen = new Set<string>();
  let current = data.items.find((item) => item.id === folderId && item.kind === "folder");
  while (current && current.id !== data.rootId && !seen.has(current.id)) {
    seen.add(current.id);
    parents.unshift(current);
    if (current.parentId === data.rootId) break;
    current = data.items.find((item) => item.id === current?.parentId && item.kind === "folder");
  }

  return [...path, ...parents.map((item) => ({ id: item.id, name: item.name }))];
}
