import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests/browser',
  use:{baseURL:process.env.WEB_URL ?? 'http://localhost:3000'},
  timeout:30000
});
