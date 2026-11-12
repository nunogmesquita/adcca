import type React from "react";
import type { AssociationSettings } from "@/api/settings";
import { Field } from "@/components/form";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { Feedback } from "./Feedback";

interface LetterSignerSectionProps {
	form: AssociationSettings;
	onChange: (form: AssociationSettings) => void;
	onSave: (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	loading: boolean;
	message: { ok: boolean; text: string } | null;
}

/** The default name and role printed under the signature space of a new ofício. */
export function LetterSignerSection({
	form,
	onChange,
	onSave,
	loading,
	message,
}: Readonly<LetterSignerSectionProps>) {
	return (
		<section className="flex h-full flex-col rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-1 text-sm font-semibold text-on-surface-variant">
				{t("admin.settings.letterSigner.title")}
			</h2>
			<p className="mb-4 text-xs text-text-light">{t("admin.settings.letterSigner.description")}</p>
			<form onSubmit={onSave} className="flex flex-1 flex-col">
				<div className="grid gap-4 sm:grid-cols-2">
					<Field
						label={t("admin.settings.letterSigner.name")}
						value={form.letterSignerName}
						maxLength={200}
						onChange={(letterSignerName) => onChange({ ...form, letterSignerName })}
					/>
					<Field
						label={t("admin.settings.letterSigner.role")}
						value={form.letterSignerRole}
						maxLength={200}
						onChange={(letterSignerRole) => onChange({ ...form, letterSignerRole })}
					/>
				</div>
				<div className="mt-auto space-y-3 pt-4">
					{message && <Feedback ok={message.ok} text={message.text} />}
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</div>
			</form>
		</section>
	);
}
