import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE pages ADD COLUMN lab_member jsonb;
    UPDATE pages AS child SET lab_candidate = false
    FROM pages AS root
    WHERE child.parent_page_id = root.id AND root.lab_section = 3;
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`
    UPDATE pages SET lab_candidate = false WHERE lab_member IS NOT NULL;
    ALTER TABLE pages DROP COLUMN lab_member;
  `.execute(db);
}
