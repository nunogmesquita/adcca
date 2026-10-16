import { NavLink } from "react-router";
import { t } from "@/i18n";

interface TrainingTabsProps {
	readonly eventId: string;
}

const LINK =
	"flex min-h-11 items-center border-b-2 px-4 text-sm font-medium transition hover:text-primary";

/** The two things a coach does for one training: plan it before and record who came after. */
export function TrainingTabs({ eventId }: TrainingTabsProps) {
	const tabs = [
		{ to: `../treinos/${eventId}`, label: t("coach.plan.tab") },
		{ to: `../presencas/${eventId}`, label: t("coach.plan.tabAttendance") },
	];
	return (
		<nav aria-label={t("coach.plan.title")} className="flex border-b border-border">
			{tabs.map((tab) => (
				<NavLink
					key={tab.to}
					to={tab.to}
					className={({ isActive }) =>
						`${LINK} ${isActive ? "border-primary text-primary" : "border-transparent text-text-light"}`
					}
				>
					{tab.label}
				</NavLink>
			))}
		</nav>
	);
}
