import { createHmac } from "node:crypto";
import prisma from "@aksena/db";
import { env } from "@aksena/env/server";
import { z } from "zod";

const CACHE_TTL_MS = 60 * 60 * 1000;
const TOKOPEDIA_API_HOST =
	env.TOKOPEDIA_AFFILIATE_API_BASE_URL ?? "https://affiliate-api.tokopedia.com";
const SHOPEE_API_HOST =
	env.SHOPEE_AFFILIATE_API_BASE_URL ?? "https://partner.shopeemobile.com";

type Platform = "TOKOPEDIA" | "SHOPEE";
const ALL_PLATFORMS: Platform[] = ["TOKOPEDIA", "SHOPEE"];

export interface MarketplaceSearchResult {
	platform: Platform;
	externalId: string;
	title: string;
	price: number;
	originalPrice?: number;
	url: string;
	affiliateUrl?: string;
	sellerName?: string;
	sellerRating?: number;
	stock?: number;
}

export type MarketplaceProviderCode =
	| "OK"
	| "NO_RESULTS"
	| "CREDENTIAL_MISSING"
	| "RATE_LIMITED"
	| "PROVIDER_ERROR";

export interface MarketplaceProviderStatus {
	platform: Platform;
	code: MarketplaceProviderCode;
	message?: string;
}

export interface MarketplacePriceListing {
	id: string;
	bookId: string;
	platform: Platform;
	externalId: string;
	title: string;
	price: number;
	originalPrice?: number | null;
	url: string;
	affiliateUrl?: string | null;
	sellerName?: string | null;
	sellerRating?: number | null;
	stock?: number | null;
	lastFetchedAt: Date;
	createdAt: Date;
	updatedAt: Date;
}

export interface MarketplacePriceLookupResult {
	listings: MarketplacePriceListing[];
	providerStatus: MarketplaceProviderStatus[];
}

interface PlatformSearchResponse {
	status: MarketplaceProviderStatus;
	results: MarketplaceSearchResult[];
}

interface AffiliateLinkConversionResult {
	affiliateUrl: string | null;
	status?: MarketplaceProviderStatus;
}

interface ShopeeAuthContext {
	partnerId: string;
	partnerKey: string;
	accessToken?: string;
	shopId?: string;
	merchantId?: string;
}

const TokopediaItemSchema = z.object({
	product_id: z.number(),
	name: z.string(),
	price: z.number(),
	original_price: z.number().optional(),
	url: z.string().optional(),
	shop: z
		.object({
			name: z.string().optional(),
			rating: z.number().optional(),
		})
		.optional(),
	stock: z.number().optional(),
});

const ShopeeItemSchema = z.object({
	item_id: z.number(),
	item_name: z.string(),
	price: z.number(),
	price_min: z.number().optional(),
	price_max: z.number().optional(),
	shop_location: z.string().optional(),
	item_rating: z
		.object({
			rating_star: z.number().optional(),
		})
		.optional(),
	stock: z.number().optional(),
});

const TokopediaAffiliateResponseSchema = z.object({
	data: z.object({
		affiliate_url: z.string().min(1),
	}),
});

const ShopeeAffiliateResponseSchema = z
	.object({
		response: z
			.object({
				affiliate_link: z.string().optional(),
				short_link: z.string().optional(),
				link: z.string().optional(),
			})
			.passthrough(),
	})
	.passthrough();

const RATE_LIMIT_WINDOW_MS = 1000;
const platformLastRequest: Record<string, number> = {};

function getTargetPlatforms(platform?: Platform): Platform[] {
	if (platform) {
		return [platform];
	}

	return ALL_PLATFORMS;
}

function createProviderStatus(
	platform: Platform,
	code: MarketplaceProviderCode,
	message?: string
): MarketplaceProviderStatus {
	return {
		platform,
		code,
		message,
	};
}

