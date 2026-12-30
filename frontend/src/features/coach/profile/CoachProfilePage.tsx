import { coachDocumentSource, updateMyProfile } from "@/api/coachProfile";
import { ChangePasswordSection } from "@/components/account/ChangePasswordSection";
import { PhotoAvatar } from "@/components/PhotoAvatar";
import {
	Alert,
	DetailSection,
	editTitle,
	PageHeader,
	SectionEditDialog,
	useSectionEdit,
} from "@/components/ui";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { hasAnyOf, LICENCE_DOCUMENTS } from "@/utils/coachDocuments";
import { initials } from "@/utils/initials";
import { NotACoachNotice } from "../components/NotACoachNotice";
import { useCoachProfile } from "./CoachProfileContext";
import { CoachDocuments, PersonalFields, QualificationFields } from "./CoachProfileFields";
import {
	type CoachProfileFormValue,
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

	if (status === "not-a-coach") return <NotACoachNotice />;
	if (!profile || !saved) {
		return <Alert>{error ?? t("coach.profile.errorLoad")}</Alert>;
	}

	/** What is wrong with the draft, one line each. */
	function problems(draft: CoachProfileFormValue) {
		const found = Object.values(profileErrors(draft)).filter(Boolean);
		if (found.length === 0) return null;
		return (
			<ul className="list-disc pl-4">
				{found.map((message) => (
					<li key={message}>{message}</li>
				))}
			</ul>
		);
	}

	async function save(draft: CoachProfileFormValue) {
		setProfile(await updateMyProfile(toUpdateRequest(draft)));
	}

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
					<CoachDocuments profile={profile} sports={saved.sports} onUploaded={() => reload()} />
				</DetailSection>

				<ChangePasswordSection />

				<SectionEditDialog
					edit={personal}
					title={editTitle(t("coach.profile.sectionPersonal"))}
					maxWidth="max-w-2xl"
					check={problems}
					onSave={save}
				>
					{(draft, setDraft) => (
						<PersonalFields value={draft} onChange={setDraft} email={profile.email} />
					)}
				</SectionEditDialog>
				<SectionEditDialog
					edit={qualifications}
					title={editTitle(t("coach.profile.sectionQualifications"))}
					maxWidth="max-w-2xl"
					check={problems}
					onSave={save}
				>
					{(draft, setDraft) => (
						<QualificationFields
							value={draft}
							onChange={setDraft}
							availableSports={profile.availableSports}
							licenceDocuments={hasAnyOf(LICENCE_DOCUMENTS, profile.documents)}
						/>
					)}
				</SectionEditDialog>
			</div>
		</ReadOnlyProvider>
	);
}
