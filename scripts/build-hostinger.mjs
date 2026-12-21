import { spawnSync } from 'node:child_process'
import { cpSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'

function runNpm(args, directory = root) {
  const result = spawnSync(npm, args, {
    cwd: directory,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

if (!process.argv.includes('--installed')) {
  runNpm(['ci', '--include=dev'], resolve(root, 'client'))
  runNpm(['ci', '--include=dev'], resolve(root, 'server/server'))
}
runNpm(['run', 'generate'], resolve(root, 'server/server'))
runNpm(['run', 'build'], resolve(root, 'client'))
runNpm(['run', 'build'], resolve(root, 'server/server'))
cpSync(resolve(root, 'client/dist'), resolve(root, 'server/server/public'), { recursive: true })
console.log('Hostinger build complete.')
