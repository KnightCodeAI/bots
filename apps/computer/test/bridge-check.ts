import { Connection } from "@knightcode/env";
import { webSocketTransport } from "../../../packages/adapters/src/computers/web-socket-transport.ts";

const [base, token, user] = process.argv.slice(2);
if (!base || !token || !user) throw new Error("usage: bridge-check.ts <bridge URL> <token> <bot user>");

const connection = new Connection({
	transport: async (daemonToken, events) => {
		const socket = new WebSocket(`${base.replace(/^http/, "ws")}/env?user=${user}`, {
			headers: { "x-bridge-token": token },
		});
		return webSocketTransport(socket, daemonToken, events);
	},
});
const timer = setTimeout(() => {
	console.error("no hello within 30 s");
	process.exit(1);
}, 30_000);
const info = await connection.info();
clearTimeout(timer);
console.log(JSON.stringify({ protocol: info.protocol, version: info.version }));
connection.close();
process.exit(0);
