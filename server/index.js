import { createServer } from "node:http";
import { tidy } from "./accounts.js";
import { createApp } from "./app.js";
import { listenLive } from "./live.js";

const port = process.env.PORT || 4000;
const server = createServer(createApp());
const stopLive = listenLive(server);
server.listen(port, () => console.log(`Docly's server is running on port ${port}`));

tidy();
setInterval(tidy, 60 * 60 * 1000).unref();

// Hosts send SIGTERM before a restart. Save what people are writing first.
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, async () => {
    server.close();
    await stopLive();
    process.exit(0);
  });
}
