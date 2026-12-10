export interface ObjectStorage {
	put(key: string, body: Uint8Array | AsyncIterable<Uint8Array>): Promise<void>;
	get(key: string): Promise<AsyncIterable<Uint8Array> | undefined>;
	has(key: string): Promise<boolean>;
	list(prefix: string): AsyncIterable<string>;
	delete(keys: readonly string[]): Promise<void>;
}
