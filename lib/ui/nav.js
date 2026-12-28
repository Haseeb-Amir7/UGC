import { TOOLS } from "./tools";
// The signed-in map: what you make on top, what helps below, what you kept last.
const t = (id) => TOOLS.find((x) => x.id === id);
export const GROUPS = [
  { name: "Create", items: ["reel", "shoot", "ad"].map(t) },
  { name: "Finish", items: ["captions", "templates", "clean"].map(t) },
];
// pages that read like a site keep the top bar; everything else sits inside the app
export const SITE = ["/pricing", "/signin", "/signup"];
// workspaces need the width, so the side bar starts slim there
export const WORK = ["/editor", "/studio", "/video"];