function toTransientListing(
	bookId: string,
	result: MarketplaceSearchResult
): MarketplacePriceListing {
	const now = new Date();

	return {
		id: "",
		bookId,
		platform: result.platform,
		externalId: result.externalId,
		title: result.title,
		price: result.price,
		originalPrice: result.originalPrice,
		url: result.url,
		affiliateUrl: result.affiliateUrl ?? null,
		sellerName: result.sellerName,
		sellerRating: result.sellerRating,
		stock: result.stock,
		lastFetchedAt: now,
		createdAt: now,
		updatedAt: now,
	};
}

function normalizeCachedListing(listing: {
	id: string;
	bookId: string;
	platform: Platform;
	externalId: string;
	title: string;
	price: number;
	originalPrice: number | null;
	url: string;
	affiliateUrl: string | null;
	sellerName: string | null;
	sellerRating: number | null;
	stock: number | null;
	lastFetchedAt: Date;
	createdAt: Date;
	updatedAt: Date;
}): MarketplacePriceListing {
	return {
		id: listing.id,
		bookId: listing.bookId,
		platform: listing.platform,
		externalId: listing.externalId,
		title: listing.title,
		price: listing.price,
		originalPrice: listing.originalPrice,
		url: listing.url,
		affiliateUrl: listing.affiliateUrl,
		sellerName: listing.sellerName,
		sellerRating: listing.sellerRating,
		stock: listing.stock,
		lastFetchedAt: listing.lastFetchedAt,
		createdAt: listing.createdAt,
		updatedAt: listing.updatedAt,
	};
}

function createAffiliateStatus(
	platform: Platform,
	code: Exclude<MarketplaceProviderCode, "OK" | "NO_RESULTS">,
	message: string
): MarketplaceProviderStatus {
	return createProviderStatus(platform, code, message);
}

function pickShopeeAffiliateLink(data: unknown): string | null {
	const parsed = ShopeeAffiliateResponseSchema.safeParse(data);
	if (parsed.success) {
		const directLink =
			parsed.data.response.affiliate_link ??
			parsed.data.response.short_link ??
			parsed.data.response.link;
		if (directLink && directLink.trim().length > 0) {
			return directLink;
		}
	}

	if (typeof data !== "object" || data === null) {
		return null;
	}

	const root = data as Record<string, unknown>;
	const response = root.response;
	if (typeof response !== "object" || response === null) {
		return null;
	}

	const responseRecord = response as Record<string, unknown>;
	const links = responseRecord.links;
	if (!Array.isArray(links) || links.length === 0) {
		return null;
	}

	for (const entry of links) {
		if (typeof entry !== "object" || entry === null) {
			continue;
		}

		const linkRecord = entry as Record<string, unknown>;
		const candidate =
			linkRecord.affiliate_link ?? linkRecord.short_link ?? linkRecord.link;
		if (typeof candidate === "string" && candidate.trim().length > 0) {
			return candidate;
		}
	}

	return null;
}

function getTokopediaAccessToken(): string | null {
	const token =
		env.TOKOPEDIA_AFFILIATE_ACCESS_TOKEN ?? env.TOKOPEDIA_AFFILIATE_API_KEY;

	if (!(token && token.trim().length > 0)) {
		return null;
	}

	return token;
}

function getShopeeAuthContext(): ShopeeAuthContext | null {
	const partnerId =
		env.SHOPEE_AFFILIATE_PARTNER_ID ?? env.SHOPEE_AFFILIATE_API_KEY;
	const partnerKey =
		env.SHOPEE_AFFILIATE_PARTNER_KEY ?? env.SHOPEE_AFFILIATE_SECRET;

	if (
		!(
			partnerId &&
			partnerId.trim().length > 0 &&
			partnerKey &&
			partnerKey.trim().length > 0
		)
	) {
		return null;
	}

	return {
		partnerId,
		partnerKey,
		accessToken: env.SHOPEE_AFFILIATE_ACCESS_TOKEN,
		shopId: env.SHOPEE_AFFILIATE_SHOP_ID,
		merchantId: env.SHOPEE_AFFILIATE_MERCHANT_ID,
	};
}

