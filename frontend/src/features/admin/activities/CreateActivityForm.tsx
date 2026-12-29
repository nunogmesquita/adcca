import type React from "react";
import { useEffect } from "react";
import { createActivity } from "@/api/activities";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { type ActivityFormValues, activityFormError, toActivityRequest } from "./activityForm";
import { ActivityFormFields } from "./components/ActivityFormFields";
import { newScheduleEntry } from "./scheduleEntries";
import { useActivityForm } from "./useActivityForm";
import { useOverlapQuestion } from "./useOverlapQuestion";

interface CreateActivityFormProps {
	season: string;
	/** Starting values, e.g. the activity being duplicated. */
	prefill?: Partial<ActivityFormValues>;
	onSave: () => void;
	onCancel: () => void;
}

export function CreateActivityForm({
	season,
	prefill,
	onSave,
	onCancel,
}: Readonly<CreateActivityFormProps>) {
	const creation = useAction(t("common.errorGeneric", { action: t("common.errorActions.create") }));
	const { keepsOverlaps, overlapQuestion } = useOverlapQuestion();
	const form = useActivityForm({
		program: "Regular",
		schedule: [newScheduleEntry({ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" })],
		...prefill,
	});
	const { values, loadLists } = form;

	useEffect(() => {
		loadLists();
	}, [loadLists]);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		const problem = activityFormError(values);
		creation.setError(problem);
		if (problem || !(await keepsOverlaps(values.schedule))) return;
		await creation.run(async () => {
			await createActivity({ season, sport: values.sport, ...toActivityRequest(values) });
			onSave();
		});
	}

	return (
		<>
			<AdminEntityForm
				title={t("admin.activities.createTitle")}
				subtitle={t("admin.activities.season", { season })}
				backLabel={t("admin.activities.backToActivities")}
				onBack={onCancel}
				onSubmit={handleSubmit}
				submitLabel={t("admin.activities.submitLabel")}
				loading={creation.busy}
				error={creation.error}
			>
				<ActivityFormFields form={form} isEdit={false} />
			</AdminEntityForm>
			{overlapQuestion}
		</>
	);
}
