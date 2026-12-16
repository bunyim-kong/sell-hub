import type { Account } from "./sell-room";

export function workspaceHref(role: Account["role"], path: string) {
  return role === "admin" ? "/admin" + path : path;
}
