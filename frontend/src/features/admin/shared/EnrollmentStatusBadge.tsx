import { StatusBadge } from "@/components/ui/StatusBadge";

/** Status pill shared by the Colónias and Férias Desportivas enrollment tables and the parent portal. */
export function EnrollmentStatusBadge({ status }: Readonly<{ status: string }>) {
	return <StatusBadge kind="camp" status={status} />;
}
