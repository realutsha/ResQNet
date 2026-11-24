/**
 * ResQNet Design System Linter (scripts/design-lint.mjs)
 * Enforces strict design tokens and banned patterns per docs/DESIGN.md.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.resolve(__dirname, "../src");

const BANNED_PATTERNS = [
  {
    name: "Banned Tailwind rounded classes (must use max 4px/6px, never 2xl/3xl)",
    regex: /\brounded-(2xl|3xl)\b/g,
  },
  {
    name: "Banned heavy shadow classes (shadows only on popovers/dialogs)",
    regex: /\bshadow-(lg|xl|2xl)\b/g,
  },
  {
    name: "Banned backdrop blur classes",
    regex: /\bbackdrop-blur\S*\b/g,
  },
  {
    name: "Banned gradient classes (solid brand tokens only)",
    regex: /\b(bg-gradient-\S+|from-\S+|via-\S+|to-\S+)\b/g,
  },
  {
    name: "Banned text-transparent",
    regex: /\btext-transparent\b/g,
  },
  {
    name: "Banned bounce animation",
    regex: /\banimate-bounce\b/g,
  },
  {
    name: "Banned off-palette colors (indigo, violet, purple, fuchsia)",
    regex: /\b(text|bg|border)-(indigo|violet|purple|fuchsia)-\d+\b/g,
  },
  {
    name: "Banned emoji characters (use Lucide icons instead)",
    // Unicode ranges for emoji characters
    regex: /[\u{1F300}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1F1E0}-\u{1F1FF}]/gu,
  },
  {
    name: "Banned placeholder text (lorem ipsum)",
    regex: /lorem\s+ipsum/i,
  },
];

// Raw hex color check outside token definitions
const RAW_HEX_REGEX = /#(?:[0-9a-fA-F]{3}){1,2}\b/g;

let totalErrors = 0;

function walkDir(dir, callback) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      walkDir(fullPath, callback);
    } else {
      callback(fullPath);
    }
  }
}

function lintFile(filePath) {
  const ext = path.extname(filePath);
  if (![".ts", ".tsx", ".js", ".jsx", ".json", ".css"].includes(ext)) {
    return;
  }

  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n");
  const isSkeleton = filePath.toLowerCase().includes("skeleton");
  const isCss = ext === ".css";

  lines.forEach((line, lineIndex) => {
    // Check banned patterns
    for (const pattern of BANNED_PATTERNS) {
      if (pattern.name.includes("animate-pulse") && isSkeleton) {
        continue;
      }
      const matches = line.match(pattern.regex);
      if (matches) {
        console.error(
          `[DESIGN-LINT ERROR] ${path.relative(SRC_DIR, filePath)}:${lineIndex + 1}: ${pattern.name} -> "${matches[0]}"`
        );
        totalErrors++;
      }
    }

    // Check raw hex in JSX/TSX/JSON (CSS may define root token variables)
    if (!isCss && !filePath.includes("tailwind.config")) {
      const hexMatches = line.match(RAW_HEX_REGEX);
      if (hexMatches) {
        console.error(
          `[DESIGN-LINT ERROR] ${path.relative(SRC_DIR, filePath)}:${lineIndex + 1}: Raw hex color "${hexMatches[0]}" found. Use Tailwind tokens instead.`
        );
        totalErrors++;
      }
    }
  });
}

console.log("Running ResQNet design system linter on src/...");
walkDir(SRC_DIR, lintFile);

if (totalErrors > 0) {
  console.error(`\nDesign lint failed with ${totalErrors} violation(s).`);
  process.exit(1);
} else {
  console.log("Design lint passed clean: zero violations found.");
}
