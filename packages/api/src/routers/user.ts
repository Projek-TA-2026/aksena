import prisma from "@aksena/db";
import { ORPCError } from "@orpc/server";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";
import { SANITIZE_LIMITS, sanitizeUrl } from "../lib/sanitize";

export const userRouter = {
	getProfile: publicProcedure
		.input(
			z
				.object({
					userId: z.string().optional(),
					username: z.string().optional(),
				})
				.refine((data) => data.userId || data.username, {
					message: "userId or username is required",
				})
		)
		.handler(async ({ input }) => {
			const whereClause = input.userId
				? { id: input.userId }
				: { username: input.username };

			const user = await prisma.user.findFirst({
				where: whereClause,
				select: {
					id: true,
					name: true,
					username: true,
					image: true,
					bio: true,
					location: true,
					website: true,
					createdAt: true,
				},
			});

			if (!user) {
				throw new ORPCError("NOT_FOUND", {
					message: "User not found",
				});
			}

			return user;
		}),

	getPublicProfile: publicProcedure
		.input(z.object({ userId: z.string() }))
		.handler(async ({ input }) => {
			const user = await prisma.user.findUnique({
				where: { id: input.userId },
				select: {
					id: true,
					name: true,
					image: true,
					bio: true,
					location: true,
					website: true,
					createdAt: true,
					settings: {
						select: {
							publicProfile: true,
							showReadingActivity: true,
						},
					},
					_count: {
						select: {
							followers: true,
							following: true,
						},
					},
				},
			});

			if (!user) {
				throw new ORPCError("NOT_FOUND", {
					message: "User not found",
				});
			}

			return {
				id: user.id,
				name: user.name,
				image: user.image,
				bio: user.bio,
				location: user.location,
				website: user.website,
				createdAt: user.createdAt,
				isPublic: user.settings?.publicProfile ?? true,
				showReadingActivity: user.settings?.showReadingActivity ?? true,
				followersCount: user._count.followers,
				followingCount: user._count.following,
			};
		}),

	getPublicReadingStats: publicProcedure
		.input(z.object({ userId: z.string() }))
		.handler(async ({ input }) => {
			const user = await prisma.user.findUnique({
				where: { id: input.userId },
				select: {
					settings: {
						select: { showReadingActivity: true },
					},
				},
			});

			if (!user) {
				throw new ORPCError("NOT_FOUND", {
					message: "User not found",
				});
			}

			const showReadingActivity = user.settings?.showReadingActivity ?? true;
			if (!showReadingActivity) {
				return null;
			}

			const [totalBooks, completedBooks, currentlyReading, wantToRead] =
				await Promise.all([
					prisma.userBook.count({ where: { userId: input.userId } }),
					prisma.userBook.count({
						where: { userId: input.userId, status: "COMPLETED" },
					}),
					prisma.userBook.count({
						where: { userId: input.userId, status: "READING" },
					}),
					prisma.userBook.count({
						where: { userId: input.userId, status: "WANT_TO_READ" },
					}),
				]);

			return {
				totalBooks,
				completedBooks,
				currentlyReading,
				wantToRead,
			};
		}),

	getPublicAchievements: publicProcedure
		.input(
			z.object({
				userId: z.string(),
				limit: z.number().min(1).max(10).default(6),
			})
		)
		.handler(async ({ input }) => {
			const earned = await prisma.userAchievement.findMany({
				where: { userId: input.userId },
				include: {
					achievement: true,
				},
				orderBy: { earnedAt: "desc" },
				take: input.limit,
			});

			return earned;
		}),

	getPublicRecentActivity: publicProcedure
		.input(
			z.object({
				userId: z.string(),
				limit: z.number().min(1).max(10).default(5),
			})
		)
		.handler(async ({ input }) => {
			const user = await prisma.user.findUnique({
				where: { id: input.userId },
				select: {
					settings: {
						select: { showReadingActivity: true },
					},
				},
			});

			if (!user) {
				throw new ORPCError("NOT_FOUND", {
					message: "User not found",
				});
			}

			const showReadingActivity = user.settings?.showReadingActivity ?? true;
			if (!showReadingActivity) {
				return { reviews: [], completions: [] };
			}

			const [reviews, completions] = await Promise.all([
				prisma.bookRating.findMany({
					where: { userId: input.userId },
					include: {
						book: {
							select: {
								id: true,
								title: true,
								coverUrl: true,
								authors: true,
							},
						},
					},
					orderBy: { createdAt: "desc" },
					take: input.limit,
				}),
				prisma.userBook.findMany({
					where: {
						userId: input.userId,
						status: "COMPLETED",
						finishedAt: { not: null },
					},
					include: {
						book: {
							select: {
								id: true,
								title: true,
								coverUrl: true,
								authors: true,
							},
						},
					},
					orderBy: { finishedAt: "desc" },
					take: input.limit,
				}),
			]);

			return { reviews, completions };
		}),

	getPublicReviews: publicProcedure
		.input(
			z.object({
				userId: z.string(),
				cursor: z.string().nullish(),
				limit: z.number().min(1).max(50).default(12),
			})
		)
		.handler(async ({ input }) => {
			const user = await prisma.user.findUnique({
				where: { id: input.userId },
				select: {
					settings: {
						select: { showReadingActivity: true },
					},
				},
			});

			if (!user) {
				throw new ORPCError("NOT_FOUND", {
					message: "User not found",
				});
			}

			const showReadingActivity = user.settings?.showReadingActivity ?? true;
			if (!showReadingActivity) {
				return { items: [], nextCursor: undefined };
			}

			const reviews = await prisma.bookRating.findMany({
				where: {
					userId: input.userId,
					review: { not: null },
				},
				take: input.limit + 1,
				...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
				orderBy: { createdAt: "desc" },
				select: {
					id: true,
					rating: true,
					review: true,
					hasSpoilers: true,
					likesCount: true,
					commentsCount: true,
					viewsCount: true,
					createdAt: true,
					book: {
						select: {
							id: true,
							title: true,
							authors: true,
							coverUrl: true,
							genres: true,
							averageRating: true,
						},
					},
				},
			});

			let nextCursor: string | undefined;
			if (reviews.length > input.limit) {
				const nextItem = reviews.pop();
				nextCursor = nextItem?.id;
			}

			return { items: reviews, nextCursor };
		}),

	followUser: protectedProcedure
		.input(z.object({ userId: z.string() }))
		.handler(async ({ input, context }) => {
			const currentUserId = context.session.user.id;

			if (currentUserId === input.userId) {
				throw new ORPCError("BAD_REQUEST", {
					message: "Cannot follow yourself",
				});
			}

			const targetUser = await prisma.user.findUnique({
				where: { id: input.userId },
			});

			if (!targetUser) {
				throw new ORPCError("NOT_FOUND", {
					message: "User not found",
				});
			}

			const existingFollow = await prisma.userFollow.findUnique({
				where: {
					followerId_followingId: {
						followerId: currentUserId,
						followingId: input.userId,
					},
				},
			});

			if (existingFollow) {
				throw new ORPCError("CONFLICT", {
					message: "Already following this user",
				});
			}

			await prisma.userFollow.create({
				data: {
					followerId: currentUserId,
					followingId: input.userId,
				},
			});

			return { success: true };
		}),

	unfollowUser: protectedProcedure
		.input(z.object({ userId: z.string() }))
		.handler(async ({ input, context }) => {
			const currentUserId = context.session.user.id;

			await prisma.userFollow.delete({
				where: {
					followerId_followingId: {
						followerId: currentUserId,
						followingId: input.userId,
					},
				},
			});

			return { success: true };
		}),

	getFollowStatus: publicProcedure
		.input(z.object({ userId: z.string() }))
		.handler(async ({ input, context }) => {
			const currentUserId = context.session?.user?.id;

			if (!currentUserId) {
				return { isFollowing: false };
			}

			if (currentUserId === input.userId) {
				return { isFollowing: false, isOwnProfile: true };
			}

			const follow = await prisma.userFollow.findUnique({
				where: {
					followerId_followingId: {
						followerId: currentUserId,
						followingId: input.userId,
					},
				},
			});

			return { isFollowing: !!follow, isOwnProfile: false };
		}),

	me: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const user = await prisma.user.findUnique({
			where: { id: userId },
			select: {
				id: true,
				name: true,
				username: true,
				email: true,
				image: true,
				bio: true,
				location: true,
				website: true,
				readingGoal: true,
				createdAt: true,
				isAdmin: true,
				points: {
					select: {
						balance: true,
						level: true,
						totalEarned: true,
						totalSpent: true,
					},
				},
				_count: {
					select: {
						followers: true,
						following: true,
					},
				},
				settings: {
					select: {
						showFollowers: true,
						showFollowing: true,
						showFavoriteBooks: true,
					},
				},
			},
		});

		if (!user) {
			return null;
		}

		return {
			...user,
			followersCount: user._count.followers,
			followingCount: user._count.following,
			settings: {
				showFollowers: user.settings?.showFollowers ?? true,
				showFollowing: user.settings?.showFollowing ?? true,
				showFavoriteBooks: user.settings?.showFavoriteBooks ?? true,
			},
		};
	}),

	getFollowers: protectedProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(20),
				cursor: z.string().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const followers = await prisma.userFollow.findMany({
				where: { followingId: userId },
				take: input.limit + 1,
				...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
				orderBy: { createdAt: "desc" },
				select: {
					id: true,
					createdAt: true,
					follower: {
						select: {
							id: true,
							name: true,
							image: true,
							bio: true,
						},
					},
				},
			});

			const hasMore = followers.length > input.limit;
			const items = hasMore ? followers.slice(0, -1) : followers;
			const nextCursor = hasMore ? items.at(-1)?.id : undefined;

			return {
				items: items.map((f) => ({
					id: f.id,
					followedAt: f.createdAt,
					user: f.follower,
				})),
				nextCursor,
			};
		}),

	getFollowing: protectedProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(20),
				cursor: z.string().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const following = await prisma.userFollow.findMany({
				where: { followerId: userId },
				take: input.limit + 1,
				...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
				orderBy: { createdAt: "desc" },
				select: {
					id: true,
					createdAt: true,
					following: {
						select: {
							id: true,
							name: true,
							image: true,
							bio: true,
						},
					},
				},
			});

			const hasMore = following.length > input.limit;
			const items = hasMore ? following.slice(0, -1) : following;
			const nextCursor = hasMore ? items.at(-1)?.id : undefined;

			return {
				items: items.map((f) => ({
					id: f.id,
					followedAt: f.createdAt,
					user: f.following,
				})),
				nextCursor,
			};
		}),

	getFavoriteBooks: protectedProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(20),
				cursor: z.string().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const favorites = await prisma.userBook.findMany({
				where: { userId, isFavorite: true },
				take: input.limit + 1,
				...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
				orderBy: { addedAt: "desc" },
				include: {
					book: {
						select: {
							id: true,
							title: true,
							authors: true,
							coverUrl: true,
							averageRating: true,
						},
					},
					progress: {
						select: {
							percentage: true,
						},
					},
				},
			});

			const hasMore = favorites.length > input.limit;
			const items = hasMore ? favorites.slice(0, -1) : favorites;
			const nextCursor = hasMore ? items.at(-1)?.id : undefined;

			return {
				items,
				nextCursor,
			};
		}),

	updateVisibilitySettings: protectedProcedure
		.input(
			z.object({
				showFollowers: z.boolean().optional(),
				showFollowing: z.boolean().optional(),
				showFavoriteBooks: z.boolean().optional(),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const settings = await prisma.userSettings.upsert({
				where: { userId },
				create: { userId, ...input },
				update: input,
			});

			return settings;
		}),

	updateProfile: protectedProcedure
		.input(
			z.object({
				name: z
					.string()
					.min(1)
					.max(SANITIZE_LIMITS.NAME)
					.transform((s) => s.trim())
					.optional(),
				bio: z
					.string()
					.max(SANITIZE_LIMITS.BIO)
					.transform((s) => s?.trim())
					.optional(),
				location: z
					.string()
					.max(SANITIZE_LIMITS.LOCATION)
					.transform((s) => s?.trim())
					.optional(),
				website: z
					.string()
					.max(500)
					.transform((s) => (s ? sanitizeUrl(s) : null))
					.optional()
					.nullable(),
				readingGoal: z.number().min(0).max(365).optional(),
			})
		)
		.handler(async ({ input, context }) => {
			return await prisma.user.update({
				where: { id: context.session.user.id },
				data: input,
			});
		}),

	getAchievements: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const earned = await prisma.userAchievement.findMany({
			where: { userId },
			include: {
				achievement: true,
			},
			orderBy: { earnedAt: "desc" },
		});

		const allAchievements = await prisma.achievement.findMany({
			where: { isSecret: false },
			orderBy: [{ tier: "desc" }, { points: "desc" }],
		});

		const earnedIds = new Set(earned.map((a) => a.achievementId));

		return {
			earned,
			locked: allAchievements.filter((a) => !earnedIds.has(a.id)),
		};
	}),

	getPointHistory: protectedProcedure
		.input(
			z.object({
				page: z.number().min(1).default(1),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const [transactions, total] = await Promise.all([
				prisma.pointTransaction.findMany({
					where: { userId },
					skip: (input.page - 1) * input.limit,
					take: input.limit,
					orderBy: { createdAt: "desc" },
				}),
				prisma.pointTransaction.count({ where: { userId } }),
			]);

			return {
				transactions,
				pagination: {
					page: input.page,
					limit: input.limit,
					total,
					totalPages: Math.ceil(total / input.limit),
				},
			};
		}),

	getReadingStats: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const [
			totalBooks,
			completedBooks,
			currentlyReading,
			booksThisYear,
			genres,
			ratingAggregate,
		] = await Promise.all([
			prisma.userBook.count({ where: { userId } }),
			prisma.userBook.count({ where: { userId, status: "COMPLETED" } }),
			prisma.userBook.count({ where: { userId, status: "READING" } }),
			prisma.userBook.count({
				where: {
					userId,
					startedAt: { gte: new Date(new Date().getFullYear(), 0, 1) },
				},
			}),
			prisma.userBook.findMany({
				where: { userId },
				include: { book: true },
			}),
			prisma.bookRating.aggregate({
				where: { userId },
				_avg: { rating: true },
			}),
		]);

		const genreCounts: Record<string, number> = {};
		for (const ub of genres) {
			for (const genre of ub.book.genres) {
				genreCounts[genre] = (genreCounts[genre] || 0) + 1;
			}
		}

		return {
			totalBooks,
			completedBooks,
			currentlyReading,
			booksThisYear,
			averageRating: ratingAggregate._avg.rating ?? 0,
			topGenres: Object.entries(genreCounts)
				.map(([name, count]) => ({ name, count }))
				.sort((a, b) => b.count - a.count)
				.slice(0, 5),
		};
	}),

	search: publicProcedure
		.input(
			z.object({
				query: z
					.string()
					.min(1)
					.max(100)
					.transform((s) => s.trim())
					.refine((s) => s.length > 0, {
						message: "Query is required",
					}),
				limit: z.number().min(1).max(50).default(20),
			})
		)
		.handler(async ({ input }) => {
			return await prisma.user.findMany({
				where: {
					OR: [
						{ name: { contains: input.query, mode: "insensitive" } },
						{ username: { contains: input.query, mode: "insensitive" } },
						{ bio: { contains: input.query, mode: "insensitive" } },
					],
				},
				take: input.limit,
				select: {
					id: true,
					name: true,
					username: true,
					image: true,
					bio: true,
					createdAt: true,
				},
			});
		}),

	getExchangeHistory: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const [asGiver, asReceiver] = await Promise.all([
			prisma.exchangeHistory.findMany({
				where: { fromUserId: userId },
				orderBy: { completedAt: "desc" },
			}),
			prisma.exchangeHistory.findMany({
				where: { toUserId: userId },
				orderBy: { completedAt: "desc" },
			}),
		]);

		return { asGiver, asReceiver };
	}),

	getLeaderboard: publicProcedure
		.input(
			z.object({
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			return await prisma.user.findMany({
				orderBy: {
					userBooks: {
						_count: "desc",
					},
				},
				take: input.limit,
				select: {
					id: true,
					name: true,
					image: true,
					_count: {
						select: {
							userBooks: {
								where: {
									status: "COMPLETED",
								},
							},
						},
					},
				},
			});
		}),

	getDashboardSummary: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const [user, stats, currentBooks] = await Promise.all([
			prisma.user.findUnique({
				where: { id: userId },
				select: {
					name: true,
					readingGoal: true,
					points: true,
				},
			}),
			prisma.userBook.count({
				where: {
					userId,
					status: "COMPLETED",
					finishedAt: {
						gte: new Date(new Date().getFullYear(), 0, 1),
					},
				},
			}),
			prisma.userBook.findMany({
				where: { userId, status: "READING" },
				include: {
					book: true,
					progress: true,
				},
				take: 3,
			}),
		]);

		return {
			user,
			booksFinishedThisYear: stats,
			currentBooks,
		};
	}),
};
