import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { useMutationMock } = vi.hoisted(() => {
	return {
		useMutationMock: vi.fn(() => ({
			isPending: false,
			mutate: vi.fn(),
		})),
	};
});

vi.mock("@tanstack/react-query", () => ({
	useMutation: () => useMutationMock(),
}));

vi.mock("@/components/brainrot/optimistic-infinite-cache", () => ({
	invalidateOptimisticQuery: vi.fn(),
}));

vi.mock("@/components/exchanges/qr-code", () => ({
	ExchangeQrCode: () => <div data-testid="exchange-qr-code" />,
	parseExchangeQrToken: vi.fn(),
}));

vi.mock("@/utils/orpc", () => ({
	orpc: {
		exchange: {
			respondToRequest: {
				mutationOptions: (options: unknown) => options,
			},
			request: {
				mutationOptions: (options: unknown) => options,
			},
			complete: {
				mutationOptions: (options: unknown) => options,
			},
			verifyQrCode: {
				mutationOptions: (options: unknown) => options,
			},
		},
	},
}));

import { ExchangeActions, type ExchangeDetailData } from "./exchange-actions";

const baseRequest = {
	id: "request-1",
	requesterId: "requester-1",
	message: "I want this book",
	status: "ACCEPTED",
	pointsOffered: null,
	createdAt: new Date("2026-04-02T11:45:00.000Z"),
	requester: {
		id: "requester-1",
		name: "Reader One",
		image: null,
	},
} satisfies ExchangeDetailData["requests"][number];

const baseExchange: ExchangeDetailData = {
	id: "exchange-1",
	type: "DONATION",
	status: "RESERVED",
	title: "Free Book",
	description: null,
	condition: "GOOD",
	isFree: true,
	pointsPrice: null,
	location: null,
	qrCodeToken: "qr-token-1",
	completedAt: null,
	createdAt: new Date("2026-04-02T11:40:00.000Z"),
	owner: {
		id: "owner-1",
		name: "Owner",
		image: null,
	},
	books: [
		{
			id: "book-1",
			title: "Borrowed Book",
			author: "Author",
		},
	],
	requests: [baseRequest],
};

describe("ExchangeActions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("shows a QR verification gate before completion when a meetup token is required", () => {
		render(<ExchangeActions currentUserId="owner-1" exchange={baseExchange} />);

		expect(screen.getByTestId("exchange-qr-code")).toBeInTheDocument();
		expect(
			screen.getByText(
				"Verify the meetup QR code before completing this exchange."
			)
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Complete Exchange" })
		).not.toBeInTheDocument();
	});

	it("shows the completion action immediately when no verification token is required", () => {
		render(
			<ExchangeActions
				currentUserId="owner-1"
				exchange={{
					...baseExchange,
					qrCodeToken: null,
				}}
			/>
		);

		expect(screen.queryByTestId("exchange-qr-code")).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Complete Exchange" })
		).toBeInTheDocument();
	});
});
