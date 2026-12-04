import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { Badge } from "./Badge";

/** Marks an archived record wherever it still shows up (lists, rosters, history). */
export function ArchivedBadge({
	className = "",
	gender,
}: Readonly<{
	className?: string /** Set for an athlete, to word the badge. */;
	gender?: string;
}>) {
	return (
		<Badge variant="gray" className={className}>
			{gender ? t(`gendered.${genderKey(gender)}.archived`) : t("common.archived")}
		</Badge>
	);
}
