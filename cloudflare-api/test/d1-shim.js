// A minimal Cloudflare D1 stand-in for tests, backed by Node's built-in
// SQLite and the real migration files. Supports prepare/bind/first/all/run
// and batch (run inside a transaction), which is all the Worker uses.

import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

export function createTestD1() {
    const sqlite = new DatabaseSync(":memory:");

    for (const file of readdirSync(migrationsDir).filter((name) => name.endsWith(".sql")).sort()) {
        sqlite.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
    }

    function statement(sql, params = []) {
        return {
            bind(...values) {
                return statement(sql, values);
            },
            async first() {
                return sqlite.prepare(sql).get(...params) ?? null;
            },
            async all() {
                return { results: sqlite.prepare(sql).all(...params), success: true };
            },
            async run() {
                const info = sqlite.prepare(sql).run(...params);
                return { success: true, meta: { changes: Number(info.changes) } };
            },
            _exec() {
                const info = sqlite.prepare(sql).run(...params);
                return { success: true, meta: { changes: Number(info.changes) } };
            }
        };
    }

    return {
        sqlite,
        prepare(sql) {
            return statement(sql);
        },
        async batch(statements) {
            sqlite.exec("BEGIN");
            try {
                const results = statements.map((item) => item._exec());
                sqlite.exec("COMMIT");
                return results;
            } catch (error) {
                sqlite.exec("ROLLBACK");
                throw error;
            }
        }
    };
}
