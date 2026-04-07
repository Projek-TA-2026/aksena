import { Loader2 } from "lucide-react";

export function ScrollLoading() {
	return (
		<div className="flex items-center justify-center gap-2 py-6">
			<div className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-border bg-muted">
				<Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
			</div>
			<span className="font-bold text-muted-foreground text-xs">
				Loading more loot...
			</span>
		</div>
	);
}