function buildShopeeSignatureBaseString({
	partnerId,
	path,
	timestamp,
	accessToken,
	shopId,
	merchantId,
}: {
	partnerId: string;
	path: string;
	timestamp: number;
	accessToken?: string;
	shopId?: string;
	merchantId?: string;
}): string {
	if (accessToken && shopId) {
		return `${partnerId}${path}${timestamp}${accessToken}${shopId}`;
	}

	if (accessToken && merchantId) {
		return `${partnerId}${path}${timestamp}${accessToken}${merchantId}`;
	}

	return `${partnerId}${path}${timestamp}`;
}

function buildShopeeSignedParams({
	path,
	timestamp,
	auth,
}: {
	path: string;
	timestamp: number;
	auth: ShopeeAuthContext;
}): URLSearchParams {
	const params = new URLSearchParams({
		partner_id: auth.partnerId,
		timestamp: String(timestamp),
	});

	const baseString = buildShopeeSignatureBaseString({
		partnerId: auth.partnerId,
		path,
		timestamp,
		accessToken: auth.accessToken,
		shopId: auth.shopId,
		merchantId: auth.merchantId,
	});

	const sign = createHmac("sha256", auth.partnerKey)
		.update(baseString)
		.digest("hex");

	params.set("sign", sign);

	if (auth.accessToken) {
		params.set("access_token", auth.accessToken);
	}

	if (auth.accessToken && auth.shopId) {
		params.set("shop_id", auth.shopId);
	} else if (auth.accessToken && auth.merchantId) {
		params.set("merchant_id", auth.merchantId);
	}

	return params;
}

async function enforceRateLimit(platform: string): Promise<void> {
	const now = Date.now();
	const lastRequest = platformLastRequest[platform] || 0;
	const elapsed = now - lastRequest;
	if (elapsed < RATE_LIMIT_WINDOW_MS) {
		await new Promise((resolve) => {
			setTimeout(resolve, RATE_LIMIT_WINDOW_MS - elapsed);
		});
	}
	platformLastRequest[platform] = Date.now();
}

async function searchTokopedia(
	query: string,
	limit: number
): Promise<PlatformSearchResponse> {
	const accessToken = getTokopediaAccessToken();
	if (!accessToken) {
		return {
			status: createProviderStatus(
				"TOKOPEDIA",
				"CREDENTIAL_MISSING",
				"Tokopedia access token is not configured"
			),
			results: [],
		};
	}

	await enforceRateLimit("TOKOPEDIA");

	// Provision-gated Tokopedia affiliate search endpoint.
	// The live integration uses the verified partner contract documented in docs/marketplace-provider-setup.md.

	try {
		const params = new URLSearchParams({
			keyword: query,
			sort: "price_asc",
			page: "1",
			limit: String(limit),
		});

		const response = await fetch(
			`${TOKOPEDIA_API_HOST}/v1/product/search?${params}`,
			{
				headers: {
					Authorization: `Bearer ${accessToken}`,
					"Content-Type": "application/json",
				},
				signal: AbortSignal.timeout(10_000),
			}
		);

		if (response.status === 401 || response.status === 403) {
			return {
				status: createProviderStatus(
					"TOKOPEDIA",
					"CREDENTIAL_MISSING",
					"Tokopedia credentials were rejected"
				),
				results: [],
			};
		}

		if (response.status === 429) {
			return {
				status: createProviderStatus(
					"TOKOPEDIA",
					"RATE_LIMITED",
					"Tokopedia API rate limit reached"
				),
				results: [],
			};
		}

		if (!response.ok) {
			return {
				status: createProviderStatus(
					"TOKOPEDIA",
					"PROVIDER_ERROR",
					`Tokopedia provider error (${response.status})`
				),
				results: [],
			};
		}

		const data: unknown = await response.json();
		const products = z
			.object({ data: z.object({ products: z.array(TokopediaItemSchema) }) })
			.safeParse(data);

		if (!products.success) {
			return {
				status: createProviderStatus(
					"TOKOPEDIA",
					"PROVIDER_ERROR",
					"Tokopedia response format is invalid"
				),
				results: [],
			};
		}

		const results = products.data.data.products.map((item) => ({
			platform: "TOKOPEDIA" as Platform,
			externalId: String(item.product_id),
			title: item.name,
			price: item.price,
			originalPrice: item.original_price,
			url: item.url || `https://www.tokopedia.com/product/${item.product_id}`,
			sellerName: item.shop?.name,
			sellerRating: item.shop?.rating,
			stock: item.stock,
		}));

		if (results.length === 0) {
			return {
				status: createProviderStatus(
					"TOKOPEDIA",
					"NO_RESULTS",
					"No Tokopedia listings found"
				),
				results,
			};
		}

		return {
			status: createProviderStatus(
				"TOKOPEDIA",
				"OK",
				`${results.length} Tokopedia listing(s) found`
			),
			results,
		};
	} catch {
		return {
			status: createProviderStatus(
				"TOKOPEDIA",
				"PROVIDER_ERROR",
				"Tokopedia request failed"
			),
			results: [],
		};
	}
}

