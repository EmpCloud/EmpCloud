import type { Knex } from "knex";

export async function up(db: Knex): Promise<void> {
  if (!(await db.schema.hasTable("service_terminal_settings"))) await db.schema.createTable("service_terminal_settings", (t) => {
    t.bigInteger("organization_id").unsigned().primary().references("organizations.id").onDelete("CASCADE");
    t.boolean("cap_enabled").notNullable().defaultTo(true);
    t.integer("daily_cap").unsigned().notNullable().defaultTo(3);
    t.boolean("cooldown_enabled").notNullable().defaultTo(true);
    t.integer("cooldown_minutes").unsigned().notNullable().defaultTo(10);
  });
  if (!(await db.schema.hasTable("service_terminals"))) await db.schema.createTable("service_terminals", (t) => {
    t.bigIncrements("id");
    t.bigInteger("organization_id").unsigned().notNullable().references("organizations.id").onDelete("CASCADE");
    t.string("name", 100).notNullable();
    t.unique(["organization_id", "name"]);
  });
  if (!(await db.schema.hasTable("service_terminal_devices"))) await db.schema.createTable("service_terminal_devices", (t) => {
    t.bigIncrements("id");
    t.bigInteger("organization_id").unsigned().notNullable().references("organizations.id").onDelete("CASCADE");
    t.bigInteger("terminal_id").unsigned().nullable().references("service_terminals.id").onDelete("SET NULL");
    t.string("name", 100).notNullable();
    t.enum("role", ["primary", "secondary"]).notNullable();
    t.string("token_hash", 64).notNullable().unique();
    t.dateTime("revoked_at").nullable();
    t.index(["organization_id", "terminal_id"]);
  });
  if (!(await db.schema.hasTable("service_terminal_punches"))) await db.schema.createTable("service_terminal_punches", (t) => {
    t.bigIncrements("id");
    t.bigInteger("organization_id").unsigned().notNullable().references("organizations.id").onDelete("CASCADE");
    t.bigInteger("terminal_id").unsigned().notNullable();
    t.bigInteger("device_id").unsigned().notNullable();
    t.bigInteger("user_id").unsigned().notNullable();
    t.string("request_id", 36).notNullable();
    t.string("local_date", 10).notNullable();
    t.bigInteger("verified_at_ms").unsigned().notNullable();
    t.unique(["device_id", "request_id"]);
  });

  // MySQL applies DDL one statement at a time. Check indexes separately so a
  // retry can finish a migration that stopped after creating the table.
  const indexes = [
    { name: "terminal_punch_org_user_time", columns: ["organization_id", "user_id", "verified_at_ms"] },
    { name: "terminal_punch_org_user_day", columns: ["organization_id", "user_id", "local_date"] },
    { name: "terminal_punch_org_day_id", columns: ["organization_id", "local_date", "id"] },
  ];
  const [existing] = await db.raw("SHOW INDEX FROM service_terminal_punches");
  for (const index of indexes) {
    if (!existing.some((row: { Key_name: string }) => row.Key_name === index.name)) {
      await db.schema.alterTable("service_terminal_punches", (t) => t.index(index.columns, index.name));
    }
  }
}

export async function down(db: Knex): Promise<void> {
  await db.schema.dropTableIfExists("service_terminal_punches");
  await db.schema.dropTableIfExists("service_terminal_devices");
  await db.schema.dropTableIfExists("service_terminals");
  await db.schema.dropTableIfExists("service_terminal_settings");
}
