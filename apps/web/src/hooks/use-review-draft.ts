import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useRef, useState } from "react";
import { db, type ReviewDraft } from "@/lib/db";

export interface UseReviewDraftOptions {
	bookId: string;
	autoSaveDelay?: number;
}

export interface ReviewDraftState {
	rating: number;
	reviewText: string;
	hasSpoilers: boolean;
}

export interface UseReviewDraftReturn {
	draft: ReviewDraft | undefined;
	state: ReviewDraftState;
	setState: (state: Partial<ReviewDraftState>) => void;
	setRating: (rating: number) => void;
	setReviewText: (text: string) => void;
	setHasSpoilers: (hasSpoilers: boolean) => void;
	saveDraft: () => Promise<void>;
	clearDraft: () => Promise<void>;
	hasDraft: boolean;
	isAutoSaving: boolean;
}

export function useReviewDraft(
	options: UseReviewDraftOptions
): UseReviewDraftReturn {
	const { bookId, autoSaveDelay = 500 } = options;

	const draft = useLiveQuery(() => db.reviewDrafts.get(bookId), [bookId]);

	const [state, setStateInternal] = useState<ReviewDraftState>({
		rating: draft?.rating ?? 0,
		reviewText: draft?.reviewText ?? "",
		hasSpoilers: draft?.hasSpoilers ?? false,
	});

	const [isAutoSaving, setIsAutoSaving] = useState(false);
	const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
		undefined
	);

	useEffect(() => {
		if (draft) {
			setStateInternal({
				rating: draft.rating,
				reviewText: draft.reviewText,
				hasSpoilers: draft.hasSpoilers,
			});
		}
	}, [draft]);

	const saveDraft = useCallback(async (): Promise<void> => {
		if (state.rating === 0 && state.reviewText.length === 0) {
			return;
		}

		setIsAutoSaving(true);
		await db.reviewDrafts.put({
			id: bookId,
			bookId,
			rating: state.rating,
			reviewText: state.reviewText,
			hasSpoilers: state.hasSpoilers,
			updatedAt: Date.now(),
		});
		setIsAutoSaving(false);
	}, [bookId, state]);

	useEffect(() => {
		if (saveTimeoutRef.current) {
			clearTimeout(saveTimeoutRef.current);
		}

		saveTimeoutRef.current = setTimeout(() => {
			saveDraft();
		}, autoSaveDelay);

		return () => {
			if (saveTimeoutRef.current) {
				clearTimeout(saveTimeoutRef.current);
			}
		};
	}, [autoSaveDelay, saveDraft]);

	const setState = useCallback((newState: Partial<ReviewDraftState>) => {
		setStateInternal((prev) => ({ ...prev, ...newState }));
	}, []);

	const setRating = useCallback(
		(rating: number) => {
			setState({ rating });
		},
		[setState]
	);

	const setReviewText = useCallback(
		(reviewText: string) => {
			setState({ reviewText });
		},
		[setState]
	);

	const setHasSpoilers = useCallback(
		(hasSpoilers: boolean) => {
			setState({ hasSpoilers });
		},
		[setState]
	);

	const clearDraft = useCallback(async (): Promise<void> => {
		await db.reviewDrafts.delete(bookId);
		setStateInternal({ rating: 0, reviewText: "", hasSpoilers: false });
	}, [bookId]);

	return {
		draft,
		state,
		setState,
		setRating,
		setReviewText,
		setHasSpoilers,
		saveDraft,
		clearDraft,
		hasDraft: !!draft,
		isAutoSaving,
	};
}
