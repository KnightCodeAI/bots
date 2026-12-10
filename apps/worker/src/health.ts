import { Hono } from "hono";

export interface WorkerState {
	running(): boolean;
	jobsRun(): Readonly<Record<string, number>>;
}

export function createHealthApp(state: WorkerState): Hono {
	const app = new Hono();
	app.get("/healthz", (c) => {
		const running = state.running();
		return c.json({ ok: running, jobsRun: state.jobsRun() }, running ? 200 : 503);
	});
	app.notFound((c) => c.json({ error: "not_found" }, 404));
	return app;
}
