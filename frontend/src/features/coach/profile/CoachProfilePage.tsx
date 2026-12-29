import { useState } from "react";
import { coachDocumentSource, updateMyProfile } from "@/api/coachProfile";
import { ChangePasswordSection } from "@/components/account/ChangePasswordSection";
import { PhotoAvatar } from "@/components/PhotoAvatar";
import { Alert, DetailSection, EditDialog, PageHeader, useSectionEdit } from "@/components/ui";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { initials } from "@/utils/initials";
import { hasLicences, needsCriminalRecord } from "@/utils/sportRules";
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

/**
 * The coach's own data, qualifications, documents and password. Each section is read-only with
 * its own Editar, the same as a record page in the admin and parent portals.
 */
export function CoachProfilePage() {
	const { status, profile, error, setProfile, reload } = useCoachProfile();
	const saved = profile ? toFormValue(profile) : null;
	const personal = useSectionEdit(saved);
	const qualifications = useSectionEdit(saved);
	const [problems, setProblems] = useState<string[]>([]);

	if (status === "not-a-coach") return <NotACoachNotice />;
	if (!profile || !saved) {
		return <Alert>{error ?? t("coach.profile.errorLoad")}</Alert>;
	}

	async function save(draft: CoachProfileFormValue | null): Promise<boolean> {
		if (!draft) return false;
		const found = Object.values(profileErrors(draft)).filter(Boolean) as string[];
		if (found.length > 0) {
			setProblems(found);
			return false;
		}
		setProblems([]);
		try {
			setProfile(await updateMyProfile(toUpdateRequest(draft)));
			return true;
		} catch (err) {
			setProblems([errorMessage(err, t("coach.profile.errorSave"))]);
			return false;
		}
	}

	const problemList =
		problems.length > 0 ? (
			<ul className="list-disc pl-4">
				{problems.map((message) => (
					<li key={message}>{message}</li>
				))}
			</ul>
		) : null;

	// The coach panel is read-only for the admin pages it reuses; this page is the coach's own.
	return (
		<ReadOnlyProvider readOnly={false}>
			<div className="max-w-3xl">
				{/* The coach's own photo, changed the same way the admin changes it on the coach's record. */}
				<div className="mb-4 flex items-center gap-4 sm:mb-6">
					<PhotoAvatar
						photoUrl={profile.photoUrl}
						photoDocumentId={profile.documents.find((d) => d.docType === "PHOTO")?.id}
						initial={initials(profile.fullName)}
						name={profile.fullName}
						entityType="COACH"
						entityId={profile.id}
						source={coachDocumentSource}
						onPhotoChange={() => reload()}
					/>
					<div className="min-w-0 flex-1">
						<PageHeader title={t("coach.profile.title")} subtitle={t("coach.profile.subtitle")} />
					</div>
				</div>

				<DetailSection title={t("coach.profile.sectionPersonal")} onEdit={personal.open}>
					<PersonalFields value={saved} onChange={() => {}} email={profile.email} editing={false} />
				</DetailSection>

				<DetailSection
					title={t("coach.profile.sectionQualifications")}
					onEdit={qualifications.open}
				>
					<QualificationFields
						value={saved}
						onChange={() => {}}
						availableSports={profile.availableSports}
						editing={false}
					/>
				</DetailSection>

				<DetailSection title={t("coach.profile.sectionDocuments")}>
					<CoachDocuments
						coachId={profile.id}
						documents={profile.documents}
						licences={hasLicences("COACH", saved.sports)}
						criminalRecord={needsCriminalRecord("COACH", saved.sports, profile.securityManager)}
						securityManager={profile.securityManager}
						onUploaded={() => reload()}
					/>
				</DetailSection>

				<ChangePasswordSection />

				<EditDialog
					open={personal.isOpen}
					title={t("common.editSection", {
						section: t("coach.profile.sectionPersonal").toLowerCase(),
					})}
					dirty={personal.dirty}
					error={problemList}
					maxWidth="max-w-2xl"
					onSave={() => save(personal.draft)}
					onClose={() => {
						personal.close();
						setProblems([]);
					}}
				>
					{personal.draft && (
						<PersonalFields
							value={personal.draft}
							onChange={personal.setDraft}
							email={profile.email}
						/>
					)}
				</EditDialog>
				<EditDialog
					open={qualifications.isOpen}
					title={t("common.editSection", {
						section: t("coach.profile.sectionQualifications").toLowerCase(),
					})}
					dirty={qualifications.dirty}
					error={problemList}
					maxWidth="max-w-2xl"
					onSave={() => save(qualifications.draft)}
					onClose={() => {
						qualifications.close();
						setProblems([]);
					}}
				>
					{qualifications.draft && (
						<QualificationFields
							value={qualifications.draft}
							onChange={qualifications.setDraft}
							availableSports={profile.availableSports}
							licenceDocuments={hasLicenceDocuments(profile.documents)}
						/>
					)}
				</EditDialog>
			</div>
		</ReadOnlyProvider>
	);
}
