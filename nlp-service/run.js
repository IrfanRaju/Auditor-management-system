const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const venvPython = process.platform === 'win32'
  ? path.join(__dirname, '.venv', 'Scripts', 'python.exe')
  : path.join(__dirname, '.venv', 'bin', 'python');
const python = process.env.PYTHON || (fs.existsSync(venvPython) ? venvPython : 'python');
const port = process.env.NLP_PORT || '8001';
const serviceUrl = `http://127.0.0.1:${port}`;

async function isCompatibleServiceRunning() {
  try {
    const health = await fetch(`${serviceUrl}/health`, { signal: AbortSignal.timeout(1000) });
    if (!health.ok || !(await health.json()).ok) return false;
    const response = await fetch(`${serviceUrl}/classify-question`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'How many auditors are assigned today?' }),
      signal: AbortSignal.timeout(1000),
    });
    const result = await response.json();
    return response.ok && typeof result.intent === 'string';
  } catch {
    return false;
  }
}

async function start() {
  if (await isCompatibleServiceRunning()) {
    console.log(`Compatible NLP service already running at ${serviceUrl}`);
    return;
  }

  const child = spawn(
    python,
    ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', port],
    { cwd: __dirname, stdio: 'inherit', shell: false },
  );
  let spawnFailed = false;
  child.on('error', (error) => {
    spawnFailed = true;
    console.error(`Could not start the NLP service with "${python}": ${error.message}`);
    console.error('Install nlp-service requirements.txt into nlp-service/.venv and try again.');
  });
  child.on('exit', (code) => {
    if (code !== 0) {
      console.error('NLP service exited. Check Python and nlp-service requirements.txt.');
    }
    process.exitCode = spawnFailed || code === null ? 1 : code;
  });
}

start().catch((error) => {
  console.error(`NLP service startup check failed: ${error.message}`);
  process.exitCode = 1;
});