async function searchShopee(
	query: string,
	limit: number
): Promise<PlatformSearchResponse> {
	const auth = getShopeeAuthContext();
	if (!auth) {
		return {
			status: createProviderStatus(
				"SHOPEE",
				"CREDENTIAL_MISSING",
				"Shopee partner credentials are not configured"
			),
			results: [],
		};
	}

	await enforceRateLimit("SHOPEE");

	// Provision-gated Shopee Open Platform search endpoint.
	// The live integration uses the verified partner contract documented in docs/marketplace-provider-setup.md.

	try {
		const path = "/api/v2/product/search_item";
		const timestamp = Math.floor(Date.now() / 1000);
		const params = buildShopeeSignedParams({
			path,
			timestamp,
			auth,
		});

		params.set("keyword", query);
		params.set("limit", String(limit));
		params.set("sort_by", "price");

		const response = await fetch(`${SHOPEE_API_HOST}${path}?${params}`, {
			headers: {
				"Content-Type": "application/json",
			},
			signal: AbortSignal.timeout(10_000),
		});

		if (response.status === 401 || response.status === 403) {
			return {
				status: createProviderStatus(
					"SHOPEE",
					"CREDENTIAL_MISSING",
					"Shopee credentials were rejected"
				),
				results: [],
			};
		}

		if (response.status === 429) {
			return {
				status: createProviderStatus(
					"SHOPEE",
					"RATE_LIMITED",
					"Shopee API rate limit reached"
				),
				results: [],
			};
		}

		if (!response.ok) {
			return {
				status: createProviderStatus(
					"SHOPEE",
					"PROVIDER_ERROR",
					`Shopee provider error (${response.status})`
				),
				results: [],
			};
		}

		const data: unknown = await response.json();
		const products = z
			.object({
				response: z.object({ item: z.array(ShopeeItemSchema) }),
			})
			.safeParse(data);

		if (!products.success) {
			return {
				status: createProviderStatus(
					"SHOPEE",
					"PROVIDER_ERROR",
					"Shopee response format is invalid"
				),
				results: [],
			};
		}

		const results = products.data.response.item.map((item) => ({
			platform: "SHOPEE" as Platform,
			externalId: String(item.item_id),
			title: item.item_name,
			price: item.price,
			originalPrice: item.price_min,
			url: `https://shopee.co.id/product/${item.item_id}`,
			sellerRating: item.item_rating?.rating_star,
			stock: item.stock,
		}));

		if (results.length === 0) {
			return {
				status: createProviderStatus(
					"SHOPEE",
					"NO_RESULTS",
					"No Shopee listings found"
				),
				results,
			};
		}

		return {
			status: createProviderStatus(
				"SHOPEE",
				"OK",
				`${results.length} Shopee listing(s) found`
			),
			results,
		};
	} catch {
		return {
			status: createProviderStatus(
				"SHOPEE",
				"PROVIDER_ERROR",
				"Shopee request failed"
			),
			results: [],
		};
	}
}

