import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  if (await knex.schema.hasTable("demo_sso_handoffs")) return;
  await knex.schema.createTable("demo_sso_handoffs", (t) => {
    t.string("code_hash", 64).primary();
    t.bigInteger("user_id").unsigned().notNullable().references("id").inTable("users").onDelete("CASCADE");
    t.string("password_hash", 64).notNullable();
    t.dateTime("expires_at").notNullable().index();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("demo_sso_handoffs");
}
