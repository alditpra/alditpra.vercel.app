export type EntityType = "context" | "prompt";
export type Palette = "lime" | "cyan" | "violet" | "coral";

export interface ContextItem {
  id: string;
  featured: boolean;
  type: "Persona" | "Workflow" | "Guardrail" | "Instruction";
  category: string;
  title: string;
  summary: string;
  tags: string[];
  lang: string;
  context: string;
}

export interface PromptItem {
  id: string;
  featured: boolean;
  category: string;
  title: string;
  summary: string;
  tags: string[];
  prompt: string;
}

export interface NavigationItem {
  id: string;
  target: string;
  desktopLabel: string;
  mobileLabel: string;
  icon: string;
  desktop: boolean;
  mobile: boolean;
  mobileOrder?: number;
  order: number;
}

export type DriveItemKind = "folder" | "file";

export interface DriveItem {
  id: string;
  parentId: string;
  name: string;
  kind: DriveItemKind;
  mimeType?: string;
  size?: number;
  url: string;
}

export interface DriveData {
  rootId: string;
  rootName: string;
  rootUrl: string;
  items: DriveItem[];
}

export interface DriveFolderPage extends DriveData {
  folderId: string;
}

export interface Contact {
  id: string;
  label: string;
  icon: string;
  url: string;
  external: boolean;
  enabled: boolean;
}

export interface Expertise {
  label: string;
  detail?: string;
  accessibleLabel: string;
  accessibleDetail?: string;
  lang?: string;
}

export interface Profile {
  name: string;
  role: string;
  description: string;
  socialImage: string;
  hero: { title: string; accent: string; lead: string };
  contacts: Contact[];
  expertise: Expertise[];
  footerDescription: string;
}

export interface ModelItem {
  id: string;
  name: string;
  provider: string;
  icon: string;
  accent: string;
  placement: "podium" | "field";
  rank: 1 | 2 | 3 | null;
  tags: string[];
  summary: string;
  sourceLabel: string;
  sourceUrl: string;
}

export interface ModelPodium {
  title: string;
  kicker: string;
  updated: string;
  intro: string;
  instruction: string;
  models: ModelItem[];
}

export interface CatalogData {
  contexts: ContextItem[];
  drive: DriveData;
  prompts: PromptItem[];
  navigation: NavigationItem[];
  profile: Profile;
  modelPodium: ModelPodium;
}

export interface EntityRoute {
  type: EntityType;
  id: string;
}
