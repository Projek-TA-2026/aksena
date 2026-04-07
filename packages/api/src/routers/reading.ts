import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure } from "../index";
import { SANITIZE_LIMITS } from "../lib/sanitize";

const readingStatuses = [
	"WANT_TO_READ",
	"READING",
	"COMPLETED",
	"DROPPED",
] as const;

type ReadingStatus = (typeof readingStatuses)[number];

interface ReadingStatusUpdateArgs {
	currentStartedAt: Date | null;
	nextStatus: ReadingStatus;
	now?: Date;
}

interface ReadingProgressUpsertArgs {
	userBookId: string;
	currentPage: number;
	totalPages: number;
	now?: Date;
}

export function buildReadingStatusUpdate({
	currentStartedAt,
	nextStatus,
	now = new Date(),
}: ReadingStatusUpdateArgs): {
	status: ReadingStatus;
	startedAt?: Date;
	finishedAt?: Date | null;
} {
	const updateData: {
		status: ReadingStatus;
		startedAt?: Date;
		finishedAt?: Date | null;
	} = {
		status: nextStatus,
	};

	if (nextStatus === "READING") {
		if (!currentStartedAt) {
			updateData.startedAt = now;
		}
		updateData.finishedAt = null;
		return updateData;
	}

	if (nextStatus === "COMPLETED") {
		if (!currentStartedAt) {
			updateData.startedAt = now;
		}
		updateData.finishedAt = now;
		return updateData;
	}

	updateData.finishedAt = null;
	return updateData;
}

export function buildReadingProgressUpsertArgs({
	userBookId,
	currentPage,
	totalPages,
	now = new Date(),
}: ReadingProgressUpsertArgs): {
	percentage: number;
	upsertArgs: {
		where: { userBookId: string };
		update: {
			currentPage: number;
			totalPages: number;
			percentage: number;
			lastReadAt: Date;
			sessionCount: { increment: number };
		};
		create: {
			userBookId: string;
			currentPage: number;
			totalPages: number;
			percentage: number;
			lastReadAt: Date;
		};
	};
} {
	const percentage = (currentPage / totalPages) * 100;

	return {
		percentage,
		upsertArgs: {
			where: {
				userBookId,
			},
			update: {
				currentPage,
				totalPages,
				percentage,
				lastReadAt: now,
				sessionCount: { increment: 1 },
			},
			create: {
				userBookId,
				currentPage,
				totalPages,
				percentage,
				lastReadAt: now,
			},
		},
	};
}

