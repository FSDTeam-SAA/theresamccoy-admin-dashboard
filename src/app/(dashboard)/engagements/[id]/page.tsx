import EngagementDetail from "@/features/marketplace/EngagementDetail";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EngagementDetail id={id} />;
}
