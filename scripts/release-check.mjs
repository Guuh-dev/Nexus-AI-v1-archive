import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const required = [
  ".github/workflows/ci.yml", ".github/workflows/eas-preview.yml", "docs/UPDATES.md", "scripts/release-check.mjs",
  "app/(tabs)/brain.tsx", "app/command-center.tsx", "app/professor.tsx", "app/widget-studio.tsx",
  "schemas/evolution.schema.ts", "services/nexus-ai.service.ts", "modules/nexus-widget/android/src/main/java/expo/modules/nexuswidget/NexusWidgetProvider.kt",
];
const missing = required.filter((path) => !existsSync(join(root, path)));
if (missing.length) { console.error(`Arquivos obrigatórios ausentes:\n${missing.map((item) => `- ${item}`).join("\n")}`); process.exit(1); }
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const app = JSON.parse(readFileSync(join(root, "app.json"), "utf8"));
if (pkg.version !== app.expo.version) { console.error(`Versões divergentes: package=${pkg.version}, app=${app.expo.version}`); process.exit(1); }
if (Number(app.expo.android?.versionCode ?? 0) < 2) { console.error("android.versionCode precisa ser pelo menos 2."); process.exit(1); }
const ignored = new Set(["node_modules", ".git", ".expo", "dist", "coverage"]);
const files = [];
function walk(dir) { for (const name of readdirSync(dir)) { if (ignored.has(name)) continue; const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (!/\.(png|jpg|jpeg|gif|webp|zip|ico|keystore|jks)$/i.test(name)) files.push(path); } }
walk(root);
const secretPatterns = [
  /sk-or-v1-[A-Za-z0-9_-]{20,}/g,
  /OPENROUTER_API_KEY[ \t]*=[ \t]*[^\s"']+/g,
  /EXPO_PUBLIC_[A-Z0-9_]*(?:KEY|TOKEN|SECRET)[ \t]*=[ \t]*[^\s"']+/g,
];
const leaks = [];
for (const file of files) { const text = readFileSync(file, "utf8"); for (const pattern of secretPatterns) if (pattern.test(text) && !file.endsWith("release-check.mjs")) leaks.push(relative(root, file)); }
if (leaks.length) { console.error(`Possíveis segredos encontrados: ${[...new Set(leaks)].join(", ")}`); process.exit(1); }
console.log(`Nexus release check OK • versão ${pkg.version} • ${required.length} arquivos críticos • nenhum segredo detectado.`);
