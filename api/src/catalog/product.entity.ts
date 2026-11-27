import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { SubCategory } from './sub-category.entity.js';

// The database repeats the validator's rules as a final safeguard.
@Entity({ name: 'products' })
@Check('CHK_products_upc_code_format', `"upc_code" ~ '^[0-9]{12}$'`)
@Check('CHK_products_dates_order', '"updated_date" >= "date_added"')
export class Product {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  // The Id column of the CSV. Not unique: the file reuses an Id for two products.
  @Column({ name: 'source_id', type: 'integer', nullable: true })
  sourceId!: number | null;

  // An identifier, not a quantity: char(12) keeps leading zeros.
  @Index('UQ_products_upc_code', { unique: true })
  @Column({ name: 'upc_code', type: 'char', length: 12 })
  upcCode!: string;

  @Column({ name: 'upc_description', type: 'varchar', length: 255 })
  upcDescription!: string;

  @Index()
  @Column({ name: 'subcategory_id', type: 'integer' })
  subCategoryId!: number;

  @ManyToOne(() => SubCategory, (subCategory) => subCategory.products, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'subcategory_id' })
  subCategory!: Relation<SubCategory>;

  @Column({ name: 'date_added', type: 'timestamptz' })
  dateAdded!: Date;

  @Column({ name: 'updated_date', type: 'timestamptz' })
  updatedDate!: Date;

  @Column({ name: 'added_by', type: 'varchar', length: 64, nullable: true })
  addedBy!: string | null;

  @Column({ name: 'modified_by', type: 'varchar', length: 64, nullable: true })
  modifiedBy!: string | null;
}
