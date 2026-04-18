import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockEnv, mockPrisma } = vi.hoisted(() => {
	return {
		mockEnv: {
			MARKETPLACE_INTEGRATION_MODE: "sandbox" as "sandbox" | "live",
			TOKOPEDIA_AFFILIATE_API_KEY: undefined as string | undefined,
			TOKOPEDIA_AFFILIATE_SECRET: undefined as string | undefined,
			TOKOPEDIA_AFFILIATE_ACCESS_TOKEN: undefined as string | undefined,
			TOKOPEDIA_AFFILIATE_API_BASE_URL: undefined as string | undefined,
			SHOPEE_AFFILIATE_API_KEY: undefined as string | undefined,
			SHOPEE_AFFILIATE_SECRET: undefined as string | undefined,
			SHOPEE_AFFILIATE_PARTNER_ID: undefined as string | undefined,
			SHOPEE_AFFILIATE_PARTNER_KEY: undefined as string | undefined,
			SHOPEE_AFFILIATE_ACCESS_TOKEN: undefined as string | undefined,
			SHOPEE_AFFILIATE_SHOP_ID: undefined as string | undefined,
			SHOPEE_AFFILIATE_MERCHANT_ID: undefined as string | undefined,
			SHOPEE_AFFILIATE_API_BASE_URL: undefined as string | undefined,
		},
		mockPrisma: {
			book: {
				findUnique: vi.fn(),
			},
			marketplaceListing: {
				findMany: vi.fn(),
				upsert: vi.fn(),
				deleteMany: vi.fn(),
			},
		},
	};
});

vi.mock("@aksena/db", () => ({
	default: mockPrisma,
}));

vi.mock("@aksena/env/server", () => ({
	env: mockEnv,
}));

import {
	getBookPricesWithStatus,
	refreshListings,
	searchBooksOnPlatformWithStatus,
} from "./marketplace";

