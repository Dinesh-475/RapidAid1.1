import { NextRequest, NextResponse } from 'next/server'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

function extensionFromMime(mime: string) {
  if (mime.includes('png')) return 'png'
  if (mime.includes('webp')) return 'webp'
  if (mime.includes('gif')) return 'gif'
  return 'jpg'
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const fileDataUrl = typeof body?.fileDataUrl === 'string' ? body.fileDataUrl : ''
    const kind = String(body?.kind || 'registrations').replace(/[^a-z0-9_-]/gi, '').toLowerCase()

    if (!fileDataUrl.startsWith('data:image/')) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'A valid image data URL is required.' } },
        { status: 400 },
      )
    }

    const [meta, data] = fileDataUrl.split(',', 2)
    if (!meta || !data) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'Invalid image payload.' } },
        { status: 400 },
      )
    }

    const mimeMatch = meta.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64$/)
    if (!mimeMatch) {
      return NextResponse.json(
        { error: { code: 'BAD_REQUEST', message: 'Unsupported image format.' } },
        { status: 400 },
      )
    }

    const extension = extensionFromMime(mimeMatch[1])
    const buffer = Buffer.from(data, 'base64')
    const folderPath = path.join(process.cwd(), 'public', 'uploads', kind)
    await mkdir(folderPath, { recursive: true })

    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`
    const filePath = path.join(folderPath, fileName)
    await writeFile(filePath, buffer)

    return NextResponse.json(
      {
        item: {
          url: `/uploads/${kind}/${fileName}`,
        },
      },
      { status: 201 },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed'
    return NextResponse.json({ error: { code: 'REQUEST_FAILED', message } }, { status: 400 })
  }
}
