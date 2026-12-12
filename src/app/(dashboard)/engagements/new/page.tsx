import ContractForm from "@/features/marketplace/ContractForm";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ meetingId?: string }>;
}) {
  const { meetingId } = await searchParams;
  return <ContractForm meetingId={meetingId} />;
}
