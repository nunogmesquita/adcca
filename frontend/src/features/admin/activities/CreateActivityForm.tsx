import type React from "react";
import { useEffect, useState } from "react";
import {
	type Coach,
	createActivity,
	fetchCoaches,
	fetchLocations,
	fetchPrograms,
	fetchSports,
} from "@/api/admin";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import { ActivityFormFields } from "./components/ActivityFormFields";

interface ScheduleEntry {
	weekday: string;
	startTime: string;
	endTime: string;
}

interface CreateActivityFormProps {
	season: string;
	onSave: () => void;
	onCancel: () => void;
}

export function CreateActivityForm({
	season,
	onSave,
	onCancel,
}: Readonly<CreateActivityFormProps>) {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Reference data
	const [sports, setSports] = useState<string[]>([]);
	const [locations, setLocations] = useState<string[]>([]);
	const [programs, setPrograms] = useState<string[]>([]);
	const [coaches, setCoaches] = useState<Coach[]>([]);

	// Form state
	const [sport, setSport] = useState("");
	const [level, setLevel] = useState("");
	const [schedule, setSchedule] = useState<ScheduleEntry[]>([
		{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" },
	]);
	const [coachId, setCoachId] = useState("");
	const [price, setPrice] = useState("");
	const [location, setLocation] = useState("");
	const [program, setProgram] = useState("Regular");
	const [birthYears, setBirthYears] = useState("");
	const [selectedSchoolYears, setSelectedSchoolYears] = useState<Set<string>>(new Set());
	const [startDate, setStartDate] = useState("");
	const [note, setNote] = useState("");
	const [insuranceFee, setInsuranceFee] = useState("");
	const [annualEnrollmentFee, setAnnualEnrollmentFee] = useState("");
	const [whatsappGroupLink, setWhatsappGroupLink] = useState("");
	const [maxAthletes, setMaxAthletes] = useState("");
	const [waitlistEnabled, setWaitlistEnabled] = useState(false);

	useEffect(() => {
		fetchSports()
			.then(setSports)
			.catch(() => {});
		fetchLocations()
			.then(setLocations)
			.catch(() => {});
		fetchPrograms()
			.then(setPrograms)
			.catch(() => {});
		fetchCoaches()
			.then(setCoaches)
			.catch(() => {});
	}, []);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setLoading(true);
		setError(null);
		const parsedBirthYears = birthYears
			.split(",")
			.map((y) => Number.parseInt(y.trim(), 10))
			.filter((y) => !Number.isNaN(y));
		try {
			await createActivity({
				season,
				sport,
				level,
				schedule,
				coachId: coachId || undefined,
				price: Number.parseFloat(price),
				location,
				program,
				birthYears: parsedBirthYears,
				schoolYears: [...selectedSchoolYears],
				startDate: startDate || undefined,
				note: note || undefined,
				insuranceFee: insuranceFee ? Number.parseFloat(insuranceFee) : undefined,
				annualEnrollmentFee: annualEnrollmentFee
					? Number.parseFloat(annualEnrollmentFee)
					: undefined,
				whatsappGroupLink: whatsappGroupLink.trim() || undefined,
				maxAthletes: maxAthletes ? Number.parseInt(maxAthletes, 10) : undefined,
				waitlistEnabled,
			});
			onSave();
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: t("common.errorActions.create") }),
			);
		} finally {
			setLoading(false);
		}
	}

	return (
		<AdminEntityForm
			title={t("admin.activities.createTitle")}
			subtitle={t("admin.activities.season", { season })}
			backLabel={t("admin.activities.backToActivities")}
			onBack={onCancel}
			onSubmit={handleSubmit}
			submitLabel={t("admin.activities.createLabel")}
			loading={loading}
			error={error}
		>
			<ActivityFormFields
				isEdit={false}
				sport={sport}
				setSport={setSport}
				level={level}
				setLevel={setLevel}
				schedule={schedule}
				setSchedule={setSchedule}
				coachId={coachId}
				setCoachId={setCoachId}
				price={price}
				setPrice={setPrice}
				location={location}
				setLocation={setLocation}
				program={program}
				setProgram={setProgram}
				birthYears={birthYears}
				setBirthYears={setBirthYears}
				selectedSchoolYears={selectedSchoolYears}
				setSelectedSchoolYears={setSelectedSchoolYears}
				startDate={startDate}
				setStartDate={setStartDate}
				note={note}
				setNote={setNote}
				insuranceFee={insuranceFee}
				setInsuranceFee={setInsuranceFee}
				annualEnrollmentFee={annualEnrollmentFee}
				setAnnualEnrollmentFee={setAnnualEnrollmentFee}
				whatsappGroupLink={whatsappGroupLink}
				setWhatsappGroupLink={setWhatsappGroupLink}
				maxAthletes={maxAthletes}
				setMaxAthletes={setMaxAthletes}
				waitlistEnabled={waitlistEnabled}
				setWaitlistEnabled={setWaitlistEnabled}
				sports={sports}
				setSports={setSports}
				locations={locations}
				programs={programs}
				coaches={coaches}
				setCoaches={setCoaches}
			/>
		</AdminEntityForm>
	);
}
