import { useState } from "react";
import { createCoach, createSport } from "@/api/admin";
import type { Coach } from "@/api/coaches";
import { Button } from "@/components/ui";
import { SCHOOL_YEARS } from "@/data/constants";
import { t } from "@/i18n";
import { ScheduleSlotEditor } from "./ScheduleSlotEditor";

interface ScheduleEntry {
	weekday: string;
	startTime: string;
	endTime: string;
}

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
	sports: string[];
	setSports: (v: string[]) => void;
	locations: string[];
	programs: string[];
	coaches: Coach[];
	setCoaches: (v: Coach[]) => void;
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
		sports,
		setSports,
		locations,
		programs,
		coaches,
		setCoaches,
	} = props;

	const [showCreateSport, setShowCreateSport] = useState(false);
	const [newSportLabel, setNewSportLabel] = useState("");
	const [showCreateCoach, setShowCreateCoach] = useState(false);
	const [newCoachName, setNewCoachName] = useState("");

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
		if (!newCoachName) return;
		const coach = await createCoach({ name: newCoachName });
		setCoaches([...coaches, coach]);
		setCoachId(coach.id);
		setShowCreateCoach(false);
		setNewCoachName("");
	}

	function toggleSchoolYear(key: string) {
		const n = new Set(selectedSchoolYears);
		n.has(key) ? n.delete(key) : n.add(key);
		setSelectedSchoolYears(n);
	}

	const fc = "form-input bg-white";
	const dc = "form-input bg-gray-100 cursor-not-allowed";

	return (
		<div className="max-w-2xl space-y-4">
			{/* Sport + Level */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="sport">
						{t("admin.activities.form.sportLabel")}
					</label>
					<div className="flex gap-2">
						<select
							id="sport"
							value={sport}
							onChange={(e) => {
								setSport(e.target.value);
								setLevel("");
							}}
							disabled={isEdit}
							className={isEdit ? dc : fc}
							required
						>
							<option value="">{t("common.select")}</option>
							{sports.map((s) => (
								<option key={s} value={s}>
									{s}
								</option>
							))}
						</select>
						{!isEdit && (
							<Button
								variant="outline"
								size="sm"
								onClick={() => setShowCreateSport(true)}
								className="shrink-0"
							>
								+
							</Button>
						)}
					</div>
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
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="level">
						{t("admin.activities.form.levelLabel")}
					</label>
					<input
						id="level"
						type="text"
						value={level}
						onChange={(e) => setLevel(e.target.value)}
						placeholder={t("admin.activities.form.levelPlaceholder")}
						className={fc}
						required
					/>
				</div>
			</div>

			{/* Price, Location, Program */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="price">
						{t("admin.activities.form.priceLabel")}
					</label>
					<input
						id="price"
						type="number"
						step="0.01"
						value={price}
						onChange={(e) => setPrice(e.target.value)}
						className={fc}
						required
					/>
				</div>
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="location">
						{t("admin.activities.form.locationLabel")}
					</label>
					<select
						id="location"
						value={location}
						onChange={(e) => setLocation(e.target.value)}
						className={fc}
						required
					>
						<option value="">{t("common.select")}</option>
						{locations.map((l) => (
							<option key={l} value={l}>
								{l}
							</option>
						))}
					</select>
				</div>
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="program">
						{t("admin.activities.form.programLabel")}
					</label>
					<select
						id="program"
						value={program}
						onChange={(e) => setProgram(e.target.value)}
						className={fc}
						required
					>
						{programs.map((p) => (
							<option key={p} value={p}>
								{p}
							</option>
						))}
					</select>
				</div>
			</div>

			{/* Coach */}
			<div>
				<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="coach">
					{t("admin.activities.form.coachLabel")}
				</label>
				<div className="flex gap-2">
					<select
						id="coach"
						value={coachId}
						onChange={(e) => setCoachId(e.target.value)}
						className={fc}
					>
						<option value="">{t("admin.activities.form.noCoach")}</option>
						{coaches.map((c) => (
							<option key={c.id} value={c.id}>
								{c.name}
							</option>
						))}
					</select>
					<Button
						variant="outline"
						size="sm"
						onClick={() => setShowCreateCoach(true)}
						className="shrink-0"
					>
						+
					</Button>
				</div>
				{showCreateCoach && (
					<div className="mt-2 rounded border border-border bg-bg-light p-2 space-y-2">
						<input
							type="text"
							value={newCoachName}
							onChange={(e) => setNewCoachName(e.target.value)}
							placeholder={t("admin.activities.form.createCoachPlaceholder")}
							className="form-input text-xs"
						/>
						<div className="flex gap-2">
							<Button size="sm" onClick={handleCreateCoach}>
								{t("admin.activities.form.createBtn")}
							</Button>
							<Button variant="ghost" size="sm" onClick={() => setShowCreateCoach(false)}>
								{t("common.cancel")}
							</Button>
						</div>
					</div>
				)}
			</div>

			{/* Schedule */}
			<ScheduleSlotEditor schedule={schedule} onChange={setSchedule} />

			{/* Birth years */}
			<div>
				<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="birthYears">
					{t("admin.activities.form.birthYearsLabel")}
				</label>
				<input
					id="birthYears"
					type="text"
					value={birthYears}
					onChange={(e) => setBirthYears(e.target.value.replace(/[^\d, ]/g, ""))}
					placeholder={t("admin.activities.form.birthYearsPlaceholder")}
					className={fc}
				/>
			</div>

			{/* School years */}
			<div>
				<span className="mb-2 block text-sm font-medium text-gray-800">
					{t("admin.activities.form.schoolYearsLabel")}
				</span>
				<div className="flex flex-wrap gap-2 rounded border border-border bg-white p-3">
					{SCHOOL_YEARS.map((sy) => (
						<button
							key={sy.key}
							type="button"
							onClick={() => toggleSchoolYear(sy.key)}
							className={`cursor-pointer rounded px-2 py-1 text-xs font-medium transition ${selectedSchoolYears.has(sy.key) ? "bg-primary text-white" : "bg-bg-light text-text-light hover:bg-border"}`}
						>
							{sy.label}
						</button>
					))}
				</div>
			</div>

			{/* Start date + Note */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="startDate">
						{t("admin.activities.form.startDateLabel")}
					</label>
					<input
						id="startDate"
						type="date"
						value={startDate}
						onChange={(e) => setStartDate(e.target.value)}
						className={fc}
					/>
				</div>
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="note">
						{t("admin.activities.form.noteLabel")}
					</label>
					<input
						id="note"
						type="text"
						value={note}
						onChange={(e) => setNote(e.target.value)}
						placeholder={t("admin.activities.form.notePlaceholder")}
						className={fc}
					/>
				</div>
			</div>

			{/* Insurance + Annual Fee */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="insuranceFee">
						{t("admin.activities.form.insuranceLabel")}
					</label>
					<input
						id="insuranceFee"
						type="number"
						step="0.01"
						min="0"
						value={insuranceFee}
						onChange={(e) => setInsuranceFee(e.target.value)}
						placeholder={t("admin.activities.form.insurancePlaceholder")}
						className={fc}
					/>
				</div>
				<div>
					<label
						className="mb-1 block text-sm font-medium text-gray-800"
						htmlFor="annualEnrollmentFee"
					>
						{t("admin.activities.form.annualFeeLabel")}
					</label>
					<input
						id="annualEnrollmentFee"
						type="number"
						step="0.01"
						min="0"
						value={annualEnrollmentFee}
						onChange={(e) => setAnnualEnrollmentFee(e.target.value)}
						placeholder={t("admin.activities.form.annualFeePlaceholder")}
						className={fc}
					/>
				</div>
			</div>

			{/* WhatsApp Group Link */}
			<div>
				<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="whatsappGroupLink">
					{t("admin.activities.form.whatsappLabel")}
				</label>
				<input
					id="whatsappGroupLink"
					type="url"
					value={whatsappGroupLink}
					onChange={(e) => setWhatsappGroupLink(e.target.value)}
					placeholder={t("admin.activities.form.whatsappPlaceholder")}
					className={fc}
				/>
			</div>
		</div>
	);
}
