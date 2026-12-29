import { useState } from "react";
import {
	type Certification,
	deleteCertificationFile,
	saveCertificationFile,
} from "@/api/certification";
import { FileField } from "@/components/form/FileField";
import { Alert, Badge, Panel } from "@/components/ui";
import { showSuccess } from "@/components/ui/SuccessToast";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { weekMapPdf } from "../print/certificationPdfs";
import { weekWarnings } from "../volume";
import { GeneratedFile } from "./GeneratedFile";

interface WeekMapPanelProps {
	readonly certification: Certification;
	/** After a file is saved or deleted. */
	readonly onChange: () => void;
}

/** The weekly map: what the app fills in, what FPF would find wrong, and the version completed by hand. */
export function WeekMapPanel({ certification, onChange }: WeekMapPanelProps) {
	const { season, map, weekMap, completedWeekMap, weekMapFinished } = certification;
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const warnings = weekWarnings(map);

	const change = async (action: () => Promise<void>, done: string) => {
		setBusy(true);
		setError(null);
		try {
			await action();
			showSuccess(done);
			onChange();
		} catch (err) {
			setError(errorMessage(err, t("admin.certification.file.errorSave")));
		} finally {
			setBusy(false);
		}
	};

	if (map.every((team) => team.slots.length === 0)) {
		return (
			<Panel title={t("admin.certification.map.title")}>
				<p className="text-sm text-text-light">{t("admin.certification.map.empty")}</p>
			</Panel>
		);
	}
	return (
		<Panel
			title={t("admin.certification.map.title")}
			info={
				<Badge variant={weekMapFinished ? "green" : "amber"}>
					{weekMapFinished
						? t("admin.certification.map.finished")
						: t("admin.certification.map.unfinished")}
				</Badge>
			}
		>
			<div className="space-y-4">
				<p className="text-sm text-text-light">{t("admin.certification.map.hint")}</p>
				{warnings.length > 0 && (
					<Alert tone="warning">
						<ul className="space-y-1">
							{warnings.map((warning) => (
								<li key={warning}>{warning}</li>
							))}
						</ul>
					</Alert>
				)}
				<GeneratedFile
					target={{ file: "WEEK_MAP", season }}
					make={() => weekMapPdf(season, map)}
					saved={weekMap}
					onChange={onChange}
				/>
				{completedWeekMap && !weekMapFinished && (
					<Alert tone="warning">{t("admin.certification.map.outdated")}</Alert>
				)}
				<FileField
					label={t("admin.certification.map.completed")}
					kind="document"
					current={
						completedWeekMap && { name: completedWeekMap.fileName, url: completedWeekMap.url }
					}
					busy={busy}
					error={error}
					compact
					onPick={(file) =>
						change(
							() => saveCertificationFile({ file: "WEEK_MAP_DONE", season }, file),
							t("admin.certification.file.done"),
						)
					}
					onRemove={
						completedWeekMap
							? () =>
									change(
										() => deleteCertificationFile(completedWeekMap.documentId),
										t("common.saved"),
									)
							: undefined
					}
				/>
			</div>
		</Panel>
	);
}
