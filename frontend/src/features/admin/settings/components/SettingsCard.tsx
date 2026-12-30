import type { ReactNode, SyntheticEvent } from "react";
import type { AssociationSettings } from "@/api/settings";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";

/** What the settings page hands each section: every setting, and how the section's own save goes. */
export interface SettingsSectionProps {
	readonly form: AssociationSettings;
	readonly onChange: (form: AssociationSettings) => void;
	readonly onSave: (e: SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	readonly loading: boolean;
	readonly message: { ok: boolean; text: string } | null;
}

interface SettingsCardProps extends Pick<SettingsSectionProps, "onSave" | "loading" | "message"> {
	readonly title: string;
	readonly children: ReactNode;
}

/** Settings that are saved together: their fields, how the last save went, and the button. */
export function SettingsCard({ title, onSave, loading, message, children }: SettingsCardProps) {
	return (
		<section className="flex h-full flex-col rounded-xl border border-border bg-surface p-6 shadow-sm">
			<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">{title}</h2>
			<form onSubmit={onSave} className="flex flex-1 flex-col">
				{children}
				{/* At the foot of the card, so the buttons of two cards side by side line up. */}
				<div className="mt-auto space-y-3 pt-4">
					{message && <Alert tone={message.ok ? "success" : "danger"}>{message.text}</Alert>}
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</div>
			</form>
		</section>
	);
}
