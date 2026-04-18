import prisma from "@aksena/db";
import { LibraryType } from "@aksena/db/prisma/generated/enums";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { adminProcedure, protectedProcedure, publicProcedure } from "../index";
import { calculateDistance } from "../lib/geo";
import { getPaginationParams } from "../lib/pagination";

export const libraryRouter = {
	getAll: publicProcedure
		.input(
			z.object({
				type: z.string().optional(),
				province: z.string().optional(),
				city: z.string().optional(),
				lat: z.number().optional(),
				lng: z.number().optional(),
				radius: z.number().optional(),
				page: z.number().min(1).default(1),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input }) => {
			const where: Record<string, unknown> = {
				isActive: true,
			};

			if (input.type) {
				where.type = input.type;
			}

			if (input.province) {
				where.province = { contains: input.province, mode: "insensitive" };
			}

			if (input.city) {
				where.city = { contains: input.city, mode: "insensitive" };
			}

			const { skip, take } = getPaginationParams(input.page, input.limit);

			let libraries = await prisma.library.findMany({
				where,
				skip,
				take,
				orderBy: { visitCount: "desc" },
				include: {
					_count: {
						select: { reviews: true },
					},
				},
			});

			if (input.lat && input.lng && input.radius) {
				libraries = libraries.filter((lib) => {
					const distance = calculateDistance(
						input.lat as number,
						input.lng as number,
						lib.latitude,
						lib.longitude
					);
					return distance <= (input.radius ?? 50);
				});
			}

			const total = await prisma.library.count({ where });

			return {
				libraries,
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
			const library = await prisma.library.findUnique({
				where: { id: input.id },
				include: {
					collections: {
						take: 50,
						orderBy: { title: "asc" },
					},
					reviews: {
						include: {
							user: {
								select: {
									id: true,
									name: true,
									image: true,
								},
							},
						},
						orderBy: { createdAt: "desc" },
						take: 10,
					},
				},
			});

			if (!library) {
				throw new ORPCError("NOT_FOUND", {
					message: "Library not found",
				});
			}

			return library;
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
			const libraries = await prisma.library.findMany({
				where: { isActive: true },
				orderBy: { visitCount: "desc" },
			});

			const nearby = libraries
				.map((lib) => ({
					...lib,
					distance: calculateDistance(
						input.lat,
						input.lng,
						lib.latitude,
						lib.longitude
					),
				}))
				.filter((lib) => lib.distance <= input.radius)
				.sort((a, b) => a.distance - b.distance)
				.slice(0, input.limit);

			return nearby;
		}),

	search: publicProcedure
		.input(
			z.object({
				query: z.string(),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input }) => {
			return await prisma.library.findMany({
				where: {
					isActive: true,
					OR: [
						{ name: { contains: input.query, mode: "insensitive" } },
						{ city: { contains: input.query, mode: "insensitive" } },
						{ province: { contains: input.query, mode: "insensitive" } },
						{ address: { contains: input.query, mode: "insensitive" } },
					],
				},
				take: input.limit,
				orderBy: { visitCount: "desc" },
				select: {
					id: true,
					name: true,
					type: true,
					address: true,
					city: true,
					province: true,
					latitude: true,
					longitude: true,
					phone: true,
					rating: true,
				},
			});
		}),

	incrementVisit: protectedProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input }) => {
			return await prisma.library.update({
				where: { id: input.id },
				data: { visitCount: { increment: 1 } },
			});
		}),

	review: protectedProcedure
		.input(
			z.object({
				libraryId: z.string(),
				rating: z.number().min(1).max(5),
				review: z.string().optional(),
				visitDate: z.date().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", {
					message: "Unauthorized",
				});
			}

			const existing = await prisma.libraryReview.findFirst({
				where: {
					libraryId: input.libraryId,
					userId,
				},
			});

			if (existing) {
				throw new ORPCError("CONFLICT", {
					message: "You have already reviewed this library",
				});
			}

			const review = await prisma.libraryReview.create({
				data: {
					libraryId: input.libraryId,
					userId,
					rating: input.rating,
					review: input.review,
					visitDate: input.visitDate,
				},
			});

			const aggregate = await prisma.libraryReview.aggregate({
				where: { libraryId: input.libraryId },
				_avg: { rating: true },
				_count: { rating: true },
			});

			await prisma.library.update({
				where: { id: input.libraryId },
				data: {
					rating: aggregate._avg.rating ?? 0,
					reviewCount: aggregate._count.rating,
				},
			});

			return review;
		}),

	update: adminProcedure
		.input(
			z.object({
				id: z.string(),
				name: z.string().optional(),
				type: z.nativeEnum(LibraryType).optional(),
				address: z.string().optional(),
				city: z.string().optional(),
				province: z.string().optional(),
				postalCode: z.string().optional(),
				phone: z.string().optional(),
				email: z.string().optional(),
				website: z.string().optional(),
				description: z.string().optional(),
				openingHours: z.any().optional(),
				services: z.array(z.string()).optional(),
				facilities: z.array(z.string()).optional(),
				imageUrl: z.string().optional(),
				isActive: z.boolean().optional(),
				isVerified: z.boolean().optional(),
				latitude: z.number().optional(),
				longitude: z.number().optional(),
			})
		)
		.handler(async ({ input }) => {
			const { id, ...data } = input;

			const library = await prisma.library.findUnique({
				where: { id },
			});

			if (!library) {
				throw new ORPCError("NOT_FOUND", {
					message: "Library not found",
				});
			}

			return prisma.library.update({
				where: { id },
				data,
			});
		}),

	delete: adminProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input }) => {
			const library = await prisma.library.findUnique({
				where: { id: input.id },
			});

			if (!library) {
				throw new ORPCError("NOT_FOUND", {
					message: "Library not found",
				});
			}

			await prisma.library.delete({
				where: { id: input.id },
			});

			return { success: true };
		}),

	updateReview: protectedProcedure
		.input(
			z.object({
				reviewId: z.string(),
				rating: z.number().min(1).max(5).optional(),
				review: z.string().max(5000).optional(),
				visitDate: z.date().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const existing = await prisma.libraryReview.findUnique({
				where: { id: input.reviewId },
			});

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Review not found",
				});
			}

			if (existing.userId !== userId) {
				throw new ORPCError("FORBIDDEN", {
					message: "You can only edit your own reviews",
				});
			}

			const { reviewId, ...data } = input;

			const updated = await prisma.libraryReview.update({
				where: { id: reviewId },
				data,
			});

			const aggregate = await prisma.libraryReview.aggregate({
				where: { libraryId: existing.libraryId },
				_avg: { rating: true },
			});

			await prisma.library.update({
				where: { id: existing.libraryId },
				data: {
					rating: aggregate._avg.rating ?? 0,
				},
			});

			return updated;
		}),
};
