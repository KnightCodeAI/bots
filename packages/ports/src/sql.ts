export type SqlValue = null | number | string | boolean | Uint8Array;

export interface Sql {
	query<T extends object>(sql: string, params?: readonly SqlValue[]): Promise<{ rows: T[]; rowCount: number | null }>;
}

export interface Database {
	account<T>(accountId: string, work: (sql: Sql) => Promise<T>): Promise<T>;
	system<T>(label: string, work: (sql: Sql) => Promise<T>): Promise<T>;
}
