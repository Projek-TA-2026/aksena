import { type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { useNetworkState } from "@uidotdev/usehooks";
import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useState } from "react";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";
import { db, type ReadingProgressCache } from "@/lib/db";
import { offlineSync } from "@/lib/pwa/offline-sync-manager";
import { client } from "@/utils/orpc";

export interface UpdateProgressInput {
	currentPage: number;
	totalPages: number;
}

export interface UseReadingProgressSyncOptions {
	bookId: string;
	totalPages?: number;
}

export interface UseReadingProgressSyncReturn {
	progress: ReadingProgressCache | undefined;
	updateProgress: (input: UpdateProgressInput) => void;
	isPending: boolean;
	isSynced: boolean;
	isOffline: boolean;
	pendingSyncCount: number;
}

export function useReadingProgressSync(
	options: UseReadingProgressSyncOptions,
	mutationOptions?: Omit<
		UseMutationOptions<void, unknown, UpdateProgressInput>,
		"mutationFn"
	>
): UseReadingProgressSyncReturn {
	const { bookId } = options;
	const { online } = useNetworkState();
	const [pendingSyncCount, setPendingSyncCount] = useState(0);

	const localProgress = useLiveQuery(() => db.progress.get(bookId), [bookId]);

	useEffect(() => {
		const updateCount = async () => {
			const count = await db.pendingSync
				.where("type")
				.equals("PROGRESS")
				.filter((item) => (item.data as { bookId: string }).bookId === bookId)
				.count();
			setPendingSyncCount(count);
		};

		updateCount();
		const unsubscribe = offlineSync.subscribe((event) => {
			if (event.type === "queueChange") {
				updateCount();
			}
		});

		return unsubscribe;
	}, [bookId]);

	const mutation = useMutation({
		mutationFn: async (input: UpdateProgressInput) => {
			const percentage = (input.currentPage / input.totalPages) * 100;

			await db.progress.put({
				bookId,
				currentPage: input.currentPage,
				totalPages: input.totalPages,
				percentage,
				lastReadAt: Date.now(),
				isSynced: false,
			});

			await offlineSync.addToQueue({
				type: "PROGRESS",
				data: { bookId, ...input },
			});

			if (online) {
				try {
					await client.reading.updateProgress({
						bookId,
						...input,
					});

					await db.progress.update(bookId, {
						isSynced: true,
						syncedAt: Date.now(),
					});
				} catch {
					// Will be synced by background process - intentionally empty
				}
			}
		},
		onSuccess: () => {
			invalidateOptimisticQuery(["reading"]);
		},
		...mutationOptions,
	});

	const updateProgress = useCallback(
		(input: UpdateProgressInput) => {
			mutation.mutate(input);
		},
		[mutation]
	);

	return {
		progress: localProgress,
		updateProgress,
		isPending: mutation.isPending,
		isSynced: localProgress?.isSynced ?? false,
		isOffline: !online,
		pendingSyncCount,
	};
}
