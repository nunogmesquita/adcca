import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AssociationSettings } from "@/api/settings";
import { SeasonEndSection } from "./SeasonEndSection";

const form: AssociationSettings = {
	siblingDiscount: 20,
	multiActivityDiscount: 20,
	coachChildDiscount: 20,
	siblingMultiActivityCumulative: false,
	siblingCoachChildCumulative: false,
	multiActivityCoachChildCumulative: false,
	paymentDayOfMonth: 8,
	paymentDueDays: 8,
	paymentGraceDays: 30,
	paymentReminderIntervalDays: 15,
	birthdayEmailEnabled: false,
	schedulesInfoItems: [],
	seasonEndMonth: 7,
	seasonEndDay: 31,
};

afterEach(cleanup);

describe("SeasonEndSection", () => {
	it("shows the stored season end", () => {
		render(
			<SeasonEndSection
				form={form}
				onChange={vi.fn()}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		expect(screen.getByLabelText("Dia")).toHaveValue(31);
		expect(screen.getByLabelText("Mês")).toHaveDisplayValue("Julho");
	});

	it("changes only the season end fields", async () => {
		const onChange = vi.fn();
		render(
			<SeasonEndSection
				form={form}
				onChange={onChange}
				onSave={vi.fn()}
				loading={false}
				message={null}
			/>,
		);

		await userEvent.selectOptions(screen.getByLabelText("Mês"), "6");

		expect(onChange).toHaveBeenCalledWith({ ...form, seasonEndMonth: 6 });
	});
});
