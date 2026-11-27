import type { LoadSummary } from './load-catalog.js';

/** The load output, one string per line (see the HU-BE-01 API contract). */
export function formatSummary(summary: LoadSummary): string[] {
  return [
    `Load finished: categories=${summary.categories} subcategories=${summary.subCategories} products=${summary.products} rejected=${summary.rejected.length} warnings=${summary.warnings}`,
    ...summary.rejected.map(
      (row) => `line ${row.line} (Id ${row.sourceId}): ${row.reason}`,
    ),
    `Skipped: products already in the catalog=${summary.existing} identical duplicate rows=${summary.duplicates}`,
    `Catalog totals: categories=${summary.totals.categories} subcategories=${summary.totals.subCategories} products=${summary.totals.products} users=${summary.totals.users} (users created=${summary.usersCreated})`,
  ];
}
