import { CamelCasePlugin, Kysely, sql } from 'kysely';
import { PostgresJSDialect } from 'kysely-postgres-js';
import postgres = require('postgres');
import { PageService } from './services/page.service';
import { PageRepo } from '../../database/repos/page/page.repo';
import {
  up,
  down,
} from '../../database/migrations/20270102T180000-lab-members';

const databaseUrl = process.env.TEST_DATABASE_URL;

(databaseUrl ? describe : describe.skip)(
  'team member publishing in PostgreSQL',
  () => {
    it('isolates two people, checks avatar ownership and revokes the exported selection', async () => {
      const db = new Kysely<any>({
        dialect: new PostgresJSDialect({
          postgres: postgres(databaseUrl, { max: 1 }),
        }),
        plugins: [new CamelCasePlugin()],
      });
      try {
        await sql`
        CREATE TEMP TABLE pages (
          id text primary key, parent_page_id text, space_id text, workspace_id text,
          title text, lab_section int, lab_candidate boolean default false,
          lab_featured boolean default false, is_base boolean default false, deleted_at timestamp
        );
        CREATE TEMP TABLE attachments (
          id text, page_id text, space_id text, workspace_id text, deleted_at timestamp,
          mime_type text, file_size bigint, file_path text, file_name text
        );
        INSERT INTO pages(id, parent_page_id, space_id, workspace_id, title, lab_section, lab_candidate)
        VALUES ('root', null, 's', 'w', 'Team', 3, false),
          ('group', 'root', 's', 'w', 'Teachers', null, true),
          ('a', 'group', 's', 'w', 'A', null, false),
          ('b', 'group', 's', 'w', 'B', null, false);
        INSERT INTO attachments VALUES
          ('avatar-a','a','s','w',null,'image/png',8,'image-a','a.png'),
          ('avatar-b','b','s','w',null,'image/png',8,'image-b','b.png');
      `.execute(db);
        await up(db);
        const read = jest.fn(async () => Buffer.from('image-a'));
        const service: PageService = Object.assign(
          Object.create(PageService.prototype),
          {
            db,
            storageService: { read },
            wsService: { notifyAccessChanged: jest.fn() },
            pageRepo: {
              lockPageHierarchySpaces:
                PageRepo.prototype.lockPageHierarchySpaces,
            },
            getLiveContent: async () => ({
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [{ type: 'text', text: 'Public body' }],
                },
              ],
            }),
          },
        );
        const person = {
          id: 'a',
          parentPageId: 'group',
          workspaceId: 'w',
          spaceId: 's',
        } as any;
        const group = { ...person, id: 'group', parentPageId: 'root' };
        const dto = {
          pageId: 'a',
          name: 'Teacher A',
          role: 'Private role',
          intro: 'Private notes',
          research: 'Edge AI',
          avatarId: 'avatar-a',
          candidate: true,
          selected: ['name', 'avatar', 'body'] as (
            | 'name'
            | 'avatar'
            | 'body'
          )[],
        };
        await expect(
          service.setLabDisplay(group, {
            pageId: 'group',
            featured: false,
            candidate: true,
          }),
        ).rejects.toThrow();
        await expect(service.saveLabMember(group, dto)).rejects.toThrow();
        await expect(
          service.saveLabMember(person, { ...dto, avatarId: 'avatar-b' }),
        ).rejects.toThrow();
        await service.saveLabMember(person, dto);
        expect((await service.getLabMember(person)).images).toEqual([
          { id: 'avatar-a', fileName: 'a.png' },
        ]);
        expect(await service.exportLabMember(person)).toEqual({
          id: 'a',
          title: 'Teacher A',
          group: 'Teachers',
          body: 'Public body',
          avatar:
            'data:image/png;base64,' +
            Buffer.from('image-a').toString('base64'),
        });
        expect(read).toHaveBeenCalledTimes(1);
        expect(read).toHaveBeenCalledWith('image-a');
        await expect(
          service.exportLabMember({ ...person, id: 'b' }),
        ).rejects.toThrow();
        await service.saveLabMember(person, { ...dto, candidate: false });
        await expect(service.exportLabMember(person)).rejects.toThrow();
        await service.saveLabMember(person, dto);
        await db
          .updateTable('pages')
          .set({ parentPageId: null })
          .where('id', '=', 'group')
          .execute();
        await expect(service.exportLabMember(person)).rejects.toThrow();
        await down(db);
      } finally {
        await db.destroy();
      }
    });
  },
);
