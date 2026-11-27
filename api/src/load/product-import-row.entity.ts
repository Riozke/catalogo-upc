import { Check, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

// loaded:    became a product in this database.
// existing:  valid, but its UPC was already in the catalog (left untouched).
// duplicate: identical to an earlier row of the file, collapsed into it.
// rejected:  broke a rule; `reason` says which.
export type ImportRowStatus = 'loaded' | 'existing' | 'duplicate' | 'rejected';

// Every source line of the CSV, verbatim, so nothing is lost and the source
// file can be corrected and reprocessed. One row per file line.
@Entity({ name: 'product_import_rows' })
@Check(
  'CHK_product_import_rows_status',
  `"status" IN ('loaded', 'existing', 'duplicate', 'rejected')`,
)
export class ProductImportRow {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'integer', unique: true })
  line!: number;

  @Column({ name: 'raw_text', type: 'text' })
  rawText!: string;

  // The Id column as written in the file; may be empty or invalid.
  @Column({ name: 'source_id', type: 'varchar', length: 64, nullable: true })
  sourceId!: string | null;

  @Column({ type: 'varchar', length: 16 })
  status!: ImportRowStatus;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;
}
