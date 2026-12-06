// The renderer's only way into the main process: `window.botsHost.call(method, params)` for the methods of the host
// protocol, and nothing else (no ipcRenderer, no Node). The main process checks every call again.
import { contextBridge, ipcRenderer } from "electron";
import { HOST_CHANNEL, HOST_METHODS, type Host, type HostMethod } from "../shared/host-protocol.ts";

const host: Host = {
	call: (method, params) => {
		if (!HOST_METHODS.includes(method as HostMethod)) return Promise.reject(new Error("Unknown host method"));
		return ipcRenderer.invoke(HOST_CHANNEL, method, params);
	},
};

contextBridge.exposeInMainWorld("botsHost", host);
