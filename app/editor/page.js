import "./editor.css";
import Editor from "@/components/editor/Editor";

export const metadata = { title: "AI video editor · Editside", description: "Upload raw footage and get a finished edit: silences cut, captions, zooms, music, colour and transitions. Change anything by typing. Free, no watermark, made on your device." };
export default function Page() { return <Editor />; }
