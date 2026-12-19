import puppeteer from 'puppeteer';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main() {
  console.log('Starting puppeteer...');
  let browser;
  const timeout = setTimeout(() => {
    console.error('Operation timed out.');
    browser?.close();
    process.exit(1);
  }, 10000);

  const viteServer = await createServer({
    server: {},
  });

  await viteServer.listen();

  console.log('Vite server listening on port', viteServer.config.server.port);

  browser = await puppeteer.launch({
    // --no-sandbox: Ubuntu 24.04 runners block the unprivileged user namespaces Chrome's sandbox needs.
    args: ['--no-sandbox'],
    // Lets a pre-installed Chrome be used where puppeteer can't download one.
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
  });

  const page = await browser.newPage();

  page.on('pageerror', (error) => {
    console.error('Page error:', error.message);
    browser.close();
    process.exit(1);
  });

  // Listen for console events
  page.on('console', async (msg) => {
    const type = msg.type();
    if (type === 'error') {
      console.error('JS Error:', msg.text());
      // Handle or throw error here
    } else {
      console.log(`${type.toUpperCase()}:`, msg.text());
    }
  });

  // Expose a function to the page for signaling success
  await page.exposeFunction('reportDone', (success) => {
    clearTimeout(timeout);
    browser.close();
    if (success) {
      console.log('Script executed successfully!');
      process.exit(0);
    } else {
      console.error('Browser script failed!');
      process.exit(1);
    }
  });

  const url = `http://localhost:${viteServer.config.server.port}/`;
  console.log(`Navigating to ${url}...`);
  await page.goto(url);

  await page.click('#run-test');
}

main().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});
