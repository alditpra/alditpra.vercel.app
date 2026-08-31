import { describe, expect, it } from "vitest";
import type { DriveData } from "../src/lib/types/content";
import {
  driveBadgeLabel,
  driveItemMeta,
  driveTypeClass,
  driveTypeLabel,
  filterDriveItems,
  formatDriveSize,
  getDriveBreadcrumbs,
  isDriveData,
  isDriveFolderPage,
  mergeDriveFolderPage
} from "../src/lib/utils/drive";

const drive: DriveData = {
  rootId: "root",
  rootName: "Google Drive",
  rootUrl: "",
  items: [
    { id: "folder", parentId: "root", name: "Materi", kind: "folder", url: "" },
    { id: "pdf", parentId: "folder", name: "Modul.pdf", kind: "file", mimeType: "application/pdf", size: 1572864, url: "" },
    { id: "doc", parentId: "folder", name: "Catatan.docx", kind: "file", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: 1024, url: "" }
  ]
};

describe("Drive browser", () => {
  it("memvalidasi payload endpoint sebelum dipakai UI", () => {
    expect(isDriveData(drive)).toBe(true);
    expect(isDriveData({ ...drive, items: [{ id: "rusak" }] })).toBe(false);
    expect(isDriveData({ ...drive, rootUrl: null })).toBe(false);
  });

  it("menyusun breadcrumb folder dari root", () => {
    expect(getDriveBreadcrumbs(drive, "folder")).toEqual([
      { id: "root", name: "Google Drive" },
      { id: "folder", name: "Materi" }
    ]);
  });

  it("memfilter item per folder dan menempatkan folder lebih dahulu", () => {
    expect(filterDriveItems(drive.items, "root", "").map((item) => item.id)).toEqual(["folder"]);
    expect(filterDriveItems(drive.items, "folder", "modul").map((item) => item.id)).toEqual(["pdf"]);
  });

  it("memformat metadata tanpa tanggal pembaruan", () => {
    expect(formatDriveSize(1572864)).toBe("1,5 MB");
    expect(driveItemMeta(drive.items[0])).toBe("Folder");
    expect(driveItemMeta(drive.items[1])).toBe("PDF · 1,5 MB");
  });

  it("membedakan file native Google dari file Office", () => {
    const docs = {
      id: "docs",
      parentId: "root",
      name: "Silabus",
      kind: "file" as const,
      mimeType: "application/vnd.google-apps.document",
      url: "https://docs.google.com/document/d/docs/edit"
    };
    const sheets = {
      ...docs,
      id: "sheets",
      name: "Nilai",
      mimeType: "application/vnd.google-apps.spreadsheet"
    };
    const slides = {
      ...docs,
      id: "slides",
      name: "Presentasi",
      mimeType: "application/vnd.google-apps.presentation"
    };

    expect(driveTypeLabel(docs)).toBe("Google Docs");
    expect(driveBadgeLabel(docs)).toBe("DOCS");
    expect(driveTypeClass(docs)).toBe("doc");
    expect(driveTypeLabel(sheets)).toBe("Google Sheets");
    expect(driveTypeClass(sheets)).toBe("sheet");
    expect(driveTypeLabel(slides)).toBe("Google Slides");
    expect(driveTypeClass(slides)).toBe("slide");
    expect(driveItemMeta(docs)).toBe("Google Docs");
  });

  it("menggabungkan halaman folder yang dimuat secara bertahap", () => {
    const page = {
      rootId: "root",
      rootName: "Google Drive",
      rootUrl: "https://drive.google.com/drive/folders/root",
      folderId: "folder",
      items: [drive.items[1], drive.items[2]]
    };

    expect(isDriveFolderPage(page)).toBe(true);
    expect(isDriveFolderPage({
      ...page,
      items: [{ ...drive.items[1], parentId: "folder-lain" }]
    })).toBe(false);
    expect(mergeDriveFolderPage({ ...drive, items: [drive.items[0]] }, page).items)
      .toEqual([drive.items[0], drive.items[1], drive.items[2]]);
  });
});
