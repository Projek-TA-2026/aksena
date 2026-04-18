import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import type {
	MarketplaceProviderStatus,
	MarketplaceSearchResult,
} from "../services/marketplace";
import {
	getBookPricesWithStatus,
	refreshListingsWithStatus,
	searchBooksOnPlatform,
} from "../services/marketplace";

type Platform = "TOKOPEDIA" | "SHOPEE";

function serializeListing(listing: {
	id: string;
	platform: Platform;
	title: string;
	price: number;
	originalPrice?: number | null;
	url: string;
	affiliateUrl?: string | null;
	sellerName?: string | null;
	sellerRating?: number | null;
	stock?: number | null;
	lastFetchedAt: Date;
}) {
	return {
		id: listing.id,
		platform: listing.platform,
		title: listing.title,
		price: listing.price,
		originalPrice: listing.originalPrice ?? null,
		url: listing.url,
		affiliateUrl: listing.affiliateUrl ?? null,
		sellerName: listing.sellerName ?? null,
		sellerRating: listing.sellerRating ?? null,
		stock: listing.stock ?? null,
		lastFetchedAt: listing.lastFetchedAt.toISOString(),
	};
}

function serializeSearchResult(result: MarketplaceSearchResult) {
	return {
		platform: result.platform,
		externalId: result.externalId,
		title: result.title,
		price: result.price,
		originalPrice: result.originalPrice ?? null,
		url: result.url,
		affiliateUrl: result.affiliateUrl ?? null,
		sellerName: result.sellerName ?? null,
		sellerRating: result.sellerRating ?? null,
		stock: result.stock ?? null,
	};
}

function serializeProviderStatus(status: MarketplaceProviderStatus) {
	return {
		platform: status.platform,
		code: status.code,
		message: status.message ?? null,
	};
}

export const marketplaceRouter = {
	searchBook: publicProcedure
		.input(
			z.object({
				bookId: z.string().min(1),
				platform: z.enum(["TOKOPEDIA", "SHOPEE"]).optional(),
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			const book = await prisma.book.findUnique({
				where: { id: input.bookId },
				select: { id: true },
			});

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			const results = await searchBooksOnPlatform(
				input.bookId,
				input.platform,
				input.limit
			);

			return results.map(serializeSearchResult);
		}),

	getPrices: publicProcedure
		.input(
			z.object({
				bookId: z.string().min(1),
				platform: z.enum(["TOKOPEDIA", "SHOPEE"]).optional(),
			})
		)
		.handler(async ({ input }) => {
			const result = await getBookPricesWithStatus(
				input.bookId,
				input.platform
			);

			return {
				listings: result.listings.map(serializeListing),
				providerStatus: result.providerStatus.map(serializeProviderStatus),
			};
		}),

	refreshPrices: protectedProcedure
		.input(
			z.object({
				bookId: z.string().min(1),
				platform: z.enum(["TOKOPEDIA", "SHOPEE"]).optional(),
			})
		)
		.handler(async ({ input }) => {
			const book = await prisma.book.findUnique({
				where: { id: input.bookId },
				select: { id: true },
			});

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			const result = await refreshListingsWithStatus(
				input.bookId,
				input.platform
			);

			return {
				listings: result.listings.map(serializeListing),
				providerStatus: result.providerStatus.map(serializeProviderStatus),
			};
		}),
};
