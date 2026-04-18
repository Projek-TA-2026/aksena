import { MOOD_GENRE_WEIGHTS } from "@aksena/config";
import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import {
	blendMoodWeights,
	computeBayesianScore,
	computeFreshnessMultiplier,
	computePopularityScore,
	enforceGenreDiversity,
	scoreAndRankBooks,
} from "../lib/mood-scoring";
import { CACHE_TTL, recommendationCache } from "../lib/recommendation-cache";

const BOOK_SELECT = {
	id: true,
	title: true,
	subtitle: true,
	authors: true,
	coverUrl: true,
	averageRating: true,
	ratingCount: true,
	publishedYear: true,
	genres: true,
} as const;

export const recommendationsRouter = {
	getByGenre: protectedProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
				excludeRead: z.boolean().default(true),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", {
					message: "Unauthorized",
				});
			}

			const userBooks = await prisma.userBook.findMany({
				where: { userId },
				include: { book: true },
			});

			const genreCounts: Record<string, number> = {};

			for (const ub of userBooks) {
				if (ub.status === "COMPLETED" || ub.status === "READING") {
					for (const genre of ub.book.genres) {
						genreCounts[genre] = (genreCounts[genre] || 0) + 1;
					}
				}
			}

			const topGenres = Object.entries(genreCounts)
				.sort(([, a], [, b]) => b - a)
				.slice(0, 5)
				.map(([genre]) => genre);

			if (topGenres.length === 0) {
				return await prisma.book.findMany({
					where: { ratingCount: { gt: 0 } },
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
			}

			const where: Record<string, unknown> = {
				genres: { hasSome: topGenres },
			};

			if (input.excludeRead) {
				const readBookIds = userBooks.map((ub) => ub.bookId);
				where.id = { notIn: readBookIds };
			}

			return await prisma.book.findMany({
				where,
				take: input.limit,
				orderBy: { averageRating: "desc" },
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

	getSimilar: protectedProcedure
		.input(
			z.object({
				bookId: z.string(),
				limit: z.number().min(1).max(20).default(10),
			})
		)
		.handler(async ({ input }) => {
			const book = await prisma.book.findUnique({
				where: { id: input.bookId },
			});

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			return await prisma.book.findMany({
				where: {
					id: { not: input.bookId },
					genres: { hasSome: book.genres },
				},
				take: input.limit,
				orderBy: { averageRating: "desc" },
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

	getBasedOnHistory: protectedProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
				daysBack: z.number().min(1).max(365).default(30),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session?.user.id;
			if (!userId) {
				throw new ORPCError("UNAUTHORIZED", {
					message: "Unauthorized",
				});
			}

			const recentBooks = await prisma.userBook.findMany({
				where: {
					userId,
					finishedAt: {
						gte: new Date(Date.now() - input.daysBack * 24 * 60 * 60 * 1000),
					},
				},
				include: { book: true },
				orderBy: { finishedAt: "desc" },
				take: 10,
			});

			if (recentBooks.length === 0) {
				return await prisma.book.findMany({
					where: { ratingCount: { gt: 0 } },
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
			}

			const authorCounts: Record<string, number> = {};
			for (const rb of recentBooks) {
				for (const author of rb.book.authors) {
					authorCounts[author] = (authorCounts[author] || 0) + 1;
				}
			}

			const topAuthors = Object.entries(authorCounts)
				.sort(([, a], [, b]) => b - a)
				.slice(0, 3)
				.map(([author]) => author);

			const genreCounts: Record<string, number> = {};
			for (const rb of recentBooks) {
				for (const genre of rb.book.genres) {
					genreCounts[genre] = (genreCounts[genre] || 0) + 1;
				}
			}

			const topGenres = Object.entries(genreCounts)
				.sort(([, a], [, b]) => b - a)
				.slice(0, 3)
				.map(([genre]) => genre);

			const readBookIds = recentBooks.map((rb) => rb.bookId);

			return await prisma.book.findMany({
				where: {
					id: { notIn: readBookIds },
					OR: [
						{ authors: { hasSome: topAuthors } },
						{ genres: { hasSome: topGenres } },
					],
				},
				take: input.limit,
				orderBy: { averageRating: "desc" },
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

	getForAge: protectedProcedure
		.input(
			z.object({
				ageRange: z.enum(["0-5", "6-12", "13-18", "18+"]),
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			const ratingMap: Record<string, string[]> = {
				"0-5": ["G", "PG"],
				"6-12": ["G", "PG", "PG-13"],
				"13-18": ["PG", "PG-13", "R"],
				"18+": ["R", "NC-17"],
			};

			const allowedRatings = ratingMap[input.ageRange] || ["R", "NC-17"];

			return await prisma.book.findMany({
				where: {
					contentRating: { in: allowedRatings },
					ratingCount: { gt: 0 },
				},
				take: input.limit,
				orderBy: { averageRating: "desc" },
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
					contentRating: true,
					contentWarning: true,
				},
			});
		}),

	getByMood: publicProcedure
		.input(
			z.object({
				mood: z.string(),
				secondaryMood: z.string().optional(),
				blendRatio: z.number().min(0).max(1).default(0.7),
				page: z.number().min(1).default(1),
				limit: z.number().min(1).max(50).default(10),
				excludeBookIds: z.array(z.string()).max(500).optional(),
			})
		)
		.handler(async ({ input }) => {
			const { mood, secondaryMood, blendRatio, page, limit, excludeBookIds } =
				input;

			const primaryWeights = MOOD_GENRE_WEIGHTS[mood.toLowerCase()];
			if (!primaryWeights) {
				throw new ORPCError("BAD_REQUEST", {
					message: `Unknown mood: ${mood}`,
				});
			}

			const secondaryWeights = secondaryMood
				? MOOD_GENRE_WEIGHTS[secondaryMood.toLowerCase()]
				: undefined;

			// Blend mood weights if secondary mood is provided
			const moodWeights = blendMoodWeights(
				primaryWeights,
				secondaryWeights,
				blendRatio
			);

			// Extract genre names for the Prisma hasSome query (broad fetch)
			const genreNames = moodWeights.map((w) => w.genre);

			// Build the where clause
			const where: Record<string, unknown> = {
				genres: { hasSome: genreNames },
				ratingCount: { gt: 0 },
			};

			if (excludeBookIds && excludeBookIds.length > 0) {
				where.id = { notIn: excludeBookIds };
			}

			// Fetch a broad candidate pool (5x limit) for scoring
			const candidateMultiplier = 5;
			const candidateLimit = limit * candidateMultiplier;

			const [candidates, total] = await Promise.all([
				prisma.book.findMany({
					where,
					take: candidateLimit,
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
						contentRating: true,
					},
				}),
				prisma.book.count({ where }),
			]);

			// Run the scoring pipeline
			const scored = scoreAndRankBooks({
				books: candidates,
				moodWeights,
				limit,
				enableDiversity: true,
				maxPerGenre: 3,
				enableRandomSampling: true,
			});

			return {
				books: scored,
				pagination: {
					page,
					limit,
					total,
					totalPages: Math.ceil(total / limit),
				},
			};
		}),

	getTopPicks: publicProcedure
		.input(
			z.object({
				cursor: z.string().nullish(),
				limit: z.number().min(1).max(50).default(20),
				genre: z.string().optional(),
				sortBy: z
					.enum(["recommended", "rating", "popularity", "newest", "title"])
					.default("recommended"),
				sortOrder: z.enum(["asc", "desc"]).default("desc"),
				ratingMin: z.number().min(0).max(5).optional(),
				yearFrom: z.number().optional(),
				yearTo: z.number().optional(),
				language: z.string().optional(),
				query: z.string().max(100).optional(),
			})
		)
		.handler(async ({ input }) => {
			const {
				cursor,
				limit,
				genre,
				sortBy,
				sortOrder,
				ratingMin,
				yearFrom,
				yearTo,
				language,
				query,
			} = input;

			// Fetch a broad candidate pool for scoring (3x limit to allow filtering)
			const candidateMultiplier = 3;
			const candidateLimit = limit * candidateMultiplier;

			const where: Record<string, unknown> = {
				ratingCount: { gt: 0 },
			};

			if (genre) {
				where.genres = { has: genre };
			}

			if (ratingMin !== undefined) {
				where.averageRating = { gte: ratingMin };
			}

			if (yearFrom || yearTo) {
				const yearFilter: Record<string, number> = {};
				if (yearFrom) {
					yearFilter.gte = yearFrom;
				}
				if (yearTo) {
					yearFilter.lte = yearTo;
				}
				where.publishedYear = yearFilter;
			}

			if (language) {
				where.language = language;
			}

			if (query) {
				const trimmed = query.trim();
				where.OR = [
					{ title: { contains: trimmed, mode: "insensitive" } },
					{ authors: { hasSome: [trimmed] } },
				];
			}

			// Cursor-based pagination: skip past the cursor item
			if (cursor) {
				where.id = { gt: cursor };
			}

			// Determine DB-level ordering based on sortBy
			const resolveOrderBy = () => {
				switch (sortBy) {
					case "rating": {
						return [
							{ averageRating: sortOrder },
							{ ratingCount: sortOrder },
							{ id: "asc" as const },
						];
					}
					case "popularity": {
						return [
							{ ratingCount: sortOrder },
							{ averageRating: sortOrder },
							{ id: "asc" as const },
						];
					}
					case "newest": {
						return [{ publishedYear: sortOrder }, { id: "asc" as const }];
					}
					case "title": {
						return [{ title: sortOrder }, { id: "asc" as const }];
					}
					default: {
						// "recommended" - fetch by id for cursor pagination, score later
						return [{ id: "asc" as const }];
					}
				}
			};

			const candidates = await prisma.book.findMany({
				where,
				take: candidateLimit,
				orderBy: resolveOrderBy(),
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
					contentRating: true,
				},
			});

			// For "recommended" sort, apply scoring pipeline
			if (sortBy === "recommended") {
				const scored = candidates.map((book) => {
					const bayesian = computeBayesianScore(
						book.averageRating,
						book.ratingCount
					);
					const freshness = computeFreshnessMultiplier(book.publishedYear);
					const popularity = computePopularityScore(book.ratingCount);

					const compositeScore =
						0.45 * (bayesian / 5) + 0.3 * popularity + 0.25 * freshness;

					return { ...book, compositeScore };
				});

				scored.sort((a, b) => b.compositeScore - a.compositeScore);

				const diversified = enforceGenreDiversity(scored, limit, 4);

				const lastCandidate = candidates.at(-1);
				const nextCursor =
					candidates.length === candidateLimit
						? (lastCandidate?.id ?? null)
						: null;

				return {
					items: diversified.map((book) => ({
						id: book.id,
						title: book.title,
						subtitle: book.subtitle,
						authors: book.authors,
						coverUrl: book.coverUrl,
						averageRating: book.averageRating,
						ratingCount: book.ratingCount,
						publishedYear: book.publishedYear,
						genres: book.genres,
						pageCount: book.pageCount,
						language: book.language,
					})),
					nextCursor,
				};
			}

			// For explicit sort modes, just paginate directly
			const items = candidates.slice(0, limit);
			const lastCandidate = candidates.at(-1);
			const nextCursor =
				candidates.length === candidateLimit
					? (lastCandidate?.id ?? null)
					: null;

			return {
				items: items.map((book) => ({
					id: book.id,
					title: book.title,
					subtitle: book.subtitle,
					authors: book.authors,
					coverUrl: book.coverUrl,
					averageRating: book.averageRating,
					ratingCount: book.ratingCount,
					publishedYear: book.publishedYear,
					genres: book.genres,
					pageCount: book.pageCount,
					language: book.language,
				})),
				nextCursor,
			};
		}),

	collaborativeRecommendations: protectedProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
				similarUserLimit: z.number().min(3).max(20).default(10),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;
			const cacheKey = `collab:${userId}:${input.limit}`;
			const cached = recommendationCache.get<typeof result>(cacheKey);
			if (cached) {
				return cached;
			}

			const myRatings = await prisma.bookRating.findMany({
				where: { userId },
				select: { bookId: true, rating: true },
			});

			if (myRatings.length < 2) {
				const fallback = await prisma.book.findMany({
					where: { ratingCount: { gt: 0 } },
					take: input.limit,
					orderBy: { ratingCount: "desc" },
					select: BOOK_SELECT,
				});
				return fallback;
			}

			const myBookIds = new Set(myRatings.map((r) => r.bookId));
			const myRatingMap = new Map(myRatings.map((r) => [r.bookId, r.rating]));

			const similarUsers = await prisma.bookRating.findMany({
				where: {
					bookId: { in: [...myBookIds] },
					userId: { not: userId },
				},
				select: { userId: true, bookId: true, rating: true },
			});

			const userScores = new Map<string, number>();
			for (const rating of similarUsers) {
				const myRating = myRatingMap.get(rating.bookId);
				if (myRating === undefined) {
					continue;
				}
				const diff = Math.abs(myRating - rating.rating);
				const similarity = 1 - diff / 5;
				const prev = userScores.get(rating.userId) ?? 0;
				userScores.set(rating.userId, prev + similarity);
			}

			const topSimilarUserIds = Array.from(userScores.entries())
				.sort(([, a], [, b]) => b - a)
				.slice(0, input.similarUserLimit)
				.map(([id]) => id);

			if (topSimilarUserIds.length === 0) {
				const fallback = await prisma.book.findMany({
					where: { ratingCount: { gt: 0 } },
					take: input.limit,
					orderBy: { ratingCount: "desc" },
					select: BOOK_SELECT,
				});
				return fallback;
			}

			const candidateBooks = await prisma.bookRating.findMany({
				where: {
					userId: { in: topSimilarUserIds },
					bookId: { notIn: [...myBookIds] },
					rating: { gte: 3 },
				},
				select: {
					userId: true,
					bookId: true,
					rating: true,
					book: { select: BOOK_SELECT },
				},
			});

			const bookScores = new Map<
				string,
				{ totalWeightedRating: number; totalSimilarity: number }
			>();
			for (const entry of candidateBooks) {
				const existing = bookScores.get(entry.bookId);
				const sim = userScores.get(entry.userId) ?? 0;
				if (existing) {
					existing.totalWeightedRating += sim * entry.rating;
					existing.totalSimilarity += sim;
				} else {
					bookScores.set(entry.bookId, {
						totalWeightedRating: sim * entry.rating,
						totalSimilarity: sim,
					});
				}
			}

			const scoredBooks = Array.from(bookScores.entries())
				.map(([bookId, scores]) => ({
					bookId,
					predictedRating:
						scores.totalSimilarity > 0
							? scores.totalWeightedRating / scores.totalSimilarity
							: 0,
				}))
				.sort((a, b) => b.predictedRating - a.predictedRating)
				.slice(0, input.limit);

			const bookMap = new Map(candidateBooks.map((e) => [e.bookId, e.book]));

			const result = scoredBooks
				.map((scored) => bookMap.get(scored.bookId))
				.filter((book): book is NonNullable<typeof book> => book !== undefined);

			recommendationCache.set(cacheKey, result, CACHE_TTL.COLLABORATIVE);
			return result;
		}),

	usersAlsoRead: publicProcedure
		.input(
			z.object({
				bookId: z.string(),
				limit: z.number().min(1).max(20).default(10),
			})
		)
		.handler(async ({ input }) => {
			const cacheKey = `also-read:${input.bookId}:${input.limit}`;
			const cached = recommendationCache.get<typeof result>(cacheKey);
			if (cached) {
				return cached;
			}

			const book = await prisma.book.findUnique({
				where: { id: input.bookId },
			});
			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			const readers = await prisma.userBook.findMany({
				where: {
					bookId: input.bookId,
					status: { in: ["COMPLETED", "READING"] },
				},
				select: { userId: true },
				take: 500,
			});

			if (readers.length === 0) {
				const result = await prisma.book.findMany({
					where: {
						id: { not: input.bookId },
						genres: { hasSome: book.genres },
						ratingCount: { gt: 0 },
					},
					take: input.limit,
					orderBy: { averageRating: "desc" },
					select: BOOK_SELECT,
				});
				return result;
			}

			const readerIds = readers.map((r) => r.userId);

			const otherBooks = await prisma.userBook.groupBy({
				by: ["bookId"],
				where: {
					userId: { in: readerIds },
					bookId: { not: input.bookId },
					status: { in: ["COMPLETED", "READING"] },
				},
				_count: { bookId: true },
				orderBy: { _count: { bookId: "desc" } },
				take: input.limit,
			});

			if (otherBooks.length === 0) {
				const result = await prisma.book.findMany({
					where: {
						id: { not: input.bookId },
						genres: { hasSome: book.genres },
						ratingCount: { gt: 0 },
					},
					take: input.limit,
					orderBy: { averageRating: "desc" },
					select: BOOK_SELECT,
				});
				return result;
			}

			const bookIds = otherBooks.map((b) => b.bookId);

			const result = await prisma.book.findMany({
				where: { id: { in: bookIds } },
				select: BOOK_SELECT,
			});

			const orderMap = new Map(bookIds.map((id, i) => [id, i]));
			result.sort(
				(a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0)
			);

			recommendationCache.set(cacheKey, result, CACHE_TTL.USERS_ALSO_READ);
			return result;
		}),

	trendingInGenre: publicProcedure
		.input(
			z.object({
				genre: z.string(),
				timeframeDays: z.number().min(1).max(90).default(30),
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			const cacheKey = `trending:${input.genre}:${input.timeframeDays}:${input.limit}`;
			const cached = recommendationCache.get<typeof result>(cacheKey);
			if (cached) {
				return cached;
			}

			const since = new Date(
				Date.now() - input.timeframeDays * 24 * 60 * 60 * 1000
			);

			const trending = await prisma.bookRating.groupBy({
				by: ["bookId"],
				where: {
					createdAt: { gte: since },
					book: { genres: { has: input.genre } },
				},
				_avg: { rating: true },
				_count: { bookId: true },
				orderBy: { _count: { bookId: "desc" } },
				take: input.limit * 2,
			});

			if (trending.length === 0) {
				const result = await prisma.book.findMany({
					where: {
						genres: { has: input.genre },
						ratingCount: { gt: 0 },
					},
					take: input.limit,
					orderBy: { averageRating: "desc" },
					select: BOOK_SELECT,
				});
				return result;
			}

			const scored = trending
				.map((entry) => ({
					bookId: entry.bookId,
					score: entry._count.bookId * (entry._avg.rating ?? 3),
				}))
				.sort((a, b) => b.score - a.score)
				.slice(0, input.limit);

			const bookIds = scored.map((s) => s.bookId);

			const result = await prisma.book.findMany({
				where: { id: { in: bookIds } },
				select: BOOK_SELECT,
			});

			const orderMap = new Map(bookIds.map((id, i) => [id, i]));
			result.sort(
				(a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0)
			);

			recommendationCache.set(cacheKey, result, CACHE_TTL.TRENDING_GENRE);
			return result;
		}),

	personalizedFeed: protectedProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;
			const cacheKey = `feed:${userId}:${input.limit}`;
			const cached = recommendationCache.get<typeof result>(cacheKey);
			if (cached) {
				return cached;
			}

			const collaborativeLimit = Math.ceil(input.limit * 0.4);
			const genreLimit = Math.ceil(input.limit * 0.3);
			const trendingLimit = input.limit - collaborativeLimit - genreLimit;

			const [myBooks, myTopGenres] = await Promise.all([
				prisma.userBook.findMany({
					where: { userId },
					select: { bookId: true },
				}),
				prisma.userBook.findMany({
					where: {
						userId,
						status: { in: ["COMPLETED", "READING"] },
					},
					include: { book: { select: { genres: true } } },
					take: 20,
					orderBy: { addedAt: "desc" },
				}),
			]);

			const readBookIds = new Set(myBooks.map((b) => b.bookId));

			const genreCounts: Record<string, number> = {};
			for (const ub of myTopGenres) {
				for (const genre of ub.book.genres) {
					genreCounts[genre] = (genreCounts[genre] ?? 0) + 1;
				}
			}
			const topGenres = Object.entries(genreCounts)
				.sort(([, a], [, b]) => b - a)
				.slice(0, 3)
				.map(([g]) => g);

			const collaborativePromise = (async () => {
				const myRatings = await prisma.bookRating.findMany({
					where: { userId },
					select: { bookId: true, rating: true },
				});

				if (myRatings.length < 2) {
					return prisma.book.findMany({
						where: {
							id: { notIn: [...readBookIds] },
							ratingCount: { gt: 0 },
						},
						take: collaborativeLimit,
						orderBy: { ratingCount: "desc" },
						select: BOOK_SELECT,
					});
				}

				const myRatingMap = new Map(myRatings.map((r) => [r.bookId, r.rating]));

				const similarUserRatings = await prisma.bookRating.findMany({
					where: {
						bookId: { in: [...myRatingMap.keys()] },
						userId: { not: userId },
					},
					select: { userId: true, bookId: true, rating: true },
				});

				const userScores = new Map<string, number>();
				for (const r of similarUserRatings) {
					const myRating = myRatingMap.get(r.bookId);
					if (myRating === undefined) {
						continue;
					}
					const similarity = 1 - Math.abs(myRating - r.rating) / 5;
					userScores.set(
						r.userId,
						(userScores.get(r.userId) ?? 0) + similarity
					);
				}

				const topUserIds = Array.from(userScores.entries())
					.sort(([, a], [, b]) => b - a)
					.slice(0, 8)
					.map(([id]) => id);

				if (topUserIds.length === 0) {
					return prisma.book.findMany({
						where: {
							id: { notIn: [...readBookIds] },
							ratingCount: { gt: 0 },
						},
						take: collaborativeLimit,
						orderBy: { ratingCount: "desc" },
						select: BOOK_SELECT,
					});
				}

				const candidates = await prisma.bookRating.findMany({
					where: {
						userId: { in: topUserIds },
						bookId: { notIn: [...readBookIds] },
						rating: { gte: 3 },
					},
					select: {
						bookId: true,
						book: { select: BOOK_SELECT },
					},
					distinct: ["bookId"],
					take: collaborativeLimit,
				});

				return candidates.map((c) => c.book);
			})();

			const genrePromise =
				topGenres.length > 0
					? prisma.book.findMany({
							where: {
								id: { notIn: [...readBookIds] },
								genres: { hasSome: topGenres },
								ratingCount: { gt: 0 },
							},
							take: genreLimit,
							orderBy: { averageRating: "desc" },
							select: BOOK_SELECT,
						})
					: prisma.book.findMany({
							where: {
								id: { notIn: [...readBookIds] },
								ratingCount: { gt: 0 },
							},
							take: genreLimit,
							orderBy: { ratingCount: "desc" },
							select: BOOK_SELECT,
						});

			const trendingPromise =
				topGenres.length > 0
					? (async () => {
							const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
							const trending = await prisma.bookRating.groupBy({
								by: ["bookId"],
								where: {
									createdAt: { gte: since },
									book: {
										genres: { hasSome: topGenres },
									},
								},
								_count: { bookId: true },
								_avg: { rating: true },
								orderBy: { _count: { bookId: "desc" } },
								take: trendingLimit,
							});

							if (trending.length === 0) {
								return prisma.book.findMany({
									where: {
										id: { notIn: [...readBookIds] },
										ratingCount: { gt: 0 },
									},
									take: trendingLimit,
									orderBy: { ratingCount: "desc" },
									select: BOOK_SELECT,
								});
							}

							const trendingBookIds = trending
								.map((t) => t.bookId)
								.filter((id) => !readBookIds.has(id));

							const books = await prisma.book.findMany({
								where: {
									id: { in: trendingBookIds },
								},
								select: BOOK_SELECT,
							});
							return books;
						})()
					: prisma.book.findMany({
							where: {
								id: { notIn: [...readBookIds] },
								ratingCount: { gt: 0 },
							},
							take: trendingLimit,
							orderBy: { ratingCount: "desc" },
							select: BOOK_SELECT,
						});

			const [collaborative, genre, trending] = await Promise.all([
				collaborativePromise,
				genrePromise,
				trendingPromise,
			]);

			const seen = new Set<string>();
			const result: (typeof collaborative)[number][] = [];

			for (const book of [...collaborative, ...genre, ...trending]) {
				if (!seen.has(book.id)) {
					seen.add(book.id);
					result.push(book);
				}
			}

			recommendationCache.set(
				cacheKey,
				result.slice(0, input.limit),
				CACHE_TTL.PERSONALIZED_FEED
			);
			return result.slice(0, input.limit);
		}),
};
