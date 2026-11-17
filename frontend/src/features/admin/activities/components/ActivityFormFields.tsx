import { useState } from "react";
import { Link } from "react-router";
import { createCoach, createSport } from "@/api/admin";
import type { Coach, Gender } from "@/api/coaches";
import type { KitGroupResponse } from "@/api/equipment";
import { CheckboxField, Field, SelectField } from "@/components/form";
import { GenderField } from "@/components/form/GenderField";
import { AddButton, Button, InfoTip } from "@/components/ui";
import { SCHOOL_YEARS } from "@/data/constants";
import { t } from "@/i18n";
import { parseBirthYears } from "../birthYears";
import { eligibleCoaches } from "../eligibleCoaches";
import type { ScheduleEntry } from "../scheduleEntries";
import { ScheduleSlotEditor } from "./ScheduleSlotEditor";

interface ActivityFormFieldsProps {
	isEdit: boolean;
	sport: string;
	setSport: (v: string) => void;
	level: string;
	setLevel: (v: string) => void;
	schedule: ScheduleEntry[];
	setSchedule: (v: ScheduleEntry[]) => void;
	coachId: string;
	setCoachId: (v: string) => void;
	kitName: string;
	setKitName: (v: string) => void;
	price: string;
	setPrice: (v: string) => void;
	location: string;
	setLocation: (v: string) => void;
	program: string;
	setProgram: (v: string) => void;
	birthYears: string;
	setBirthYears: (v: string) => void;
	selectedSchoolYears: Set<string>;
	setSelectedSchoolYears: (v: Set<string>) => void;
	startDate: string;
	setStartDate: (v: string) => void;
	note: string;
	setNote: (v: string) => void;
	insuranceFee: string;
	setInsuranceFee: (v: string) => void;
	annualEnrollmentFee: string;
	setAnnualEnrollmentFee: (v: string) => void;
	whatsappGroupLink: string;
	setWhatsappGroupLink: (v: string) => void;
	googleCalendarLink: string;
	setGoogleCalendarLink: (v: string) => void;
	maxAthletes: string;
	setMaxAthletes: (v: string) => void;
	waitlistEnabled: boolean;
	setWaitlistEnabled: (v: boolean) => void;
	sports: string[];
	setSports: (v: string[]) => void;
	locations: string[];
	programs: string[];
	coaches: Coach[];
	setCoaches: (v: Coach[]) => void;
	kits: KitGroupResponse[];
}

