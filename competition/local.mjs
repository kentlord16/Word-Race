// Local tests and browser fixtures only. Deploy worker.js alone.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handle } from './worker.js';

export function createLocalWorker({ now = Date.now } = {}) {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const DB = {
    prepare(query) {
      const statement = db.prepare(query);
      return { bind: (...values) => () => ({ results: statement.all(...values) }) };
    },
    batch(statements) {
      db.exec('BEGIN');
      try {
        const results = statements.map(execute => execute());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const worker = request => handle(request, { DB }, now());
  worker.close = () => db.close();
  return worker;
}
