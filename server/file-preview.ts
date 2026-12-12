import { unzipSync } from 'fflate'
import { execFile } from 'node:child_process'
import { readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { HttpError } from './errors'
import { renderFile } from './live-room'
import { isPaged, getPreviewDocument, renderPreviewPage, inTempDirectory } from './document-preview'

function workbookSheetNames(bytes: Buffer, pageCount: number) {
  try {
    const path = 'xl/workbook.xml'
    const archive = unzipSync(bytes, {
      filter: entry => entry.name === path && entry.originalSize <= 1024 * 1024,
    })
    const xml = Buffer.from(archive[path] ?? []).toString('utf8')
    const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' }
    const names = Array.from(xml.matchAll(/<(?:[\w-]+:)?sheet\s[^>]*?\bname=(?:"([^"]*)"|'([^']*)')/g),
      match => (match[1] ?? match[2]).replace(/&(amp|quot|apos|lt|gt);/g, (_, entity: string) => entities[entity]))
    if (names.length === pageCount) return names
  } catch {
    // The renderer can open some workbooks whose metadata cannot be read here.
  }
}

const run = promisify(execFile)
let renderingHeic = false

export async function filePreview(name: string, bytes: Buffer) {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  if (extension==='txt' || extension==='csv') return {kind:extension,text:bytes.toString('utf8').replace(/^\uFEFF/, '')}
  if (isPaged(extension)) {
    const document = await getPreviewDocument(extension, bytes)
    const sheetNames = extension === 'xlsx' ? workbookSheetNames(bytes, document.pageCount) : undefined
    // Small first pages can arrive with the metadata, avoiding another round trip.
    const page = await renderPreviewPage(document, 1, extension).catch(() => undefined)
    const firstPage = page && page.bytes.length <= 350 * 1024
      ? 'data:' + page.mime + ';base64,' + page.bytes.toString('base64')
      : undefined
    return {kind:'document',pageCount:document.pageCount,sheetNames,firstPage}
  }
  if (extension==='heic') {
    if (renderingHeic) throw new HttpError(503, 'The image viewer is busy. Try again in a moment.')
    renderingHeic = true
    try {
      return await inTempDirectory(async directory => {
        const source = join(directory, 'image.heic')
        const target = join(directory, 'image.jpg')
        await writeFile(source, bytes, { mode: 0o600 })
        await run('heif-convert', [source, target], { timeout: 15000 })
        const outputs = (await readdir(directory)).filter(file=>/^image(?:-\d+)?\.jpg$/.test(file))
          .sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
        const sizes = await Promise.all(outputs.map(file=>stat(join(directory,file))))
        if (!outputs.length || sizes.reduce((sum,file)=>sum+file.size,0)>20*1024*1024) {
          throw new HttpError(422, 'This HEIC image is too large to preview.')
        }
        const pages = await Promise.all(outputs.map(async file =>
          'data:image/jpeg;base64,'+(await readFile(join(directory,file))).toString('base64')))
        return {kind:'images',pages}
      })
    } catch (error) {
      if (error instanceof HttpError) throw error
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new HttpError(503, 'HEIC preview is temporarily unavailable.')
      throw new HttpError(422, 'This HEIC image could not be displayed.')
    } finally {
      renderingHeic = false
    }
  }
  if (!['png','jpg','jpeg','webp','gif'].includes(extension)) {
    throw new HttpError(422,'Preview is unavailable for this file format. You can still download it.')
  }
  const pages = extension==='gif' && /^(GIF87a|GIF89a)$/.test(bytes.toString('ascii',0,6))
    ? [{mime:'image/gif',bytes}] : await renderFile(new File([new Uint8Array(bytes)],name))
  return {kind:'images',pages:pages.map(page => 'data:' + page.mime + ';base64,' + page.bytes.toString('base64'))}
}
