import { CheckboxField } from "@/components/form";
import { t } from "@/i18n";

/** Whether the coach-child discount applies. Only a coach's email or family link decides it. */
export function CoachChildDiscount({ applies }: Readonly<{ applies: boolean }>) {
	return (
		<CheckboxField
			label={t("admin.parents.form.coachChildDiscount")}
			checked={applies}
			editing={false}
			onChange={() => {}}
			info={{
				title: t("admin.parents.form.coachChildDiscount"),
				text: t("admin.parents.form.coachChildRule"),
			}}
		/>
	);
}
