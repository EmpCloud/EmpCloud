import type { Knex } from "knex";

export async function up(db: Knex): Promise<void> {
  if (!await db.schema.hasColumn("service_terminals", "archived_at")) {
    await db.schema.alterTable("service_terminals", (t) => t.dateTime("archived_at").nullable());
  }
}

export async function down(db: Knex): Promise<void> {
  await db.schema.alterTable("service_terminals", (t) => t.dropColumn("archived_at"));
}
