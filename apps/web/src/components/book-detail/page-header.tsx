"use client";

import { ArrowLeft, BookOpen, Heart, Share2 } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { ShareDialog } from "./share-dialog";

export function PageHeader({
	onBack,
	viewBooksHref,
	shareUrl,
	title,
	description,
	isBookmarked,
	onBookmarkToggle,
}: {
	onBack: () => void;
	viewBooksHref?: string;
	shareUrl?: string;
	title?: string;
	description?: string;
	isBookmarked?: boolean;
	onBookmarkToggle?: () => void;
}) {
	const currentUrl = useMemo(() => {
		if (shareUrl) {
			return shareUrl;
		}
		if (typeof window !== "undefined") {
			return window.location.href;
		}
		return "";
	}, [shareUrl]);

	return (
		<header className="sticky top-0 z-50 border-border border-b-2 bg-card">
			<div className="flex h-12 items-center justify-between px-2 sm:h-14 sm:px-4 md:px-8">
				<div className="flex items-center gap-1 sm:gap-1.5">
					<Button
						className="gap-1.5 rounded-lg border-2 border-border font-extrabold"
						onClick={onBack}
						size="sm"
						variant="ghost"
					>
						<ArrowLeft className="h-4 w-4" />
						Kembali
					</Button>
					{viewBooksHref && (
						<Button
							asChild
							className="gap-1.5 rounded-lg border-2 border-border font-extrabold"
							size="sm"
							variant="ghost"
						>
							<a href={viewBooksHref}>
								<BookOpen className="h-4 w-4" />
								Lihat Buku
							</a>
						</Button>
					)}
				</div>
				<div className="flex items-center gap-1.5">
					{currentUrl ? (
						<ShareDialog
							description={description}
							title={title}
							url={currentUrl}
						>
							<Button
								className="group relative rounded-lg border-2 border-border"
								size="icon"
								variant="ghost"
							>
								<Share2 className="h-4 w-4" />
								<span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-popover px-2 py-1 text-popover-foreground text-xs opacity-0 shadow-md transition-opacity group-hover:opacity-100">
									Bagikan Buku
								</span>
							</Button>
						</ShareDialog>
					) : (
						<Button
							className="group relative rounded-lg border-2 border-border"
							size="icon"
							variant="ghost"
						>
							<Share2 className="h-4 w-4" />
							<span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-popover px-2 py-1 text-popover-foreground text-xs opacity-0 shadow-md transition-opacity group-hover:opacity-100">
								Bagikan Buku
							</span>
						</Button>
					)}
					{onBookmarkToggle && (
						<Button
							className="group relative rounded-lg border-2 border-border"
							onClick={onBookmarkToggle}
							size="icon"
							variant="ghost"
						>
							<Heart
								className={`h-4 w-4 ${isBookmarked ? "fill-red-500 text-red-500" : ""}`}
							/>
							<span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-popover px-2 py-1 text-popover-foreground text-xs opacity-0 shadow-md transition-opacity group-hover:opacity-100">
								{isBookmarked ? "Hapus dari Favorit" : "Tambah ke Favorit"}
							</span>
						</Button>
					)}
				</div>
			</div>

			{/* Decorative stud strip at bottom */}
			<div className="hidden items-center justify-center gap-2 pb-1 sm:flex">
				{Array.from({ length: 8 }).map((_, i) => (
					<div
						className="h-1.5 w-1.5 rounded-full bg-foreground/[0.06]"
						key={`header-stud-${i.toString()}`}
					/>
				))}
			</div>
		</header>
	);
}
