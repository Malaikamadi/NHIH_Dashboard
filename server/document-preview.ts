import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { HttpError } from './errors'

const run = promisify(execFile)
const formats = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'])
const maxPdfBytes = 30 * 1024 * 1024
type PreviewDocument = { pdf: Buffer; pageCount: number }
type PreviewPage = { bytes: Buffer; mime: 'image/png' }
type PageCache = { bytes: number; ready: Map<number, PreviewPage>; pending: Map<number, Promise<PreviewPage>> }
const pageCaches = new WeakMap<PreviewDocument, PageCache>()
const maxCachedPageBytes = 6 * 1024 * 1024
const maxCachedPages = 24

export function isPaged(extension: string) {
  return formats.has(extension)
}

const documents = new Map<string, { expires: number; document: PreviewDocument }>()
const conversions = new Map<string, Promise<PreviewDocument>>()
let activePageRenders = 0

export async function inTempDirectory<T>(operation: (directory: string) => Promise<T>) {
  const directory = await mkdtemp(join(tmpdir(), 'nhih-document-'))
  try {
    return await operation(directory)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

async function convertDocument(extension: string, bytes: Buffer): Promise<PreviewDocument> {
  return inTempDirectory(async directory => {
    const pdfPath = join(directory, 'document.pdf')
    const source = join(directory, 'document.' + extension)
    await writeFile(source, bytes, { mode: 0o600 })
    if (extension !== 'pdf') {
      const profileDir = join(directory, 'profile')
      const profile = pathToFileURL(profileDir).href
      const profileSettings = join(profileDir, 'user')
      await mkdir(profileSettings, { recursive: true })
      await writeFile(join(profileSettings, 'registrymodifications.xcu'),
        '<oor:items xmlns:oor="http://openoffice.org/2001/registry"><item oor:path="/org.openoffice.Office.Common/Security/Scripting"><prop oor:name="MacroSecurityLevel" oor:op="fuse"><value>3</value></prop></item></oor:items>',
        { mode: 0o600 })
      let filter = 'pdf'
      if (['ppt', 'pptx'].includes(extension)) {
        filter = 'pdf:impress_pdf_Export:{"ExportHiddenSlides":{"type":"boolean","value":"true"}}'
      }
      if (['xls', 'xlsx'].includes(extension)) {
        filter = 'pdf:calc_pdf_Export:{"SinglePageSheets":{"type":"boolean","value":"true"}}'
      }
      await run('soffice', [
        '-env:UserInstallation=' + profile, '--headless', '--norestore',
        '--convert-to', filter, '--outdir', directory, source,
      ], { timeout: 30000, cwd: directory, env: {
        PATH: process.env.PATH, LANG: process.env.LANG,
        HOME: directory, TMPDIR: directory,
      } })
    }
    if ((await stat(pdfPath)).size > maxPdfBytes) {
      throw new HttpError(422, 'This document is too large to render in the viewer.')
    }
    const { stdout } = await run('pdfinfo', [pdfPath], {
      timeout: 10000,
      env: { ...process.env, LC_ALL: 'C' },
    })
    const pageCount = Number(stdout.match(/^Pages:\s+(\d+)\s*$/m)?.[1])
    if (!Number.isSafeInteger(pageCount) || pageCount < 1) {
      throw new HttpError(422, 'This document has no readable pages.')
    }
    return { pdf: extension === 'pdf' ? bytes : await readFile(pdfPath), pageCount }
  })
}

export function getPreviewDocument(extension: string, bytes: Buffer) {
  if (!isPaged(extension)) throw new HttpError(422, 'This file has no document pages.')
  if (extension === 'pdf' && bytes.toString('ascii', 0, 5) !== '%PDF-') {
    throw new HttpError(422, 'Invalid PDF file.')
  }
  const key = extension + ':' + createHash('sha256').update(bytes).digest('hex')
  const now = Date.now()
  for (const [id, entry] of documents) {
    if (entry.expires <= now) documents.delete(id)
  }
  const hit = documents.get(key)
  if (hit) {
    documents.delete(key)
    documents.set(key, hit)
    return Promise.resolve(hit.document)
  }
  const pending = conversions.get(key)
  if (pending) return pending
  if (conversions.size >= 2) throw new HttpError(503, 'The viewer is busy. Open the preview again in a moment.')
  const conversion = convertDocument(extension, bytes).then(document => {
    if (documents.size >= 4) {
      const oldest = documents.keys().next().value
      if (oldest !== undefined) documents.delete(oldest)
    }
    documents.set(key, { expires: Date.now() + 5 * 60 * 1000, document })
    return document
  }).catch(error => {
    if (error instanceof HttpError) throw error
    if (error?.code === 'ENOENT' && error.path === 'soffice') {
      throw new HttpError(503, 'Office preview is temporarily unavailable.')
    }
    throw new HttpError(422, 'This document could not be opened in the viewer.')
  }).finally(() => conversions.delete(key))
  conversions.set(key, conversion)
  return conversion
}

export async function renderPreviewPage(document: PreviewDocument, page: number, extension: string) {
  if (!Number.isSafeInteger(page) || page < 1 || page > document.pageCount) throw new HttpError(404, 'Page unavailable.')
  const spreadsheet = extension === 'xls' || extension === 'xlsx'
  const scale = spreadsheet ? 4400 : 1650
  const cache = pageCaches.get(document) ?? { bytes: 0, ready: new Map(), pending: new Map() }
  pageCaches.set(document, cache)
  const cached = cache.ready.get(page)
  if (cached) {
    cache.ready.delete(page)
    cache.ready.set(page, cached)
    return cached
  }
  const pending = cache.pending.get(page)
  if (pending) return pending
  if (activePageRenders >= 4) throw new HttpError(503, 'The viewer is busy. Try this page again.')
  activePageRenders++
  const render = inTempDirectory(async directory => {
    const pdfPath = join(directory, 'document.pdf')
    const output = join(directory, 'page')
    await writeFile(pdfPath, document.pdf, { mode: 0o600 })
    await run('pdftoppm', [
      '-f', String(page), '-l', String(page), '-singlefile',
      '-scale-to', String(scale), '-png', pdfPath, output,
    ], { timeout: 15000 })
    const bytes = await readFile(output + '.png')
    const result = {bytes,mime:'image/png'} satisfies PreviewPage
    if (bytes.length <= maxCachedPageBytes) {
      while (cache.ready.size >= maxCachedPages || cache.bytes + bytes.length > maxCachedPageBytes) {
        const oldest = cache.ready.entries().next().value
        if (!oldest) break
        cache.ready.delete(oldest[0])
        cache.bytes -= oldest[1].bytes.length
      }
      cache.ready.set(page, result)
      cache.bytes += bytes.length
    }
    return result
  }).catch(() => {
    throw new HttpError(422, 'This page could not be displayed.')
  }).finally(() => {
    activePageRenders--
    cache.pending.delete(page)
  })
  cache.pending.set(page, render)
  return render
}
