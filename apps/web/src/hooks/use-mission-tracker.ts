import { useCallback, useRef } from "react";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";
import { client, orpc } from "@/utils/orpc";

export interface MissionTrackerOptions {
	/** Whether tracking is enabled (should be false when user is not logged in) */
	enabled?: boolean;
}

export interface MissionTracker {
	/** Complete a mission by slug. Silently fails if mission doesn't exist or is already completed. */
	completeMission: (slug: string) => void;
	/** Track a scroll-based mission. Call this with the current scroll percentage. */
	trackScroll: (slug: string, percentage: number) => void;
}

export function useMissionTracker(
	options: MissionTrackerOptions = {}
): MissionTracker {
	const { enabled = true } = options;

	// Track which missions we've already attempted to complete in this session
	// to avoid spamming the API
	const completedRef = useRef<Set<string>>(new Set());
	const scrollThresholdsRef = useRef<Map<string, number>>(new Map());

	const completeMutationFn = useCallback(async (slug: string) => {
		try {
			await client.mission.completeMission({ missionSlug: slug });
			invalidateOptimisticQuery(
				orpc.mission.getAvailableMissions.queryOptions().queryKey
			);
		} catch {
			// Silently fail — mission might not exist, already completed, or user not high enough level
		}
	}, []);

	const completeMission = useCallback(
		(slug: string) => {
			if (!enabled) {
				return;
			}
			if (completedRef.current.has(slug)) {
				return;
			}
			completedRef.current.add(slug);
			completeMutationFn(slug);
		},
		[enabled, completeMutationFn]
	);

	const trackScroll = useCallback(
		(slug: string, percentage: number) => {
			if (!enabled) {
				return;
			}
			if (completedRef.current.has(slug)) {
				return;
			}

			const lastThreshold = scrollThresholdsRef.current.get(slug) ?? 0;
			if (percentage <= lastThreshold) {
				return;
			}
			scrollThresholdsRef.current.set(slug, percentage);

			// Complete mission when scroll threshold is met (e.g., 80%)
			if (percentage >= 80) {
				completedRef.current.add(slug);
				completeMutationFn(slug);
			}
		},
		[enabled, completeMutationFn]
	);

	return { completeMission, trackScroll };
}
