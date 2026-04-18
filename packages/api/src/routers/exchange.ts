import { randomUUID } from "node:crypto";
import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { calculateDistance } from "../lib/geo";
import { getPaginationParams } from "../lib/pagination";
import {
	getClientFingerprint,
	isWithinRequestDedupeWindow,
} from "../lib/request-dedupe";
import { SANITIZE_LIMITS } from "../lib/sanitize";
import {
	deleteExchangeImageByPublicId,
	resolveExchangeImagePublicIds,
} from "../services/cloudinary";
import { awardPoints } from "../services/points";

const ANON_EXCHANGE_VIEW_DEDUPE_WINDOW_MS = 30_000;

function createQrCodeToken(): string {
	return randomUUID();
}

export function getExchangeCompletionVerificationError({
	activeQrCodeToken,
	providedVerificationToken,
}: {
	activeQrCodeToken: string | null;
	providedVerificationToken?: string;
}): string | null {
	if (activeQrCodeToken && !providedVerificationToken) {
		return "QR verification required before completion. Verify the meetup QR code first.";
	}

	if (
		activeQrCodeToken &&
		providedVerificationToken &&
		providedVerificationToken !== activeQrCodeToken
	) {
		return "Invalid completion token";
	}

	return null;
}

function obfuscateCoordinates(
	lat: number,
	lng: number
): { lat: number; lng: number } {
	const latOffset = (Math.random() - 0.5) * 0.01;
	const lngOffset = (Math.random() - 0.5) * 0.01;
	return {
		lat: lat + latOffset,
		lng: lng + lngOffset,
	};
}

async function cleanupExchangeImages({
	imagePublicIds,
	imageUrls,
}: {
	imagePublicIds: string[];
	imageUrls: string[];
}): Promise<void> {
	const publicIds = resolveExchangeImagePublicIds({
		imagePublicIds,
		imageUrls,
	});

	if (publicIds.length === 0) {
		return;
	}

	await Promise.allSettled(
		publicIds.map((publicId) => deleteExchangeImageByPublicId(publicId))
	);
}

