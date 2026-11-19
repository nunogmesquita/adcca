import { Link } from "react-router";
import type { PortalChildSummary } from "@/api/parentPortal";
import { Avatar, Icon } from "@/components/ui";
import { t } from "@/i18n";
import { ageAt } from "@/utils/dateUtils";
import { initials } from "@/utils/initials";
import { childPath } from "../portalLinks";

/** One child as a row that opens the child's page: age and this season's activities. */
export function ChildCard({ child }: Readonly<{ child: PortalChildSummary }>) {
	const activities = child.activities.map((a) =>
		a.waitlisted ? t("parent.children.waitlisted", { name: a.name }) : a.name,
	);
	// A child who left the club is greyed out, with nothing more to say than their age.
	const detail = activities.length > 0 ? activities.join(", ") : t("parent.children.noActivity");
	const age = t("parent.children.age", { age: ageAt(child.birthDate) });
	return (
		<Link
			to={childPath(child.id)}
			className={`flex items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3.5 transition hover:border-primary/50 ${child.archived ? "opacity-60 grayscale" : ""}`}
		>
			<Avatar initial={initials(child.name)} photoUrl={child.photoUrl} alt="" size="sm" />
			<span className="min-w-0 flex-1">
				<span className="block font-semibold text-on-surface">{child.name}</span>
				<span className="block truncate text-sm text-text-light">
					{child.archived ? age : `${age}, ${detail}`}
				</span>
			</span>
			<Icon name="chevron_right" size={24} className="text-text-light" />
		</Link>
	);
}
