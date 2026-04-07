import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BookCover } from "./reading-book-cover";
import { GenreTags } from "./reading-genre-tags";
import type { ReadingListBook, TabValue } from "./reading-list-content.shared";
import { ProgressBar } from "./reading-progress-bar";
import { StarRating } from "./reading-star-rating";

export function BookCard({
	book,
	activeTab,
	index,
}: {
	book: ReadingListBook;
	activeTab: TabValue;
	index: number;
}) {
	const progress = activeTab === "READING" ? book.progress : null;
	const showRating = activeTab === "COMPLETED" && Boolean(book.rating);
	const percentage = progress?.percentage ?? 0;
	const hasEbook = Boolean(book.book.isEbook || book.book.ebookUrl);
	const readerHref = `/reader/${book.book.id}` as const;

	return (
		<Card
			className="group relative overflow-hidden border-2 border-border bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
			style={{
				animation: "brick-stagger 0.4s ease-out both",
				animationDelay: `${index * 50}ms`,
			}}
		>
			<Link href={`/books/${book.book.id}`}>
				{/* Progress overlay — subtle gradient fill */}
				{progress ? (
					<div
						className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent"
						style={{ width: `${percentage}%` }}
					/>
				) : null}

				<div className="relative flex cursor-pointer gap-3.5 p-3.5">
					<BookCover
						coverUrl={book.book.coverUrl}
						isFavorite={book.isFavorite}
						title={book.book.title}
					/>

					<div className="min-w-0 flex-1 py-0.5">
						<h3 className="line-clamp-2 font-extrabold text-sm leading-tight transition-colors group-hover:text-primary">
							{book.book.title}
						</h3>
						<p className="mt-0.5 truncate font-medium text-muted-foreground text-xs">
							{book.book.authors?.join(", ") || "Unknown author"}
						</p>

						<GenreTags genres={book.book.genres} />

						{progress ? (
							<ProgressBar
								currentPage={progress.currentPage}
								percentage={percentage}
								totalPages={progress.totalPages}
							/>
						) : null}

						{showRating ? (
							<StarRating id={book.id} rating={book.rating ?? 0} />
						) : null}

						{book.book.pageCount && !progress ? (
							<p className="mt-2 font-semibold text-[0.6rem] text-muted-foreground">
								{book.book.pageCount} pages
							</p>
						) : null}
					</div>
				</div>
			</Link>

			{hasEbook ? (
				<div className="px-3.5 pb-3.5">
					<Button
						asChild
						className="h-8 px-3 font-bold text-xs"
						variant="outline"
					>
						<Link href={readerHref}>Open Reader</Link>
					</Button>
				</div>
			) : null}
		</Card>
	);
}
