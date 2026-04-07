import type { AppRouterClient } from "@aksena/api/routers/index";

export interface GroupData
	extends Awaited<
		ReturnType<AppRouterClient["community"]["getReadingGroupById"]>
	> {}

export interface GroupContentProps {
	group: GroupData;
	groupId: string;
}
