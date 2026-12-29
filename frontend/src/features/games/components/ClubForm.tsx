import { useState } from "react";
import type { OpponentClubInput } from "@/api/opponentClubs";
import { Field } from "@/components/form/Field";
import { FileField } from "@/components/form/FileField";
import { Button } from "@/components/ui/Button";
import { isMapsUrl } from "@/features/coach/calendar/gameForm";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";

interface ClubFormProps {
	readonly initial: OpponentClubInput;
	readonly submitLabel: string;
	/** The crest picked, if the form offers one; sent once the club exists. */
	readonly onSubmit: (input: OpponentClubInput, crest: File | null) => Promise<void>;
	readonly onCancel: () => void;
	/** Offers the crest too: for a new club, which has nowhere to upload it to yet. */
	readonly withCrest?: boolean;
}

/** A club's name, usual pavilion and Maps link; used inline in the picker and in the clubs list. */
export function ClubForm({
	initial,
	submitLabel,
	onSubmit,
	onCancel,
	withCrest = false,
}: ClubFormProps) {
	const [name, setName] = useState(initial.name);
	const [pavilion, setPavilion] = useState(initial.pavilionName ?? "");
	const [maps, setMaps] = useState(initial.pavilionMapsUrl ?? "");
	const [crest, setCrest] = useState<File | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const badLink = !isMapsUrl(maps);

	const submit = async () => {
		if (name.trim() === "" || badLink) return;
		setSaving(true);
		setError(null);
		try {
			await onSubmit(
				{
					name: name.trim(),
					pavilionName: pavilion.trim() || null,
					pavilionMapsUrl: maps.trim() || null,
				},
				crest,
			);
		} catch (err) {
			setError(errorMessage(err, t("coach.calendar.errorSave")));
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="space-y-3 rounded-lg border border-border p-3">
			{error && (
				<p role="alert" className="text-sm text-status-danger-text">
					{error}
				</p>
			)}
			{withCrest && (
				<FileField
					label={t("games.club.crest")}
					kind="image"
					file={crest}
					onPick={setCrest}
					onRemove={() => setCrest(null)}
					disabled={saving}
					previewAlt={t("games.club.crest")}
				/>
			)}
			<Field
				label={t("games.club.name")}
				value={name}
				onChange={setName}
				maxLength={120}
				required
			/>
			<Field
				label={t("games.club.pavilion")}
				value={pavilion}
				onChange={setPavilion}
				maxLength={160}
				placeholder={t("games.club.optional")}
			/>
			<Field
				label={t("games.club.mapsUrl")}
				value={maps}
				onChange={setMaps}
				maxLength={500}
				placeholder={t("games.club.optional")}
				validate={isMapsUrl}
				errorMessage={t("games.mapsUrlInvalid")}
			/>
			<div className="flex justify-end gap-2">
				<Button type="button" variant="outline" onClick={onCancel}>
					{t("common.cancel")}
				</Button>
				<Button
					type="button"
					loading={saving}
					loadingText={t("common.saving")}
					disabled={saving || name.trim() === "" || badLink}
					onClick={() => void submit()}
				>
					{submitLabel}
				</Button>
			</div>
		</div>
	);
}
