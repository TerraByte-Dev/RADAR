// Package the same CLI and three skill files the desktop app carries for use without Electron.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const base = join(root, 'packages', 'blip-core')
const { version } = JSON.parse(readFileSync(join(base, 'package.json'), 'utf8'))
const output = join(root, 'dist')
const dest = join(output, 'RADAR Tools')
const cli = join(dest, 'cli', 'radar-blip.mjs')
const skills = ['claude/blip/SKILL.md', 'codex/blip.md', 'codex/blip/SKILL.md']
mkdirSync(dirname(cli), { recursive: true })
copyFileSync(join(root, 'resources', 'cli', 'radar-blip.mjs'), cli)
assert.equal(execFileSync(process.execPath, [cli, '--version'], { encoding: 'utf8' }).trim(), version)
for (const path of skills) {
  const target = join(dest, 'skills', path)
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(join(base, 'skills', path), target)
  assert.deepEqual(readFileSync(target), readFileSync(join(root, 'skills', path)))
}
copyFileSync(join(base, 'README.md'), join(dest, 'README.md'))
copyFileSync(join(root, 'LICENSE'), join(dest, 'LICENSE'))
copyFileSync(join(root, 'node_modules', 'yaml', 'LICENSE'), join(dest, 'LICENSE-yaml'))
writeFileSync(join(dest, 'radar-blip.cmd'), '@echo off\r\nnode "%~dp0cli\\radar-blip.mjs" %*\r\n')
const sh = join(dest, 'radar-blip')
writeFileSync(sh, '#!/bin/sh\nexec node "$(dirname "$0")/cli/radar-blip.mjs" "$@"\n')
chmodSync(sh, 0o755)
if (!process.env.npm_execpath) throw new Error('Run with npm run pack:tools')
const packed = execFileSync(process.execPath, [
  process.env.npm_execpath, 'pack', '--ignore-scripts', '--json', '--workspaces=false', '--pack-destination', output
], { cwd: base, encoding: 'utf8' })
const [tar] = JSON.parse(packed)
assert.equal(tar.version, version)
for (const name of ['dist/cli/main.js', 'dist/memory.js', ...skills.map((s) => 'skills/' + s)]) {
  assert.ok(tar.files.some((f) => f.path === name), 'npm tarball is missing ' + name)
}
console.log('Portable commands and skills in', dest)
console.log('Package', join(output, tar.filename), tar.integrity)
