declare module 'node:sqlite' {
  export class StatementSync {
    all(...params: any[]): any[];
    get(...params: any[]): any | undefined;
    run(...params: any[]): { changes: number | bigint; lastInsertRowid: number | bigint };
    iterate(...params: any[]): IterableIterator<any>;
  }

  export class DatabaseSync {
    constructor(location: string, options?: { open?: boolean });
    close(): void;
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
  }
}
