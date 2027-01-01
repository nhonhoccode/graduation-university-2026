// SQLite thật, chạy đúng migration thật, nên câu SQL được kiểm chứ không bị giả lập.
// Mock đủ bốn thứ của D1 mà functions/ gọi: run, first, all và batch.
// Thiếu một method thì handler ném TypeError và test báo đỏ vì sai mock, không phải vì sai API.
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

// Đọc hết migrations/ theo thứ tự tên, không liệt kê tay: thêm migration mới mà quên sửa chỗ này
// thì test vẫn chạy trên schema cũ và báo xanh trong khi API thật đã lệch.
const MIGRATIONS = new URL('../migrations/', import.meta.url)
const migrationFiles = readdirSync(MIGRATIONS).filter(name => name.endsWith('.sql')).sort()

function statement(sqlite, sql, args = []) {
  return {
    bind: (...next) => statement(sqlite, sql, next),
    run: async () => {
      const { changes, lastInsertRowid } = sqlite.prepare(sql).run(...args)
      return { success: true, meta: { changes: Number(changes), last_row_id: Number(lastInsertRowid) } }
    },
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({ success: true, results: sqlite.prepare(sql).all(...args), meta: {} }),
  }
}

export function makeDb() {
  const sqlite = new DatabaseSync(':memory:')
  for (const f of migrationFiles) sqlite.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'))
  return {
    sqlite,
    prepare: sql => statement(sqlite, sql),
    batch: async statements => {
      const out = []
      for (const item of statements) out.push(await item.run())
      return out
    },
  }
}

export const rowsOf = (db, table) => db.sqlite.prepare(`SELECT * FROM ${table}`).all()
