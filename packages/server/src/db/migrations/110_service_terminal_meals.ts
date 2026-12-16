import type { Knex } from "knex";

export async function up(db: Knex): Promise<void> {
  if (!await db.schema.hasColumn("service_terminal_settings", "meal_configuration")) {
    await db.schema.alterTable("service_terminal_settings", (t) => t.json("meal_configuration").nullable());
  }
  if (!await db.schema.hasColumn("service_terminal_punches", "meal_context")) {
    await db.schema.alterTable("service_terminal_punches", (t) => t.json("meal_context").nullable());
  }
  if (!await db.schema.hasColumn("service_terminal_punches", "meal_slot_id")) {
    await db.schema.alterTable("service_terminal_punches", (t) => t.integer("meal_slot_id").unsigned().nullable());
  }
}

export async function down(db: Knex): Promise<void> {
  for (const column of ["meal_context", "meal_slot_id"]) {
    if (await db.schema.hasColumn("service_terminal_punches", column)) {
      await db.schema.alterTable("service_terminal_punches", (t) => t.dropColumn(column));
    }
  }
  if (await db.schema.hasColumn("service_terminal_settings", "meal_configuration")) {
    await db.schema.alterTable("service_terminal_settings", (t) => t.dropColumn("meal_configuration"));
  }
}
