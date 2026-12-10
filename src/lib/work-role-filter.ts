export type RoleOption = { role_key: string; label: string };

export function selectedWorkRole(value: string | undefined, roles: RoleOption[]) {
  return value === "unclassified" || roles.some(role => role.role_key === value) ? value : undefined;
}

export function matchesWorkRole(role: string | null | undefined, filter: string | undefined) {
  return !filter || (filter === "unclassified" ? role === null : role === filter);
}
