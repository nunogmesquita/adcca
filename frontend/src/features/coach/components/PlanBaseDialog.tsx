import { useState } from "react";
import type { TemplateSummary } from "@/api/coachPlans";
import { Alert, SegmentedControl } from "@/components/ui";
import { Dialog } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { TemplateList } from "./TemplateList";
import { TrainingSourceList, type TrainingSourceListProps } from "./TrainingSourceList";

type Tab = "trainings" | "templates";

interface PlanBaseDialogProps extends TrainingSourceListProps {
	readonly loadTemplates: () => Promise<TemplateSummary[]>;
	/** Whether the signed-in coach created this template, which is who may delete it. */
	readonly canDeleteTemplate: (template: TemplateSummary) => boolean;
	readonly onUseTemplate: (template: TemplateSummary) => Promise<void>;
	readonly onDeleteTemplate: (template: TemplateSummary) => Promise<void>;
	readonly onClose: () => void;
}

/** What a training's plan can start from: another planned training, or one of the club's templates. */
export function PlanBaseDialog({
	loadTemplates,
	canDeleteTemplate,
	onUseTemplate,
	onDeleteTemplate,
	onClose,
	...trainings
}: PlanBaseDialogProps) {
	const [tab, setTab] = useState<Tab>("trainings");
	return (
		<Dialog open onClose={onClose} maxWidth="max-w-2xl" title={t("coach.plan.base.title")}>
			<div className="space-y-4">
				<SegmentedControl<Tab>
					legend={t("coach.plan.base.from")}
					name="plan-base"
					value={tab}
					onChange={setTab}
					options={[
						{ value: "trainings", label: t("coach.plan.base.trainings") },
						{ value: "templates", label: t("coach.plan.base.templates") },
					]}
				/>
				<Alert tone="warning">{t("coach.plan.base.replaceWarn")}</Alert>
				{tab === "trainings" ? (
					<TrainingSourceList {...trainings} />
				) : (
					<TemplateList
						load={loadTemplates}
						canDelete={canDeleteTemplate}
						onUse={onUseTemplate}
						onDelete={onDeleteTemplate}
					/>
				)}
			</div>
		</Dialog>
	);
}
