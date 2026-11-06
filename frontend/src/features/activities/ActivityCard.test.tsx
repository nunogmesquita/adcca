import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { ActivityResponse } from "@/api/client";
import { enrollmentLink } from "@/features/enrollment/activityPreselection";
import { ActivityCard } from "./ActivityCard";

afterEach(() => {
	cleanup();
});

const activity: ActivityResponse = {
	id: "a1",
	sport: "Futsal",
	level: "Benjamins",
	season: "2027/2028",
	schedule: [
		{ weekday: "TUESDAY", startTime: "18:00", endTime: "19:00" },
		{ weekday: "THURSDAY", startTime: "18:00", endTime: "19:00" },
	],
	coach: "Rui",
	price: 25,
	location: "Pavilhão",
	program: "Regular",
	birthYears: [2017, 2016],
	schoolYears: [],
	startDate: null,
	note: "Traz garrafa de água.",
	insuranceFee: null,
	annualEnrollmentFee: null,
};

function renderCard(enrollTo?: string) {
	return render(
		<MemoryRouter>
			<ActivityCard activity={activity} enrollTo={enrollTo} />
		</MemoryRouter>,
	);
}

describe("ActivityCard", () => {
	it("shows who it is for, when and where it trains, and the price", () => {
		renderCard();

		expect(screen.getByRole("heading", { name: "Benjamins" })).toBeInTheDocument();
		expect(screen.getByText("Nascidos entre 2016-2017")).toBeInTheDocument();
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
		expect(screen.getByText("25,00 €/mês")).toBeInTheDocument();
		expect(screen.getByText("Traz garrafa de água.")).toBeInTheDocument();
	});

	it("offers an enrol link naming the activity when given a destination", () => {
		renderCard(enrollmentLink(activity));

		expect(screen.getByRole("link", { name: "Inscrever em Futsal Benjamins" })).toHaveAttribute(
			"href",
			"/inscricoes?modalidade=Futsal&escalao=Benjamins",
		);
	});

	it("leaves the enrol link out without a destination", () => {
		renderCard();

		expect(screen.queryByRole("link")).toBeNull();
	});
});
