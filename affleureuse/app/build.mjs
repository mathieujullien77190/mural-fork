// Fabrique l'application Android : la page en un seul fichier, puis l'APK, avec le kit Android de la machine, sans Gradle.
// `npm run app`. Signée avec la clé de développement de la machine : la même à chaque fois, sinon le téléphone refuse la mise à jour.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const sdk = process.env.ANDROID_HOME
if (!sdk) throw new Error('ANDROID_HOME absent : il faut le kit Android')
const newest = (dir, pattern) => join(dir, readdirSync(dir).filter((f) => pattern.test(f)).sort((a, b) => parseInt(b.replace(/\D+/, ''), 10) - parseInt(a.replace(/\D+/, ''), 10))[0])
const tools = newest(join(sdk, 'build-tools'), /^3[56]\.\d+\.\d+$/)
const platform = join(newest(join(sdk, 'platforms'), /^android-\d+$/), 'android.jar')
const win = process.platform === 'win32'
const java = (jar, main, ...args) => execFileSync('java', ['-cp', join(tools, 'lib', jar), main, ...args], { stdio: 'inherit' })
const tool = (name, ...args) => execFileSync(join(tools, win ? `${name}.exe` : name), args, { stdio: 'inherit' })

const work = mkdtempSync(join(tmpdir(), 'affleureuse-'))
try {
  // la page : un seul script ordinaire, les modules ne se chargent pas depuis un fichier
  const out = await build({
    configFile: false, logLevel: 'warn', root: here('..'),
    build: { write: false, target: 'es2022', lib: { entry: here('../src/app/main.ts'), name: 'app', formats: ['iife'] } },
  })
  const code = [out].flat()[0].output.find((o) => o.type === 'chunk').code
  const source = readFileSync(here('index.html'), 'utf8')
  const tag = /<script type="module"[^>]*><\/script>/
  if (!tag.test(source)) throw new Error('index.html : script absent')
  const html = source.replace(tag, () => `<script>${code.replaceAll('</script', '<\\/script')}</script>`)
  mkdirSync(join(work, 'assets'))
  writeFileSync(join(work, 'assets/index.html'), html)

  const version = JSON.parse(readFileSync(here('version.json'), 'utf8')).version
  tool('aapt2', 'compile', '--dir', here('android/res'), '-o', join(work, 'res.zip'))
  tool('aapt2', 'link', '-I', platform, '--manifest', here('android/AndroidManifest.xml'), '-A', join(work, 'assets'), '--version-code', String(version), '--version-name', String(version), '-o', join(work, 'raw.apk'), join(work, 'res.zip'))
  mkdirSync(join(work, 'classes'))
  execFileSync('javac', ['-Xlint:-options', '-encoding', 'UTF-8', '--release', '11', '-classpath', platform, '-d', join(work, 'classes'), here('android/src/mural/affleureuse/Main.java')], { stdio: 'inherit' })
  const classes = readdirSync(join(work, 'classes'), { recursive: true }).filter((f) => f.endsWith('.class')).map((f) => join(work, 'classes', f))
  java('d8.jar', 'com.android.tools.r8.D8', '--release', '--min-api', '26', '--lib', platform, '--output', work, ...classes)
  execFileSync('jar', ['--update', '--file', join(work, 'raw.apk'), '-C', work, 'classes.dex'], { stdio: 'inherit' })
  tool('zipalign', '-f', '4', join(work, 'raw.apk'), join(work, 'flat.apk'))
  const key = join(homedir(), '.android/debug.keystore')
  if (!existsSync(key)) throw new Error(`clé absente : ${key}`)
  const apk = here('table-affleureuse.apk')
  java('apksigner.jar', 'com.android.apksigner.ApkSignerTool', 'sign', '--ks', key, '--ks-pass', 'pass:android', '--v4-signing-enabled', 'false', '--out', apk, join(work, 'flat.apk'))
  java('apksigner.jar', 'com.android.apksigner.ApkSignerTool', 'verify', apk)
  console.log(`version ${version} : ${Math.round(statSync(apk).size / 1024)} Ko`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
