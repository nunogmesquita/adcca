import { fetchReferencial, type PlaySide } from "@/api/coachReferencial";
import { Alert, ButtonLink, LoadingState, PageHeader } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { ActionGroups } from "./ActionGroups";
import { PrincipleMatrix } from "./PrincipleMatrix";

const SIDES: readonly PlaySide[] = ["OFFENSIVE", "DEFENSIVE"];

/** The vocabulary every exercise, session and match event uses. It is read-only. */
export function ReferencialPage() {
	const { data: referencial, status, error } = useAsync(fetchReferencial, []);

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
			{status === "error" && <Alert>{errorMessage(error, t("coach.referencial.errorLoad"))}</Alert>}
			{status === "loading" && <LoadingState />}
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
