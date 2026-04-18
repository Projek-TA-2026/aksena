"use client";

import { ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";

export function ContentWarningSection({
	contentWarning,
	isExpanded,
	onToggle,
}: {
	contentWarning: string;
	isExpanded: boolean;
	onToggle: () => void;
}) {
	return (
		<div
			className="rounded-2xl border-2 border-destructive/30 bg-destructive/5 p-5 shadow-sm"
			style={{ animation: "brick-stagger 0.5s ease-out 0.25s both" }}
		>
			<button
				className="flex w-full cursor-pointer items-center justify-between"
				onClick={onToggle}
				type="button"
			>
				<div className="flex items-center gap-3">
					<div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-destructive bg-destructive shadow-sm">
						<ShieldAlert className="h-4 w-4 text-destructive-foreground" />
					</div>
					<Badge
						className="border-2 font-extrabold uppercase tracking-wider"
						variant="destructive"
					>
						18+
					</Badge>
					<span className="font-extrabold text-destructive text-sm">
						Dewasa (18+)
					</span>
				</div>
				{isExpanded ? (
					<ChevronUp className="h-5 w-5 text-destructive" />
				) : (
					<ChevronDown className="h-5 w-5 text-destructive" />
				)}
			</button>
			{isExpanded && (
				<p className="fade-in slide-in-from-top-2 mt-3 animate-in text-destructive/80 text-sm leading-relaxed">
					{contentWarning}
				</p>
			)}
		</div>
	);
}
