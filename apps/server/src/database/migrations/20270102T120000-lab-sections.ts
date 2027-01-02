import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await sql`
    ALTER TABLE pages
      ADD COLUMN lab_section smallint,
      ADD COLUMN lab_featured boolean NOT NULL DEFAULT false,
      ADD COLUMN lab_candidate boolean NOT NULL DEFAULT false,
      ADD CONSTRAINT lab_section_root CHECK (lab_section IS NULL OR (
        lab_section BETWEEN 1 AND 5 AND parent_page_id IS NULL AND deleted_at IS NULL
      ));
    CREATE UNIQUE INDEX lab_section_unique ON pages(space_id, lab_section)
      WHERE lab_section IS NOT NULL;
    CREATE INDEX lab_featured_pages ON pages(parent_page_id) WHERE lab_featured;
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE pages DROP COLUMN lab_section,
    DROP COLUMN lab_featured, DROP COLUMN lab_candidate`.execute(db);
}
