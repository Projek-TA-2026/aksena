import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { BookIcon } from "./book-icon";
import { SKELETON_KEYS, type UserBook } from "./reading-list";
import { Star } from "./star";

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

interface BookGridProps {
	books: UserBook[];
	isLoading: boolean;
	showProgress?: boolean;
	showRating?: boolean;
}

export function BookGrid({
	books,
	isLoading,
	showProgress = false,
	showRating = false,
}: BookGridProps) {
	if (isLoading) {
		return (
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
				{SKELETON_KEYS.map((key) => (
					<Skeleton className="h-32" key={key} />
				))}
			</div>
		);
	}

	if (books.length === 0) {
		return (
			<div className="py-12 text-center">
				<p className="text-muted-foreground">No books in this list yet.</p>
				<Link href="/books">
					<Button className="mt-4">Browse Books</Button>
				</Link>
			</div>
		);
	}

	return (
		<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
			{books.map((ub) => (
				<Link href={`/books/${ub.book.id}`} key={ub.id}>
					<Card className="cursor-pointer overflow-hidden transition-shadow hover:shadow-lg">
						<div className="flex gap-4 p-4">
							<div className="h-24 w-16 shrink-0 overflow-hidden rounded bg-muted">
								{ub.book.coverUrl ? (
									<Image
										alt={ub.book.title}
										className="h-full w-full object-cover"
										height={96}
										src={ub.book.coverUrl}
										width={64}
									/>
								) : (
									<div className="flex h-full w-full items-center justify-center text-muted-foreground">
										<BookIcon />
									</div>
								)}
							</div>
							<div className="min-w-0 flex-1">
								<h3 className="truncate font-semibold">{ub.book.title}</h3>
								<p className="truncate text-muted-foreground text-sm">
									{ub.book.authors?.join(", ")}
								</p>
								{showProgress && ub.progress && (
									<div className="mt-2">
										<div className="mb-1 flex justify-between text-xs">
											<span>Progress</span>
											<span>{ub.progress.percentage.toFixed(0)}%</span>
										</div>
										<div className="h-1.5 overflow-hidden rounded-full bg-muted">
											<div
												className="h-full bg-primary"
												style={{ width: `${ub.progress.percentage}%` }}
											/>
										</div>
									</div>
								)}
								{showRating && ub.rating && (
									<div className="mt-2 flex items-center gap-1">
										{STAR_VALUES.map((value) => (
											<Star
												className={`h-3 w-3 ${
													value <= (ub.rating ?? 0)
														? "fill-yellow-400 text-yellow-400"
														: "text-muted"
												}`}
												key={`star-${ub.id}-${value}`}
											/>
										))}
									</div>
								)}
							</div>
						</div>
					</Card>
				</Link>
			))}
		</div>
	);
}
