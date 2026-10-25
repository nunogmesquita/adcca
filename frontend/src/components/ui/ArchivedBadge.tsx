import { t } from "@/i18n";
import { Badge } from "./Badge";

/** Marks an archived record wherever it still shows up (lists, rosters, history). */
export function ArchivedBadge({ className = "" }: Readonly<{ className?: string }>) {
	return (
		<Badge variant="gray" className={className}>
			{t("common.archived")}
		</Badge>
	);
}
