/**
 * Prepares a release: picks the next version from the commits since the last tag, updates
 * package.json and CHANGELOG.md, and commits them. It doesn't push. CI tags and publishes once the commit is on main.
 * Run with: npm run release [major|minor|patch]
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

const run = (command: string, args: string[]) =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

const level = process.argv[2]
if (level && !['major', 'minor', 'patch'].includes(level)) {
  throw new Error(`Unknown bump "${level}". Use major, minor or patch, or leave it out.`)
}

if (run('git', ['status', '--porcelain']))
  throw new Error('The working tree has changes. Commit or stash them first.')

const bump = level ? ['--bump', level] : []
const tag = run('npx', ['git-cliff', ...bump, '--bumped-version'])
const version = tag.replace(/^v/, '')

// npm refuses to set the version it already has, as on the first release.
if (version !== process.env.npm_package_version)
  run('npm', ['version', version, '--no-git-tag-version'])
// --prepend needs the file to exist; this creates it on the first release and leaves it alone after.
appendFileSync('CHANGELOG.md', '')
run('npx', ['git-cliff', '--tag', tag, '--unreleased', '--prepend', 'CHANGELOG.md'])
run('git', ['add', 'package.json', 'package-lock.json', 'CHANGELOG.md'])
run('git', ['commit', '-m', `chore: release ${tag}`])

console.log(`Committed ${tag}. Once it is on main, CI tags it and publishes the release.`)
