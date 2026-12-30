import { useParams } from "react-router";
import { fetchAdminEnrollment } from "@/api/enrollments";
import {
	BackLink,
	ButtonLink,
	DetailSection,
	EmptyState,
	ListRow,
	LoadError,
	LoadingState,
	RowList,
} from "@/components/ui";
import { statusLabel } from "@/components/ui/status";
import { genderLabel } from "@/data/constants";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { AthleteFields } from "@/features/admin/shared/AthleteFields";
import { GuardianFields } from "@/features/admin/shared/GuardianFields";
import { athleteValues, guardianValues } from "@/features/admin/shared/personValues";
import { useAsync } from "@/hooks/useAsync";
import { useGoBack } from "@/hooks/useGoBack";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { formatSchoolYear } from "@/utils/schoolYear";
import { sentActivityName } from "./sentActivityName";

/**
 * An enrolment as the parent sent it. Nothing changes here: the club adapts what was sent on the
 * athlete's page, which this one opens.
 */
export function EnrollmentDetailPage() {
	const { id = "" } = useParams<{ id: string }>();
	const goBack = useGoBack("/admin/inscricoes");
	const { status, data, reload } = useAsync(() => fetchAdminEnrollment(id), [id]);

	if (status === "loading") return <LoadingState />;
	if (status === "error") {
		return (
			<>
				<BackLink onClick={goBack} className="mb-4">
					{t("common.back")}
				</BackLink>
				<LoadError onRetry={reload} />
			</>
		);
	}

	const { athlete, parent, activities, consents, observations } = data.sent;
	return (
		<AdminDetailPage
			backLabel={t("common.back")}
			onBack={goBack}
			title={athlete.name}
			subtitle={[
				genderLabel(athlete.gender),
				formatDate(athlete.birthDate),
				formatSchoolYear(athlete.schoolYear) || t("admin.enrollments.noSchoolYear"),
			].join(" · ")}
			extraActions={
				<ButtonLink to={`/admin/atletas/${data.athleteId}`} variant="outline" size="sm">
					{t("admin.enrollments.openAthlete")}
				</ButtonLink>
			}
		>
			<p className="-mt-4 mb-6 text-xs text-text-light">
				{t("admin.enrollments.enrolledAt", {
					date: formatDate(data.createdAt),
					season: data.season,
				})}
			</p>

			<DetailSection title={t("admin.enrollments.sections.athlete")}>
				<AthleteFields
					value={{
						...athleteValues(athlete),
						// Left unticked is a no; not asked is left out.
						imageConsent: consents.data ? consents.image === true : undefined,
					}}
				/>
			</DetailSection>

			<DetailSection title={t("admin.enrollments.sections.parent")}>
				<GuardianFields
					value={guardianValues({ ...parent, whatsAppConsent: parent.whatsAppConsent === "true" })}
				/>
			</DetailSection>

			<DetailSection title={t("admin.enrollments.sections.activities")}>
				<RowList variant="plain">
					{activities.map((activity) => (
						<ListRow
							key={sentActivityName(activity)}
							title={sentActivityName(activity)}
							subtitle={
								activity.status === "WAITLISTED" && statusLabel("enrollment", activity.status)
							}
							end={
								activity.monthlyFee && (
									<span className="text-sm tabular-nums text-text-light">
										{t("common.pricePerMonth", { price: money(Number(activity.monthlyFee)) })}
									</span>
								)
							}
						/>
					))}
				</RowList>
			</DetailSection>

			<DetailSection title={t("common.observations")}>
				{observations ? (
					<p className="whitespace-pre-line text-sm text-on-surface">{observations}</p>
				) : (
					<EmptyState variant="section" message={t("admin.enrollments.noObservations")} />
				)}
			</DetailSection>
		</AdminDetailPage>
	);
}
