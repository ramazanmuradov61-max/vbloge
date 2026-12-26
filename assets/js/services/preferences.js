import { actorKey } from "../store.js";

export const preferencesKey = () => actorKey()==="buyer" ? "vbloge.settings" : `vbloge.settings.${actorKey()}`;
export function preferences() {
  try {
    return JSON.parse(localStorage.getItem(preferencesKey())) || {};
  } catch {
    return {};
  }
}
