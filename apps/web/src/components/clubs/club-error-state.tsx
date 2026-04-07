import { Button } from "@/components/ui/button";

export function ErrorState({
	message,
	onRetry,
}: {
	message: string;
	onRetry?: () => void;
}) {
	return (
		<div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
			<p className="text-gray-400">{message}</p>
			{onRetry && (
				<Button onClick={onRetry} variant="outline">
					Coba Lagi
				</Button>
			)}
		</div>
	);
}
