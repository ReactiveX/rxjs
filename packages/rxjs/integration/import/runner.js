const path = require('path');
const { spawn } = require('child_process');
const projectRoot = process.cwd();
const rxjsRoot = path.join(__dirname, '../../');
const rxjsObservableRoot = path.join(__dirname, '../../../observable');
const fixturesDirectory = path.join(__dirname, 'fixtures');
const rxjsVersion = require(path.join(rxjsRoot, 'package.json')).version;
const tgzPath = path.join(rxjsRoot, `rxjs-${rxjsVersion}.tgz`);
const rxjsObservableTgzPath = path.join(rxjsObservableRoot, `rxjs-observable-${rxjsVersion}.tgz`);

// These are the fixtures to run the import test against
// they map to directories in the fixtures directory
const FIXTURES = [
  //
  'commonjs',
  'esm',
  'browser',
  'vite-bundle',
  'webpack-bundle',
];

/**
 * Executes a command in a child process and streams the output to the console
 * @param {string} cmd The command to execute
 * @param {string} cwd The working directory to execute the command in
 * @returns a promise that resolves when the command completes
 */
function execAsync(cmd, cwd = '.') {
  return new Promise((resolve, reject) => {
    console.log(`${cwd}$ ${cmd}`);

    // Split the cmd into base command and arguments for spawn
    const [command, ...args] = cmd.split(' ');
    // Never let one fixture hang the whole run (e.g. a stuck browser download).
    const child = spawn(command, args, { cwd, shell: true, timeout: 5 * 60 * 1000, killSignal: 'SIGKILL' });

    // Stream child process stdout to the console
    child.stdout.on('data', (data) => {
      process.stdout.write(data);
    });

    // Stream child process stderr to the console
    child.stderr.on('data', (data) => {
      process.stderr.write(data);
    });

    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Command failed with exit code ${code}`));
      } else {
        resolve({ code });
      }
    });

    child.on('error', (error) => {
      reject(error);
    });
  });
}

async function main() {
  try {
    console.log('Building and packaging @rxjs/observable...');
    try {
      await execAsync('pnpm run build && pnpm pack', rxjsObservableRoot);
    } catch (err) {
      console.error('❌ Failed to build and package @rxjs/observable!');
      console.error(err);
      throw err;
    }
    console.log('Building and packaging RxJS...');
    try {
      await execAsync('pnpm run build && pnpm pack', rxjsRoot);
    } catch (err) {
      console.error('❌ Failed to build and package RxJS!');
      console.error(err);
      throw err;
    }

    // We want to allow all of the fixtures to run, so we don't want to throw
    // instead we want to collect the failed fixtures and throw at the end
    const failedFixtures = [];

    for (const fixtureName of FIXTURES) {
      const fixturePath = path.join(fixturesDirectory, fixtureName);

      try {
        console.log('\n');
        console.log(`Running ${fixtureName}...`);

        // Install both local tarballs together so the unpublished @rxjs/observable resolves locally.
        await execAsync(`npm install --no-save --no-package-lock ${rxjsObservableTgzPath} ${tgzPath}`, fixturePath);
        await execAsync('npm test', fixturePath);
        console.log(`✅ ${fixtureName} import test passed!`);
      } catch (err) {
        console.error(`❌ ${fixtureName} import test failed!`);
        console.error(err);

        // This fixture failed, so add it to the failed fixtures list
        failedFixtures.push(fixtureName);
      } finally {
        try {
          await execAsync('rm -rf ./node_modules ./package-lock.json', fixturePath);
        } catch (err) {
          console.warn('fixtured not cleaned up', err);
        }
      }
    }

    if (failedFixtures.length) {
      // If any of the fixtures failed, throw an error
      throw new Error(`${failedFixtures.length} fixture(s) failed!`);
    }
  } finally {
    await execAsync(`rm ${tgzPath}`, projectRoot);
    await execAsync(`rm ${rxjsObservableTgzPath}`, rxjsObservableRoot);
  }
}

main();
