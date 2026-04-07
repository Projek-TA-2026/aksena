import { Trophy } from "lucide-react";

export function ScrollEnd() {
	return (
		<div className="flex flex-col items-center gap-2 py-6">
			<div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-border bg-muted shadow-sm">
				<Trophy className="h-5 w-5 text-secondary" />
			</div>
			<p className="font-extrabold text-xs">Quest Complete!</p>
			<span className="text-muted-foreground text-xs">
				You&apos;ve reached the end of your collection
			</span>
		</div>
	);
}
