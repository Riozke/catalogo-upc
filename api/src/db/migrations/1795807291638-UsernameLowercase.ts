import type { MigrationInterface, QueryRunner } from 'typeorm';

export class UsernameLowercase1795807291638 implements MigrationInterface {
  name = 'UsernameLowercase1795807291638';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "users"
            ADD CONSTRAINT "CHK_users_username_lowercase" CHECK ("username" = lower("username"))
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "users" DROP CONSTRAINT "CHK_users_username_lowercase"
        `);
  }
}
