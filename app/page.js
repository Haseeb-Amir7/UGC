import Home from "@/components/Home";

export const metadata = { title: "Editside · Raw clips in, finished reels out" };
export default function Page() { return <><link rel="preload" as="image" href="/home/screen.webp" type="image/webp" fetchPriority="high" /><link rel="preload" as="image" href="/home/edits.webp" type="image/webp" /><Home /></>; }
