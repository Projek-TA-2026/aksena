import { type UseQueryOptions, useQuery } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect } from "react";
import { type CachedAchievement, db } from "@/lib/db";
import { orpc } from "@/utils/orpc";

export interface UseAchievementsCacheOptions {
	staleTime?: number;
}

export interface UseAchievementsCacheReturn {
	earned: CachedAchievement[];
	locked: CachedAchievement[];
	allCached: CachedAchievement[];
	isLoading: boolean;
	isFromCache: boolean;
	error: unknown;
	refetch: () => void;
}

interface EarnedAchievement {
	id: string;
	earnedAt: Date;
	achievement: {
		id: string;
		slug: string;
		name: string;
		description: string;
		iconUrl: string | null;
		category: string;
		tier: string;
		points: number;
	};
}

interface LockedAchievement {
	id: string;
	slug: string;
	name: string;
	description: string;
	iconUrl: string | null;
	category: string;
	tier: string;
	points: number;
}

interface AchievementsData {
	earned: EarnedAchievement[];
	locked: LockedAchievement[];
}

export function useAchievementsCache(
	options?: UseAchievementsCacheOptions
): UseAchievementsCacheReturn {
	const { staleTime = 5 * 60 * 1000 } = options ?? {};

	const allCached = useLiveQuery(
		() => db.achievements.orderBy("earnedAt").reverse().toArray(),
		[]
	);

	const { data, isLoading, error, refetch } = useQuery<AchievementsData>({
		...orpc.user.getAchievements.queryOptions(),
		networkMode: "offlineFirst",
		staleTime,
	} as UseQueryOptions<AchievementsData>);

	useEffect(() => {
		if (data) {
			const earnedItems: CachedAchievement[] = data.earned.map((ea) => ({
				id: ea.id,
				achievementId: ea.achievement.id,
				slug: ea.achievement.slug,
				name: ea.achievement.name,
				description: ea.achievement.description,
				iconUrl: ea.achievement.iconUrl ?? undefined,
				category: ea.achievement.category,
				tier: ea.achievement.tier,
				points: ea.achievement.points,
				earnedAt: ea.earnedAt.getTime(),
				cachedAt: Date.now(),
			}));

			const lockedItems: CachedAchievement[] = data.locked.map((a) => ({
				id: `locked-${a.id}`,
				achievementId: a.id,
				slug: a.slug,
				name: a.name,
				description: a.description,
				iconUrl: a.iconUrl ?? undefined,
				category: a.category,
				tier: a.tier,
				points: a.points,
				earnedAt: 0,
				cachedAt: Date.now(),
			}));

			db.transaction("rw", db.achievements, async () => {
				await Promise.all(
					[...earnedItems, ...lockedItems].map((item) =>
						db.achievements.put(item)
					)
				);
			});
		}
	}, [data]);

	const cachedEarned = useLiveQuery(
		() =>
			db.achievements.where("earnedAt").above(0).reverse().sortBy("earnedAt"),
		[]
	);

	const cachedLocked = useLiveQuery(
		() => db.achievements.where("earnedAt").equals(0).toArray(),
		[]
	);

	const earned =
		data?.earned.map((ea) => ({
			id: ea.id,
			achievementId: ea.achievement.id,
			slug: ea.achievement.slug,
			name: ea.achievement.name,
			description: ea.achievement.description,
			iconUrl: ea.achievement.iconUrl ?? undefined,
			category: ea.achievement.category,
			tier: ea.achievement.tier,
			points: ea.achievement.points,
			earnedAt: ea.earnedAt.getTime(),
			cachedAt: Date.now(),
		})) ??
		cachedEarned ??
		[];

	const locked =
		data?.locked.map((a) => ({
			id: `locked-${a.id}`,
			achievementId: a.id,
			slug: a.slug,
			name: a.name,
			description: a.description,
			iconUrl: a.iconUrl ?? undefined,
			category: a.category,
			tier: a.tier,
			points: a.points,
			earnedAt: 0,
			cachedAt: Date.now(),
		})) ??
		cachedLocked ??
		[];

	return {
		earned,
		locked,
		allCached: allCached ?? [],
		isLoading: isLoading && !allCached,
		isFromCache: !data && (allCached?.length ?? 0) > 0,
		error,
		refetch,
	};
}

export function useEarnedAchievements(limit = 10): CachedAchievement[] {
	const achievements = useLiveQuery(
		() =>
			db.achievements
				.where("earnedAt")
				.above(0)
				.reverse()
				.limit(limit)
				.toArray(),
		[limit]
	);
	return achievements ?? [];
}
