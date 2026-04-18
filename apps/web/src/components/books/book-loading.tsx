import { BookOpen } from "lucide-react";

/** Decorative LEGO stud row */
function StudLoadingRow({ count = 5 }: { count?: number }) {
	return (
		<div className="flex items-center justify-center gap-1.5 py-2">
			{Array.from({ length: count }).map((_, i) => (
				<div
					className="h-2 w-2 animate-pulse rounded-full bg-foreground/[0.06]"
					key={`load-stud-${i.toString()}`}
					style={{ animationDelay: `${i * 150}ms` }}
				/>
			))}
		</div>
	);
}

export function BookLoading() {
	return (
		<div className="flex h-full items-center justify-center p-3 sm:p-6 md:p-10">
			<div
				className="relative w-full max-w-5xl overflow-hidden rounded-xl border-2 border-border bg-card p-4 shadow-md sm:rounded-2xl sm:p-6 md:p-8"
				style={{ animation: "lego-pop 0.5s ease-out both" }}
			>
				{/* Corner studs */}
				<div className="absolute top-3 left-3 flex gap-1.5 opacity-50">
					{Array.from({ length: 3 }).map((_, i) => (
						<div
							className="h-2.5 w-2.5 animate-pulse rounded-full bg-foreground/[0.06]"
							key={`corner-stud-tl-${i.toString()}`}
						/>
					))}
				</div>
				<div className="absolute right-3 bottom-3 flex gap-1.5 opacity-50">
					{Array.from({ length: 3 }).map((_, i) => (
						<div
							className="h-2.5 w-2.5 animate-pulse rounded-full bg-foreground/[0.06]"
							key={`corner-stud-br-${i.toString()}`}
						/>
					))}
				</div>

				<div className="relative flex flex-col gap-5 sm:gap-8 md:flex-row">
					{/* Cover skeleton — brick frame */}
					<div className="mx-auto w-full max-w-[200px] flex-shrink-0 sm:max-w-xs md:mx-0 md:w-56">
						<div className="relative aspect-[2/3] overflow-hidden rounded-xl border-2 border-border">
							<div className="flex h-full w-full animate-pulse items-center justify-center bg-muted">
								<BookOpen className="h-12 w-12 text-muted-foreground/20" />
							</div>
							{/* Rarity badge placeholder */}
							<div className="absolute top-2 left-2 h-4 w-16 animate-pulse rounded-md bg-muted" />
							{/* Page count placeholder */}
							<div className="absolute top-2 right-2 h-4 w-8 animate-pulse rounded-md bg-muted" />
						</div>
						<StudLoadingRow count={5} />
						{/* XP brick placeholder */}
						<div className="h-9 animate-pulse rounded-lg border-2 border-border bg-muted" />
					</div>

					{/* Info skeleton */}
					<div className="flex flex-1 flex-col justify-center gap-5">
						{/* Title block */}
						<div className="space-y-2.5">
							<div className="flex items-center gap-3">
								<div className="h-8 w-3/4 animate-pulse rounded-lg bg-muted md:h-9" />
								<div className="h-6 w-20 animate-pulse rounded-md bg-muted" />
							</div>
							<div className="h-4 w-1/2 animate-pulse rounded-md bg-muted" />
							<div className="h-4 w-1/3 animate-pulse rounded-md bg-muted" />
						</div>

						{/* Star rating skeleton */}
						<div className="flex items-center gap-3">
							<div className="flex items-center gap-1">
								{Array.from({ length: 5 }).map((_, i) => (
									<div
										className="h-5 w-5 animate-pulse rounded bg-muted"
										key={`star-skel-${i.toString()}`}
									/>
								))}
							</div>
							<div className="h-7 w-32 animate-pulse rounded-lg border-2 border-border bg-muted" />
						</div>

						{/* Rating bar skeleton */}
						<div className="space-y-1.5">
							<div className="flex justify-between">
								<div className="h-3 w-16 animate-pulse rounded bg-muted" />
								<div className="h-3 w-12 animate-pulse rounded bg-muted" />
							</div>
							<div className="relative h-3.5 overflow-hidden rounded-lg border-2 border-border bg-muted">
								<div className="pointer-events-none absolute inset-0 flex">
									{Array.from({ length: 5 }).map((_, i) => (
										<div
											className="flex-1 border-foreground/[0.06] border-r last:border-r-0"
											key={`bar-seg-${i.toString()}`}
										/>
									))}
								</div>
							</div>
						</div>

						{/* Genre bricks skeleton */}
						<div className="flex flex-wrap gap-2">
							{Array.from({ length: 4 }).map((_, i) => (
								<div
									className="h-7 w-20 animate-pulse rounded-lg border-2 border-border bg-muted"
									key={`genre-skel-${i.toString()}`}
								/>
							))}
						</div>

						{/* Meta bricks skeleton */}
						<div className="flex flex-wrap gap-3">
							{Array.from({ length: 3 }).map((_, i) => (
								<div
									className="h-8 w-24 animate-pulse rounded-lg border-2 border-border bg-muted"
									key={`meta-skel-${i.toString()}`}
								/>
							))}
						</div>

						{/* CTA button skeleton */}
						<div className="h-11 w-36 animate-pulse rounded-xl border-2 border-border bg-muted" />
					</div>
				</div>
			</div>
		</div>
	);
}
