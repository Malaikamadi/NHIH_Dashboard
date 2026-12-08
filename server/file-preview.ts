import { unzipSync } from 'fflate'
import { HttpError } from './errors'
import { renderFile } from './live-room'

const officeEntry = /^(?:word\/document\.xml|xl\/(?:sharedStrings\.xml|worksheets\/sheet\d+\.xml)|ppt\/slides\/slide\d+\.xml)$/
const entities: Record<string,string> = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}

function xmlText(value: string) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (original,key: string) => {
    if (key[0] !== '#') return entities[key] ?? original
    const number = key[1].toLowerCase() === 'x' ? Number.parseInt(key.slice(2),16) : Number(key.slice(1))
    return number <= 0x10ffff ? String.fromCodePoint(number) : original
  })
}
function textNodes(xml: string) {
  return Array.from(xml.matchAll(/<(?:[\w-]+:)?t(?:\s[^>]*)?>([^<]*)<\/(?:[\w-]+:)?t>/g),
    match => xmlText(match[1])).join('')
}
function officeText(bytes: Buffer, extension: string) {
  let total = 0
  const archive = unzipSync(bytes,{filter(entry) {
    if (!officeEntry.test(entry.name)) return false
    total += entry.originalSize
    if (total > 4 * 1024 * 1024) throw new HttpError(422,'This Office file is too large to preview. You can still download it.')
    return true
  }})
  const read = (name: string) => Buffer.from(archive[name] ?? []).toString('utf8')
  if (extension==='docx') {
    return Array.from(read('word/document.xml').matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g),
      match => textNodes(match[0])).join('\n')
  }
  const entries = Object.keys(archive).sort((a,b) => a.localeCompare(b,'en',{numeric:true}))
  if (extension==='pptx') return entries.filter(name => name.startsWith('ppt/')).map((name,index) =>
    'Slide ' + (index+1) + '\n' + Array.from(read(name).matchAll(/<a:p(?:\s[^>]*)?>[\s\S]*?<\/a:p>/g),
      match => textNodes(match[0])).filter(Boolean).join('\n')).join('\n\n')
  const strings = Array.from(read('xl/sharedStrings.xml').matchAll(/<si(?:\s[^>]*)?>[\s\S]*?<\/si>/g), match => textNodes(match[0]))
  return entries.filter(name => name.startsWith('xl/worksheets/')).map((name,index) =>
    'Sheet ' + (index+1) + '\n' + Array.from(read(name).matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g), row =>
      Array.from(row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g), cell => {
        const value = cell[2]?.match(/<v>([^<]*)<\/v>/)?.[1]
        if (/\bt="s"/.test(cell[1]) && value !== undefined) return strings[Number(value)] ?? ''
        if (/\bt="inlineStr"/.test(cell[1])) return textNodes(cell[2] ?? '')
        return value === undefined ? '' : xmlText(value)
      }).join('\t')).join('\n')).join('\n\n')
}
function previewText(text: string) {
  const limit = 120000
  return {kind:'text',text:text.slice(0,limit),truncated:text.length>limit}
}

export async function filePreview(name: string, bytes: Buffer) {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  if (extension==='txt' || extension==='csv') return previewText(bytes.subarray(0,480000).toString('utf8'))
  if (['docx','xlsx','pptx'].includes(extension)) {
    try {
      const text = officeText(bytes,extension).trim()
      if (!text) throw new HttpError(422,'No text or cell values are available to preview. You can still download the file.')
      return {...previewText(text),office:true}
    } catch (error) {
      if (error instanceof HttpError) throw error
      throw new HttpError(422,'This Office file could not be previewed. You can still download it.')
    }
  }
  if (!['png','jpg','jpeg','webp','gif','pdf'].includes(extension)) {
    throw new HttpError(422,'Preview is unavailable for this file format. You can still download it.')
  }
  if (extension==='pdf' && bytes.toString('ascii',0,5)!=='%PDF-') throw new HttpError(422,'Invalid PDF file')
  const pages = extension==='gif' && /^(GIF87a|GIF89a)$/.test(bytes.toString('ascii',0,6))
    ? [{mime:'image/gif',bytes}] : await renderFile(new File([new Uint8Array(bytes)],name))
  return {kind:'images',pages:pages.map(page => 'data:' + page.mime + ';base64,' + page.bytes.toString('base64'))}
}
