import prisma from "@aksena/db";
import z from "zod";

import { protectedProcedure, publicProcedure } from "../index";

const timeRangeSchema = z.enum(["week", "month", "year", "all"]).default("all");

function getDateFilter(
	range: z.infer<typeof timeRangeSchema>
): Date | undefined {
	const now = new Date();
	switch (range) {
		case "week":
			return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
		case "month":
			return new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
		case "year":
			return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
		default:
			return undefined;
	}
}

const userSelect = {
	id: true,
	name: true,
	image: true,
	location: true,
} as const;

export const leaderboardRouter = {
	topTraders: publicProcedure
		.input(
			z.object({
				range: timeRangeSchema,
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			const dateFilter = getDateFilter(input.range);

			const completedExchanges = await prisma.exchangeHistory.groupBy({
				by: ["fromUserId"],
				_count: { id: true },
				_sum: { pointsAmount: true },
				...(dateFilter ? { where: { completedAt: { gte: dateFilter } } } : {}),
				orderBy: { _count: { id: "desc" } },
				take: input.limit,
			});

			const toExchanges = await prisma.exchangeHistory.groupBy({
				by: ["toUserId"],
				_count: { id: true },
				...(dateFilter ? { where: { completedAt: { gte: dateFilter } } } : {}),
			});

			const toMap = new Map(toExchanges.map((e) => [e.toUserId, e._count.id]));

			const userIds = completedExchanges.map((e) => e.fromUserId);
			const users = await prisma.user.findMany({
				where: { id: { in: userIds } },
				select: userSelect,
			});
			const userMap = new Map(users.map((u) => [u.id, u]));

			return completedExchanges.map((entry, index) => ({
				rank: index + 1,
				user: userMap.get(entry.fromUserId),
				completedExchanges: entry._count.id,
				receivedExchanges: toMap.get(entry.fromUserId) ?? 0,
				totalExchanges: entry._count.id + (toMap.get(entry.fromUserId) ?? 0),
				pointsEarned: entry._sum.pointsAmount ?? 0,
			}));
		}),

	topRated: publicProcedure
		.input(
			z.object({
				minExchanges: z.number().min(1).default(3),
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			const ratedUsers = await prisma.exchangeHistory.groupBy({
				by: ["fromUserId"],
				_avg: { ratingGiven: true },
				_count: { ratingGiven: true },
				having: {
					ratingGiven: { _count: { gte: input.minExchanges } },
				},
				orderBy: { _avg: { ratingGiven: "desc" } },
				take: input.limit,
			});

			const userIds = ratedUsers.map((e) => e.fromUserId);
			const users = await prisma.user.findMany({
				where: { id: { in: userIds } },
				select: userSelect,
			});
			const userMap = new Map(users.map((u) => [u.id, u]));

			return ratedUsers.map((entry, index) => ({
				rank: index + 1,
				user: userMap.get(entry.fromUserId),
				averageRating: Math.round((entry._avg.ratingGiven ?? 0) * 100) / 100,
				totalRatings: entry._count.ratingGiven,
			}));
		}),

	mostActive: publicProcedure
		.input(
			z.object({
				range: timeRangeSchema,
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			const dateFilter = getDateFilter(input.range);
			const dateWhere = dateFilter ? { createdAt: { gte: dateFilter } } : {};

			const [createdExchanges, requestsMade, completedHistory] =
				await Promise.all([
					prisma.exchange.groupBy({
						by: ["ownerId"],
						_count: { id: true },
						where: dateWhere,
						orderBy: { _count: { id: "desc" } },
						take: input.limit * 3,
					}),
					prisma.exchangeRequest.groupBy({
						by: ["requesterId"],
						_count: { id: true },
						where: dateWhere,
						orderBy: { _count: { id: "desc" } },
						take: input.limit * 3,
					}),
					prisma.exchangeHistory.groupBy({
						by: ["fromUserId"],
						_count: { id: true },
						...(dateFilter
							? { where: { completedAt: { gte: dateFilter } } }
							: {}),
						orderBy: { _count: { id: "desc" } },
						take: input.limit * 3,
					}),
				]);

			const activityMap = new Map<
				string,
				{ created: number; requested: number; completed: number }
			>();

			for (const entry of createdExchanges) {
				const existing = activityMap.get(entry.ownerId) ?? {
					created: 0,
					requested: 0,
					completed: 0,
				};
				existing.created = entry._count.id;
				activityMap.set(entry.ownerId, existing);
			}

			for (const entry of requestsMade) {
				const existing = activityMap.get(entry.requesterId) ?? {
					created: 0,
					requested: 0,
					completed: 0,
				};
				existing.requested = entry._count.id;
				activityMap.set(entry.requesterId, existing);
			}

			for (const entry of completedHistory) {
				const existing = activityMap.get(entry.fromUserId) ?? {
					created: 0,
					requested: 0,
					completed: 0,
				};
				existing.completed = entry._count.id;
				activityMap.set(entry.fromUserId, existing);
			}

			const ranked = [...activityMap.entries()]
				.map(([userId, stats]) => ({
					userId,
					totalActivity: stats.created + stats.requested + stats.completed,
					...stats,
				}))
				.sort((a, b) => b.totalActivity - a.totalActivity)
				.slice(0, input.limit);

			const userIds = ranked.map((r) => r.userId);
			const users = await prisma.user.findMany({
				where: { id: { in: userIds } },
				select: userSelect,
			});
			const userMap = new Map(users.map((u) => [u.id, u]));

			return ranked.map((entry, index) => ({
				rank: index + 1,
				user: userMap.get(entry.userId),
				totalActivity: entry.totalActivity,
				created: entry.created,
				requested: entry.requested,
				completed: entry.completed,
			}));
		}),

	nearbyTraders: protectedProcedure
		.input(
			z.object({
				radius: z.number().default(50),
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input, context }) => {
			const userId = context.session.user.id;

			const currentUser = await prisma.user.findUnique({
				where: { id: userId },
				select: { id: true, location: true },
			});

			if (!currentUser?.location) {
				return [];
			}

			const tradersWithActiveListings = await prisma.exchange.findMany({
				where: {
					status: "ACTIVE",
					ownerId: { not: userId },
					location: { not: null },
				},
				select: {
					ownerId: true,
					location: true,
					latitude: true,
					longitude: true,
				},
				distinct: ["ownerId"],
			});

			const ownerIds = tradersWithActiveListings.map((t) => t.ownerId);
			const coordsMap = new Map(
				tradersWithActiveListings
					.filter((t) => t.latitude != null && t.longitude != null)
					.map((t) => [
						t.ownerId,
						{ lat: t.latitude as number, lng: t.longitude as number },
					])
			);

			const traders = await prisma.user.findMany({
				where: { id: { in: ownerIds } },
				select: {
					...userSelect,
					points: { select: { balance: true, level: true } },
					_count: {
						select: {
							exchangeHistoryFrom: true,
							exchanges: { where: { status: "ACTIVE" } },
						},
					},
				},
			});

			return traders
				.map((trader) => {
					const coords = coordsMap.get(trader.id);
					return {
						user: {
							id: trader.id,
							name: trader.name,
							image: trader.image,
							location: trader.location,
						},
						points: trader.points,
						completedExchanges: trader._count.exchangeHistoryFrom,
						activeListings: trader._count.exchanges,
						distance: coords?.lat ?? null,
					};
				})
				.slice(0, input.limit);
		}),

	personalRank: protectedProcedure.handler(async ({ context }) => {
		const userId = context.session.user.id;

		const [completedFrom, completedTo, receivedRatings, myActiveCount] =
			await Promise.all([
				prisma.exchangeHistory.count({
					where: { fromUserId: userId },
				}),
				prisma.exchangeHistory.count({
					where: { toUserId: userId },
				}),
				prisma.exchangeHistory.aggregate({
					where: { fromUserId: userId, ratingGiven: { not: null } },
					_avg: { ratingGiven: true },
					_count: { ratingGiven: true },
				}),
				prisma.exchange.count({
					where: { ownerId: userId, status: "ACTIVE" },
				}),
			]);

		const totalExchanges = completedFrom + completedTo;

		const higherRankedCount = await prisma.exchangeHistory.groupBy({
			by: ["fromUserId"],
			_count: { id: true },
			having: {
				id: { _count: { gt: totalExchanges } },
			},
		});
		const exchangeRank = higherRankedCount.length + 1;

		const avgRating =
			Math.round((receivedRatings._avg.ratingGiven ?? 0) * 100) / 100;

		const points = await prisma.userPoints.findUnique({
			where: { userId },
			select: { balance: true, level: true, totalEarned: true },
		});

		return {
			exchangeRank,
			totalExchanges,
			ratingRank: null,
			averageRating: avgRating,
			totalRatings: receivedRatings._count.ratingGiven,
			activeListings: myActiveCount,
			points: points ?? { balance: 0, level: 1, totalEarned: 0 },
		};
	}),

	trendingBooks: publicProcedure
		.input(
			z.object({
				range: timeRangeSchema,
				limit: z.number().min(1).max(50).default(10),
			})
		)
		.handler(async ({ input }) => {
			const dateFilter = getDateFilter(input.range);

			const history = await prisma.exchangeHistory.findMany({
				where: dateFilter ? { completedAt: { gte: dateFilter } } : {},
				select: { bookTitle: true },
			});

			const titleCounts = new Map<string, number>();
			for (const h of history) {
				titleCounts.set(h.bookTitle, (titleCounts.get(h.bookTitle) ?? 0) + 1);
			}

			const sorted = [...titleCounts.entries()]
				.sort((a, b) => b[1] - a[1])
				.slice(0, input.limit);

			const bookTitles = sorted.map(([title]) => title);
			const matchedBooks = await prisma.book.findMany({
				where: { title: { in: bookTitles } },
				select: {
					id: true,
					title: true,
					authors: true,
					coverUrl: true,
					averageRating: true,
				},
			});
			const bookMap = new Map(matchedBooks.map((b) => [b.title, b]));

			return sorted.map(([title, count], index) => ({
				rank: index + 1,
				title,
				exchangeCount: count,
				book: bookMap.get(title) ?? null,
			}));
		}),
};