async function getCachedListings(bookId: string) {
	const cutoff = new Date(Date.now() - CACHE_TTL_MS);
	return await prisma.marketplaceListing.findMany({
		where: {
			bookId,
			lastFetchedAt: { gte: cutoff },
		},
		orderBy: { price: "asc" },
	});
}

async function upsertListings(
	bookId: string,
	results: MarketplaceSearchResult[]
) {
	const operations = results.map((result) => {
		return prisma.marketplaceListing.upsert({
			where: {
				platform_externalId: {
					platform: result.platform,
					externalId: result.externalId,
				},
			},
			create: {
				bookId,
				platform: result.platform,
				externalId: result.externalId,
				title: result.title,
				price: result.price,
				originalPrice: result.originalPrice,
				url: result.url,
				affiliateUrl: result.affiliateUrl ?? null,
				sellerName: result.sellerName,
				sellerRating: result.sellerRating,
				stock: result.stock,
				lastFetchedAt: new Date(),
			},
			update: {
				title: result.title,
				price: result.price,
				originalPrice: result.originalPrice,
				url: result.url,
				affiliateUrl: result.affiliateUrl ?? null,
				sellerName: result.sellerName,
				sellerRating: result.sellerRating,
				stock: result.stock,
				lastFetchedAt: new Date(),
			},
		});
	});

	return await Promise.all(operations);
}

async function getTokopediaAffiliateLink(
	productUrl: string
): Promise<AffiliateLinkConversionResult> {
	const accessToken = getTokopediaAccessToken();
	if (!accessToken) {
		return {
			affiliateUrl: null,
			status: createAffiliateStatus(
				"TOKOPEDIA",
				"CREDENTIAL_MISSING",
				"Tokopedia affiliate access token is not configured"
			),
		};
	}

	await enforceRateLimit("TOKOPEDIA_AFFILIATE");

	try {
		const response = await fetch(`${TOKOPEDIA_API_HOST}/v1/link/convert`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${accessToken}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				product_url: productUrl,
			}),
			signal: AbortSignal.timeout(10_000),
		});

		if (response.status === 401 || response.status === 403) {
			return {
				affiliateUrl: null,
				status: createAffiliateStatus(
					"TOKOPEDIA",
					"CREDENTIAL_MISSING",
					"Tokopedia affiliate credentials were rejected"
				),
			};
		}

		if (response.status === 429) {
			return {
				affiliateUrl: null,
				status: createAffiliateStatus(
					"TOKOPEDIA",
					"RATE_LIMITED",
					"Tokopedia affiliate link conversion was rate limited"
				),
			};
		}

		if (!response.ok) {
			return {
				affiliateUrl: null,
				status: createAffiliateStatus(
					"TOKOPEDIA",
					"PROVIDER_ERROR",
					`Tokopedia affiliate conversion error (${response.status})`
				),
			};
		}

		const data: unknown = await response.json();
		const parsed = TokopediaAffiliateResponseSchema.safeParse(data);
		if (!parsed.success) {
			return {
				affiliateUrl: null,
				status: createAffiliateStatus(
					"TOKOPEDIA",
					"PROVIDER_ERROR",
					"Tokopedia affiliate conversion response is invalid"
				),
			};
		}

		return {
			affiliateUrl: parsed.data.data.affiliate_url,
		};
	} catch {
		return {
			affiliateUrl: null,
			status: createAffiliateStatus(
				"TOKOPEDIA",
				"PROVIDER_ERROR",
				"Tokopedia affiliate conversion request failed"
			),
		};
	}
}

