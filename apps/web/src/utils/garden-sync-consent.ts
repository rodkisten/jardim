const key = "jardim-garden-sync-v1";
export const gardenSyncEvent = "jardim-garden-sync-consent";

export function gardenSyncEnabled() {
  try {
    return localStorage.getItem(key) === "yes";
  } catch {
    return false;
  }
}

export function setGardenSyncEnabled(enabled: boolean) {
  if (enabled) localStorage.setItem(key, "yes");
  else localStorage.removeItem(key);
  window.dispatchEvent(new Event(gardenSyncEvent));
}
