import { defineConfig } from '@playwright/test';
export default defineConfig({
  use: { channel:'chrome',baseURL:'http://127.0.0.1:4317',reducedMotion:'reduce',actionTimeout:4000 },
  webServer:{env:{DISABLE_HMR:'true'},command:'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4317 --strictPort',url:'http://127.0.0.1:4317',reuseExistingServer:!!process.env.C2_REUSE_TEST_SERVER},
  timeout:60000,reporter:'list',
});
