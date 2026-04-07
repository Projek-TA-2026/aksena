import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { GroupData } from "./group-content.types";

interface ProgressOverviewProps {
	group: GroupData;
}

export function ProgressOverview({ group }: ProgressOverviewProps) {
	return (
		<Card className="border-border/40 bg-card/50">
			<CardHeader className="pb-2">
				<h2 className="font-semibold text-lg">Progress Kelompok</h2>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex items-center justify-between">
					<span className="text-muted-foreground">Rata-rata progress</span>
					<span className="font-bold text-2xl">
						{Math.round(group.averageProgress)}%
					</span>
				</div>
				<Progress className="h-3" value={group.averageProgress} />
				<p className="text-muted-foreground text-sm">
					Berdasarkatan progress dari {group._count.members} anggota
				</p>
			</CardContent>
		</Card>
	);
}
