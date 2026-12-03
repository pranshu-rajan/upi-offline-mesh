import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env.CI);
const pythonCmd = isCI ? "python" : "..\\.venv\\Scripts\\python.exe";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: isCI ? 1 : 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: `${pythonCmd} -m uvicorn app.main:app --host 0.0.0.0 --port 8000`,
      cwd: "../backend",
      url: "http://127.0.0.1:8000/health",
      reuseExistingServer: !isCI,
      timeout: 30_000,
    },
    {
      command: "npm run dev -- --port 3000",
      url: "http://localhost:3000",
      reuseExistingServer: !isCI,
      timeout: 60_000,
      env: {
        NEXT_PUBLIC_API_URL: "http://localhost:8000/api",
      },
    },
  ],
});
