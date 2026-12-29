import { useState } from "react";
import type { TrainingBlock, TrainingBlockInput } from "@/api/coachPlan";
import { BulletListField } from "@/components/form/BulletListField";
import { Field } from "@/components/form/Field";
import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import { useReferencial } from "../referencial/useReferencial";

const MAX_PRINCIPLES = 2;

interface BlockDialogProps {
	/** Null for a new block. */
	readonly block: TrainingBlock | null;
	readonly onSave: (block: TrainingBlockInput) => Promise<void>;
	readonly onDelete?: () => Promise<void>;
	readonly onClose: () => void;
}

/** A block's name, dates, up to two princípios and the objectives its weeks pick from. */
export function BlockDialog({ block, onSave, onDelete, onClose }: BlockDialogProps) {
	const referencial = useReferencial();
	const [name, setName] = useState(block?.name ?? "");
	const [startsOn, setStartsOn] = useState(block?.startsOn ?? "");
	const [endsOn, setEndsOn] = useState(block?.endsOn ?? "");
	const [principles, setPrinciples] = useState<string[]>(block?.principles ?? []);
	const [objectives, setObjectives] = useState<string[]>(block?.objectives ?? [""]);

	const nameOf = new Map(referencial?.principles.map((p) => [p.code, p.name]));

	return (
		<FormDialog
			title={block ? t("coach.yearPlan.editBlock") : t("coach.yearPlan.newBlock")}
			submitLabel={t("coach.yearPlan.saveBlock")}
			onSubmit={async () => {
				await onSave({ name, startsOn, endsOn, principles, objectives });
				onClose();
			}}
			onClose={onClose}
			footerStart={
				onDelete &&
				((run) => (
					<Button
						variant="danger"
						onClick={() =>
							run(async () => {
								await onDelete();
								onClose();
							})
						}
					>
						{t("coach.yearPlan.deleteBlock")}
					</Button>
				))
			}
		>
			<Field
				label={t("coach.yearPlan.blockName")}
				value={name}
				onChange={setName}
				maxLength={120}
				required
			/>
			<div className="grid grid-cols-2 gap-4">
				<Field
					label={t("coach.yearPlan.blockStart")}
					type="date"
					value={startsOn}
					onChange={setStartsOn}
					required
				/>
				<Field
					label={t("coach.yearPlan.blockEnd")}
					type="date"
					value={endsOn}
					onChange={setEndsOn}
					required
				/>
			</div>
			{referencial && (
				<MultiSelectChips
					label={t("coach.library.details.principles")}
					options={referencial.principles.map((p) => p.code)}
					labelOf={(code) => nameOf.get(code) ?? code}
					selected={principles}
					onChange={(codes) => setPrinciples(codes.slice(-MAX_PRINCIPLES))}
				/>
			)}
			<div className="space-y-1.5">
				<p className="text-sm font-medium text-on-surface">{t("coach.yearPlan.blockObjectives")}</p>
				<BulletListField
					label={t("coach.yearPlan.blockObjectives")}
					value={objectives}
					onChange={setObjectives}
					maxItems={12}
				/>
			</div>
		</FormDialog>
	);
}
