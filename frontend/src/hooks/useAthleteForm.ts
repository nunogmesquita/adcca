import { useState } from "react";

export function useAthleteForm() {
	const [name, setName] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [gender, setGender] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [phone, setPhone] = useState("");
	const [nif, setNif] = useState("");
	const [cc, setCc] = useState("");
	const [ccValidity, setCcValidity] = useState("");
	const [niss, setNiss] = useState("");
	const [healthNumber, setHealthNumber] = useState("");
	const [address, setAddress] = useState("");
	const [zipCode, setZipCode] = useState("");
	const [city, setCity] = useState("");
	const [height, setHeight] = useState("");
	const [weight, setWeight] = useState("");
	const [isCaldinhasStudent, setIsCaldinhasStudent] = useState<boolean | null>(null);

	return {
		name,
		setName,
		birthDate,
		setBirthDate,
		gender,
		setGender,
		schoolYear,
		setSchoolYear,
		phone,
		setPhone,
		nif,
		setNif,
		cc,
		setCc,
		ccValidity,
		setCcValidity,
		niss,
		setNiss,
		healthNumber,
		setHealthNumber,
		address,
		setAddress,
		zipCode,
		setZipCode,
		city,
		setCity,
		height,
		setHeight,
		weight,
		setWeight,
		isCaldinhasStudent,
		setIsCaldinhasStudent,
	};
}
