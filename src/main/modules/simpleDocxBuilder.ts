import PizZip from 'pizzip'

export interface DocxParagraph {
  text: string
  bold?: boolean
  align?: 'left' | 'center' | 'right'
  sizeHalfPoints?: number
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`

const RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function paragraphToXml(p: DocxParagraph): string {
  const lines = p.text.split('\n')
  const runs = lines
    .map((line, i) => {
      const br = i > 0 ? '<w:br/>' : ''
      return `${br}<w:t xml:space="preserve">${escapeXml(line)}</w:t>`
    })
    .join('')
  const rPr: string[] = []
  if (p.bold) rPr.push('<w:b/>')
  rPr.push(`<w:sz w:val="${p.sizeHalfPoints ?? 24}"/>`)
  rPr.push(`<w:szCs w:val="${p.sizeHalfPoints ?? 24}"/>`)
  const align = p.align ?? 'left'
  return `<w:p><w:pPr><w:jc w:val="${align}"/><w:rPr>${rPr.join('')}</w:rPr></w:pPr><w:r><w:rPr>${rPr.join('')}</w:rPr>${runs}</w:r></w:p>`
}

/** Dung PizZip tu dong goi 1 file .docx toi thieu tu danh sach doan van ban, khong can file mau. */
export function buildSimpleDocx(paragraphs: DocxParagraph[]): Buffer {
  const body = paragraphs.map(paragraphToXml).join('')
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
${body}
<w:sectPr>
<w:pgSz w:w="11906" w:h="16838"/>
<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1417" w:header="0" w:footer="0" w:gutter="0"/>
</w:sectPr>
</w:body>
</w:document>`

  const zip = new PizZip()
  zip.file('[Content_Types].xml', CONTENT_TYPES)
  zip.file('_rels/.rels', RELS)
  zip.file('word/document.xml', documentXml)
  return zip.generate({ type: 'nodebuffer' })
}
