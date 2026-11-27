import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { SubCategory } from './sub-category.entity.js';

@Entity({ name: 'categories' })
export class Category {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'varchar', length: 32, unique: true })
  code!: string;

  // The CSV only has codes; the load copies the code here until the business
  // provides real names.
  @Column({ type: 'varchar', length: 120, nullable: true })
  name!: string | null;

  @OneToMany(() => SubCategory, (subCategory) => subCategory.category)
  subCategories!: Relation<SubCategory>[];
}
