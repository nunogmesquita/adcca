import type { LoadFlag } from "@/api/coachPhysical";
import { Badge } from "@/components/ui/Badge";
import { t } from "@/i18n";
import { FLAG_VARIANT } from "../physical/physical";

/** How last week's load compares with the usual: normal, high, low, or not enough to say. */
export function LoadFlagBadge({ flag }: Readonly<{ flag: LoadFlag }>) {
	return <Badge variant={FLAG_VARIANT[flag]}>{t(`coach.physical.squad.load.${flag}`)}</Badge>;
}
