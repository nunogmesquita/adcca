import { Badge } from "./Badge";
import { type StatusKind, statusLabel, statusTone, TONE_BADGE } from "./status";

interface StatusBadgeProps<K extends StatusKind> {
	kind: K;
	status: string;
	/** Replaces the standard label, e.g. "Válido até 12/03/2029"; the colour still follows the status. */
	label?: string;
	className?: string;
}

/** A status as a coloured pill, with the same colour and words in every portal. */
export function StatusBadge<K extends StatusKind>({
	kind,
	status,
	label,
	className,
}: Readonly<StatusBadgeProps<K>>) {
	return (
		<Badge variant={TONE_BADGE[statusTone(kind, status)]} className={className}>
			{label ?? statusLabel(kind, status)}
		</Badge>
	);
}
