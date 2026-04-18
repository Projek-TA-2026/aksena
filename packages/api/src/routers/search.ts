import prisma from "@aksena/db";
import z from "zod";

import { publicProcedure } from "../index";

const baseSearchSchema = z.object({
	query: z
		.string()
		.min(1)
		.max(100)
		.transform((s) => s.trim()),
});

const paginatedSearchSchema = baseSearchSchema.extend({
	page: z.number().min(1).default(1),
	limit: z.number().min(1).max(50).default(20),
});

export const searchRouter = {
	unifiedSearch: publicProcedure
		.input(
			baseSearchSchema.extend({
				limit: z.number().min(1).max(20).default(5),
			})
		)
		.handler(async ({ input }) => {
			const { query, limit } = input;

			const [books, posts, clubs, readingGroups, users, libraries] =
				await Promise.all([
					prisma.book.findMany({
						where: {
							OR: [
								{ title: { contains: query, mode: "insensitive" } },
								{ authors: { hasSome: [query] } },
								{ isbn10: { contains: query } },
								{ isbn13: { contains: query } },
							],
						},
						take: limit,
						orderBy: [{ ratingCount: "desc" }, { averageRating: "desc" }],
						select: {
							id: true,
							title: true,
							authors: true,
							coverUrl: true,
							averageRating: true,
							ratingCount: true,
							genres: true,
						},
					}),
					prisma.post.findMany({
						where: {
							OR: [
								{ title: { contains: query, mode: "insensitive" } },
								{ content: { contains: query, mode: "insensitive" } },
							],
						},
						take: limit,
						orderBy: { createdAt: "desc" },
						select: {
							id: true,
							title: true,
							content: true,
							likesCount: true,
							_count: { select: { comments: true } },
							author: { select: { id: true, name: true, image: true } },
							createdAt: true,
						},
					}),
					prisma.club.findMany({
						where: {
							isPrivate: false,
							OR: [
								{ name: { contains: query, mode: "insensitive" } },
								{ description: { contains: query, mode: "insensitive" } },
							],
						},
						take: limit,
						orderBy: { memberCount: "desc" },
						select: {
							id: true,
							name: true,
							description: true,
							image: true,
							memberCount: true,
							category: true,
							slug: true,
						},
					}),
					prisma.readingGroup.findMany({
						where: {
							status: "ACTIVE",
							OR: [
								{ name: { contains: query, mode: "insensitive" } },
								{ description: { contains: query, mode: "insensitive" } },
							],
						},
						take: limit,
						orderBy: { createdAt: "desc" },
						select: {
							id: true,
							name: true,
							description: true,
							book: {
								select: { id: true, title: true, coverUrl: true },
							},
							_count: { select: { members: true } },
						},
					}),
					prisma.user.findMany({
						where: {
							OR: [
								{ name: { contains: query, mode: "insensitive" } },
								{ bio: { contains: query, mode: "insensitive" } },
							],
						},
						take: limit,
						select: {
							id: true,
							name: true,
							image: true,
							bio: true,
						},
					}),
					prisma.library.findMany({
						where: {
							isActive: true,
							OR: [
								{ name: { contains: query, mode: "insensitive" } },
								{ city: { contains: query, mode: "insensitive" } },
								{ province: { contains: query, mode: "insensitive" } },
								{ address: { contains: query, mode: "insensitive" } },
							],
						},
						take: limit,
						orderBy: { visitCount: "desc" },
						select: {
							id: true,
							name: true,
							type: true,
							city: true,
							province: true,
							rating: true,
						},
					}),
				]);

			return { books, posts, clubs, readingGroups, users, libraries };
		}),

	searchBooks: publicProcedure
		.input(
			paginatedSearchSchema.extend({
				genre: z.string().optional(),
				yearFrom: z.number().optional(),
				yearTo: z.number().optional(),
				ratingMin: z.number().min(0).max(5).optional(),
			})
		)
		.handler(async ({ input }) => {
			const { query, page, limit, genre, yearFrom, yearTo, ratingMin } = input;

			const where: Record<string, unknown> = {
				OR: [
					{ title: { contains: query, mode: "insensitive" } },
					{ authors: { hasSome: [query] } },
					{ isbn10: { contains: query } },
					{ isbn13: { contains: query } },
					{ description: { contains: query, mode: "insensitive" } },
				],
			};

			if (genre) {
				where.genres = { has: genre };
			}

			if (yearFrom || yearTo) {
				where.publishedYear = {};
				if (yearFrom) {
					(where.publishedYear as Record<string, number>).gte = yearFrom;
				}
				if (yearTo) {
					(where.publishedYear as Record<string, number>).lte = yearTo;
				}
			}

			if (ratingMin) {
				where.averageRating = { gte: ratingMin };
			}

			const [books, total] = await Promise.all([
				prisma.book.findMany({
					where,
					skip: (page - 1) * limit,
					take: limit,
					orderBy: [{ ratingCount: "desc" }, { averageRating: "desc" }],
					select: {
						id: true,
						title: true,
						subtitle: true,
						authors: true,
						coverUrl: true,
						averageRating: true,
						ratingCount: true,
						publishedYear: true,
						genres: true,
						pageCount: true,
						language: true,
					},
				}),
				prisma.book.count({ where }),
			]);

			return {
				books,
				pagination: {
					page,
					limit,
					total,
					totalPages: Math.ceil(total / limit),
				},
			};
		}),

	searchCommunity: publicProcedure
		.input(
			paginatedSearchSchema.extend({
				type: z.enum(["all", "posts", "clubs", "groups"]).default("all"),
			})
		)
		.handler(async ({ input }) => {
			const { query, page, limit, type } = input;
			const offset = (page - 1) * limit;

			const posts =
				type === "all" || type === "posts"
					? await prisma.post.findMany({
							where: {
								OR: [
									{ title: { contains: query, mode: "insensitive" } },
									{ content: { contains: query, mode: "insensitive" } },
								],
							},
							take: type === "all" ? Math.min(limit, 10) : limit,
							skip: type === "all" ? 0 : offset,
							orderBy: { createdAt: "desc" },
							select: {
								id: true,
								title: true,
								content: true,
								likesCount: true,
								createdAt: true,
								author: { select: { id: true, name: true, image: true } },
								_count: { select: { comments: true } },
							},
						})
					: [];

			const clubs =
				type === "all" || type === "clubs"
					? await prisma.club.findMany({
							where: {
								isPrivate: false,
								OR: [
									{ name: { contains: query, mode: "insensitive" } },
									{ description: { contains: query, mode: "insensitive" } },
								],
							},
							take: type === "all" ? Math.min(limit, 10) : limit,
							skip: type === "all" ? 0 : offset,
							orderBy: { memberCount: "desc" },
							select: {
								id: true,
								name: true,
								description: true,
								image: true,
								memberCount: true,
								category: true,
								slug: true,
							},
						})
					: [];

			const readingGroups =
				type === "all" || type === "groups"
					? await prisma.readingGroup.findMany({
							where: {
								status: "ACTIVE",
								OR: [
									{ name: { contains: query, mode: "insensitive" } },
									{ description: { contains: query, mode: "insensitive" } },
								],
							},
							take: type === "all" ? Math.min(limit, 10) : limit,
							skip: type === "all" ? 0 : offset,
							orderBy: { createdAt: "desc" },
							select: {
								id: true,
								name: true,
								description: true,
								book: {
									select: { id: true, title: true, coverUrl: true },
								},
								_count: { select: { members: true } },
							},
						})
					: [];

			return { posts, clubs, readingGroups };
		}),

	searchUsers: publicProcedure
		.input(paginatedSearchSchema)
		.handler(async ({ input }) => {
			const { query, page, limit } = input;

			const where = {
				OR: [
					{ name: { contains: query, mode: "insensitive" as const } },
					{ bio: { contains: query, mode: "insensitive" as const } },
					{ username: { contains: query, mode: "insensitive" as const } },
				],
			};

			const [users, total] = await Promise.all([
				prisma.user.findMany({
					where,
					skip: (page - 1) * limit,
					take: limit,
					select: {
						id: true,
						name: true,
						image: true,
						bio: true,
						location: true,
						username: true,
						createdAt: true,
					},
				}),
				prisma.user.count({ where }),
			]);

			return {
				users,
				pagination: {
					page,
					limit,
					total,
					totalPages: Math.ceil(total / limit),
				},
			};
		}),

	searchSuggestions: publicProcedure
		.input(
			z.object({
				query: z
					.string()
					.min(1)
					.max(100)
					.transform((s) => s.trim()),
				limit: z.number().min(1).max(10).default(3),
			})
		)
		.handler(async ({ input }) => {
			const { query, limit } = input;

			const [books, clubs, readingGroups, users] = await Promise.all([
				prisma.book.findMany({
					where: {
						OR: [
							{ title: { startsWith: query, mode: "insensitive" } },
							{ title: { contains: query, mode: "insensitive" } },
						],
					},
					take: limit,
					orderBy: { ratingCount: "desc" },
					select: {
						id: true,
						title: true,
						authors: true,
						coverUrl: true,
					},
				}),
				prisma.club.findMany({
					where: {
						isPrivate: false,
						name: { contains: query, mode: "insensitive" },
					},
					take: limit,
					orderBy: { memberCount: "desc" },
					select: {
						id: true,
						name: true,
						image: true,
						memberCount: true,
					},
				}),
				prisma.readingGroup.findMany({
					where: {
						status: "ACTIVE",
						name: { contains: query, mode: "insensitive" },
					},
					take: limit,
					orderBy: { createdAt: "desc" },
					select: {
						id: true,
						name: true,
						_count: { select: { members: true } },
					},
				}),
				prisma.user.findMany({
					where: {
						name: { contains: query, mode: "insensitive" },
					},
					take: limit,
					select: {
						id: true,
						name: true,
						image: true,
					},
				}),
			]);

			return { books, clubs, readingGroups, users };
		}),
};
