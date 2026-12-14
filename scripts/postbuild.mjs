// GitHub Pages has no server-side routing. Two layers make deep links work:
// 1. index.html is copied to 404.html, so any unknown path still loads the app
//    (served with HTTP status 404, which some phones and filtered networks refuse to show).
// 2. The public links we hand out (/register, /rsvp, …) also get their own <route>.html,
//    which GitHub Pages serves at the extensionless path with a normal 200.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

copyFileSync("dist/index.html", "dist/404.html");

const routes = [
  "register",
  "rsvp",
  "confirm-attendance",
  "auth",
  "reset-password",
  ".lovable/oauth/consent",
];
for (const r of routes) {
  const out = `dist/${r}.html`;
  mkdirSync(dirname(out), { recursive: true });
  copyFileSync("dist/index.html", out);
}

writeFileSync("dist/.nojekyll", "");
console.log(`postbuild: 404.html, ${routes.length} route pages + .nojekyll written`);
