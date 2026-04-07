import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface StatCardProps {
	icon: LucideIcon;
	label: string;
	value: number | string;
	accentClass?: string;
	subtext?: string;
}

export function StatCard({
	icon: Icon,
	label,
	value,
	accentClass,
	subtext,
}: StatCardProps) {
	return (
		<div className="group flex flex-col items-center gap-1.5 rounded-xl border-2 border-border bg-card px-4 py-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
			<Icon className={cn("h-4.5 w-4.5", accentClass)} />
			<div className="flex items-baseline gap-1">
				<p className="font-extrabold text-xl leading-none">{value}</p>
				{subtext ? (
					<span className="font-semibold text-[0.6rem] text-muted-foreground">
						{subtext}
					</span>
				) : null}
			</div>
			<p className="font-bold text-[0.6rem] text-muted-foreground uppercase tracking-wider">
				{label}
			</p>
		</div>
	);
}
