import { getContext, setContext } from "svelte";
import type { AppState } from "./app.svelte";

const APP_STATE = Symbol("orbit-app-state");

export function setAppState(state: AppState): AppState {
  setContext(APP_STATE, state);
  return state;
}

export function getAppState(): AppState {
  return getContext<AppState>(APP_STATE);
}
