#!/usr/bin/env node
/**
 * Builds a single self-contained HTML file containing the whole app.
 *
 *   node demo/build.mjs   ->  the-honest-app-demo.html
 *
 * Everything is inlined (JS, CSS, fonts are system), so the file opens
 * from disk with no server, no network, and no build step. Handy for
 * showing people the product before a deploy exists.
 */

import { build } from 'esbuild'
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const tmp = path.join(root, '.demo-tmp')
rmSync(tmp, { recursive: true, force: true })
mkdirSync(tmp, { recursive: true })

// 1. Bundle the app, swapping Next's router for the hash-based shims.
console.log('Bundling…')
await build({
  entryPoints: [path.join(root, 'demo/entry.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  loader: { '.tsx': 'tsx', '.ts': 'ts' },
  define: {
    'process.env.NODE_ENV': '"production"',
    'process.env.NEXT_PUBLIC_SUPABASE_URL': '""',
    'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '""',
  },
  alias: {
    'next/link': path.join(root, 'demo/shims/next-link.tsx'),
    'next/navigation': path.join(root, 'demo/shims/next-navigation.tsx'),
  },
  tsconfig: path.join(root, 'tsconfig.json'),
  outfile: path.join(tmp, 'bundle.js'),
  logLevel: 'warning',
})

// 2. Compile Tailwind against the same sources.
console.log('Compiling CSS…')
execSync(
  `npx @tailwindcss/cli -i ${path.join(root, 'app/globals.css')} -o ${path.join(tmp, 'bundle.css')} --minify`,
  { cwd: root, stdio: 'inherit' }
)

const js = readFileSync(path.join(tmp, 'bundle.js'), 'utf8')
const css = readFileSync(path.join(tmp, 'bundle.css'), 'utf8')

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#12294d" />
<title>The Honest App — KL Food</title>
<style>${css}</style>
<style>
  html, body { margin: 0; padding: 0; }
  #root { min-height: 100dvh; }
</style>
</head>
<body>
<div id="root"></div>
<script>${js}</script>
</body>
</html>
`

const out = path.join(root, 'the-honest-app-demo.html')
writeFileSync(out, html)
rmSync(tmp, { recursive: true, force: true })

const kb = (html.length / 1024).toFixed(0)
console.log(`\nWrote ${path.relative(root, out)} — ${kb} KB, fully self-contained.`)
