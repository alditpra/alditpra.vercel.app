import contextsJson from "./contexts.json";
import driveJson from "./drive.json";
import modelPodiumJson from "./model-podium.json";
import navigationJson from "./navigation.json";
import profileJson from "./profile.json";
import promptsJson from "./prompts.json";
import type {
  CatalogData,
  ContextItem,
  DriveData,
  ModelPodium,
  NavigationItem,
  Profile,
  PromptItem
} from "$lib/types/content";

export const catalogData: CatalogData = {
  contexts: contextsJson as ContextItem[],
  drive: driveJson as DriveData,
  prompts: promptsJson as PromptItem[],
  navigation: navigationJson as NavigationItem[],
  profile: profileJson as Profile,
  modelPodium: modelPodiumJson as ModelPodium
};