async function getShopeeAffiliateLink(
	productUrl: string
): Promise<AffiliateLinkConversionResult> {
	const auth = getShopeeAuthContext();
	if (!auth) {
		return {
			affiliateUrl: null,
			status: createAffiliateStatus(
				"SHOPEE",
				"CREDENTIAL_MISSING",
				"Shopee partner credentials are not configured for affiliate conversion"
			),
		};
	}

	await enforceRateLimit("SHOPEE_AFFILIATE");

	try {
		const path = "/api/v2/affiliate/generate_link";
		const timestamp = Math.floor(Date.now() / 1000);
		const params = buildShopeeSignedParams({
			path,
			timestamp,
			auth,
		});

		const response = await fetch(`${SHOPEE_API_HOST}${path}?${params}`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				product_link: productUrl,
			}),
			signal: AbortSignal.timeout(10_000),
		});

		if (response.status === 401 || response.status === 403) {
			return {
				affiliateUrl: null,
				status: createAffiliateStatus(
					"SHOPEE",
					"CREDENTIAL_MISSING",
					"Shopee affiliate credentials were rejected"
				),
			};
		}

		if (response.status === 429) {
			return {
				affiliateUrl: null,
				status: createAffiliateStatus(
					"SHOPEE",
					"RATE_LIMITED",
					"Shopee affiliate link conversion was rate limited"
				),
			};
		}

		if (!response.ok) {
			return {
				affiliateUrl: null,
				status: createAffiliateStatus(
					"SHOPEE",
					"PROVIDER_ERROR",
					`Shopee affiliate conversion error (${response.status})`
				),
			};
		}

		const data: unknown = await response.json();
		const affiliateUrl = pickShopeeAffiliateLink(data);
		if (!affiliateUrl) {
			return {
				affiliateUrl: null,
				status: createAffiliateStatus(
					"SHOPEE",
					"PROVIDER_ERROR",
					"Shopee affiliate conversion response is invalid"
				),
			};
		}

		return {
			affiliateUrl,
		};
	} catch {
		return {
			affiliateUrl: null,
			status: createAffiliateStatus(
				"SHOPEE",
				"PROVIDER_ERROR",
				"Shopee affiliate conversion request failed"
			),
		};
	}
}

export async function getAffiliateLink(
	platform: Platform,
	productUrl: string
): Promise<AffiliateLinkConversionResult> {
	if (platform === "TOKOPEDIA") {
		return await getTokopediaAffiliateLink(productUrl);
	}

	return await getShopeeAffiliateLink(productUrl);
}

async function applyAffiliateLinks(
	providerResponses: PlatformSearchResponse[]
): Promise<PlatformSearchResponse[]> {
	const conversionEnabled = env.MARKETPLACE_INTEGRATION_MODE === "live";
	if (!conversionEnabled) {
		return providerResponses;
	}

	const transformedResponses = await Promise.all(
		providerResponses.map(async (providerResponse) => {
			if (
				providerResponse.status.code !== "OK" ||
				providerResponse.results.length === 0
			) {
				return providerResponse;
			}

			const convertedResults = await Promise.all(
				providerResponse.results.map(async (result) => {
					const conversion = await getAffiliateLink(
						result.platform,
						result.url
					);
					return {
						result: {
							...result,
							affiliateUrl: conversion.affiliateUrl ?? undefined,
						},
						status: conversion.status,
					};
				})
			);

			const successfulConversions = convertedResults.filter(
				(item) =>
					item.result.affiliateUrl && item.result.affiliateUrl.length > 0
			);
			const failedConversion = convertedResults.find((item) => item.status);

			const nextStatus =
				successfulConversions.length === 0 && failedConversion?.status
					? failedConversion.status
					: providerResponse.status;

			return {
				status: nextStatus,
				results: convertedResults.map((item) => item.result),
			};
		})
	);

	return transformedResponses;
}

export async function searchBooksOnPlatform(
	bookId: string,
	platform?: Platform,
	limit = 10
): Promise<MarketplaceSearchResult[]> {
	const { results } = await searchBooksOnPlatformWithStatus(
		bookId,
		platform,
		limit
	);

	return results;
}

