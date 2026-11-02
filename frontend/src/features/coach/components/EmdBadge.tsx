import type { EmdStatus } from "@/api/coachPhysical";
import { Badge } from "@/components/ui/Badge";
import { emdLabel } from "../physical/rtp";

const VARIANTS = { EXPIRING: "amber", MISSING: "gray", EXPIRED: "red", NOT_FIT: "red" } as const;

/** A warning about the EMD; nothing shows while it is in order, or for sports without one. */
export function EmdBadge({ status }: Readonly<{ status: EmdStatus | null | undefined }>) {
	if (!status || status === "VALID") return null;
	return <Badge variant={VARIANTS[status]}>{emdLabel(status)}</Badge>;
}
