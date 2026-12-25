import type { Certification } from "@/api/certification";
import { Panel } from "@/components/ui";
import { t } from "@/i18n";
import { injuryRegisterPdf } from "../print/certificationPdfs";
import { GeneratedFile } from "./GeneratedFile";

interface InjuryRegisterPanelProps {
	readonly certification: Certification;
	/** After the register is saved or deleted. */
	readonly onChange: () => void;
}

/** The season's injury register, drawn from what coaches recorded. */
export function InjuryRegisterPanel({ certification, onChange }: InjuryRegisterPanelProps) {
	const { season, injuries, injuryRegister } = certification;
	let count = t("admin.certification.injuries.count", { count: injuries });
	if (injuries === 0) count = t("admin.certification.injuries.none");
	if (injuries === 1) count = t("admin.certification.injuries.countOne");
	return (
		<Panel title={t("admin.certification.injuries.title")}>
			<div className="space-y-4">
				<p className="text-sm text-text-light">{t("admin.certification.injuries.hint")}</p>
				<p className="text-sm font-medium text-on-surface">{count}</p>
				<GeneratedFile
					target={{ file: "INJURIES", season }}
					make={() => injuryRegisterPdf(season)}
					saved={injuryRegister}
					onChange={onChange}
				/>
			</div>
		</Panel>
	);
}
