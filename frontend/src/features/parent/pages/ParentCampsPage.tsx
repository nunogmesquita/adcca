import { fetchPortalCampOptions, fetchPortalCamps } from "@/api/parentPortal";
import { campStatus, EmptyState, PageHeader, Panel } from "@/components/ui";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ListRow, RowList } from "@/components/ui/ListRow";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { FeriasOfferPanel } from "../components/FeriasOfferPanel";
import { usePortalData } from "../hooks/usePortalData";

/** Férias e Colónias: every holiday-camp booking of the family, including children not in the club. */
export function ParentCampsPage() {
	const camps = usePortalData(fetchPortalCamps, []);
	const options = usePortalData(fetchPortalCampOptions, []);
	const signUp = options.status === "ready" ? options.data : null;
	return (
		<div className="max-w-3xl space-y-4">
			<PageHeader title={t("parent.camps.title")} />
			{camps.status === "ready" &&
				camps.data
					.filter((camp) => camp.offer)
					.map((camp) =>
						camp.offer ? (
							<FeriasOfferPanel
								key={camp.offer.id}
								childName={camp.childName}
								offer={camp.offer}
								onAnswered={camps.reload}
							/>
						) : null,
					)}
			{camps.status !== "ready" ? (
				<Panel title={t("parent.camps.title")} status={camps.status} onRetry={camps.reload} />
			) : camps.data.length === 0 ? (
				<EmptyState message={t("parent.camps.empty")} variant="card" />
			) : (
				<RowList>
					{camps.data.map((camp) => (
						<ListRow
							key={camp.id}
							title={campTitle(t(`parent.camps.${camp.kind}`), camp.edition)}
							subtitle={[
								`${camp.childName}. ${t("parent.camps.dates", {
									from: formatDate(camp.startDate),
									to: formatDate(camp.endDate),
								})}`,
								camp.amountDue ? t("parent.camps.due", { amount: money(camp.amountDue) }) : null,
								camp.refundPending
									? t("parent.camps.refund", { amount: money(camp.refundPending) })
									: null,
							]
								.filter(Boolean)
								.join(" ")}
							end={
								<>
									<StatusBadge kind="camp" status={campStatus(camp)} />
									<span className="text-sm font-semibold tabular-nums">{money(camp.amount)}</span>
								</>
							}
						/>
					))}
				</RowList>
			)}
			{(signUp?.feriasDesportivas || signUp?.colonias) && (
				<div className="flex flex-wrap gap-2">
					{signUp.feriasDesportivas && (
						<ButtonLink to="/inscricoes/ferias-desportivas" variant="outline">
							{t("parent.camps.signUpFerias")}
						</ButtonLink>
					)}
					{signUp.colonias && (
						<ButtonLink to="/inscricoes/colonias" variant="outline">
							{t("parent.camps.signUpColonias")}
						</ButtonLink>
					)}
				</div>
			)}
		</div>
	);
}

/**
 * The camp and the edition, without saying the camp twice when the edition's name already does
 * ("Férias Desportivas - Natal 2026", not "Férias Desportivas, Férias Desportivas - Natal 2026").
 */
export function campTitle(camp: string, edition: string): string {
	const plain = (text: string) =>
		text
			.normalize("NFD")
			.replace(/[\u0300-\u036f]/g, "")
			.toLowerCase();
	return plain(edition).includes(plain(camp)) ? edition : `${camp}, ${edition}`;
}
