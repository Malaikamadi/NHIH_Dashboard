import { unzipSync } from 'fflate'
import { execFile } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { HttpError } from './errors'
import { renderFile } from './live-room'
import { isPaged, getPreviewDocument, inTempDirectory } from './document-preview'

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

export async function filePreview(name: string, bytes: Buffer) {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  if (extension==='txt' || extension==='csv') return {kind:extension,text:bytes.toString('utf8').replace(/^\uFEFF/, '')}
  if (isPaged(extension)) {
    const document = await getPreviewDocument(extension, bytes)
    const sheetNames = extension === 'xlsx' ? workbookSheetNames(bytes, document.pageCount) : undefined
    return {kind:'document',pageCount:document.pageCount,sheetNames}
  }
  if (extension==='heic') {
    try {
      return await inTempDirectory(async directory => {
        const source = join(directory, 'image.heic')
        const target = join(directory, 'image.jpg')
        await writeFile(source, bytes, { mode: 0o600 })
        await promisify(execFile)('heif-convert', [source, target], { timeout: 15000 })
        const image = await readFile(target)
        return {kind:'images',pages:['data:image/jpeg;base64,' + image.toString('base64')]}
      })
    } catch {
      throw new HttpError(422, 'This HEIC image could not be displayed.')
    }
  }
  if (!['png','jpg','jpeg','webp','gif'].includes(extension)) {
    throw new HttpError(422,'Preview is unavailable for this file format. You can still download it.')
  }
  const pages = extension==='gif' && /^(GIF87a|GIF89a)$/.test(bytes.toString('ascii',0,6))
    ? [{mime:'image/gif',bytes}] : await renderFile(new File([new Uint8Array(bytes)],name))
  return {kind:'images',pages:pages.map(page => 'data:' + page.mime + ';base64,' + page.bytes.toString('base64'))}
}
