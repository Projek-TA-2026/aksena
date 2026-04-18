"use client";

import { BookOpen, ChevronLeft, ChevronRight, Star, Zap } from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

function getRarityBorder(rating: number): string {
	if (rating >= 4.8) {
		return "border-secondary";
	}
	if (rating >= 4.5) {
		return "border-accent";
	}
	if (rating >= 4.0) {
		return "border-primary";
	}
	return "border-border";
}

export function SimilarBooksSection({
	books,
	onBookClick,
	onViewAllClick,
}: {
	books: Array<{
		id: string;
		title: string;
		authors: string[];
		coverUrl?: string | null;
		averageRating?: number | null;
	}>;
	onBookClick: (id: string) => void;
	onViewAllClick?: () => void;
}) {
	return (
		<section className="mt-8 space-y-4 pt-4 sm:mt-12 sm:space-y-5 sm:pt-6">
			<div className="flex items-center justify-between">
				<h2 className="flex items-center gap-2 font-extrabold text-lg sm:text-xl">
					<Zap className="h-4 w-4 text-primary sm:h-5 sm:w-5" />
					Buku Serupa
				</h2>
				<div className="flex gap-1.5">
					<Button
						className="h-8 w-8 rounded-lg border-2 border-border"
						size="icon"
						variant="outline"
					>
						<ChevronLeft className="h-4 w-4" />
					</Button>
					<Button
						className="h-8 w-8 rounded-lg border-2 border-border"
						size="icon"
						variant="outline"
					>
						<ChevronRight className="h-4 w-4" />
					</Button>
				</div>
			</div>
			<ScrollArea className="w-full whitespace-nowrap pb-4">
				<div className="flex gap-4">
					{books.map((similarBook, i) => {
						const ratingBorder = getRarityBorder(
							similarBook.averageRating ?? 0
						);
						return (
							<button
								className="group w-[130px] flex-none cursor-pointer space-y-2 text-left sm:w-[160px]"
								key={similarBook.id}
								onClick={() => onBookClick(similarBook.id)}
								style={{
									animation: "brick-stagger 0.3s ease-out both",
									animationDelay: `${i * 60}ms`,
								}}
								type="button"
							>
								<div
									className={cn(
										"relative aspect-[2/3] w-full overflow-hidden rounded-xl border-2 bg-muted shadow-sm transition-all duration-200 group-hover:-translate-y-1 group-hover:shadow-md",
										ratingBorder
									)}
								>
									{similarBook.coverUrl ? (
										<Image
											alt={similarBook.title}
											className="object-cover transition-transform duration-500 group-hover:scale-105"
											fill
											src={similarBook.coverUrl}
										/>
									) : (
										<div className="flex h-full w-full items-center justify-center">
											<BookOpen className="h-8 w-8 text-muted-foreground/30" />
										</div>
									)}

									{/* XP badge on hover */}
									{similarBook.averageRating && (
										<div className="absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded-md border-2 border-primary/30 bg-card/90 px-1.5 py-0.5 opacity-0 backdrop-blur-sm transition-all duration-300 group-hover:opacity-100">
											<Zap className="h-2.5 w-2.5 text-primary" />
											<span className="font-black text-[9px] text-primary">
												+{Math.round(similarBook.averageRating * 10)} XP
											</span>
										</div>
									)}
								</div>

								{/* Stud divider */}
								<div className="flex items-center justify-center gap-1">
									{Array.from({ length: 3 }).map((_, si) => (
										<div
											className="h-1.5 w-1.5 rounded-full bg-foreground/[0.06]"
											key={`sim-stud-${similarBook.id}-${si.toString()}`}
										/>
									))}
								</div>

								<div className="space-y-0.5">
									<h3
										className="truncate font-extrabold text-sm transition-colors group-hover:text-primary"
										title={similarBook.title}
									>
										{similarBook.title}
									</h3>
									<p className="truncate text-muted-foreground text-xs">
										{similarBook.authors.join(", ")}
									</p>
									{similarBook.averageRating && (
										<div className="flex items-center gap-1">
											<Star className="h-3 w-3 fill-secondary text-secondary" />
											<span className="font-bold text-muted-foreground text-xs">
												{similarBook.averageRating.toFixed(1)}
											</span>
										</div>
									)}
								</div>
							</button>
						);
					})}
					<button
						className="flex w-[130px] flex-none cursor-pointer items-center justify-center rounded-xl border-2 border-border border-dashed bg-muted/30 transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:bg-muted/50 hover:shadow-sm sm:w-[160px]"
						onClick={onViewAllClick}
						type="button"
					>
						<span className="font-extrabold text-primary text-sm">
							Lihat Semua
						</span>
					</button>
				</div>
				<ScrollBar orientation="horizontal" />
			</ScrollArea>
		</section>
	);
}
