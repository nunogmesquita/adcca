import { useCallback, useState } from "react";
import type { IdDocumentType } from "@/utils/idDocuments";

export interface AthleteFormState {
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string;
	phone: string;
	nif: string;
	cc: string;
	ccValidity: string;
	idDocumentType: IdDocumentType;
	address: string;
	zipCode: string;
	city: string;
	height: string;
	weight: string;
	isCaldinhasStudent: boolean | null;
	/** Son or daughter of an educator of the Colégio: answered explicitly, no default. */
	isEducatorChild: boolean | null;
}

const INITIAL_STATE: AthleteFormState = {
	name: "",
	birthDate: "",
	gender: "",
	schoolYear: "",
	phone: "",
	nif: "",
	cc: "",
	ccValidity: "",
	idDocumentType: "CITIZEN_CARD",
	address: "",
	zipCode: "",
	city: "",
	height: "",
	weight: "",
	isCaldinhasStudent: null,
	isEducatorChild: null,
};

export function useAthleteForm(initial?: Partial<AthleteFormState>) {
	const [form, setForm] = useState<AthleteFormState>({ ...INITIAL_STATE, ...initial });

	const setField = useCallback(
		<K extends keyof AthleteFormState>(key: K, value: AthleteFormState[K]) => {
			setForm((prev) => ({ ...prev, [key]: value }));
		},
		[],
	);

	// Backward-compatible individual setters (used by enrollment destructuring)
	const setName = useCallback((v: string) => setField("name", v), [setField]);
	const setBirthDate = useCallback((v: string) => setField("birthDate", v), [setField]);
	const setGender = useCallback((v: string) => setField("gender", v), [setField]);
	const setSchoolYear = useCallback((v: string) => setField("schoolYear", v), [setField]);
	const setPhone = useCallback((v: string) => setField("phone", v), [setField]);
	const setNif = useCallback((v: string) => setField("nif", v), [setField]);
	const setCc = useCallback((v: string) => setField("cc", v), [setField]);
	const setCcValidity = useCallback((v: string) => setField("ccValidity", v), [setField]);
	const setIdDocumentType = useCallback(
		(v: IdDocumentType) => setField("idDocumentType", v),
		[setField],
	);
	const setAddress = useCallback((v: string) => setField("address", v), [setField]);
	const setZipCode = useCallback((v: string) => setField("zipCode", v), [setField]);
	const setCity = useCallback((v: string) => setField("city", v), [setField]);
	const setHeight = useCallback((v: string) => setField("height", v), [setField]);
	const setWeight = useCallback((v: string) => setField("weight", v), [setField]);
	const setIsCaldinhasStudent = useCallback(
		(v: boolean | null) => setField("isCaldinhasStudent", v),
		[setField],
	);

	const setIsEducatorChild = useCallback(
		(v: boolean | null) => setField("isEducatorChild", v),
		[setField],
	);

	return {
		// Object access (preferred for new code)
		form,
		setForm,
		setField,
		// Individual access (backward compat)
		name: form.name,
		setName,
		birthDate: form.birthDate,
		setBirthDate,
		gender: form.gender,
		setGender,
		schoolYear: form.schoolYear,
		setSchoolYear,
		phone: form.phone,
		setPhone,
		nif: form.nif,
		setNif,
		cc: form.cc,
		setCc,
		ccValidity: form.ccValidity,
		setCcValidity,
		idDocumentType: form.idDocumentType,
		setIdDocumentType,
		address: form.address,
		setAddress,
		zipCode: form.zipCode,
		setZipCode,
		city: form.city,
		setCity,
		height: form.height,
		setHeight,
		weight: form.weight,
		setWeight,
		isCaldinhasStudent: form.isCaldinhasStudent,
		setIsCaldinhasStudent,
		isEducatorChild: form.isEducatorChild,
		setIsEducatorChild,
	};
}
