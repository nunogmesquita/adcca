import type { PortalAthlete, PortalChildSummary, PortalMe } from "@/api/parentPortal";

/** Whether the signed-in parent is [child]'s main guardian: the one billed, who enrols and orders. */
export const isMainGuardian = (child: Pick<PortalChildSummary | PortalAthlete, "role">) =>
	child.role !== "CO";

/** Whether the parent can buy anything at all: a co-guardian of every child cannot. */
export const buysForFamily = (me: PortalMe) =>
	me.children.length === 0 || me.children.some(isMainGuardian);
