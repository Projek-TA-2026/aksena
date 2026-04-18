"use client";

import { Star, Trophy } from "lucide-react";

import { formatRatingCount } from "@/components/book-detail/book-detail-utils";
import { StarDisplay } from "@/components/book-detail/star-display";
import { Card, CardContent } from "@/components/ui/card";

export function RatingDistributionCard({
	averageRating,
	ratingCount,
	ratingDistribution,
}: {
	averageRating: number;
	ratingCount: number;
	ratingDistribution: Array<{ stars: number; count: number; percent: number }>;
}) {
	return (
		<Card
			className="border-2 border-border shadow-sm"
			style={{ animation: "brick-stagger 0.5s ease-out 0.1s both" }}
		>
			<CardContent className="p-5">
				{ratingCount > 0 ? (
					<>
						<div className="mb-5 flex items-baseline gap-4">
							<div className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-primary bg-primary font-black text-3xl text-primary-foreground shadow-sm">
								{averageRating.toFixed(1)}
							</div>
							<div className="space-y-1.5">
								<StarDisplay rating={averageRating} />
								<p className="font-medium text-muted-foreground text-xs">
									Berdasarkan {formatRatingCount(ratingCount)} ulasan
								</p>
							</div>
						</div>
						<div className="space-y-2.5">
							{ratingDistribution.map((item) => (
								<div
									className="flex items-center gap-3 text-sm"
									key={item.stars}
								>
									<div className="flex w-6 items-center gap-1 font-bold text-muted-foreground">
										<span className="font-mono">{item.stars}</span>
										<Star className="h-3 w-3" />
									</div>
									{/* LEGO segmented bar */}
									<div className="relative h-3 flex-1 overflow-hidden rounded-md border-2 border-border bg-muted">
										<div
											className="h-full rounded-sm bg-gradient-to-r from-primary to-accent transition-all duration-500"
											style={{ width: `${item.percent}%` }}
										/>
									</div>
									<span className="w-10 text-right font-bold text-muted-foreground text-xs">
										{item.percent}%
									</span>
								</div>
							))}
						</div>
					</>
				) : (
					<div className="flex flex-col items-center gap-3 py-4 text-center">
						<div className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-border bg-muted">
							<Trophy className="h-6 w-6 text-muted-foreground" />
						</div>
						<p className="font-medium text-muted-foreground text-sm">
							Belum ada ulasan
						</p>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
