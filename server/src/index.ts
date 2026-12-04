import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = createApp({ config });

app.listen(config.PORT, () => {
  const mode = config.mockMode ? 'deterministic mock mode' : 'configured provider mode';
  console.log(`Paper Clippy API listening on http://localhost:${config.PORT} (${mode})`);
});
