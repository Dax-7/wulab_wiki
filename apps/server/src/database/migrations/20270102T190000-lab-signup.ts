import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE workspaces ADD COLUMN lab_signup_hash text;
    ALTER TABLE users ADD COLUMN lab_username text;
    CREATE UNIQUE INDEX users_lab_username_unique
      ON users(workspace_id, lab_username)
      WHERE lab_username IS NOT NULL AND deleted_at IS NULL;
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE workspaces DROP COLUMN lab_signup_hash;
    ALTER TABLE users DROP COLUMN lab_username;
  `.execute(db);
}
