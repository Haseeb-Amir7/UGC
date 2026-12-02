import AdDetail from "@/components/AdDetail";

export default async function AdPage({ params }) {
  const { id } = await params;
  return <main className="page"><AdDetail id={id} /></main>;
}
