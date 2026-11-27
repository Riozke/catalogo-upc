import { Check, Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type UserRole = 'admin' | 'manager';

@Entity({ name: 'users' })
@Check('CHK_users_role', `"role" IN ('admin', 'manager')`)
export class User {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ type: 'varchar', length: 255, unique: true })
  username!: string;

  // bcrypt hash, never the plain password.
  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ type: 'varchar', length: 16 })
  role!: UserRole;
}
