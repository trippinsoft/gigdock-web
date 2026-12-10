import type { RoleOption } from "@/lib/work-role-filter";

export default function WorkRoleOptions({ roles }: { roles: RoleOption[] }) {
  return <>
    <option value="">All work roles</option>
    <option value="unclassified">Unclassified</option>
    {roles.map(role => <option value={role.role_key} key={role.role_key}>{role.label}</option>)}
  </>;
}
