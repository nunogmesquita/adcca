import { useState } from "react";
import { Link } from "react-router";
import type { Gender } from "@/api/coaches";
import { CheckboxField, Field, SelectField } from "@/components/form";
import { GenderField } from "@/components/form/GenderField";
import { AddButton, Button, InfoTip } from "@/components/ui";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { SCHOOL_YEARS } from "@/data/constants";
import { t } from "@/i18n";
import { byName } from "@/utils/portugueseOrder";
import { formatSchoolYear } from "@/utils/schoolYear";
import { FUTSAL } from "@/utils/sportRules";
import { parseBirthYears } from "../birthYears";
import { eligibleCoaches } from "../eligibleCoaches";
import type { ActivityForm } from "../useActivityForm";
import { ScheduleSlotEditor } from "./ScheduleSlotEditor";

interface ActivityFormFieldsProps {
	form: ActivityForm;
	/** An activity keeps the sport it was created with. */
	isEdit: boolean;
}

export function ActivityFormFields({ form, isEdit }: Readonly<ActivityFormFieldsProps>) {
	const { values, change, lists } = form;
	const { sport, coachId } = values;

	const [showCreateSport, setShowCreateSport] = useState(false);
	const [newSportLabel, setNewSportLabel] = useState("");
	const [showCreateCoach, setShowCreateCoach] = useState(false);
	const [newCoachName, setNewCoachName] = useState("");
	const [newCoachGender, setNewCoachGender] = useState<Gender | "">("");

	async function handleCreateSport() {
		if (!newSportLabel) return;
		await form.addSport(newSportLabel);
		setShowCreateSport(false);
		setNewSportLabel("");
	}

	async function handleCreateCoach() {
		if (!newCoachName || !newCoachGender) return;
		await form.addCoach(newCoachName, newCoachGender);
		setShowCreateCoach(false);
		setNewCoachName("");
		setNewCoachGender("");
	}

	return (
		<div className="max-w-2xl space-y-4">
			{/* Sport + Level */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<SelectField
						label={t("admin.activities.form.sportLabel")}
						value={sport}
						options={lists.sports.map((s) => ({ value: s, label: s }))}
						onChange={(v) => change({ sport: v, level: "" })}
						placeholder={t("common.select")}
						required
						disabled={isEdit}
						action={
							!isEdit ? (
								<AddButton
									variant="outline"
									label={t("admin.activities.form.addSportLabel")}
									onClick={() => setShowCreateSport(true)}
								/>
							) : undefined
						}
					/>
					{showCreateSport && (
						<div className="mt-2 rounded border border-border bg-bg-light p-2 space-y-2">
							<input
								type="text"
								value={newSportLabel}
								onChange={(e) => setNewSportLabel(e.target.value)}
								placeholder={t("admin.activities.form.createSportPlaceholder")}
								className="form-input text-xs"
							/>
							<div className="flex gap-2">
								<Button size="sm" onClick={handleCreateSport}>
									{t("admin.activities.form.createBtn")}
								</Button>
								<Button variant="ghost" size="sm" onClick={() => setShowCreateSport(false)}>
									{t("common.cancel")}
								</Button>
							</div>
						</div>
					)}
				</div>
				<Field
					label={t("admin.activities.form.levelLabel")}
					value={values.level}
					onChange={(level) => change({ level })}
					placeholder={t("admin.activities.form.levelPlaceholder")}
					required
				/>
			</div>

			{/* Price, Location, Program */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<Field
					label={t("admin.activities.form.priceLabel")}
					value={values.price}
					type="number"
					step="0.01"
					min="0.01"
					onChange={(price) => change({ price })}
					required
				/>
				<SelectField
					label={t("admin.activities.form.locationLabel")}
					value={values.location}
					options={lists.locations.map((l) => ({ value: l, label: l }))}
					onChange={(location) => change({ location })}
					placeholder={t("common.select")}
					required
				/>
				<SelectField
					label={t("admin.activities.form.programLabel")}
					value={values.program}
					options={lists.programs.map((p) => ({ value: p, label: p }))}
					onChange={(program) => change({ program })}
					required
				/>
			</div>

			{/* Coach */}
			<div>
				<SelectField
					label={t("admin.activities.form.coachLabel")}
					value={coachId}
					options={eligibleCoaches(lists.coaches, sport, coachId)
						.toSorted(byName)
						.map((c) => ({ value: c.id, label: c.name }))}
					onChange={(id) => change({ coachId: id })}
					nullable
					nullLabel={t("admin.activities.form.noCoach")}
					action={
						<AddButton
							variant="outline"
							label={t("admin.activities.form.addCoachLabel")}
							onClick={() => setShowCreateCoach(true)}
							disabled={!sport}
						/>
					}
				/>
				{showCreateCoach && (
					<div className="mt-2 rounded border border-border bg-bg-light p-2 space-y-2">
						<input
							type="text"
							value={newCoachName}
							onChange={(e) => setNewCoachName(e.target.value)}
							placeholder={t("admin.activities.form.createCoachPlaceholder")}
							className="form-input text-xs"
						/>
						<GenderField value={newCoachGender} onChange={setNewCoachGender} required />
						<div className="flex gap-2">
							<Button
								size="sm"
								onClick={handleCreateCoach}
								disabled={!newCoachName || !newCoachGender}
							>
								{t("admin.activities.form.createBtn")}
							</Button>
							<Button variant="ghost" size="sm" onClick={() => setShowCreateCoach(false)}>
								{t("common.cancel")}
							</Button>
						</div>
					</div>
				)}
			</div>

			{/* Kit */}
			<SelectField
				label={t("admin.activities.form.kitLabel")}
				value={values.kitName}
				options={lists.kits.map((k) => ({ value: k.name, label: k.name }))}
				onChange={(kitName) => change({ kitName })}
				nullable
				nullLabel={t("admin.activities.form.noKit")}
				action={
					<div className="flex shrink-0 items-center gap-3">
						<InfoTip title={t("admin.activities.form.kitInfoTitle")}>
							{t("admin.activities.form.kitInfo")}
						</InfoTip>
						<Link
							to="/admin/equipamentos"
							className="text-xs font-medium text-primary hover:underline"
						>
							{t("admin.activities.form.createKit")}
						</Link>
					</div>
				}
			/>

			{/* Schedule */}
			<ScheduleSlotEditor
				schedule={values.schedule}
				onChange={(schedule) => change({ schedule })}
				withCourtShare={sport === FUTSAL}
			/>

			{/* Birth years */}
			<div>
				<Field
					label={t("admin.activities.form.birthYearsLabel")}
					value={values.birthYears}
					onChange={(birthYears) => change({ birthYears })}
					placeholder={t("admin.activities.form.birthYearsPlaceholder")}
					inputFilter={(v) => v.replace(/[^\d, -]/g, "")}
					validate={(v) => parseBirthYears(v).error === null}
					errorMessage={parseBirthYears(values.birthYears).error ?? undefined}
				/>
				<p className="mt-1 text-xs text-text-light">{t("admin.activities.form.birthYearsHint")}</p>
			</div>

			{/* School years */}
			<MultiSelectChips
				label={t("admin.activities.form.schoolYearsLabel")}
				options={SCHOOL_YEARS.map((sy) => sy.key)}
				labelOf={formatSchoolYear}
				selected={values.schoolYears}
				onChange={(schoolYears) => change({ schoolYears })}
			/>

			{/* Start date + Note */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("admin.activities.form.startDateLabel")}
					value={values.startDate}
					type="date"
					onChange={(startDate) => change({ startDate })}
				/>
				<Field
					label={t("admin.activities.form.noteLabel")}
					value={values.note}
					onChange={(note) => change({ note })}
					placeholder={t("admin.activities.form.notePlaceholder")}
				/>
			</div>

			{/* Insurance + Annual Fee */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("admin.activities.form.insuranceLabel")}
					value={values.insuranceFee}
					type="number"
					step="0.01"
					min="0"
					onChange={(insuranceFee) => change({ insuranceFee })}
					placeholder={t("admin.activities.form.insurancePlaceholder")}
				/>
				<Field
					label={t("admin.activities.form.annualFeeLabel")}
					value={values.annualEnrollmentFee}
					type="number"
					step="0.01"
					min="0"
					onChange={(annualEnrollmentFee) => change({ annualEnrollmentFee })}
					placeholder={t("admin.activities.form.annualFeePlaceholder")}
				/>
			</div>

			{/* WhatsApp Group Link */}
			<Field
				label={t("admin.activities.form.whatsappLabel")}
				value={values.whatsappGroupLink}
				onChange={(whatsappGroupLink) => change({ whatsappGroupLink })}
				placeholder={t("admin.activities.form.whatsappPlaceholder")}
			/>

			{/* Google Calendar link, shared with the parents after enrolment */}
			<Field
				label={t("admin.activities.form.calendarLabel")}
				value={values.googleCalendarLink}
				onChange={(googleCalendarLink) => change({ googleCalendarLink })}
				placeholder={t("admin.activities.form.calendarPlaceholder")}
			/>

			{/* Capacity + Waiting list */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("admin.activities.form.maxAthletesLabel")}
					value={values.maxAthletes}
					type="number"
					step="1"
					min="1"
					onChange={(maxAthletes) => change({ maxAthletes })}
					placeholder={t("admin.activities.form.maxAthletesPlaceholder")}
				/>
				<div className="flex items-end pb-2">
					<CheckboxField
						label={t("admin.activities.form.waitlistLabel")}
						checked={values.waitlistEnabled}
						onChange={(waitlistEnabled) => change({ waitlistEnabled })}
					/>
				</div>
			</div>
		</div>
	);
}
