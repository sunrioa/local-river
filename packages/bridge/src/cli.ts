import { loadBridgeConfigFromEnv } from "./config";
import { startBridgeServer } from "./server";

const config = loadBridgeConfigFromEnv(process.env);
const server = await startBridgeServer(config);
const address = server.address();
const port = typeof address === "object" && address ? address.port : config.port;

console.log(`Local River bridge listening on http://${config.host}:${port}`);
