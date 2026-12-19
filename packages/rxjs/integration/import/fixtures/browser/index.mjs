import puppeteer from 'puppeteer';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main() {
  console.log('Starting puppeteer...');
  let browser;
  const timeout = setTimeout(() => {
    console.error('Operation timed out.');
    browser?.close();
    process.exit(1);
  }, 30000);

  browser = await puppeteer.launch({
    // --no-sandbox: Ubuntu 24.04 runners block the unprivileged user namespaces Chrome's sandbox needs.
    args: ['--allow-file-access-from-files', '--no-sandbox'],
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

  const url = `file://${join(__dirname, './index.html')}`;
  console.log(`Navigating to ${url}...`);
  await page.goto(url);
}

main().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});
