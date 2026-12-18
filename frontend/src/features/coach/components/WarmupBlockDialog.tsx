import { type FormEvent, useCallback, useState } from "react";
import { fetchExercise, fetchExercises } from "@/api/coachLibrary";
import type { WarmupBlock, WarmupTrack } from "@/api/coachWarmup";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { FUTSAL } from "@/utils/sportRules";
import { exerciseVolume } from "../library/exerciseForm";
import { LibraryPicker } from "./LibraryPicker";

interface WarmupBlockDialogProps {
	/** Null for a new block. */
	readonly block: WarmupBlock | null;
	readonly track: WarmupTrack;
	readonly onSave: (track: WarmupTrack, block: WarmupBlock) => void;
	readonly onMove?: (direction: -1 | 1) => void;
	readonly onDelete?: () => void;
	readonly onClose: () => void;
}

/** One block of a warm-up: typed in, or copied from a library exercise. */
export function WarmupBlockDialog({
	block,
	track: initialTrack,
	onSave,
	onMove,
	onDelete,
	onClose,
}: WarmupBlockDialogProps) {
	const [track, setTrack] = useState(initialTrack);
	const [title, setTitle] = useState(block?.title ?? "");
	const [text, setText] = useState(block?.text ?? "");
	const [minutes, setMinutes] = useState(String(block?.minutes ?? 5));
	const [joined, setJoined] = useState(block?.joined ?? false);
	const [sourceExerciseId, setSource] = useState(block?.sourceExerciseId ?? null);
	const [picking, setPicking] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// The warm-up is futsal's, so its blocks come from the futsal library.
	const search = useCallback(
		(filters: Parameters<typeof fetchExercises>[0]) =>
			fetchExercises({ ...filters, sport: FUTSAL }),
		[],
	);

	const pick = async (id: string) => {
		setPicking(false);
		try {
			const exercise = await fetchExercise(id);
			setTitle(exercise.name);
			setText(exercise.description ?? exercise.form ?? "");
			const volume = exerciseVolume(exercise);
			if (volume > 0) setMinutes(String(Math.min(Math.max(1, Math.round(volume)), 30)));
			setSource(id);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.warmup.errorSave"));
		}
	};

	const submit = (event: FormEvent) => {
		event.preventDefault();
		onSave(track, {
			title: title.trim(),
			text: text.trim() || null,
			minutes: Number(minutes),
			sourceExerciseId,
			joined,
		});
	};

	return (
		<>
			<Dialog
				open
				onClose={onClose}
				title={block ? t("coach.warmup.editBlock") : t("coach.warmup.newBlock")}
			>
				<form onSubmit={submit} className="space-y-4">
					{error && <Alert>{error}</Alert>}
					{!block && (
						<ChipGroup
							legend={t("coach.warmup.track")}
							name="warmup-track"
							value={track}
							options={[
								{ value: "field", label: t("coach.warmup.field") },
								{ value: "goalkeeper", label: t("coach.warmup.goalkeeper") },
							]}
							onChange={setTrack}
						/>
					)}
					<Button variant="outline" size="sm" onClick={() => setPicking(true)}>
						{t("coach.warmup.fromLibrary")}
					</Button>
					<Field
						label={t("coach.warmup.title")}
						value={title}
						onChange={setTitle}
						maxLength={120}
						required
					/>
					<TextAreaField
						label={t("coach.warmup.text")}
						value={text}
						onChange={setText}
						maxLength={1000}
					/>
					<Field
						label={t("coach.warmup.minutes")}
						type="number"
						min="1"
						max="30"
						value={minutes}
						onChange={setMinutes}
						required
					/>
					<CheckboxField label={t("coach.warmup.joined")} checked={joined} onChange={setJoined} />
					<DialogFooter>
						{onMove && (
							<>
								<Button variant="ghost" onClick={() => onMove(-1)}>
									{t("coach.warmup.moveUp")}
								</Button>
								<Button variant="ghost" onClick={() => onMove(1)}>
									{t("coach.warmup.moveDown")}
								</Button>
							</>
						)}
						{onDelete && (
							<Button variant="danger" onClick={onDelete}>
								{t("coach.warmup.deleteBlock")}
							</Button>
						)}
						<Button variant="outline" onClick={onClose}>
							{t("common.cancel")}
						</Button>
						<Button type="submit">{t("coach.warmup.saveBlock")}</Button>
					</DialogFooter>
				</form>
			</Dialog>
			{picking && (
				<LibraryPicker
					search={search}
					onPick={(exercise) => void pick(exercise.id)}
					onClose={() => setPicking(false)}
				/>
			)}
		</>
	);
}