describe("Marketplace service provider status", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.unstubAllGlobals();

		mockEnv.MARKETPLACE_INTEGRATION_MODE = "sandbox";
		mockEnv.TOKOPEDIA_AFFILIATE_API_KEY = undefined;
		mockEnv.TOKOPEDIA_AFFILIATE_SECRET = undefined;
		mockEnv.TOKOPEDIA_AFFILIATE_ACCESS_TOKEN = undefined;
		mockEnv.TOKOPEDIA_AFFILIATE_API_BASE_URL = undefined;
		mockEnv.SHOPEE_AFFILIATE_API_KEY = undefined;
		mockEnv.SHOPEE_AFFILIATE_SECRET = undefined;
		mockEnv.SHOPEE_AFFILIATE_PARTNER_ID = undefined;
		mockEnv.SHOPEE_AFFILIATE_PARTNER_KEY = undefined;
		mockEnv.SHOPEE_AFFILIATE_ACCESS_TOKEN = undefined;
		mockEnv.SHOPEE_AFFILIATE_SHOP_ID = undefined;
		mockEnv.SHOPEE_AFFILIATE_MERCHANT_ID = undefined;
		mockEnv.SHOPEE_AFFILIATE_API_BASE_URL = undefined;

		mockPrisma.book.findUnique.mockResolvedValue(null);
		mockPrisma.marketplaceListing.findMany.mockResolvedValue([]);
		mockPrisma.marketplaceListing.upsert.mockResolvedValue(undefined);
		mockPrisma.marketplaceListing.deleteMany.mockResolvedValue(undefined);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("returns provider errors for all targets when book metadata is missing", async () => {
		const result = await searchBooksOnPlatformWithStatus("book-1");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "TOKOPEDIA",
				code: "PROVIDER_ERROR",
				message: "Book metadata not found",
			},
			{
				platform: "SHOPEE",
				code: "PROVIDER_ERROR",
				message: "Book metadata not found",
			},
		]);
	});

	it("returns cached listings with per-platform cache status", async () => {
		const now = new Date("2026-04-02T12:00:00.000Z");
		mockPrisma.marketplaceListing.findMany.mockResolvedValue([
			{
				id: "listing-1",
				bookId: "book-1",
				platform: "TOKOPEDIA",
				externalId: "tokopedia-1",
				title: "Cached Listing",
				price: 50_000,
				originalPrice: 70_000,
				url: "https://tokopedia.example/listing",
				affiliateUrl: null,
				sellerName: "Toko Buku",
				sellerRating: 4.8,
				stock: 3,
				lastFetchedAt: now,
				createdAt: now,
				updatedAt: now,
			},
		]);

		const result = await getBookPricesWithStatus("book-1");

		expect(result.listings).toHaveLength(1);
		expect(result.listings[0]?.platform).toBe("TOKOPEDIA");
		expect(result.providerStatus).toEqual([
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
		]);
	});

	it("returns credential missing without calling fetch when tokopedia token is absent", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);

		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "TOKOPEDIA");

		expect(fetchMock).not.toHaveBeenCalled();
		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "TOKOPEDIA",
				code: "CREDENTIAL_MISSING",
				message: "Tokopedia access token is not configured",
			},
		]);
	});

	it("builds Shopee signed params using partner_id/path/timestamp/access_token/shop_id", async () => {
		const fixedNow = new Date("2026-04-02T12:34:56.000Z");
		vi.useFakeTimers();
		vi.setSystemTime(fixedNow);

		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => ({
				response: {
					item: [
						{
							item_id: 123,
							item_name: "Book Title",
							price: 100_000,
							price_min: 90_000,
							stock: 5,
						},
					],
				},
			}),
		});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.SHOPEE_AFFILIATE_PARTNER_ID = "80001";
		mockEnv.SHOPEE_AFFILIATE_PARTNER_KEY = "partner-secret";
		mockEnv.SHOPEE_AFFILIATE_ACCESS_TOKEN = "access-token";
		mockEnv.SHOPEE_AFFILIATE_SHOP_ID = "209920";

		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "SHOPEE");

		expect(result.providerStatus[0]).toEqual({
			platform: "SHOPEE",
			code: "OK",
			message: "1 Shopee listing(s) found",
		});

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [requestUrl] = fetchMock.mock.calls[0] as [string];
		const parsedUrl = new URL(requestUrl);
		const timestamp = Math.floor(fixedNow.getTime() / 1000);
		const path = "/api/v2/product/search_item";
		const expectedBaseString = `80001${path}${timestamp}access-token209920`;
		const expectedSign = createHmac("sha256", "partner-secret")
			.update(expectedBaseString)
			.digest("hex");

		expect(parsedUrl.searchParams.get("partner_id")).toBe("80001");
		expect(parsedUrl.searchParams.get("timestamp")).toBe(String(timestamp));
		expect(parsedUrl.searchParams.get("access_token")).toBe("access-token");
		expect(parsedUrl.searchParams.get("shop_id")).toBe("209920");
		expect(parsedUrl.searchParams.get("sign")).toBe(expectedSign);
		expect(parsedUrl.searchParams.get("keyword")).toBe("9781234567890");

		vi.useRealTimers();
	});

	it("maps Tokopedia unauthorized response to credential missing", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: false,
			status: 401,
			json: async () => ({}),
		});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.TOKOPEDIA_AFFILIATE_ACCESS_TOKEN = "tokopedia-token";
		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "TOKOPEDIA");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "TOKOPEDIA",
				code: "CREDENTIAL_MISSING",
				message: "Tokopedia credentials were rejected",
			},
		]);
	});

	it("maps Tokopedia rate-limit response to RATE_LIMITED", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: false,
			status: 429,
			json: async () => ({}),
		});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.TOKOPEDIA_AFFILIATE_ACCESS_TOKEN = "tokopedia-token";
		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "TOKOPEDIA");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "TOKOPEDIA",
				code: "RATE_LIMITED",
				message: "Tokopedia API rate limit reached",
			},
		]);
	});

	it("maps Tokopedia invalid payload to provider error", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => ({ data: { wrongShape: [] } }),
		});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.TOKOPEDIA_AFFILIATE_ACCESS_TOKEN = "tokopedia-token";
		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "TOKOPEDIA");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "TOKOPEDIA",
				code: "PROVIDER_ERROR",
				message: "Tokopedia response format is invalid",
			},
		]);
	});

	it("maps Tokopedia request failures to provider error", async () => {
		const fetchMock = vi.fn().mockRejectedValue(new Error("network timeout"));
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.TOKOPEDIA_AFFILIATE_ACCESS_TOKEN = "tokopedia-token";
		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "TOKOPEDIA");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "TOKOPEDIA",
				code: "PROVIDER_ERROR",
				message: "Tokopedia request failed",
			},
		]);
	});

	it("maps Shopee unauthorized response to credential missing", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: false,
			status: 403,
			json: async () => ({}),
		});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.SHOPEE_AFFILIATE_PARTNER_ID = "80001";
		mockEnv.SHOPEE_AFFILIATE_PARTNER_KEY = "partner-secret";
		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "SHOPEE");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "SHOPEE",
				code: "CREDENTIAL_MISSING",
				message: "Shopee credentials were rejected",
			},
		]);
	});

	it("maps Shopee rate-limit response to RATE_LIMITED", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: false,
			status: 429,
			json: async () => ({}),
		});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.SHOPEE_AFFILIATE_PARTNER_ID = "80001";
		mockEnv.SHOPEE_AFFILIATE_PARTNER_KEY = "partner-secret";
		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "SHOPEE");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "SHOPEE",
				code: "RATE_LIMITED",
				message: "Shopee API rate limit reached",
			},
		]);
	});

	it("maps Shopee invalid payload to provider error", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => ({ response: { wrongItemField: [] } }),
		});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.SHOPEE_AFFILIATE_PARTNER_ID = "80001";
		mockEnv.SHOPEE_AFFILIATE_PARTNER_KEY = "partner-secret";
		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "SHOPEE");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "SHOPEE",
				code: "PROVIDER_ERROR",
				message: "Shopee response format is invalid",
			},
		]);
	});

	it("maps Shopee request failures to provider error", async () => {
		const fetchMock = vi.fn().mockRejectedValue(new Error("network timeout"));
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockEnv.SHOPEE_AFFILIATE_PARTNER_ID = "80001";
		mockEnv.SHOPEE_AFFILIATE_PARTNER_KEY = "partner-secret";
		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "SHOPEE");

		expect(result.results).toEqual([]);
		expect(result.providerStatus).toEqual([
			{
				platform: "SHOPEE",
				code: "PROVIDER_ERROR",
				message: "Shopee request failed",
			},
		]);
	});

	it("converts Tokopedia links in live mode and stores affiliateUrl", async () => {
		mockEnv.MARKETPLACE_INTEGRATION_MODE = "live";
		mockEnv.TOKOPEDIA_AFFILIATE_ACCESS_TOKEN = "tokopedia-token";

		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: async () => ({
					data: {
						products: [
							{
								product_id: 12_345,
								name: "Book Title",
								price: 110_000,
								url: "https://tokopedia.com/product/book-title",
							},
						],
					},
				}),
			})
			.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: async () => ({
					data: {
						affiliate_url: "https://tokopedia.com/aff/book-title",
					},
				}),
			});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "TOKOPEDIA");

		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(result.providerStatus).toEqual([
			{
				platform: "TOKOPEDIA",
				code: "OK",
				message: "1 Tokopedia listing(s) found",
			},
		]);
		expect(result.results[0]?.affiliateUrl).toBe(
			"https://tokopedia.com/aff/book-title"
		);
		expect(mockPrisma.marketplaceListing.upsert).toHaveBeenCalledWith(
			expect.objectContaining({
				create: expect.objectContaining({
					affiliateUrl: "https://tokopedia.com/aff/book-title",
				}),
				update: expect.objectContaining({
					affiliateUrl: "https://tokopedia.com/aff/book-title",
				}),
			})
		);
	});

	it("maps affiliate conversion failure to actionable provider status in live mode", async () => {
		mockEnv.MARKETPLACE_INTEGRATION_MODE = "live";
		mockEnv.TOKOPEDIA_AFFILIATE_ACCESS_TOKEN = "tokopedia-token";

		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: async () => ({
					data: {
						products: [
							{
								product_id: 12_345,
								name: "Book Title",
								price: 110_000,
								url: "https://tokopedia.com/product/book-title",
							},
						],
					},
				}),
			})
			.mockResolvedValueOnce({
				ok: false,
				status: 401,
				json: async () => ({}),
			});
		vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

		mockPrisma.book.findUnique.mockResolvedValue({
			title: "Book Title",
			isbn13: "9781234567890",
			isbn10: null,
			authors: ["Author Name"],
		});

		const result = await searchBooksOnPlatformWithStatus("book-1", "TOKOPEDIA");

		expect(result.results).toHaveLength(1);
		expect(result.results[0]?.affiliateUrl).toBeUndefined();
		expect(result.providerStatus).toEqual([
			{
				platform: "TOKOPEDIA",
				code: "CREDENTIAL_MISSING",
				message: "Tokopedia affiliate credentials were rejected",
			},
		]);
		expect(mockPrisma.marketplaceListing.upsert).toHaveBeenCalledWith(
			expect.objectContaining({
				create: expect.objectContaining({
					affiliateUrl: null,
				}),
				update: expect.objectContaining({
					affiliateUrl: null,
				}),
			})
		);
	});

	it("clears stale marketplace listings before refreshing", async () => {
		const now = new Date("2026-04-02T12:00:00.000Z");
		vi.useFakeTimers();
		vi.setSystemTime(now);

		const cutoff = new Date(now.getTime() - 60 * 60 * 1000);

		const result = await refreshListings("book-1", "TOKOPEDIA");

		expect(mockPrisma.marketplaceListing.deleteMany).toHaveBeenCalledWith({
			where: {
				bookId: "book-1",
				platform: "TOKOPEDIA",
				lastFetchedAt: {
					lt: cutoff,
				},
			},
		});
		expect(result).toEqual([]);
	});
});
