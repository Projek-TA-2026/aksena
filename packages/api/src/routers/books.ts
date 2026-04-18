import { getMoodGenreNames } from "@aksena/config";
import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { SANITIZE_LIMITS } from "../lib/sanitize";

const bookSearchSchema = z.object({
	query: z.string().optional(),
	mood: z.string().optional(),
	genre: z.string().optional(),
	genres: z.array(z.string()).optional(),
	author: z.string().optional(),
	excludeId: z.string().optional(),
	yearFrom: z.number().optional(),
	yearTo: z.number().optional(),
	ratingMin: z.number().min(0).max(5).optional(),
	language: z.string().optional(),
	page: z.number().min(1).default(1),
	limit: z.number().min(1).max(100).default(20),
	sortBy: z
		.enum(["title", "author", "rating", "popularity", "published_year"])
		.default("popularity"),
	sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const bookRouter = {
	quickSearch: publicProcedure
		.input(
			z.object({
				query: z
					.string()
					.min(1)
					.max(100)
					.transform((s) => s.trim()),
				limit: z.number().min(1).max(20).default(8),
			})
		)
		.handler(async ({ input }) => {
			const { query, limit } = input;

			// Search books by title (case-insensitive contains)
			const books = await prisma.book.findMany({
				where: {
					OR: [
						{ title: { contains: query, mode: "insensitive" } },
						{ authors: { hasSome: [query] } },
						{ isbn10: { contains: query } },
						{ isbn13: { contains: query } },
					],
				},
				take: limit * 3, // Fetch more for relevance scoring
				orderBy: [{ ratingCount: "desc" }, { averageRating: "desc" }],
				select: {
					id: true,
					title: true,
					authors: true,
					coverUrl: true,
					averageRating: true,
					ratingCount: true,
					publishedYear: true,
					genres: true,
				},
			});

			// Score results for relevance
			const queryLower = query.toLowerCase();
			const scored = books.map((book) => {
				let relevance = 0;

				// Exact title match → highest score
				if (book.title.toLowerCase() === queryLower) {
					relevance += 100;
				}
				// Title starts with query → high score
				else if (book.title.toLowerCase().startsWith(queryLower)) {
					relevance += 80;
				}
				// Title contains query → moderate score
				else if (book.title.toLowerCase().includes(queryLower)) {
					relevance += 50;
				}

				// Author match
				for (const author of book.authors) {
					if (author.toLowerCase().includes(queryLower)) {
						relevance += 40;
						break;
					}
				}

				// Popularity boost (log-scaled)
				if (book.ratingCount > 0) {
					relevance +=
						Math.min(Math.log(book.ratingCount + 1) / Math.log(10_001), 1) * 20;
				}

				// Quality boost
				if (book.averageRating) {
					relevance += (book.averageRating / 5) * 10;
				}

				return { ...book, relevance };
			});

			// Sort by relevance descending and take the limit
			scored.sort((a, b) => b.relevance - a.relevance);

			return scored.slice(0, limit).map((book) => ({
				id: book.id,
				title: book.title,
				authors: book.authors,
				coverUrl: book.coverUrl,
				averageRating: book.averageRating,
				ratingCount: book.ratingCount,
				publishedYear: book.publishedYear,
				genres: book.genres,
			}));
		}),

	search: publicProcedure.input(bookSearchSchema).handler(async ({ input }) => {
		const {
			query,
			mood,
			genre,
			genres,
			author,
			excludeId,
			yearFrom,
			yearTo,
			ratingMin,
			language,
			page,
			limit,
			sortBy,
			sortOrder,
		} = input;

		const where: Record<string, unknown> = {};

		const moodGenres = mood ? getMoodGenreNames(mood) : [];
		const selectedGenres = [
			...(genre ? [genre] : []),
			...(genres ?? []),
			...moodGenres,
		];
		const uniqueGenres = Array.from(new Set(selectedGenres));

		if (query) {
			where.OR = [
				{ title: { contains: query, mode: "insensitive" } },
				{ authors: { hasSome: [query] } },
				{ isbn10: { contains: query } },
				{ isbn13: { contains: query } },
				{ olid: { contains: query } },
			];
		}

		if (uniqueGenres.length > 0) {
			where.genres = { hasSome: uniqueGenres };
		}

		if (author) {
			where.authors = { hasSome: [author] };
		}

		if (excludeId) {
			where.NOT = { id: excludeId };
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

		if (language) {
			where.language = language;
		}

		const resolveOrderBy = () => {
			switch (sortBy) {
				case "published_year": {
					return { publishedYear: sortOrder };
				}
				case "rating": {
					return [{ averageRating: sortOrder }, { ratingCount: sortOrder }];
				}
				case "author": {
					return { title: sortOrder };
				}
				case "title": {
					return { title: sortOrder };
				}
				default: {
					return [{ ratingCount: sortOrder }, { averageRating: sortOrder }];
				}
			}
		};

		const orderBy = resolveOrderBy();

		const [books, total] = await Promise.all([
			prisma.book.findMany({
				where,
				skip: (page - 1) * limit,
				take: limit,
				orderBy,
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
					language: true,
					pageCount: true,
					contentRating: true,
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

	getById: publicProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input }) => {
			const book = await prisma.book.findUnique({
				where: { id: input.id },
				include: {
					editions: true,
					ratings: {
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
					_count: {
						select: { userBooks: true },
					},
				},
			});

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			return book;
		}),

	getReviews: publicProcedure
		.input(
			z.object({
				bookId: z.string(),
				page: z.number().min(1).default(1),
				limit: z.number().min(1).max(50).default(10),
				sortBy: z
					.enum(["relevant", "newest", "highest", "lowest"])
					.default("relevant"),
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

			const orderBy = (() => {
				switch (input.sortBy) {
					case "newest": {
						return [{ createdAt: "desc" as const }, { id: "desc" as const }];
					}
					case "highest": {
						return [
							{ rating: "desc" as const },
							{ createdAt: "desc" as const },
							{ id: "desc" as const },
						];
					}
					case "lowest": {
						return [
							{ rating: "asc" as const },
							{ createdAt: "desc" as const },
							{ id: "desc" as const },
						];
					}
					default: {
						return [
							{ likesCount: "desc" as const },
							{ createdAt: "desc" as const },
							{ id: "desc" as const },
						];
					}
				}
			})();

			const where = {
				bookId: input.bookId,
				review: { not: null },
			} as const;

			const [reviews, total] = await Promise.all([
				prisma.bookRating.findMany({
					where,
					skip: (input.page - 1) * input.limit,
					take: input.limit,
					orderBy,
					include: {
						user: {
							select: {
								id: true,
								name: true,
								image: true,
							},
						},
					},
				}),
				prisma.bookRating.count({ where }),
			]);

			return {
				reviews,
				pagination: {
					page: input.page,
					limit: input.limit,
					total,
					totalPages: Math.ceil(total / input.limit),
				},
			};
		}),

	getByISBN: publicProcedure
		.input(z.object({ isbn: z.string() }))
		.handler(async ({ input }) => {
			const book = await prisma.book.findFirst({
				where: {
					OR: [{ isbn10: input.isbn }, { isbn13: input.isbn }],
				},
				include: {
					editions: true,
					ratings: {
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

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			return book;
		}),

	getByOLID: publicProcedure
		.input(z.object({ olid: z.string() }))
		.handler(async ({ input }) => {
			const book = await prisma.book.findUnique({
				where: { olid: input.olid },
				include: {
					editions: true,
					ratings: {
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

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			return book;
		}),

	getPopular: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
				genre: z.string().optional(),
			})
		)
		.handler(({ input }) => {
			const where: Record<string, unknown> = {
				ratingCount: { gt: 0 },
			};

			if (input.genre) {
				where.genres = { has: input.genre };
			}

			return prisma.book.findMany({
				where,
				take: input.limit,
				orderBy: { ratingCount: "desc" },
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
				},
			});
		}),

	getNewReleases: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
				year: z.number().optional(),
			})
		)
		.handler(({ input }) => {
			const where: Record<string, unknown> = {};

			if (input.year) {
				where.publishedYear = input.year;
			} else {
				where.publishedYear = { gte: new Date().getFullYear() - 1 };
			}

			return prisma.book.findMany({
				where,
				take: input.limit,
				orderBy: { publishedYear: "desc" },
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
				},
			});
		}),

	getGenres: publicProcedure.handler(async () => {
		const genreCounts = await prisma.$queryRaw<
			Array<{ name: string; count: number }>
		>`
			SELECT genre AS name, COUNT(*)::int AS count
			FROM (
				SELECT UNNEST(genres) AS genre
				FROM "book"
				WHERE CARDINALITY(genres) > 0
			) AS expanded_genres
			GROUP BY genre
			ORDER BY count DESC;
		`;

		return genreCounts;
	}),

	getAuthors: publicProcedure
		.input(
			z.object({
				search: z.string().optional(),
				limit: z.number().min(1).max(100).default(20),
			})
		)
		.handler(async ({ input }) => {
			const books = await prisma.book.findMany({
				select: { authors: true },
				where: input.search
					? {
							authors: {
								hasSome: [input.search],
							},
						}
					: undefined,
				take: 1000,
			});

			const authorCount: Record<string, number> = {};

			for (const book of books) {
				for (const author of book.authors) {
					authorCount[author] = (authorCount[author] || 0) + 1;
				}
			}

			return Object.entries(authorCount)
				.map(([name, count]) => ({ name, count }))
				.sort((a, b) => b.count - a.count)
				.slice(0, input.limit);
		}),

	create: protectedProcedure
		.input(
			z.object({
				olid: z.string().max(100).optional(),
				isbn10: z.string().max(20).optional(),
				isbn13: z.string().max(20).optional(),
				title: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.TITLE)
					.transform((s) => s.trim()),
				subtitle: z
					.string()
					.max(SANITIZE_LIMITS.TITLE)
					.transform((s) => s?.trim())
					.optional(),
				authors: z.array(
					z
						.string()
						.max(SANITIZE_LIMITS.NAME)
						.transform((s) => s.trim())
				),
				description: z
					.string()
					.max(SANITIZE_LIMITS.DESCRIPTION)
					.transform((s) => s?.trim())
					.optional(),
				coverUrl: z.string().max(500).optional(),
				publisher: z.string().max(SANITIZE_LIMITS.NAME).optional(),
				publishedYear: z.number().optional(),
				pageCount: z.number().optional(),
				language: z.string().max(50).optional(),
				genres: z.array(z.string().max(100)).optional(),
				subjects: z.array(z.string().max(200)).optional(),
				contentRating: z.string().max(50).optional(),
				contentWarning: z.string().max(500).optional(),
			})
		)
		.handler(async ({ input, context }) => {
			if (!context.session?.user?.id) {
				throw new ORPCError("UNAUTHORIZED", {
					message: "Unauthorized",
				});
			}

			const user = await prisma.user.findUnique({
				where: { id: context.session.user.id },
				select: { isAdmin: true },
			});

			if (!user?.isAdmin) {
				throw new ORPCError("FORBIDDEN", {
					message: "Admin access required",
				});
			}

			return prisma.book.create({
				data: input,
			});
		}),

	update: protectedProcedure
		.input(
			z.object({
				id: z.string(),
				data: z.object({
					title: z
						.string()
						.min(1)
						.max(SANITIZE_LIMITS.TITLE)
						.transform((s) => s.trim())
						.optional(),
					subtitle: z
						.string()
						.max(SANITIZE_LIMITS.TITLE)
						.transform((s) => s?.trim())
						.optional(),
					description: z
						.string()
						.max(SANITIZE_LIMITS.DESCRIPTION)
						.transform((s) => s?.trim())
						.optional(),
					coverUrl: z.string().max(500).optional(),
					averageRating: z.number().min(0).max(5).optional(),
					ratingCount: z.number().optional(),
					contentRating: z.string().max(50).optional(),
					contentWarning: z.string().max(500).optional(),
				}),
			})
		)
		.handler(async ({ input, context }) => {
			if (!context.session?.user?.id) {
				throw new ORPCError("UNAUTHORIZED", {
					message: "Unauthorized",
				});
			}

			const user = await prisma.user.findUnique({
				where: { id: context.session.user.id },
				select: { isAdmin: true },
			});

			if (!user?.isAdmin) {
				throw new ORPCError("FORBIDDEN", {
					message: "Admin access required",
				});
			}

			return prisma.book.update({
				where: { id: input.id },
				data: input.data,
			});
		}),

	delete: protectedProcedure
		.input(z.object({ id: z.string() }))
		.handler(async ({ input, context }) => {
			if (!context.session?.user?.id) {
				throw new ORPCError("UNAUTHORIZED", {
					message: "Unauthorized",
				});
			}

			const user = await prisma.user.findUnique({
				where: { id: context.session.user.id },
				select: { isAdmin: true },
			});

			if (!user?.isAdmin) {
				throw new ORPCError("FORBIDDEN", {
					message: "Admin access required",
				});
			}

			return prisma.book.delete({
				where: { id: input.id },
			});
		}),
};
