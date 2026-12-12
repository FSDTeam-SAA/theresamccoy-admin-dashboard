import FormEditor from "@/features/assessments/FormEditor";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <FormEditor id={id} />;
}
