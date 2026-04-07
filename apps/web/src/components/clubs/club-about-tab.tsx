import { Card, CardContent } from "@/components/ui/card";
import type { ClubData } from "./club-content.types";
import { formatRelativeDate } from "./club-content.utils";

export function AboutTab({ club }: { club: ClubData }) {
	return (
		<Card className="border-white/10 bg-[#1a2332]">
			<CardContent className="space-y-4 p-6">
				<div>
					<h3 className="mb-2 font-semibold text-white">Deskripsi</h3>
					<p className="text-gray-300 text-sm leading-relaxed">
						{club.description ?? "Tidak ada deskripsi"}
					</p>
				</div>
				<div className="grid grid-cols-2 gap-4 border-white/10 border-t pt-4">
					<div>
						<p className="text-gray-500 text-xs uppercase tracking-wider">
							Dibuat
						</p>
						<p className="text-gray-300 text-sm">
							{formatRelativeDate(club.createdAt)}
						</p>
					</div>
					<div>
						<p className="text-gray-500 text-xs uppercase tracking-wider">
							Owner
						</p>
						<p className="text-gray-300 text-sm">
							{club.owner?.name ?? "Tidak diketahui"}
						</p>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