export async function searchBooksOnPlatformWithStatus(
	bookId: string,
	platform?: Platform,
	limit = 10
): Promise<{
	results: MarketplaceSearchResult[];
	providerStatus: MarketplaceProviderStatus[];
}> {
	const book = await prisma.book.findUnique({
		where: { id: bookId },
		select: { title: true, isbn13: true, isbn10: true, authors: true },
	});
	const targetPlatforms = getTargetPlatforms(platform);

	if (!book) {
		return {
			results: [],
			providerStatus: targetPlatforms.map((targetPlatform) =>
				createProviderStatus(
					targetPlatform,
					"PROVIDER_ERROR",
					"Book metadata not found"
				)
			),
		};
	}

	const searchQuery =
		book.isbn13 ||
		book.isbn10 ||
		`${book.title} ${book.authors[0] || ""}`.trim();

	const providerResponses = await Promise.all(
		targetPlatforms.map((targetPlatform) => {
			if (targetPlatform === "TOKOPEDIA") {
				return searchTokopedia(searchQuery, limit);
			}

			return searchShopee(searchQuery, limit);
		})
	);
	const providerResponsesWithAffiliateLinks =
		await applyAffiliateLinks(providerResponses);

	const allResults = providerResponsesWithAffiliateLinks
		.flatMap((response) => response.results)
		.slice(0, limit * 2);

	if (allResults.length > 0) {
		await upsertListings(bookId, allResults);
	}

	return {
		results: allResults,
		providerStatus: providerResponsesWithAffiliateLinks.map(
			(response) => response.status
		),
	};
}

export async function getBookPricesWithStatus(
	bookId: string,
	platform?: Platform
): Promise<MarketplacePriceLookupResult> {
	const cached = await getCachedListings(bookId);
	const filtered = platform
		? cached.filter((listing) => listing.platform === platform)
		: cached;
	const targetPlatforms = getTargetPlatforms(platform);

	if (filtered.length > 0) {
		return {
			listings: filtered.map(normalizeCachedListing),
			providerStatus: targetPlatforms.map((targetPlatform) => {
				const hasListings = filtered.some(
					(listing) => listing.platform === targetPlatform
				);

				if (hasListings) {
					return createProviderStatus(
						targetPlatform,
						"OK",
						"Using cached listings"
					);
				}

				return createProviderStatus(
					targetPlatform,
					"NO_RESULTS",
					"No cached listings found"
				);
			}),
		};
	}

	const searchResult = await searchBooksOnPlatformWithStatus(bookId, platform);

	return {
		listings: searchResult.results.map((result) =>
			toTransientListing(bookId, result)
		),
		providerStatus: searchResult.providerStatus,
	};
}

export async function getBookPrices(bookId: string, platform?: Platform) {
	const { listings } = await getBookPricesWithStatus(bookId, platform);
	return listings;
}

async function clearStaleListings(bookId: string, platform?: Platform) {
	const cutoff = new Date(Date.now() - CACHE_TTL_MS);

	if (platform) {
		await prisma.marketplaceListing.deleteMany({
			where: {
				bookId,
				platform,
				lastFetchedAt: { lt: cutoff },
			},
		});
		return;
	}

	await prisma.marketplaceListing.deleteMany({
		where: {
			bookId,
			lastFetchedAt: { lt: cutoff },
		},
	});
}

export async function refreshListings(bookId: string, platform?: Platform) {
	await clearStaleListings(bookId, platform);
	return await searchBooksOnPlatform(bookId, platform);
}

export async function refreshListingsWithStatus(
	bookId: string,
	platform?: Platform
): Promise<MarketplacePriceLookupResult> {
	await clearStaleListings(bookId, platform);

	const searchResult = await searchBooksOnPlatformWithStatus(bookId, platform);

	return {
		listings: searchResult.results.map((result) =>
			toTransientListing(bookId, result)
		),
		providerStatus: searchResult.providerStatus,
	};
}
