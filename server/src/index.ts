import { createApp } from './app.ts';
import { loadConfig } from './config.ts';

const config = loadConfig();
const app = createApp(config);

app.httpServer.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.error(`Port ${config.port} is already in use. Set a different PORT in .env.`);
  process.exit(1);
});
app.httpServer.listen(config.port, () => {
  console.log(
    config.production
      ? `The World Disagrees is running at http://localhost:${config.port}`
      : `The World Disagrees server is listening on port ${config.port}. Open the client URL shown by Vite.`,
  );
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    // Never let one stuck connection hold up a new version.
    setTimeout(() => process.exit(0), 3_000).unref();
    void app.close().finally(() => process.exit(0));
  });
}
