"use client";

import { ArrowLeft, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BookDetailLoadingState() {
	return (
		<div className="min-h-screen">
			{/* LEGO-themed header skeleton */}
			<header className="sticky top-0 z-50 border-border border-b-2 bg-card">
				<div className="flex h-12 items-center justify-between px-2 sm:h-14 sm:px-4 md:px-8">
					<Button
						className="gap-1.5 rounded-lg border-2 border-border font-extrabold"
						disabled
						size="sm"
						variant="ghost"
					>
						<ArrowLeft className="h-4 w-4" />
						Kembali
					</Button>
					<div className="flex gap-1.5">
						<div className="h-9 w-9 animate-pulse rounded-lg border-2 border-border bg-muted" />
						<div className="h-9 w-9 animate-pulse rounded-lg border-2 border-border bg-muted" />
					</div>
				</div>
				{/* Stud decoration */}
				<div className="hidden items-center justify-center gap-2 pb-1 sm:flex">
					{Array.from({ length: 8 }).map((_, i) => (
						<div
							className="h-1.5 w-1.5 animate-pulse rounded-full bg-foreground/[0.06]"
							key={`load-header-stud-${i.toString()}`}
						/>
					))}
				</div>
			</header>
			<main className="container mx-auto px-3 py-6 sm:px-4 sm:py-8 md:px-6 lg:py-10">
				<div className="grid grid-cols-1 gap-6 md:grid-cols-12 lg:gap-12">
					<div className="md:col-span-4 lg:col-span-3">
						{/* Cover skeleton — brick frame */}
						<div
							className="space-y-4"
							style={{ animation: "lego-pop 0.5s ease-out both" }}
						>
							<div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border-2 border-border">
								<div className="flex h-full w-full animate-pulse items-center justify-center bg-muted">
									<BookOpen className="h-16 w-16 text-muted-foreground/20" />
								</div>
							</div>
							<div className="flex items-center justify-center gap-1.5">
								{Array.from({ length: 6 }).map((_, i) => (
									<div
										className="h-2 w-2 animate-pulse rounded-full bg-foreground/[0.06]"
										key={`load-cover-stud-${i.toString()}`}
									/>
								))}
							</div>
							<div className="h-10 animate-pulse rounded-xl border-2 border-border bg-muted" />
						</div>
					</div>
					<div className="space-y-8 md:col-span-8 lg:col-span-9">
						{/* Title block */}
						<div className="space-y-3">
							<div className="flex items-center gap-3">
								<div className="h-10 w-3/4 animate-pulse rounded-lg bg-muted" />
								<div className="h-6 w-20 animate-pulse rounded-md bg-muted" />
							</div>
							<div className="h-5 w-1/2 animate-pulse rounded bg-muted" />
							<div className="flex gap-2">
								<div className="h-8 w-32 animate-pulse rounded-lg border-2 border-border bg-muted" />
								<div className="h-8 w-16 animate-pulse rounded-lg border-2 border-border bg-muted" />
							</div>
						</div>

						{/* Genre bricks */}
						<div className="flex gap-2">
							{Array.from({ length: 4 }).map((_, i) => (
								<div
									className="h-8 w-20 animate-pulse rounded-lg border-2 border-border bg-muted"
									key={`load-genre-${i.toString()}`}
								/>
							))}
						</div>

						{/* Rating section */}
						<div className="space-y-3">
							<div className="flex items-center gap-3">
								<div className="flex gap-1">
									{Array.from({ length: 5 }).map((_, i) => (
										<div
											className="h-5 w-5 animate-pulse rounded bg-muted"
											key={`load-star-${i.toString()}`}
										/>
									))}
								</div>
								<div className="h-9 w-36 animate-pulse rounded-lg border-2 border-border bg-muted" />
							</div>
							<div className="relative h-3.5 animate-pulse overflow-hidden rounded-lg border-2 border-border bg-muted">
								<div className="pointer-events-none absolute inset-0 flex">
									{Array.from({ length: 5 }).map((_, i) => (
										<div
											className="flex-1 border-foreground/[0.06] border-r last:border-r-0"
											key={`load-seg-${i.toString()}`}
										/>
									))}
								</div>
							</div>
						</div>

						{/* Detail cards */}
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
							{Array.from({ length: 4 }).map((_, i) => (
								<div
									className="h-20 animate-pulse rounded-xl border-2 border-border bg-muted"
									key={`load-detail-${i.toString()}`}
								/>
							))}
						</div>

						{/* Synopsis card */}
						<div className="h-36 animate-pulse rounded-2xl border-2 border-border bg-muted" />
					</div>
				</div>
			</main>
		</div>
	);
}
