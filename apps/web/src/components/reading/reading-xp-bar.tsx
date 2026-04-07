import type { ReaderLevel } from "@aksena/api/lib/levels";
import { Crown, Zap } from "lucide-react";

export function XpBar({ readerLevel }: { readerLevel: ReaderLevel }) {
	const { level, title, xpInLevel, xpForNext } = readerLevel;
	const percentage = Math.min((xpInLevel / xpForNext) * 100, 100);

	return (
		<div
			className="relative overflow-hidden rounded-2xl border-2 border-border bg-card p-5 shadow-sm"
			style={{ animation: "lego-pop 0.5s ease-out both" }}
		>
			{/* Decorative studs */}
			<div className="absolute top-3 right-3 flex gap-1.5 opacity-60">
				{Array.from({ length: 3 }).map((_, i) => (
					<div
						className="h-2 w-2 rounded-full bg-foreground/[0.06]"
						key={`xp-stud-${String(i)}`}
						style={{
							animation: "stud-pulse 3s ease-in-out infinite",
							animationDelay: `${i * 200}ms`,
						}}
					/>
				))}
			</div>

			<div className="relative">
				<div className="mb-3 flex items-center justify-between">
					<div className="flex items-center gap-3">
						<div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-primary bg-primary font-black text-primary-foreground text-sm shadow-sm">
							{level}
						</div>
						<div>
							<div className="flex items-center gap-2">
								<p className="font-extrabold text-base leading-tight">
									{title}
								</p>
								<Crown className="h-4 w-4 text-secondary" />
							</div>
							<p className="font-semibold text-[0.65rem] text-muted-foreground">
								{xpInLevel}/{xpForNext} XP to next level
							</p>
						</div>
					</div>
					<div className="flex items-center gap-1.5 rounded-lg border-2 border-border bg-muted/50 px-2.5 py-1 font-bold text-primary text-xs">
						<Zap className="h-3.5 w-3.5" />
						XP
					</div>
				</div>

				{/* Chunky XP bar with LEGO segment notches */}
				<div className="relative h-4 overflow-hidden rounded-lg border-2 border-border bg-muted">
					<div
						className="h-full rounded-md bg-gradient-to-r from-primary to-accent transition-all duration-700 ease-out"
						style={{
							width: `${percentage}%`,
							animation: "xp-fill 1s ease-out",
						}}
					/>
					{/* Segment marks for LEGO feel */}
					<div className="pointer-events-none absolute inset-0 flex">
						{Array.from({ length: 8 }).map((_, i) => (
							<div
								className="flex-1 border-foreground/[0.08] border-r last:border-r-0"
								key={`xp-seg-${String(i)}`}
							/>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}
