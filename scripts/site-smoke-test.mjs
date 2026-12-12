import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const required = [
  "index.html", "curriculum.html", "assessments.html", "project.html",
  "manifest.webmanifest", "sw.js", "icon.svg"
];
const failures = [];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`Missing required website file: ${file}`);
}

for (const file of fs.readdirSync(path.join(root, "curriculum")).filter(name => name.endsWith(".json"))) {
  try {
    JSON.parse(fs.readFileSync(path.join(root, "curriculum", file), "utf8"));
  } catch (error) {
    failures.push(`Invalid curriculum JSON ${file}: ${error.message}`);
  }
}

try {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
  if (!manifest.name || !manifest.start_url || !Array.isArray(manifest.icons) || !manifest.icons.length) {
    failures.push("Web app manifest is missing required identity, start URL or icon fields.");
  }
} catch (error) {
  failures.push(`Invalid web app manifest: ${error.message}`);
}

for (const file of required.filter(name => name.endsWith(".html"))) {
  const html = fs.readFileSync(path.join(root, file), "utf8");
  const refs = [...html.matchAll(/(?:href|src)=["']([^"']+)["']/gi)].map(match => match[1]);
  for (const ref of refs) {
    if (/^(?:[a-z]+:|\/\/|#)/i.test(ref)) continue;
    const clean = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
    if (!clean) continue;
    const target = path.resolve(root, path.dirname(file), clean);
    if (!target.startsWith(root + path.sep) && target !== root) {
      failures.push(`Unsafe local reference in ${file}: ${ref}`);
    } else if (!fs.existsSync(target) && !fs.existsSync(path.join(target, "index.html"))) {
      failures.push(`Broken local reference in ${file}: ${ref}`);
    }
  }
}

if (failures.length) {
  console.error(failures.join("\\n"));
  process.exitCode = 1;
} else {
  console.log("StudySpark website smoke checks passed: required pages, local links, curriculum JSON and PWA manifest.");
}
