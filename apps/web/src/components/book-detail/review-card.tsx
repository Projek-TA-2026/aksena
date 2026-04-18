"use client";

import { MessageCircle, MoreHorizontal, ThumbsUp } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import { formatRelativeDate } from "@/components/book-detail/book-detail-utils";
import { StarDisplay } from "@/components/book-detail/star-display";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ReviewCard({
	review,
	isOwn,
	isLiked,
	onLike,
	onReply,
	onDelete,
}: {
	review: {
		id: string;
		rating: number;
		review?: string | null;
		hasSpoilers: boolean;
		createdAt: Date | string;
		likesCount: number;
		user: { name?: string | null; image?: string | null };
	};
	isOwn?: boolean;
	isLiked?: boolean;
	onLike?: () => void;
	onReply?: () => void;
	onDelete?: () => void;
}) {
	let reviewContent: ReactNode = null;

	if (review.review) {
		if (review.hasSpoilers) {
			reviewContent = (
				<div className="mb-4 text-muted-foreground leading-relaxed">
					<details>
						<summary className="cursor-pointer text-primary text-sm">
							Ulasan mengandung spoiler - klik untuk melihat
						</summary>
						<p className="mt-2">{review.review}</p>
					</details>
				</div>
			);
		} else {
			reviewContent = (
				<p className="mb-4 text-muted-foreground leading-relaxed">
					{review.review}
				</p>
			);
		}
	}

	const [showDeleteDialog, setShowDeleteDialog] = useState(false);

	return (
		<Card className="transition-colors" key={review.id}>
			<CardContent className="p-6">
				<div className="mb-4 flex items-start justify-between">
					<div className="flex items-center gap-3">
						<Avatar>
							<AvatarImage src={review.user.image ?? undefined} />
							<AvatarFallback>
								{review.user.name?.slice(0, 2).toUpperCase() ?? "??"}
							</AvatarFallback>
						</Avatar>
						<div>
							<h4 className="font-semibold">{review.user.name ?? "Anonim"}</h4>
							<p className="text-muted-foreground text-xs">
								{formatRelativeDate(review.createdAt)}
							</p>
						</div>
					</div>
					<StarDisplay rating={review.rating} />
				</div>
				{reviewContent}
				<div className="flex items-center gap-6 text-muted-foreground text-sm">
					<button
						className={`flex items-center gap-2 transition-colors ${isLiked ? "text-primary" : "hover:text-foreground"}`}
						onClick={onLike}
						type="button"
					>
						<ThumbsUp className={`h-4 w-4 ${isLiked ? "fill-primary" : ""}`} />
						<span>Membantu ({review.likesCount})</span>
					</button>
					<button
						className="flex items-center gap-2 transition-colors hover:text-foreground"
						onClick={onReply}
						type="button"
					>
						<MessageCircle className="h-4 w-4" />
						<span>Balas</span>
					</button>
					{isOwn && (
						<div className="ml-auto">
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<button
										className="flex items-center gap-1 transition-colors hover:text-foreground"
										type="button"
									>
										<MoreHorizontal className="h-4 w-4" />
									</button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end">
									<DropdownMenuItem
										className="text-destructive"
										onClick={() => setShowDeleteDialog(true)}
									>
										Hapus Ulasan
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						</div>
					)}
				</div>
			</CardContent>

			<AlertDialog onOpenChange={setShowDeleteDialog} open={showDeleteDialog}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Hapus Ulasan?</AlertDialogTitle>
						<AlertDialogDescription>
							Tindakan ini tidak dapat dibatalkan. Ulasan Anda akan dihapus dan
							rating akan dihapus dari buku ini.
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Batal</AlertDialogCancel>
						<AlertDialogAction
							className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
							onClick={() => {
								onDelete?.();
								setShowDeleteDialog(false);
							}}
						>
							Hapus
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</Card>
	);
}
