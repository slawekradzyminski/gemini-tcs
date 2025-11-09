import { NextResponse } from 'next/server';
import { saveUpload, UploadError, MAX_FILES_PER_REQUEST } from '@/lib/server/uploads';

export const runtime = 'nodejs';

export const POST = async (request: Request) => {
  try {
    const formData = await request.formData();
    const files = formData.getAll('files').filter((entry): entry is File => entry instanceof File);

    if (files.length === 0) {
      throw new UploadError('Attach at least one file to continue.');
    }
    if (files.length > MAX_FILES_PER_REQUEST) {
      throw new UploadError(`Upload up to ${MAX_FILES_PER_REQUEST} files at a time.`);
    }

    const uploads = [];
    for (const file of files) {
      const saved = await saveUpload(file);
      uploads.push(saved);
    }

    return NextResponse.json({ uploads });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error(error);
    return NextResponse.json({ error: 'Upload failed. Try again shortly.' }, { status: 500 });
  }
}