export function ActivityFormFields(props: Readonly<ActivityFormFieldsProps>) {
	const {
		isEdit,
		sport,
		setSport,
		level,
		setLevel,
		schedule,
		setSchedule,
		coachId,
		setCoachId,
		kitName,
		setKitName,
		price,
		setPrice,
		location,
		setLocation,
		program,
		setProgram,
		birthYears,
		setBirthYears,
		selectedSchoolYears,
		setSelectedSchoolYears,
		startDate,
		setStartDate,
		note,
		setNote,
		insuranceFee,
		setInsuranceFee,
		annualEnrollmentFee,
		setAnnualEnrollmentFee,
		whatsappGroupLink,
		setWhatsappGroupLink,
		googleCalendarLink,
		setGoogleCalendarLink,
		maxAthletes,
		setMaxAthletes,
		waitlistEnabled,
		setWaitlistEnabled,
		sports,
		setSports,
		locations,
		programs,
		coaches,
		setCoaches,
		kits,
	} = props;

	const [showCreateSport, setShowCreateSport] = useState(false);
	const [newSportLabel, setNewSportLabel] = useState("");
	const [showCreateCoach, setShowCreateCoach] = useState(false);
	const [newCoachName, setNewCoachName] = useState("");
	const [newCoachGender, setNewCoachGender] = useState<Gender | "">("");

	async function handleCreateSport() {
		if (!newSportLabel) return;
		const name = await createSport(newSportLabel);
		setSports([...sports, name]);
		setSport(name);
		setLevel("");
		setShowCreateSport(false);
		setNewSportLabel("");
	}

	async function handleCreateCoach() {
		if (!newCoachName || !newCoachGender) return;
		const coach = await createCoach({
			fullName: newCoachName,
			gender: newCoachGender,
			sports: [sport],
		});
		setCoaches([...coaches, coach]);
		setCoachId(coach.id);
		setShowCreateCoach(false);
		setNewCoachName("");
		setNewCoachGender("");
	}

	function toggleSchoolYear(key: string) {
		const n = new Set(selectedSchoolYears);
		n.has(key) ? n.delete(key) : n.add(key);
		setSelectedSchoolYears(n);
	}

	return (
		<div className="max-w-2xl space-y-4">
			{/* Sport + Level */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<SelectField
						label={t("admin.activities.form.sportLabel")}
						value={sport}
						options={sports.map((s) => ({ value: s, label: s }))}
						onChange={(v) => {
							setSport(v);
							setLevel("");
						}}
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
					value={level}
					onChange={setLevel}
					placeholder={t("admin.activities.form.levelPlaceholder")}
					required
				/>
			</div>

			{/* Price, Location, Program */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<Field
					label={t("admin.activities.form.priceLabel")}
					value={price}
					type="number"
					step="0.01"
					min="0.01"
					onChange={setPrice}
					required
				/>
				<SelectField
					label={t("admin.activities.form.locationLabel")}
					value={location}
					options={locations.map((l) => ({ value: l, label: l }))}
					onChange={setLocation}
					placeholder={t("common.select")}
					required
				/>
				<SelectField
					label={t("admin.activities.form.programLabel")}
					value={program}
					options={programs.map((p) => ({ value: p, label: p }))}
					onChange={setProgram}
					required
				/>
			</div>

			{/* Coach */}
			<div>
				<SelectField
					label={t("admin.activities.form.coachLabel")}
					value={coachId}
					options={eligibleCoaches(coaches, sport, coachId)
						.toSorted((a, b) => a.name.localeCompare(b.name, "pt"))
						.map((c) => ({ value: c.id, label: c.name }))}
					onChange={setCoachId}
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
				value={kitName}
				options={kits.map((k) => ({ value: k.name, label: k.name }))}
				onChange={setKitName}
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
			<ScheduleSlotEditor schedule={schedule} onChange={setSchedule} />

			{/* Birth years */}
			<div>
				<Field
					label={t("admin.activities.form.birthYearsLabel")}
					value={birthYears}
					onChange={setBirthYears}
					placeholder={t("admin.activities.form.birthYearsPlaceholder")}
					inputFilter={(v) => v.replace(/[^\d, -]/g, "")}
					validate={(v) => parseBirthYears(v).error === null}
					errorMessage={parseBirthYears(birthYears).error ?? undefined}
				/>
				<p className="mt-1 text-xs text-text-light">{t("admin.activities.form.birthYearsHint")}</p>
			</div>

			{/* School years */}
			<div>
				<span className="text-label mb-2 block text-on-surface-variant">
					{t("admin.activities.form.schoolYearsLabel")}
				</span>
				<div className="flex flex-wrap gap-2 rounded border border-outline bg-surface p-3">
					{SCHOOL_YEARS.map((sy) => (
						<button
							key={sy.key}
							type="button"
							onClick={() => toggleSchoolYear(sy.key)}
							className={`cursor-pointer rounded px-2 py-1 text-xs font-medium transition ${selectedSchoolYears.has(sy.key) ? "bg-primary text-white" : "bg-surface-variant text-on-surface-variant hover:bg-outline"}`}
						>
							{sy.label}
						</button>
					))}
				</div>
			</div>

			{/* Start date + Note */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("admin.activities.form.startDateLabel")}
					value={startDate}
					type="date"
					onChange={setStartDate}
				/>
				<Field
					label={t("admin.activities.form.noteLabel")}
					value={note}
					onChange={setNote}
					placeholder={t("admin.activities.form.notePlaceholder")}
				/>
			</div>

			{/* Insurance + Annual Fee */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("admin.activities.form.insuranceLabel")}
					value={insuranceFee}
					type="number"
					step="0.01"
					min="0"
					onChange={setInsuranceFee}
					placeholder={t("admin.activities.form.insurancePlaceholder")}
				/>
				<Field
					label={t("admin.activities.form.annualFeeLabel")}
					value={annualEnrollmentFee}
					type="number"
					step="0.01"
					min="0"
					onChange={setAnnualEnrollmentFee}
					placeholder={t("admin.activities.form.annualFeePlaceholder")}
				/>
			</div>

			{/* WhatsApp Group Link */}
			<Field
				label={t("admin.activities.form.whatsappLabel")}
				value={whatsappGroupLink}
				onChange={setWhatsappGroupLink}
				placeholder={t("admin.activities.form.whatsappPlaceholder")}
			/>

			{/* Google Calendar link, shared with the parents after enrolment */}
			<Field
				label={t("admin.activities.form.calendarLabel")}
				value={googleCalendarLink}
				onChange={setGoogleCalendarLink}
				placeholder={t("admin.activities.form.calendarPlaceholder")}
			/>

			{/* Capacity + Waiting list */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field
					label={t("admin.activities.form.maxAthletesLabel")}
					value={maxAthletes}
					type="number"
					step="1"
					min="1"
					onChange={setMaxAthletes}
					placeholder={t("admin.activities.form.maxAthletesPlaceholder")}
				/>
				<div className="flex items-end pb-2">
					<CheckboxField
						label={t("admin.activities.form.waitlistLabel")}
						checked={waitlistEnabled}
						onChange={setWaitlistEnabled}
					/>
				</div>
			</div>
		</div>
	);
}
