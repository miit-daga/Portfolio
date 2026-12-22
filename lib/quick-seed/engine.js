// The engine behind /quick-seed: the published @miit-daga/quick-seed and SQLite
// (sql.js), bundled for the browser by scripts/build-quick-seed.mjs into
// public/quick-seed/engine.js. Not imported by the site: the page loads the
// built file when Seed is first pressed.
//
// The one thing written here is the adapter. The package's own needs a database
// file with your tables in it; this one makes a fresh in-memory database and
// creates each table from its first rows.
import { Seeder } from "@miit-daga/quick-seed";
import initSqlJs from "sql.js/dist/sql-wasm-browser.js";

/* global QUICK_SEED_VERSION */
export const VERSION = QUICK_SEED_VERSION;

const q = (name) => `"${String(name).replaceAll('"', '""')}"`;
// As SQLite stores them: dates and objects as text, booleans as 0 and 1
const store = (v) => {
    if (v === undefined || v === null) return null;
    if (v instanceof Date) return v.toISOString();
    if (typeof v === "boolean" || typeof v === "bigint") return Number(v);
    return typeof v === "object" ? JSON.stringify(v) : v;
};
const typeOf = (v) => (typeof v === "number" ? (Number.isInteger(v) ? "INTEGER" : "REAL") : "TEXT");

let sql;

/** Seeds a new in-memory database. Throws the package's own message when the schema is wrong. */
export async function seed(schema, wasmUrl) {
    sql ??= initSqlJs({ locateFile: () => wasmUrl }).catch((e) => {
        sql = undefined;
        throw e;
    });
    const SQL = await sql;
    const db = new SQL.Database();
    const log = [];
    const order = [];

    const adapter = {
        async connect() {},
        async disconnect() {},
        async insert(table, rows) {
            const columns = Object.keys(rows[0]);
            const ownId = columns.includes("id");
            const defs = columns.map((c) => `${q(c)} ${typeOf(store(rows.find((r) => r[c] !== null)?.[c]))}`);
            db.run(`CREATE TABLE ${q(table)} (${[...(ownId ? [] : ['"id" INTEGER PRIMARY KEY']), ...defs].join(", ")})`);
            order.push(table);
            const values = columns.length ? `(${columns.map(q).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})` : "DEFAULT VALUES";
            const insert = db.prepare(`INSERT INTO ${q(table)} ${values}`);
            const inserted = rows.map((row, i) => {
                insert.run(columns.map((c) => store(row[c])));
                return ownId ? row : { id: i + 1, ...row };
            });
            insert.free();
            return inserted;
        },
    };

    try {
        const start = performance.now();
        await new Seeder({ adapter, logger: (line) => log.push(line) }).seed(schema, null);
        const ms = performance.now() - start;
        const tables = order.map((name) => {
            const [result] = db.exec(`SELECT * FROM ${q(name)}`);
            return { name, columns: result.columns, rows: result.values };
        });
        return { log, ms, tables, file: db.export() };
    } finally {
        db.close();
    }
}
