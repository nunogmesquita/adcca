import { ACTION_GROUPINGS, type ReferencialAction } from "@/api/coachReferencial";
import { Panel } from "@/components/ui";
import { t } from "@/i18n";

interface ActionGroupsProps {
	readonly actions: readonly ReferencialAction[];
}

/** The actions of the game, one list per family. */
export function ActionGroups({ actions }: ActionGroupsProps) {
	return (
		<Panel title={t("coach.referencial.actions")}>
			<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
				{ACTION_GROUPINGS.map((grouping) => (
					<section key={grouping}>
						<h3 className="text-sm font-semibold text-on-surface">
							{t(`coach.referencial.grouping.${grouping}`)}
						</h3>
						<ul className="mt-1 space-y-0.5 text-sm text-on-surface-variant">
							{actions
								.filter((action) => action.grouping === grouping)
								.map((action) => (
									<li key={action.code}>{action.name}</li>
								))}
						</ul>
					</section>
				))}
			</div>
		</Panel>
	);
}
