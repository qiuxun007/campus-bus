import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config';
import { SCHEMA_SQL } from './schema';

/**
 * 数据访问层：基于 Node.js 22 内置的 node:sqlite（SQLite 3），
 * 无需额外安装原生驱动，单文件即可运行。
 */
export class Database {
  private conn: DatabaseSync;

  constructor(file: string) {
    if (file !== ':memory:') {
      fs.mkdirSync(path.dirname(file), { recursive: true });
    }
    this.conn = new DatabaseSync(file);
    this.conn.exec('PRAGMA journal_mode = WAL;');
    this.conn.exec(SCHEMA_SQL);
  }

  /** 查询多行 */
  all<T = any>(sql: string, ...params: any[]): T[] {
    return this.conn.prepare(sql).all(...params) as unknown as T[];
  }

  /** 查询单行 */
  get<T = any>(sql: string, ...params: any[]): T | undefined {
    return this.conn.prepare(sql).get(...params) as unknown as T | undefined;
  }

  /** 执行多条 SQL（脚本、清理数据） */
  exec(sql: string) {
    this.conn.exec(sql);
  }

  /** 写入并返回 lastInsertRowid / changes */
  run(sql: string, ...params: any[]): { id: number; changes: number } {
    const r = this.conn.prepare(sql).run(...params);
    return { id: Number(r.lastInsertRowid), changes: Number(r.changes) };
  }

  /** 事务封装 */
  transaction<T>(fn: () => T): T {
    this.conn.exec('BEGIN');
    try {
      const result = fn();
      this.conn.exec('COMMIT');
      return result;
    } catch (err) {
      this.conn.exec('ROLLBACK');
      throw err;
    }
  }

  close() {
    this.conn.close();
  }
}

export const db = new Database(config.dbFile);
