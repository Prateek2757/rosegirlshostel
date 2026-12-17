import { ResidentsManager } from "@/components/admin/residents-manager";

export default async function AdminResidentsPage({
  searchParams,
}: {
  searchParams: Promise<{ add?: string }>;
}) {
  const { add } = await searchParams;
  return <ResidentsManager initialOpenAdd={add === "1"} />;
}

