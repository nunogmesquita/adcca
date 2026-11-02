import { useEffect, useState } from "react";
import { fetchReferencial, type PlaySide, type Referencial } from "@/api/coachReferencial";
import { Alert, ButtonLink, PageHeader } from "@/components/ui";
import { t } from "@/i18n";
import { ActionGroups } from "./ActionGroups";
import { PrincipleMatrix } from "./PrincipleMatrix";

const SIDES: readonly PlaySide[] = ["OFFENSIVE", "DEFENSIVE"];

/** The vocabulary every exercise, session and match event uses. It is read-only. */
export function ReferencialPage() {
	const [referencial, setReferencial] = useState<Referencial | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchReferencial()
			.then(setReferencial)
			.catch((err) =>
				setError(err instanceof Error ? err.message : t("coach.referencial.errorLoad")),
			);
	}, []);

	return (
		<div className="space-y-5">
			<PageHeader
				title={t("coach.referencial.title")}
				subtitle={t("coach.referencial.hint")}
				actions={
					<ButtonLink to="/treinador/biblioteca" variant="outline">
						{t("coach.referencial.back")}
					</ButtonLink>
				}
			/>
			{error && <Alert>{error}</Alert>}
			{!referencial && !error && (
				<p className="text-sm text-text-light">{t("coach.referencial.loading")}</p>
			)}
			{referencial && (
				<>
					<div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
						{SIDES.map((side) => (
							<PrincipleMatrix
								key={side}
								title={t(`coach.referencial.side.${side}`)}
								principles={referencial.principles.filter((p) => p.side === side)}
								fundamentos={referencial.fundamentos.filter((f) => f.side === side)}
							/>
						))}
					</div>
					<ActionGroups actions={referencial.actions} />
				</>
			)}
		</div>
	);
}
