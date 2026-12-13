// Run the packed CLI and the portable CLI as a user with no existing projects or agent settings.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const { version } = JSON.parse(readFileSync(join(root, 'packages/blip-core/package.json'), 'utf8'))
const tgz = join(root, 'dist', 'radar-blip-' + version + '.tgz')
const portable = join(root, 'dist', 'RADAR Tools', 'cli', 'radar-blip.mjs')
if (!process.env.npm_execpath || !existsSync(tgz)) throw new Error('Run npm run pack:tools then npm run verify:tools')
const dir = mkdtempSync(join(tmpdir(), 'radar-blip-package-'))
try {
  const cwd = join(dir, 'Demo project')
  const home = join(dir, 'Home')
  const claude = join(home, '.claude')
  const codex = join(home, '.codex')
  for (const path of [cwd, home]) mkdirSync(path)
  const env = { ...process.env, HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: claude, CODEX_HOME: codex,
    RADAR_BLIP_HOME: join(home, 'data'), GIT_CONFIG_GLOBAL: join(home, '.gitconfig') }
  const options = { cwd, env, encoding: 'utf8', windowsHide: true }
  writeFileSync(join(dir, 'package.json'), '{"name":"radar-local-test","private":true}')
  const install = execFileSync(process.execPath, [process.env.npm_execpath, 'install', '--ignore-scripts', '--no-fund',
    '--prefix', dir, '--workspaces=false', tgz], options)
  console.log(install.trim())
  const pkg = join(dir, 'node_modules', 'radar-blip')
  const cli = join(pkg, 'dist/cli/main.js')
  const run = (entry, ...args) => {
    const result = JSON.parse(execFileSync(process.execPath, [entry, ...args, '--json'], options))
    assert.equal(result.ok, true)
    return result.data
  }
  for (const entry of [cli, portable]) {
    assert.equal(execFileSync(process.execPath, [entry, '--version'], options).trim(), version)
    assert.equal(run(entry, 'setup', '--only', 'codex', '--dry-run').applied, false)
    assert.equal(existsSync(codex), false)
  }
  const skill = join(home, '.agents/skills/blip/SKILL.md')
  assert.equal(run(cli, 'setup', '--only', 'codex', '--yes').applied, true)
  assert.deepEqual(readFileSync(skill), readFileSync(join(pkg, 'skills/codex/blip/SKILL.md')))
  assert.equal(existsSync(claude), false)
  assert.equal(run(portable, 'setup', '--only', 'codex', '--yes').applied, false)
  assert.equal(run(portable, 'setup', '--only', 'claude', '--yes').applied, true)
  assert.deepEqual(readFileSync(join(claude, 'skills/blip/SKILL.md')), readFileSync(join(pkg, 'skills/claude/blip/SKILL.md')))
  assert.deepEqual(readFileSync(join(codex, 'prompts/blip.md')), readFileSync(join(pkg, 'skills/codex/blip.md')))
  assert.equal(run(cli, 'init', '--name', 'Sample', '--task', 'Show cache age').created, true)
  const brief = run(portable, 'brief')
  assert.equal(run(cli, 'next').results[0].task, 'Show cache age')
  const payload = { rev: brief.rev, now: 'Cache age is visible.', done: [1], add: [{ title: 'Support local times' }],
    decisions: ['Keep timestamps visible offline.'], verified: ['Opened the page without a connection.'] }
  writeFileSync(brief.payloadPath, JSON.stringify(payload))
  run(cli, 'sync', '--agent', 'Codex', '--file', brief.payloadPath)
  const updated = run(portable, 'brief')
  assert.notEqual(updated.rev, brief.rev)
  assert.equal(updated.tasks[0].title, 'Support local times')
  assert.match(updated.verified[0].text, /without a connection/)
  assert.equal(run(cli, 'recall', '--kind', 'decision', '--all').results[0].rev, updated.rev)
  const handoff = run(portable, 'handoff', '--mode', 'review').markdown
  assert.match(handoff, /Keep timestamps visible offline/)
  assert.match(handoff, /Leave all files untouched/)
  assert.match(handoff, /without a connection/)
  assert.equal(run(cli, 'brief').rev, updated.rev)
  console.log('Verified', version, 'package, portable commands, both integrations and a full session.')
} finally {
  // This exact, freshly allocated temporary directory belongs to this run.
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
}
