#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const PAGES_DIR = path.join(SRC_DIR, 'pages');

function walk(dir, exts = ['.ts', '.tsx']) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out.sort();
}

function rel(p) {
  return path.relative(ROOT, p);
}

function resolveLocalModule(fromFile, spec) {
  const base = spec.startsWith('@/')
    ? path.join(SRC_DIR, spec.slice(2))
    : path.resolve(path.dirname(fromFile), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.css`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];
  return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) ?? null;
}

const exportCache = new Map();
function collectExports(filePath, visited = new Set()) {
  if (exportCache.has(filePath)) return exportCache.get(filePath);
  if (visited.has(filePath)) return new Set();
  visited.add(filePath);

  const exportsSet = new Set();
  if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) return exportsSet;
  const content = fs.readFileSync(filePath, 'utf8');

  // Direct exports: export function/const/let/var/class/interface/type/enum Name
  for (const m of content.matchAll(
    /\bexport\s+(?:async\s+)?(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g
  )) {
    exportsSet.add(m[1]);
  }
  // export default
  if (/\bexport\s+default\b/.test(content)) {
    exportsSet.add('default');
  }
  // export { A, B as C } or export { A, B } from '...'
  for (const m of content.matchAll(
    /\bexport\s+(?:type\s+)?\{([^}]+)\}(?:\s*from\s*['"]([^'"]+)['"])?/g
  )) {
    const list = m[1];
    for (const part of list.split(',')) {
      const cleaned = part.replace(/\btype\b/g, '').trim();
      if (!cleaned) continue;
      const aliasMatch = cleaned.match(/^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/);
      exportsSet.add(aliasMatch ? aliasMatch[2] : cleaned);
    }
  }
  // export * from '...'
  for (const m of content.matchAll(/\bexport\s+\*\s+from\s+['"]([^'"]+)['"]/g)) {
    const target = resolveLocalModule(filePath, m[1]);
    if (target) {
      for (const sym of collectExports(target, visited)) exportsSet.add(sym);
    }
  }

  exportCache.set(filePath, exportsSet);
  return exportsSet;
}

const allSrcFiles = walk(SRC_DIR);
const allPageFiles = walk(PAGES_DIR);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const declaredDeps = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
]);

const failures = [];
let score = 0;

console.log('========================================================================');
console.log('  MASAR (منصة مسار) — DEEP OFFLINE STATIC CODE & IMPORT GRAPH AUDIT');
console.log('========================================================================');
console.log(`Files scanned: ${allSrcFiles.length} total | ${allPageFiles.length} pages`);

// ============================================================================
// SECTION 1: IMPORT & EXPORT GRAPH INTEGRITY + PACKAGE.JSON DEPS (25 pts)
// ============================================================================
const brokenLocalImports = [];
const brokenNamedSymbols = [];
const missingThirdPartyDeps = [];
const tqV4Violations = [];

for (const file of allSrcFiles) {
  const txt = fs.readFileSync(file, 'utf8');

  // Parse all static import statements
  const importRegex = /import\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g;
  for (const m of txt.matchAll(importRegex)) {
    const clause = m[1].trim();
    const spec = m[2].trim();

    if (spec.startsWith('./') || spec.startsWith('../') || spec.startsWith('@/')) {
      const resolved = resolveLocalModule(file, spec);
      if (!resolved) {
        brokenLocalImports.push(`${rel(file)} -> unresolved '${spec}'`);
        continue;
      }
      const targetExports = collectExports(resolved);
      const braceMatch = clause.match(/\{([\s\S]*?)\}/);
      if (braceMatch) {
        for (const rawItem of braceMatch[1].split(',')) {
          const item = rawItem.replace(/\btype\b/g, '').trim();
          if (!item) continue;
          const origName = item.split(/\s+as\s+/)[0].trim();
          if (origName && !targetExports.has(origName)) {
            brokenNamedSymbols.push(`${rel(file)} imports '${origName}' not exported by ${rel(resolved)}`);
          }
        }
      }
      // Check default import (if clause starts with identifier and not * or {)
      const defaultPart = clause.split(',')[0].trim();
      if (defaultPart && !defaultPart.startsWith('{') && !defaultPart.startsWith('*')) {
        if (!targetExports.has('default')) {
          brokenNamedSymbols.push(`${rel(file)} default-imports '${defaultPart}' not default-exported by ${rel(resolved)}`);
        }
      }
    } else if (!spec.startsWith('node:')) {
      // Third-party package name (handle scoped @scope/pkg and subpath pkg/sub)
      const pkgName = spec.startsWith('@')
        ? spec.split('/').slice(0, 2).join('/')
        : spec.split('/')[0];
      if (!declaredDeps.has(pkgName)) {
        missingThirdPartyDeps.push(`${rel(file)} -> '${pkgName}' (from '${spec}') missing in package.json`);
      }
    }
  }

  // TanStack Query v4 positional syntax check
  if (/useQuery\s*\(\s*\[/.test(txt) || /useMutation\s*\(\s*[^({]/.test(txt)) {
    tqV4Violations.push(`${rel(file)}: potential TanStack Query v4 positional syntax`);
  }
}

if (
  brokenLocalImports.length === 0 &&
  brokenNamedSymbols.length === 0 &&
  missingThirdPartyDeps.length === 0 &&
  tqV4Violations.length === 0
) {
  score += 25;
  console.log('[PASS] 1. Import/Export Graph & Dependencies (25/25 pts) — 0 broken local imports, 0 missing symbols, 0 missing deps, strict TanStack Query v5');
} else {
  console.log('[FAIL] 1. Import/Export Graph & Dependencies:');
  for (const x of [...brokenLocalImports, ...brokenNamedSymbols, ...missingThirdPartyDeps, ...tqV4Violations]) {
    console.log(`       ${x}`);
  }
  failures.push('Import/Export Graph & Dependencies');
}

// ============================================================================
// SECTION 2: ZERO DEAD UI, 22 ROUTES & THIN PAGE RULE (25 pts)
// ============================================================================
const deadUiHits = [];
for (const file of allSrcFiles) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (/\bon(Click|Change|Submit)=\{\(\)\s*=>\s*\{\s*\}\}/.test(line) || /\b(TODO|FIXME)\b/.test(line)) {
      deadUiHits.push(`${rel(file)}:${i + 1} -> ${line.trim()}`);
    }
  });
}

const routerText = fs.readFileSync(path.join(SRC_DIR, 'router.tsx'), 'utf8');
const expectedRoutes = [
  '/login',
  '/reset-password',
  '/dashboard/coordinator',
  '/dashboard/faculty',
  '/dashboard/student',
  '/supervision/theses',
  '/supervision/smart-matching',
  '/supervision/theses/:id',
  '/supervision/student-advisors',
  '/faculty/directory',
  '/faculty/profile',
  '/faculty/:id',
  '/scheduling/studio',
  '/scheduling/committees',
  '/scheduling/availability',
  '/scheduling/student-defense',
  '/admin/forms-center',
  '/admin/users-rooms',
  '/admin/reports-audit',
  '/admin/settings',
  '/external/blind-review/:token',
  '/external/examiner/:token',
];
const missingRoutes = expectedRoutes.filter((r) => !routerText.includes(`'${r}'`));
const missingMasarImport = [];
const oversizedPages = [];
for (const file of allPageFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const linesCount = content.split('\n').length;
  if (!/from\s+['"][^'"]*components\/masar/.test(content)) missingMasarImport.push(rel(file));
  if (linesCount > 150) oversizedPages.push(`${rel(file)} (${linesCount} lines > 150)`);
}

if (
  deadUiHits.length === 0 &&
  missingRoutes.length === 0 &&
  missingMasarImport.length === 0 &&
  oversizedPages.length === 0 &&
  allPageFiles.length === 22
) {
  score += 25;
  console.log(`[PASS] 2. 22/22 Routes, Zero Dead UI & Thin Page Rule (25/25 pts) — all 22 pages <= 150 lines importing @/components/masar`);
} else {
  console.log('[FAIL] 2. Routes / Dead UI / Thin Page:');
  if (deadUiHits.length) console.log('       Dead UI:', deadUiHits);
  if (missingRoutes.length) console.log('       Missing routes:', missingRoutes);
  if (missingMasarImport.length) console.log('       Missing masar import:', missingMasarImport);
  if (oversizedPages.length) console.log('       Oversized pages:', oversizedPages);
  if (allPageFiles.length !== 22) console.log(`       Expected 22 page files, found ${allPageFiles.length}`);
  failures.push('Routes / Dead UI / Thin Page');
}

// ============================================================================
// SECTION 3: STRICT DESIGN, BRAND BLUE #003B8E & ANTI-SLOP GATES (25 pts)
// ============================================================================
const allProjectTextFiles = [
  ...allSrcFiles,
  path.join(SRC_DIR, 'styles/tokens.css'),
  path.join(SRC_DIR, 'styles/globals.css'),
  path.join(ROOT, 'tailwind.config.ts'),
].filter((p) => fs.existsSync(p));

const staticAudits = [
  { name: 'Zero #0B3D91 (official brand blue is #003B8E)', files: allProjectTextFiles, regex: /#0B3D91/gi },
  { name: 'Zero @ts-ignore / @ts-nocheck / : any', files: allSrcFiles, regex: /(@ts-ignore|@ts-nocheck|:\s*any\b)/g },
  { name: 'Zero native <select> or <input type="date|time|datetime-local">', files: allSrcFiles, regex: /(<select\b|type=["'](date|datetime-local|time)["'])/g },
  { name: 'Zero physical RTL classes (ml/mr/pl/pr/left/right/text-left)', files: allSrcFiles, regex: /\b(ml|mr|pl|pr|left|right|text-left)-[0-9a-zA-Z[\]]+/g },
  { name: 'Zero direct mocks/ imports in src/pages/', files: allPageFiles, regex: /from\s+['"][^'"]*mocks\//g },
  { name: 'Zero scattered hex colors in src/pages/', files: allPageFiles, regex: /#[0-9a-fA-F]{3,8}\b/g },
  { name: 'Zero wide fixed-width containers (w-[500px]+) breaking 390px mobile', files: allSrcFiles, regex: /(?<![a-z-])w-\[(?:[5-9]\d{2}|[1-9]\d{3})px\]/g },
];

let designViolations = 0;
for (const audit of staticAudits) {
  const hits = [];
  for (const file of audit.files) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      const m = line.match(audit.regex);
      if (m) hits.push(`${rel(file)}:${idx + 1} -> ${m.join(', ')}`);
    });
  }
  if (hits.length > 0) {
    designViolations += hits.length;
    console.log(`[FAIL] ${audit.name} (${hits.length}):`);
    for (const h of hits.slice(0, 15)) console.log(`       ${h}`);
  }
}

// Mobile 390px architectural requirements
const dataDisplayTxt = fs.readFileSync(path.join(SRC_DIR, 'components/masar/MasarDataDisplay.tsx'), 'utf8');
const primitivesTxt = fs.readFileSync(path.join(SRC_DIR, 'components/masar/MasarPrimitives.tsx'), 'utf8');
const mobileTableOk = dataDisplayTxt.includes('md:hidden') && dataDisplayTxt.includes('hidden overflow-x-auto md:block');
const vaulDrawerOk = dataDisplayTxt.includes("from 'vaul'") && dataDisplayTxt.includes('VaulDrawer.Root');
const touchTargetsOk = primitivesTxt.includes('min-h-[44px]');

if (designViolations === 0 && mobileTableOk && vaulDrawerOk && touchTargetsOk) {
  score += 25;
  console.log('[PASS] 3. Design Tokens (#003B8E), Anti-Slop & Mobile 390px Layout (25/25 pts) — 0 violations, mobile table cards + Vaul sheet + >=44px touch targets');
} else {
  console.log('[FAIL] 3. Design / Anti-Slop / Mobile 390px check:', { designViolations, mobileTableOk, vaulDrawerOk, touchTargetsOk });
  failures.push('Design / Anti-Slop / Mobile 390px');
}

// ============================================================================
// SECTION 4: DOMAIN DRIFT FIXES (4-STAGE STEPPER, FORM 3/13, ZU SEED, 7/7 CAP) (25 pts)
// ============================================================================
const widgetsTxt = fs.readFileSync(path.join(SRC_DIR, 'components/masar/MasarAcademicWidgets.tsx'), 'utf8');
const rulesTxt = fs.readFileSync(path.join(SRC_DIR, 'domain/rules.ts'), 'utf8');
const seedTxt = fs.readFileSync(path.join(SRC_DIR, 'mocks/zawiaSeed.ts'), 'utf8');
const formsCenterTxt = fs.readFileSync(path.join(SRC_DIR, 'pages/admin/OfficialFormsCenterPage.tsx'), 'utf8');
const studentAdvisorTxt = fs.readFileSync(path.join(SRC_DIR, 'pages/supervision/StudentAdvisorExplorerPage.tsx'), 'utf8');
const repoTxt = fs.readFileSync(path.join(SRC_DIR, 'repositories/mock.repository.ts'), 'utf8');

const fourStageOk =
  widgetsTxt.includes('lg:grid-cols-4') &&
  rulesTxt.includes('1. التأسيس والتكليف') &&
  rulesTxt.includes('2. المتابعة الفصلية') &&
  rulesTxt.includes('3. التحكيم والجدولة') &&
  rulesTxt.includes('4. المناقشة والإغلاق') &&
  widgetsTxt.includes('إيقاف قيد — عداد التأخير مجمّد');

const form3And13Ok =
  formsCenterTxt.includes('تجديد قيد مرحلة إعداد الرسالة') &&
  formsCenterTxt.includes('اعتماد خطة البحث وتسمية المشرف الأول والثاني') &&
  studentAdvisorTxt.includes('نموذج 13') &&
  studentAdvisorTxt.includes('masar_form13_draft_v1');

const requiredFaculty = [
  'زايد العربي خليفة',
  'السيد عثمان شعرون',
  'أسماء مصطفى الخماس',
  'العجيلي كشلاف',
  'صلاح الدين ريحان',
  'زكريا مرغم',
];
const facultyIds = seedTxt.match(/id:\s*['"]fac-\d+['"]/g) ?? [];
const roomIds = seedTxt.match(/id:\s*['"]room-\d+['"]/g) ?? [];
const seedOk =
  requiredFaculty.every((n) => seedTxt.includes(n)) &&
  facultyIds.length >= 25 &&
  roomIds.length >= 15;

const capAndRepoOk =
  rulesTxt.includes('NATIONAL_SUPERVISION_CAP = 7') &&
  repoTxt.includes('updateFacultySelfProfile') &&
  repoTxt.includes('updateSystemSettings') &&
  repoTxt.includes('startOrToolsScheduleJob') &&
  repoTxt.includes('resetDemoData');

if (fourStageOk && form3And13Ok && seedOk && capAndRepoOk) {
  score += 25;
  console.log(`[PASS] 4. Domain Spec, 4-Stage Stepper, Form 3/13 & ZU Seed (25/25 pts) — ${facultyIds.length} IT faculty, ${roomIds.length} rooms, 7/7 cap, Form 3/13 aligned`);
} else {
  console.log('[FAIL] 4. Domain / Spec check:', { fourStageOk, form3And13Ok, seedOk, capAndRepoOk });
  failures.push('Domain / Spec alignment');
}

console.log('========================================================================');
console.log(`FINAL GATE SCORE: ${score} / 100  |  CRITICAL FAILURES: ${failures.length}`);
console.log('========================================================================');

if (failures.length > 0 || score < 90) {
  process.exit(1);
}
process.exit(0);
