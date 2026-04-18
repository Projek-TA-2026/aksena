"use client";

import { MessageSquarePlus, Send } from "lucide-react";
import { useSignInDialog } from "@/components/auth/sign-in-dialog-context";
import { StarRatingInput } from "@/components/book-detail/star-rating-input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function ReviewFormSection({
	userRating,
	onRatingChange,
	reviewText,
	onReviewTextChange,
	hasSpoilers,
	onHasSpoilersChange,
	isPending,
	onSubmit,
	isAuthenticated,
}: {
	userRating: number;
	onRatingChange: (rating: number) => void;
	reviewText: string;
	onReviewTextChange: (text: string) => void;
	hasSpoilers: boolean;
	onHasSpoilersChange: (value: boolean) => void;
	isPending: boolean;
	onSubmit: () => void;
	isAuthenticated: boolean;
}) {
	const { openDialog } = useSignInDialog();

	if (!isAuthenticated) {
		return (
			<div
				className="space-y-4 rounded-2xl border-2 border-border bg-card p-5 shadow-sm"
				style={{ animation: "brick-stagger 0.5s ease-out 0.2s both" }}
			>
				<div className="flex items-center gap-2">
					<div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-primary bg-primary shadow-sm">
						<MessageSquarePlus className="h-4 w-4 text-primary-foreground" />
					</div>
					<h3 className="font-extrabold">Tulis Ulasan</h3>
				</div>
				<p className="text-muted-foreground text-sm">
					Please{" "}
					<Button
						className="h-auto p-0 font-extrabold text-primary underline"
						onClick={() => openDialog({ mode: "sign-in" })}
						variant="link"
					>
						log in
					</Button>{" "}
					to write a review.
				</p>
			</div>
		);
	}

	return (
		<div
			className="space-y-4 rounded-2xl border-2 border-border bg-card p-5 shadow-sm"
			style={{ animation: "brick-stagger 0.5s ease-out 0.2s both" }}
		>
			<div className="flex items-center gap-2">
				<div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-primary bg-primary shadow-sm">
					<MessageSquarePlus className="h-4 w-4 text-primary-foreground" />
				</div>
				<h3 className="font-extrabold">Tulis Ulasan</h3>
			</div>
			<StarRatingInput onChange={onRatingChange} value={userRating} />
			<Textarea
				className="min-h-[120px] resize-none rounded-xl border-2 border-border"
				onChange={(e) => onReviewTextChange(e.target.value)}
				placeholder="Apa pendapatmu tentang buku ini?"
				value={reviewText}
			/>
			<div className="flex items-center gap-2">
				<input
					checked={hasSpoilers}
					className="h-4 w-4 rounded border-2 border-input bg-background text-primary focus:ring-primary"
					id="spoilers"
					onChange={(e) => onHasSpoilersChange(e.target.checked)}
					type="checkbox"
				/>
				<label
					className="font-medium text-muted-foreground text-sm"
					htmlFor="spoilers"
				>
					Ulasan mengandung spoiler
				</label>
			</div>
			<Button
				className="w-full gap-2 rounded-xl border-2 font-extrabold shadow-sm"
				disabled={userRating === 0 || isPending}
				onClick={onSubmit}
			>
				<Send className="h-4 w-4" />
				{isPending ? "Mengirim..." : "Kirim Ulasan"}
			</Button>
		</div>
	);
}
