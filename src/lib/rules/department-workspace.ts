import type { Department, RoleHolder, User } from '@/types/models';
import { assignmentFor, departmentKey, type DepartmentKey } from './leadership-assignments';
import { inTenant } from './tenant-isolation';

export const DEPARTMENT_ROLES: Record<DepartmentKey, User['role']> = {
  membership: 'membership_head', education: 'education_head', finance: 'finance_head',
  assets: 'asset_head', development: 'development_head', mezmur: 'mezmur_head',
  arts: 'arts_head', communication: 'communication_head', secretary: 'secretary',
};

/** An ephemeral operational actor, never a change to the student's saved account. */
export function departmentWorkspaceActor(
  user: User | undefined, holders: readonly RoleHolder[], departments: readonly Department[],
  tenant: { id: string; slug: string }, today: string, departmentId: string,
): User | undefined {
  if (!user || !user.active || user.role !== 'student' || !inTenant(user, tenant)) return undefined;
  const assignment = assignmentFor(holders, user.studentId, tenant.id, today, departmentId);
  const dept = departments.find(d => d.id === departmentId && d.tenant_id === tenant.id && d.active !== false);
  const key = departmentKey(dept);
  if (!assignment || !key) return undefined;
  return { ...user, role: DEPARTMENT_ROLES[key], departmentId };
}