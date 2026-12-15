import { checkName } from "@heygofer/protocol";
import type { Database } from "@heygofer/ports";

export async function claimHandle(
	db: Database,
	accountId: string,
	handle: string,
): Promise<"ok" | "taken" | "invalid" | "reserved"> {
	const shape = checkName(handle);
	if (shape !== "ok") return shape;
	return db.system("claim handle", async (sql) => {
		const inserted = await sql.query(
			"INSERT INTO handles (handle, account_id, created_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
			[handle, accountId, Date.now()],
		);
		if (inserted.rowCount === 1) return "ok";
		const { rows } = await sql.query<{ account_id: string }>("SELECT account_id FROM handles WHERE handle = $1", [
			handle,
		]);
		return rows[0]?.account_id === accountId ? "ok" : "taken";
	});
}
