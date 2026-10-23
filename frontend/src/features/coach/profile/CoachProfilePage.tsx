import { useState } from "react";
import { updateMyProfile } from "@/api/coachProfile";
import { Alert, Button } from "@/components/ui";
import { ChangePasswordSection } from "@/features/admin/settings/components/ChangePasswordSection";
import { t } from "@/i18n";
import { hasLicences } from "@/utils/sportRules";
import { NotACoachNotice } from "../components/NotACoachNotice";
import { useCoachProfile } from "./CoachProfileContext";
import { CoachDocuments, PersonalFields, QualificationFields } from "./CoachProfileFields";
import {
	type CoachProfileFormValue,
	hasLicenceDocuments,
	profileErrors,
	toFormValue,
	toUpdateRequest,
} from "./profileForm";

/** The coach's own data, qualifications, documents and password. */
export function CoachProfilePage() {
	const { status, profile, error, setProfile, reload } = useCoachProfile();
	const [value, setValue] = useState<CoachProfileFormValue | null>(() =>
		profile ? toFormValue(profile) : null,
	);
	const [saving, setSaving] = useState(false);
	const [problems, setProblems] = useState<string[]>([]);
	const [saved, setSaved] = useState(false);

	if (status === "not-a-coach") return <NotACoachNotice />;
	if (!profile || !value) {
		return <Alert>{error ?? t("coach.profile.errorLoad")}</Alert>;
	}

	async function save() {
		if (!value) return;
		const found = Object.values(profileErrors(value)).filter(Boolean) as string[];
		if (found.length > 0) {
			setProblems(found);
			setSaved(false);
			return;
		}
		setSaving(true);
		setProblems([]);
		setSaved(false);
		try {
			setProfile(await updateMyProfile(toUpdateRequest(value)));
			setSaved(true);
		} catch (err) {
			setProblems([err instanceof Error ? err.message : t("coach.profile.errorSave")]);
		} finally {
			setSaving(false);
		}
	}

	return (
		<div className="max-w-3xl space-y-8">
			<header>
				<h1 className="font-heading text-2xl font-semibold text-on-surface">
					{t("coach.profile.title")}
				</h1>
				<p className="mt-1 text-sm text-text-light">{t("coach.profile.subtitle")}</p>
			</header>

			<section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
				<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
					{t("coach.profile.sectionPersonal")}
				</h2>
				<PersonalFields value={value} onChange={setValue} email={profile.email} />
			</section>

			<section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
				<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
					{t("coach.profile.sectionQualifications")}
				</h2>
				<QualificationFields
					value={value}
					onChange={setValue}
					availableSports={profile.availableSports}
					licenceDocuments={hasLicenceDocuments(profile.documents)}
				/>

				{problems.length > 0 && (
					<Alert className="mt-4">
						<ul className="list-disc pl-4">
							{problems.map((message) => (
								<li key={message}>{message}</li>
							))}
						</ul>
					</Alert>
				)}
				{saved && (
					<Alert tone="success" className="mt-4">
						{t("coach.profile.saved")}
					</Alert>
				)}
				<div className="mt-5">
					<Button loading={saving} loadingText={t("coach.profile.saving")} onClick={save}>
						{t("coach.profile.save")}
					</Button>
				</div>
			</section>

			<section className="rounded-xl border border-border bg-surface p-5 sm:p-6">
				<h2 className="mb-4 text-sm font-semibold text-on-surface-variant">
					{t("coach.profile.sectionDocuments")}
				</h2>
				<CoachDocuments
					coachId={profile.id}
					documents={profile.documents}
					licences={hasLicences("COACH", value.sports)}
					onUploaded={() => reload()}
				/>
			</section>

			<ChangePasswordSection />
		</div>
	);
}