export const exchangeRouter = {
	getAll: publicProcedure
		.input(
			z.object({
				type: z.enum(["DONATION", "EXCHANGE", "BOTH"]).optional(),
				city: z.string().optional(),
				page: z.number().min(1).default(1),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input }) => {
			const where: Record<string, unknown> = {
				status: "ACTIVE",
			};

			if (input.type) {
				where.type = { in: [input.type, "BOTH"] };
			}

			if (input.city) {
				where.location = { contains: input.city, mode: "insensitive" };
			}

			const { skip, take } = getPaginationParams(input.page, input.limit);

			const [exchanges, total] = await Promise.all([
				prisma.exchange.findMany({
					where,
					skip,
					take,
					orderBy: { createdAt: "desc" },
					include: {
						owner: {
							select: {
								id: true,
								name: true,
								image: true,
							},
						},
						books: {
							include: {
								book: {
									select: {
										id: true,
										coverUrl: true,
									},
								},
							},
						},
					},
				}),
				prisma.exchange.count({ where }),
			]);

			return {
				exchanges,
				pagination: {
					page: input.page,
					limit: input.limit,
					total,
					totalPages: Math.ceil(total / input.limit),
				},
			};
		}),

	getById: publicProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input }) => {
			const exchange = await prisma.exchange.findUnique({
				where: { id: input.id },
				include: {
					owner: {
						select: {
							id: true,
							name: true,
							image: true,
						},
					},
					books: true,
					requests: {
						include: {
							requester: {
								select: {
									id: true,
									name: true,
									image: true,
								},
							},
						},
						orderBy: { createdAt: "desc" },
					},
				},
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", {
					message: "Exchange not found",
				});
			}

			return exchange;
		}),

	create: protectedProcedure
		.input(
			z.object({
				type: z.enum(["DONATION", "EXCHANGE", "BOTH"]),
				title: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.TITLE)
					.transform((s) => s.trim()),
				description: z
					.string()
					.max(SANITIZE_LIMITS.DESCRIPTION)
					.transform((s) => s?.trim())
					.optional(),
				condition: z
					.enum(["LIKE_NEW", "VERY_GOOD", "GOOD", "ACCEPTABLE"])
					.default("GOOD"),
				isFree: z.boolean().default(false),
				pointsPrice: z.number().min(0).optional(),
				location: z
					.string()
					.max(SANITIZE_LIMITS.LOCATION)
					.transform((s) => s?.trim())
					.optional(),
				latitude: z.number().min(-90).max(90).optional(),
				longitude: z.number().min(-180).max(180).optional(),
				showExactLocation: z.boolean().default(false),
				notes: z
					.string()
					.max(SANITIZE_LIMITS.NOTES)
					.transform((s) => s?.trim())
					.optional(),
				bookIds: z.array(z.string()).optional(),
				bookTitles: z.array(z.string().max(SANITIZE_LIMITS.TITLE)).optional(),
				bookAuthors: z.array(z.string().max(SANITIZE_LIMITS.NAME)).optional(),
				imageUrls: z.array(z.string().max(500)).optional(),
				imagePublicIds: z.array(z.string().max(255)).optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const exchange = await prisma.exchange.create({
				data: {
					ownerId: userId,
					type: input.type,
					title: input.title,
					description: input.description,
					condition: input.condition,
					isFree: input.isFree,
					pointsPrice: input.isFree ? null : input.pointsPrice,
					location: input.location,
					latitude: input.latitude,
					longitude: input.longitude,
					showExactLocation: input.showExactLocation,
					notes: input.notes,
					imageUrls: input.imageUrls || [],
					imagePublicIds: input.imagePublicIds || [],
					books: input.bookIds
						? {
								create: input.bookIds.map((bookId, index) => ({
									bookId,
									title: input.bookTitles?.[index] || "",
									author: input.bookAuthors?.[index],
								})),
							}
						: undefined,
				},
				include: {
					owner: {
						select: {
							id: true,
							name: true,
							image: true,
						},
					},
					books: true,
				},
			});

			return exchange;
		}),

	request: protectedProcedure
		.input(
			z.object({
				exchangeId: z.string(),
				message: z
					.string()
					.max(SANITIZE_LIMITS.NOTES)
					.transform((s) => s?.trim())
					.optional(),
				pointsOffered: z.number().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const exchange = await prisma.exchange.findUnique({
				where: { id: input.exchangeId },
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", {
					message: "Exchange not found",
				});
			}

			if (exchange.ownerId === userId) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Cannot request your own exchange",
				});
			}

			if (exchange.status !== "ACTIVE") {
				throw new ORPCError("BAD_REQUEST", {
					message: "This exchange is no longer active",
				});
			}

			return prisma.exchangeRequest.create({
				data: {
					exchangeId: input.exchangeId,
					requesterId: userId,
					message: input.message,
					pointsOffered: input.pointsOffered,
				},
			});
		}),

	respondToRequest: protectedProcedure
		.input(
			z.object({
				requestId: z.string(),
				action: z.enum(["ACCEPT", "REJECT"]),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const request = await prisma.exchangeRequest.findUnique({
				where: { id: input.requestId },
				include: {
					exchange: true,
				},
			});

			if (!request) {
				throw new ORPCError("NOT_FOUND", {
					message: "Request not found",
				});
			}

			if (request.exchange.ownerId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the exchange owner can respond to requests",
				});
			}

			if (input.action === "ACCEPT") {
				await prisma.exchange.update({
					where: { id: request.exchangeId },
					data: {
						status: "RESERVED",
						qrCodeToken: createQrCodeToken(),
					},
				});
			}

			return prisma.exchangeRequest.update({
				where: { id: input.requestId },
				data: {
					status: input.action === "ACCEPT" ? "ACCEPTED" : "REJECTED",
					respondedAt: new Date(),
				},
			});
		}),

	verifyQrCode: protectedProcedure
		.input(
			z.object({
				exchangeId: z.string(),
				token: z.string().min(1),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const exchange = await prisma.exchange.findUnique({
				where: { id: input.exchangeId },
				include: {
					requests: {
						where: { status: "ACCEPTED" },
						select: { id: true, requesterId: true },
					},
				},
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", {
					message: "Exchange not found",
				});
			}

			const acceptedRequest = exchange.requests[0];
			if (!acceptedRequest) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Exchange has no accepted request",
				});
			}

			const isParticipant =
				exchange.ownerId === userId || acceptedRequest.requesterId === userId;

			if (!isParticipant) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only exchange participants can verify QR codes",
				});
			}

			if (exchange.status !== "RESERVED") {
				throw new ORPCError("BAD_REQUEST", {
					message: "QR verification is only available for reserved exchanges",
				});
			}

			if (!(exchange.qrCodeToken && exchange.qrCodeToken === input.token)) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Invalid QR token",
				});
			}

			const nextToken = createQrCodeToken();

			await prisma.exchange.update({
				where: { id: input.exchangeId },
				data: { qrCodeToken: nextToken },
			});

			return {
				verified: true,
				exchangeId: input.exchangeId,
				completionToken: nextToken,
			};
		}),

	complete: protectedProcedure
		.input(
			z.object({
				exchangeId: z.string(),
				requestId: z.string(),
				verificationToken: z.string().optional(),
				rating: z.number().min(1).max(5).optional(),
				review: z
					.string()
					.max(SANITIZE_LIMITS.REVIEW)
					.transform((s) => s?.trim())
					.optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const exchange = await prisma.exchange.findUnique({
				where: { id: input.exchangeId },
				include: { requests: true, books: true },
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", {
					message: "Exchange not found",
				});
			}

			const request = exchange.requests.find((r) => r.id === input.requestId);
			if (!request) {
				throw new ORPCError("NOT_FOUND", {
					message: "Request not found",
				});
			}

			if (exchange.status !== "RESERVED") {
				throw new ORPCError("BAD_REQUEST", {
					message: "Only reserved exchanges can be completed",
				});
			}

			if (exchange.ownerId !== userId && request.requesterId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only exchange participants can complete the exchange",
				});
			}

			const completionVerificationError =
				getExchangeCompletionVerificationError({
					activeQrCodeToken: exchange.qrCodeToken,
					providedVerificationToken: input.verificationToken,
				});

			if (completionVerificationError) {
				throw new ORPCError("BAD_REQUEST", {
					message: completionVerificationError,
				});
			}

			const otherUserId =
				exchange.ownerId === userId ? request.requesterId : exchange.ownerId;
			const bookTitles = exchange.books.map((b) => b.title).join(", ");

			const result = await prisma.$transaction(async (tx) => {
				await tx.exchange.update({
					where: { id: input.exchangeId },
					data: {
						status: "COMPLETED",
						completedAt: new Date(),
						qrCodeToken: null,
					},
				});

				await tx.exchangeRequest.update({
					where: { id: input.requestId },
					data: { status: "COMPLETED" },
				});

				const history = await tx.exchangeHistory.create({
					data: {
						exchangeId: input.exchangeId,
						fromUserId: userId,
						toUserId: otherUserId,
						bookTitle: bookTitles || exchange.title,
						exchangeType: exchange.type,
						pointsAmount: request.pointsOffered,
						ratingGiven: input.rating,
						review: input.review,
					},
				});

				return history;
			});

			const POINTS_PER_COMPLETION = 50;

			await awardPoints({
				userId: exchange.ownerId,
				amount: POINTS_PER_COMPLETION,
				type: "EXCHANGE_COMPLETED",
				description: `Points earned for completing exchange: ${exchange.title}`,
				referenceId: input.exchangeId,
				referenceType: "exchange",
			});

			await awardPoints({
				userId: request.requesterId,
				amount: POINTS_PER_COMPLETION,
				type: "EXCHANGE_COMPLETED",
				description: `Points earned for completing exchange: ${exchange.title}`,
				referenceId: input.exchangeId,
				referenceType: "exchange",
			});

			return result;
		}),

	cancel: protectedProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const exchange = await prisma.exchange.findUnique({
				where: { id: input.id },
				select: {
					id: true,
					ownerId: true,
					imageUrls: true,
					imagePublicIds: true,
				},
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", {
					message: "Exchange not found",
				});
			}

			if (exchange.ownerId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the exchange owner can cancel",
				});
			}

			const cancelledExchange = await prisma.exchange.update({
				where: { id: input.id },
				data: { status: "CANCELLED", qrCodeToken: null },
			});

			await cleanupExchangeImages({
				imagePublicIds: exchange.imagePublicIds,
				imageUrls: exchange.imageUrls,
			});

			return cancelledExchange;
		}),

	delete: protectedProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const exchange = await prisma.exchange.findUnique({
				where: { id: input.id },
				select: {
					id: true,
					ownerId: true,
					status: true,
					imageUrls: true,
					imagePublicIds: true,
				},
			});

			if (!exchange) {
				throw new ORPCError("NOT_FOUND", {
					message: "Exchange not found",
				});
			}

			if (exchange.ownerId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Only the exchange owner can delete",
				});
			}

			if (exchange.status === "RESERVED") {
				throw new ORPCError("BAD_REQUEST", {
					message: "Cannot delete a reserved exchange",
				});
			}

			const deletedExchange = await prisma.exchange.delete({
				where: { id: input.id },
			});

			await cleanupExchangeImages({
				imagePublicIds: exchange.imagePublicIds,
				imageUrls: exchange.imageUrls,
			});

			return deletedExchange;
		}),

	getMyExchanges: protectedProcedure
		.input(
			z.object({
				status: z
					.enum(["PENDING", "ACTIVE", "RESERVED", "COMPLETED", "CANCELLED"])
					.optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const where: Record<string, unknown> = { ownerId: userId };
			if (input.status) {
				where.status = input.status;
			}

			return await prisma.exchange.findMany({
				where,
				orderBy: { createdAt: "desc" },
				include: {
					books: true,
					_count: {
						select: { requests: true },
					},
				},
			});
		}),

	getMyRequests: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const myExchanges = await prisma.exchange.findMany({
			where: { ownerId: userId },
			select: { id: true },
		});

		const exchangeIds = myExchanges.map((e) => e.id);

		return await prisma.exchangeRequest.findMany({
			where: {
				exchangeId: { in: exchangeIds },
			},
			include: {
				exchange: {
					include: {
						books: true,
						owner: {
							select: {
								id: true,
								name: true,
								image: true,
							},
						},
					},
				},
				requester: {
					select: {
						id: true,
						name: true,
						image: true,
					},
				},
			},
			orderBy: { createdAt: "desc" },
		});
	}),

	getMostWanted: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(20).default(5),
			})
		)
		.handler(async ({ input }) => {
			const grouped = await prisma.exchangeBook.groupBy({
				by: ["title", "author", "bookId"],
				_count: {
					exchangeId: true,
				},
				orderBy: {
					_count: {
						exchangeId: "desc",
					},
				},
				take: input.limit,
			});

			const bookIds = grouped
				.map((g) => g.bookId)
				.filter((id): id is string => id !== null);

			const books =
				bookIds.length > 0
					? await prisma.book.findMany({
							where: { id: { in: bookIds } },
							select: { id: true, coverUrl: true },
						})
					: [];

			const coverMap = new Map(books.map((b) => [b.id, b.coverUrl]));

			return grouped.map((item) => ({
				...item,
				coverUrl: item.bookId ? (coverMap.get(item.bookId) ?? null) : null,
			}));
		}),

	getNearby: publicProcedure
		.input(
			z.object({
				lat: z.number(),
				lng: z.number(),
				radius: z.number().default(50),
				limit: z.number().min(1).max(100).default(20),
			})
		)
		.handler(async ({ input }) => {
			const exchanges = await prisma.exchange.findMany({
				where: { status: "ACTIVE" },
				include: {
					owner: { select: { id: true, name: true, image: true } },
					books: true,
				},
			});

			return exchanges
				.map((ex) => {
					const casted = ex as unknown as {
						latitude?: number | null;
						longitude?: number | null;
						showExactLocation?: boolean | null;
					};
					const latitude = casted.latitude;
					const longitude = casted.longitude;
					const showExact = casted.showExactLocation ?? false;

					if (!(latitude && longitude)) {
						return { ...ex, distance: 9999, isLocationApproximate: false };
					}

					const distance = calculateDistance(
						input.lat,
						input.lng,
						latitude,
						longitude
					);

					if (!showExact) {
						const obfuscated = obfuscateCoordinates(latitude, longitude);
						return {
							...ex,
							latitude: obfuscated.lat,
							longitude: obfuscated.lng,
							distance,
							isLocationApproximate: true,
						};
					}

					return {
						...ex,
						distance,
						isLocationApproximate: false,
					};
				})
				.filter((ex) => ex.distance <= input.radius)
				.sort((a, b) => a.distance - b.distance)
				.slice(0, input.limit);
		}),

	update: protectedProcedure
		.input(
			z.object({
				id: z.string(),
				data: z.object({
					title: z
						.string()
						.min(3)
						.max(SANITIZE_LIMITS.TITLE)
						.transform((s) => s.trim())
						.optional(),
					description: z
						.string()
						.max(SANITIZE_LIMITS.DESCRIPTION)
						.transform((s) => s?.trim())
						.optional(),
					condition: z
						.enum(["LIKE_NEW", "VERY_GOOD", "GOOD", "ACCEPTABLE"])
						.optional(),
					isFree: z.boolean().optional(),
					pointsPrice: z.number().min(0).optional(),
					location: z
						.string()
						.max(SANITIZE_LIMITS.LOCATION)
						.transform((s) => s?.trim())
						.optional(),
					latitude: z.number().min(-90).max(90).optional(),
					longitude: z.number().min(-180).max(180).optional(),
					showExactLocation: z.boolean().optional(),
					notes: z
						.string()
						.max(SANITIZE_LIMITS.NOTES)
						.transform((s) => s?.trim())
						.optional(),
					status: z.enum(["PENDING", "ACTIVE", "RESERVED"]).optional(),
				}),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const existing = await prisma.exchange.findUnique({
				where: { id: input.id },
			});

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Exchange not found",
				});
			}

			if (existing.ownerId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "Not authorized",
				});
			}

			if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
				throw new ORPCError("BAD_REQUEST", {
					message: "Cannot update completed/cancelled exchange",
				});
			}

			return prisma.exchange.update({
				where: { id: input.id },
				data: input.data,
				include: { books: true },
			});
		}),

	incrementViews: publicProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input, context }) => {
			const fingerprint = getClientFingerprint(context.headers);
			const shouldSkipIncrement = isWithinRequestDedupeWindow({
				namespace: "exchange-view",
				resourceId: input.id,
				fingerprint,
				windowMs: ANON_EXCHANGE_VIEW_DEDUPE_WINDOW_MS,
			});

			if (shouldSkipIncrement) {
				const existing = await prisma.exchange.findUnique({
					where: { id: input.id },
					select: { viewsCount: true },
				});

				if (!existing) {
					throw new ORPCError("NOT_FOUND", {
						message: "Exchange not found",
					});
				}

				return { viewed: false, viewsCount: existing.viewsCount };
			}

			const exchange = await prisma.exchange.update({
				where: { id: input.id },
				data: { viewsCount: { increment: 1 } },
				select: { viewsCount: true },
			});

			return { viewed: true, viewsCount: exchange.viewsCount };
		}),
};
