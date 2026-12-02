import NewAdForm from "@/components/NewAdForm";
import AdList from "@/components/AdList";

export default function Studio() {
  return (
    <main className="page">
      <div className="page-head">
        <div><h1>Studio</h1><p className="sub">Your real product, a 5 to 10 second ad, rendered to MP4.</p></div>
      </div>
      <div className="grid-studio">
        <NewAdForm />
        <section><h2>Recent ads</h2><AdList /></section>
      </div>
    </main>
  );
}