export const readingRouter = {
	// Get user's reading list (legacy page-based)
	getReadingList: protectedProcedure
		.input(
			z.object({
				status: z
					.enum(["WANT_TO_READ", "READING", "COMPLETED", "DROPPED"])
					.optional(),
				page: z.number().min(1).default(1),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input, context }) => {
			const where: Record<string, unknown> = {
				userId: context.session.user.id,
			};

			if (input.status) {
				where.status = input.status;
			}

			const [books, total] = await Promise.all([
				prisma.userBook.findMany({
					where,
					skip: (input.page - 1) * input.limit,
					take: input.limit,
					orderBy: { addedAt: "desc" },
					include: {
						book: true,
						progress: true,
					},
				}),
				prisma.userBook.count({ where }),
			]);

			return {
				books,
				pagination: {
					page: input.page,
					limit: input.limit,
					total,
					totalPages: Math.ceil(total / input.limit),
				},
			};
		}),

	// Get user's reading list with cursor-based pagination, search, filters, sorting
	getReadingListInfinite: protectedProcedure
		.input(
			z.object({
				status: z
					.enum(["WANT_TO_READ", "READING", "COMPLETED", "DROPPED"])
					.optional(),
				cursor: z.string().optional(),
				limit: z.number().min(1).max(50).default(20),
				search: z.string().max(200).optional(),
				sortBy: z
					.enum(["addedAt", "title", "rating", "progress", "author"])
					.default("addedAt"),
				sortOrder: z.enum(["asc", "desc"]).default("desc"),
				favoritesOnly: z.boolean().default(false),
				minRating: z.number().min(0).max(5).optional(),
				genre: z.string().max(100).optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			// Build where conditions array for AND composition
			const conditions = [{ userId }] as Record<string, unknown>[];

			if (input.status) {
				conditions.push({ status: input.status });
			}

			if (input.favoritesOnly) {
				conditions.push({ isFavorite: true });
			}

			if (input.minRating !== undefined) {
				conditions.push({ rating: { gte: input.minRating } });
			}

			// Search by book title or author
			if (input.search && input.search.trim().length > 0) {
				const searchTerm = input.search.trim();
				conditions.push({
					book: {
						OR: [
							{
								title: { contains: searchTerm, mode: "insensitive" },
							},
							{ authors: { has: searchTerm } },
						],
					},
				});
			}

			if (input.genre) {
				conditions.push({ book: { genres: { has: input.genre } } });
			}

			// Cursor-based pagination
			if (input.cursor) {
				conditions.push({ id: { lt: input.cursor } });
			}

			const where = { AND: conditions };

			// Build orderBy
			type OrderByValue = "asc" | "desc";
			type OrderByClause =
				| { addedAt: OrderByValue }
				| { rating: OrderByValue }
				| { book: { title: OrderByValue } }
				| { book: { authors: OrderByValue } }
				| { progress: { percentage: OrderByValue } };

			let orderBy: OrderByClause;
			switch (input.sortBy) {
				case "title": {
					orderBy = { book: { title: input.sortOrder } };
					break;
				}
				case "author": {
					orderBy = { book: { authors: input.sortOrder } };
					break;
				}
				case "rating": {
					orderBy = { rating: input.sortOrder };
					break;
				}
				case "progress": {
					orderBy = { progress: { percentage: input.sortOrder } };
					break;
				}
				default: {
					orderBy = { addedAt: input.sortOrder };
					break;
				}
			}

			const books = await prisma.userBook.findMany({
				where,
				take: input.limit + 1, // Fetch one extra to determine if there's a next page
				orderBy,
				include: {
					book: true,
					progress: true,
				},
			});

			let nextCursor: string | undefined;
			if (books.length > input.limit) {
				const nextItem = books.pop();
				nextCursor = nextItem?.id;
			}

			return {
				books,
				nextCursor,
			};
		}),

	// Get reading stats
	getStats: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const [
			totalBooks,
			completedBooks,
			currentlyReading,
			wantToRead,
			dropped,
			totalReadingTime,
			userPoints,
		] = await Promise.all([
			prisma.userBook.count({ where: { userId } }),
			prisma.userBook.count({ where: { userId, status: "COMPLETED" } }),
			prisma.userBook.count({ where: { userId, status: "READING" } }),
			prisma.userBook.count({ where: { userId, status: "WANT_TO_READ" } }),
			prisma.userBook.count({ where: { userId, status: "DROPPED" } }),
			prisma.readingProgress.aggregate({
				where: { userBook: { userId } },
				_sum: { totalReadingTime: true },
			}),
			prisma.userPoints.findUnique({
				where: { userId },
				select: { totalEarned: true },
			}),
		]);

		const totalReadingTimeValue = totalReadingTime._sum.totalReadingTime || 0;

		return {
			totalBooks,
			completedBooks,
			currentlyReading,
			totalPagesRead: totalReadingTimeValue,
			totalReadingTime: totalReadingTimeValue,
			totalEarned: userPoints?.totalEarned ?? 0,
			statusCounts: {
				READING: currentlyReading,
				WANT_TO_READ: wantToRead,
				COMPLETED: completedBooks,
				DROPPED: dropped,
			},
		};
	}),

	// Add book to reading list
	addToList: protectedProcedure
		.input(
			z.object({
				bookId: z.string(),
				status: z.enum(["WANT_TO_READ", "READING"]).default("WANT_TO_READ"),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			// Check if book exists
			const book = await prisma.book.findUnique({
				where: { id: input.bookId },
			});

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			// Check if already in list
			const existing = await prisma.userBook.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
			});

			if (existing) {
				throw new ORPCError("CONFLICT", {
					message: "Book already in reading list",
				});
			}

			return prisma.userBook.create({
				data: {
					userId,
					bookId: input.bookId,
					status: input.status,
					startedAt: input.status === "READING" ? new Date() : undefined,
				},
				include: {
					book: true,
				},
			});
		}),

	// Update reading status
	updateStatus: protectedProcedure
		.input(
			z.object({
				bookId: z.string(),
				status: z.enum(readingStatuses),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const existing = await prisma.userBook.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
				select: {
					startedAt: true,
				},
			});

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not in reading list",
				});
			}

			const updateData = buildReadingStatusUpdate({
				currentStartedAt: existing.startedAt,
				nextStatus: input.status,
			});

			return prisma.userBook.update({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
				data: updateData,
				include: {
					book: true,
				},
			});
		}),

	// Update reading progress
	updateProgress: protectedProcedure
		.input(
			z.object({
				bookId: z.string(),
				currentPage: z.number().min(0),
				totalPages: z.number().min(1),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;
			const now = new Date();

			const book = await prisma.book.findUnique({
				where: { id: input.bookId },
				select: { id: true },
			});

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not found",
				});
			}

			let userBook = await prisma.userBook.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
				select: {
					id: true,
					status: true,
					startedAt: true,
				},
			});

			if (!userBook) {
				userBook = await prisma.userBook.create({
					data: {
						userId,
						bookId: input.bookId,
						status: "READING",
						startedAt: now,
					},
					select: {
						id: true,
						status: true,
						startedAt: true,
					},
				});
			} else if (
				userBook.status === "WANT_TO_READ" ||
				userBook.status === "DROPPED"
			) {
				userBook = await prisma.userBook.update({
					where: {
						userId_bookId: {
							userId,
							bookId: input.bookId,
						},
					},
					data: {
						status: "READING",
						startedAt: userBook.startedAt ?? now,
						finishedAt: null,
					},
					select: {
						id: true,
						status: true,
						startedAt: true,
					},
				});
			}

			const { percentage, upsertArgs } = buildReadingProgressUpsertArgs({
				userBookId: userBook.id,
				currentPage: input.currentPage,
				totalPages: input.totalPages,
				now,
			});

			const progress = await prisma.readingProgress.upsert(upsertArgs);

			// Update user book status if completed
			if (percentage >= 100) {
				await prisma.userBook.update({
					where: {
						userId_bookId: {
							userId,
							bookId: input.bookId,
						},
					},
					data: {
						status: "COMPLETED",
						finishedAt: now,
						startedAt: userBook.startedAt ?? now,
					},
				});
			}

			return progress;
		}),

	// Get reading progress for a book
	getProgress: protectedProcedure
		.input(z.object({ bookId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const userBook = await prisma.userBook.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
				include: {
					progress: true,
					book: true,
				},
			});

			return userBook;
		}),

	// Rate and review a book
	rate: protectedProcedure
		.input(
			z.object({
				bookId: z.string(),
				rating: z.number().min(0).max(5),
				review: z
					.string()
					.max(SANITIZE_LIMITS.REVIEW)
					.transform((s) => s?.trim())
					.optional(),
				hasSpoilers: z.boolean().default(false),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			// Check if user has read the book
			const userBook = await prisma.userBook.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
			});

			if (!userBook) {
				throw new ORPCError("BAD_REQUEST", {
					message: "You must add this book to your reading list first",
				});
			}

			// Upsert rating
			const rating = await prisma.bookRating.upsert({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
				update: {
					rating: input.rating,
					review: input.review,
					hasSpoilers: input.hasSpoilers,
				},
				create: {
					userId,
					bookId: input.bookId,
					rating: input.rating,
					review: input.review,
					hasSpoilers: input.hasSpoilers,
				},
				include: {
					user: {
						select: {
							id: true,
							name: true,
							image: true,
						},
					},
				},
			});

			// Update book average rating
			const aggregate = await prisma.bookRating.aggregate({
				where: { bookId: input.bookId },
				_avg: { rating: true },
				_count: { rating: true },
			});

			await prisma.book.update({
				where: { id: input.bookId },
				data: {
					averageRating: aggregate._avg.rating || 0,
					ratingCount: aggregate._count.rating,
				},
			});

			return rating;
		}),

	// Remove from reading list
	remove: protectedProcedure
		.input(z.object({ bookId: z.string() }))
		.handler(({ input, context }) => {
			const userId = context.session.user.id;

			return prisma.userBook.delete({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
			});
		}),

	// Toggle favorite
	toggleFavorite: protectedProcedure
		.input(z.object({ bookId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const book = await prisma.userBook.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
			});

			if (!book) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not in reading list",
				});
			}

			return prisma.userBook.update({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
				data: {
					isFavorite: !book.isFavorite,
				},
			});
		}),

	updateReview: protectedProcedure
		.input(
			z.object({
				bookId: z.string(),
				rating: z.number().min(0).max(5).optional(),
				review: z
					.string()
					.max(SANITIZE_LIMITS.REVIEW)
					.transform((s) => s?.trim())
					.optional(),
				hasSpoilers: z.boolean().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const existing = await prisma.bookRating.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
			});

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Review not found",
				});
			}

			const { bookId, ...data } = input;

			const updated = await prisma.bookRating.update({
				where: { id: existing.id },
				data,
				include: {
					user: {
						select: {
							id: true,
							name: true,
							image: true,
						},
					},
				},
			});

			if (input.rating !== undefined) {
				const aggregate = await prisma.bookRating.aggregate({
					where: { bookId: input.bookId },
					_avg: { rating: true },
				});

				await prisma.book.update({
					where: { id: input.bookId },
					data: {
						averageRating: aggregate._avg.rating || 0,
					},
				});
			}

			return updated;
		}),

	deleteReview: protectedProcedure
		.input(z.object({ bookId: z.string() }))
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const existing = await prisma.bookRating.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
			});

			if (!existing) {
				throw new ORPCError("NOT_FOUND", {
					message: "Review not found",
				});
			}

			await prisma.bookRating.delete({
				where: { id: existing.id },
			});

			const aggregate = await prisma.bookRating.aggregate({
				where: { bookId: input.bookId },
				_avg: { rating: true },
				_count: { rating: true },
			});

			await prisma.book.update({
				where: { id: input.bookId },
				data: {
					averageRating: aggregate._avg.rating || 0,
					ratingCount: aggregate._count.rating,
				},
			});

			return { success: true };
		}),

	addNotes: protectedProcedure
		.input(
			z.object({
				bookId: z.string(),
				notes: z
					.string()
					.max(10_000)
					.transform((s) => s.trim()),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const userBook = await prisma.userBook.findUnique({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
			});

			if (!userBook) {
				throw new ORPCError("NOT_FOUND", {
					message: "Book not in reading list",
				});
			}

			return prisma.userBook.update({
				where: {
					userId_bookId: {
						userId,
						bookId: input.bookId,
					},
				},
				data: {
					notes: input.notes,
				},
				include: {
					book: true,
				},
			});
		}),
};
