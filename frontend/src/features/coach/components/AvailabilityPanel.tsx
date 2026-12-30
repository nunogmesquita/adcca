import { useEffect, useState } from "react";
import { type AthleteAvailability, fetchAvailability, saveInjured } from "@/api/coachPhysical";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { DetailSection } from "@/components/ui/DetailSection";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { type InjuredDraft, injuredChanged, injuredDraft, injuredInput } from "../physical/injured";
import { InjuredFields } from "./InjuredFields";

/**
 * On the athlete record: whether they are injured and how many trainings they attended. The coaches
 * of their squad change it; the admin and other coaches read what they may see.
 */
export function AvailabilityPanel({ athleteId }: Readonly<{ athleteId: string }>) {
	const coach = usePanelBase() === "/treinador";
	const [availability, setAvailability] = useState<AthleteAvailability | null>(null);
	const [draft, setDraft] = useState<InjuredDraft>(injuredDraft(null));
	const [saved, setSaved] = useState(false);
	const saving = useAction(t("coach.physical.injured.errorSave"));

	const show = (loaded: AthleteAvailability) => {
		setAvailability(loaded);
		setDraft(injuredDraft(loaded.injury));
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: show only sets state
	useEffect(() => {
		let current = true;
		fetchAvailability(athleteId)
			.then((loaded) => current && show(loaded))
			// A coach who may not see the athlete's history sees no section.
			.catch(() => current && setAvailability(null));
		return () => {
			current = false;
		};
	}, [athleteId]);

	if (!availability) return null;

	const canEdit = coach && availability.canEdit && availability.allSeasons;
	const save = () =>
		saving.run(async () => {
			show(await saveInjured(athleteId, injuredInput(draft)));
			setSaved(true);
		});

	return (
		<DetailSection title={t("coach.athleteModal.availabilityTitle")}>
			<InjuredFields
				value={draft}
				onChange={(value) => {
					setDraft(value);
					setSaved(false);
				}}
				injury={availability.injury}
				editing={canEdit}
				attendance={availability.attendance}
				showInjury={availability.allSeasons}
			/>
			{saving.error && <Alert className="mt-3">{saving.error}</Alert>}
			{canEdit && (
				<div className="mt-4 flex items-center gap-3">
					{injuredChanged(draft, availability.injury) && (
						<Button onClick={save} loading={saving.busy} loadingText={t("common.saving")}>
							{t("common.save")}
						</Button>
					)}
					<p role="status" className="text-sm text-text-light">
						{saved ? t("coach.physical.injured.saved") : ""}
					</p>
				</div>
			)}
		</DetailSection>
	);
}
