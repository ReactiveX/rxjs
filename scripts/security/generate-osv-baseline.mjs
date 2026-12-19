#!/usr/bin/env node

import { readFile, writeFile } from 'node:fs/promises';
import { canonicalGithubAdvisoryId, classifyAuditPaths } from './check-osv-exceptions.mjs';

const [osvPath, auditPath, outputPath = 'osv-scanner.toml'] = process.argv.slice(2);
if (!osvPath || !auditPath) throw new Error('Usage: generate-osv-baseline.mjs <osv-json> <pnpm-audit-json> [output]');
const osv = JSON.parse(await readFile(osvPath, 'utf8'));
const audit = JSON.parse(await readFile(auditPath, 'utf8'));
const { unreviewed, legacyDocs } = classifyAuditPaths(audit);
if (unreviewed.length > 0) throw new Error(`Refusing to baseline ${unreviewed.length} release-reachable advisory paths.`);
const docsPackages = new Set(legacyDocs.map(({ package: name, version }) => `${name}@${version}`));
const ids = new Set();
for (const result of osv.results ?? []) {
  for (const entry of result.packages ?? []) {
    const key = `${entry.package?.name}@${entry.package?.version}`;
    for (const vulnerability of entry.vulnerabilities ?? []) {
      // The OSV input may predate a remediation. Only the post-remediation,
      // path-classified docs inventory is eligible for the generated baseline.
      if (!docsPackages.has(key)) continue;
      ids.add(canonicalGithubAdvisoryId(vulnerability));
    }
  }
}
// Exceptions last 89 days from the review date, inside the 90-day limit that
// check-osv-exceptions.mjs enforces.
const reviewed = process.env.OSV_REVIEWED_ON ?? new Date().toISOString().slice(0, 10);
const ignoreUntil = new Date(Date.parse(`${reviewed}T00:00:00Z`) + 89 * 24 * 60 * 60_000).toISOString().slice(0, 10);
const reason = `workspace=apps/rxjs.dev; owner=benlesh; tracking=docs/security/LEGACY_DOCS_VULNERABILITIES.md; reviewed=${reviewed}; unreachable=apps/rxjs.dev is excluded from RxJS 9 build, test, qualification, and publication`;
const source =
  `# Generated from the reviewed ${reviewed} OSV/npm path audit. Do not hand-edit.\n` +
  '# Regenerate only after scripts/security/check-osv-exceptions.mjs proves every path remains isolated.\n\n' +
  [...ids]
    .sort()
    .map((id) => `[[IgnoredVulns]]\nid = "${id}"\nignoreUntil = ${ignoreUntil}\nreason = "${reason}"\n`)
    .join('\n');
await writeFile(outputPath, source);
process.stdout.write(`Recorded ${ids.size} reviewed legacy-docs advisory IDs in ${outputPath}.\n`);
