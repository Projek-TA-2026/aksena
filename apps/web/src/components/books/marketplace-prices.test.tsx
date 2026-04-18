import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
	invalidateOptimisticQueryMock,
	refreshMutationMock,
	useMutationMock,
	useQueryMock,
} = vi.hoisted(() => {
	const refreshMutationMock = {
		mutate: vi.fn(),
		isPending: false,
	};

	return {
		invalidateOptimisticQueryMock: vi.fn(),
		refreshMutationMock,
		useMutationMock: vi.fn(() => refreshMutationMock),
		useQueryMock: vi.fn(),
	};
});

vi.mock("@tanstack/react-query", () => ({
	useMutation: () => useMutationMock(),
	useQuery: () => useQueryMock(),
}));

vi.mock("@/components/brainrot/optimistic-infinite-cache", () => ({
	invalidateOptimisticQuery: invalidateOptimisticQueryMock,
}));

vi.mock("@/utils/orpc", () => ({
	orpc: {
		marketplace: {
			getPrices: {
				queryOptions: (options: unknown) => options,
				queryKey: (options: unknown) => ["marketplace.getPrices", options],
			},
			refreshPrices: {
				mutationOptions: (options: unknown) => options,
			},
		},
	},
}));

import { MarketplacePrices } from "./marketplace-prices";

describe("MarketplacePrices", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		useQueryMock.mockReturnValue({
			data: undefined,
			isLoading: false,
		});
	});

	it("shows retry guidance when provider errors are returned without listings", () => {
		useQueryMock.mockReturnValue({
			data: {
				listings: [],
				providerStatus: [
					{
						platform: "TOKOPEDIA",
						code: "RATE_LIMITED",
						message: "Tokopedia API rate limit reached",
					},
				],
			},
			isLoading: false,
		});

		render(<MarketplacePrices bookId="book-1" />);

		expect(
			screen.getByText("Marketplace data could not be retrieved right now.")
		).toBeInTheDocument();
		expect(screen.getByText("Tokopedia: Rate limited")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "Retry" }));

		expect(refreshMutationMock.mutate).toHaveBeenCalledWith({
			bookId: "book-1",
		});
	});

	it("renders provider status chips alongside marketplace listings", () => {
		useQueryMock.mockReturnValue({
			data: {
				listings: [
					{
						id: "listing-1",
						platform: "TOKOPEDIA",
						title: "Tokopedia Listing",
						price: 55_000,
						originalPrice: 75_000,
						url: "https://tokopedia.example/listing-1",
						affiliateUrl: "https://tokopedia.example/aff/listing-1",
						sellerName: "Toko Buku",
						sellerRating: 4.8,
						stock: 3,
						lastFetchedAt: "2026-04-02T12:00:00.000Z",
					},
					{
						id: "listing-2",
						platform: "SHOPEE",
						title: "Shopee Listing",
						price: 48_000,
						originalPrice: null,
						url: "https://shopee.example/listing-2",
						affiliateUrl: null,
						sellerName: "Shopee Store",
						sellerRating: null,
						stock: 1,
						lastFetchedAt: "2026-04-02T12:00:00.000Z",
					},
				],
				providerStatus: [
					{
						platform: "TOKOPEDIA",
						code: "OK",
						message: "Using cached listings",
					},
					{
						platform: "SHOPEE",
						code: "NO_RESULTS",
						message: "No cached listings found",
					},
				],
			},
			isLoading: false,
		});

		render(<MarketplacePrices bookId="book-1" />);

		expect(screen.getByText("Tokopedia Listing")).toBeInTheDocument();
		expect(screen.getByText("Shopee Listing")).toBeInTheDocument();
		expect(screen.getByText("Shopee: No results")).toBeInTheDocument();
	});
});
