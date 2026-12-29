import { Link } from "react-router";
import { EmptyState, Icon, Panel, type PanelStatus } from "@/components/ui";
import { t } from "@/i18n";
import { coachTitle } from "@/utils/coachTitle";
import { formatDayShort, toIsoDate } from "@/utils/dateUtils";
import type { UpcomingBirthday } from "./dashboardData";

interface BirthdaysPanelProps {
	birthdays: UpcomingBirthday[];
	status: PanelStatus;
	onRetry: () => void;
}

function when(b: UpcomingBirthday): string {
	if (b.inDays === 0) return t("admin.dashboard.birthdays.today");
	if (b.inDays === 1) return t("admin.dashboard.birthdays.tomorrow");
	return formatDayShort(toIsoDate(b.date));
}

/** Athletes and coaches with a birthday in the coming week. */
export function BirthdaysPanel({ birthdays, status, onRetry }: Readonly<BirthdaysPanelProps>) {
	return (
		<Panel
			title={t("admin.dashboard.birthdays.title")}
			action={{ label: t("admin.dashboard.birthdays.action"), to: "/admin/aniversarios" }}
			status={status}
			onRetry={onRetry}
		>
			{birthdays.length === 0 ? (
				<EmptyState variant="section" message={t("admin.dashboard.birthdays.empty")} />
			) : (
				<ul className="-mx-2 divide-y divide-border">
					{birthdays.map((b) => (
						<li key={`${b.isCoach ? "c" : "a"}-${b.id}`}>
							<Link
								to={b.to}
								className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-bg-light"
							>
								<Icon
									name="cake"
									className={`${b.inDays === 0 ? "text-primary" : "text-text-light"}`}
								/>
								<span className="min-w-0 flex-1">
									<span className="block truncate text-sm font-medium text-on-surface">
										{b.name}
									</span>
									<span className="block text-xs text-text-light">
										{b.isCoach
											? t("admin.dashboard.birthdays.coachTurns", {
													title: coachTitle(b.gender),
													age: String(b.turns),
												})
											: t("admin.dashboard.birthdays.turns", { age: String(b.turns) })}
									</span>
								</span>
								<span
									className={`shrink-0 text-xs font-medium ${b.inDays === 0 ? "text-primary" : "text-text-light"}`}
								>
									{when(b)}
								</span>
							</Link>
						</li>
					))}
				</ul>
			)}
		</Panel>
	);
}
