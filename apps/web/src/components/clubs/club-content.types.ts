import type { AppRouterClient } from "@aksena/api/routers/index";

type ClubResponse = Awaited<
	ReturnType<AppRouterClient["community"]["getClubById"]>
>;

export type ClubData = ClubResponse;
export type ClubMember = ClubData["members"][number];
export type ClubMemberRole = ClubMember["role"];
export type ClubPost = ClubData["posts"][number];
export type ClubUserRole = NonNullable<ClubData["userMembership"]>["role"];
export type ManageableClubRole = Extract<ClubUserRole, "ADMIN" | "MEMBER">;
