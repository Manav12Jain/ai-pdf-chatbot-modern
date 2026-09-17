import { parsePdf } from './pdf-ingestion.js';
import { chunkPdfPages } from './text-chunking.js';
import { embedDocument } from './embeddings.js';
import { storeDocuments, type StoredDocument } from './vector-store.js';

export interface IngestPdfOptions {
  filePath: string;
  filename: string;
  threadId: string;
}

export async function ingestPdf(
  options: IngestPdfOptions,
): Promise<{ chunksStored: number }> {
  const { filePath, filename, threadId } = options;

  // 1. Extract text from the PDF
  const pdf = await parsePdf(filePath);

  // 2. Split the pages into smaller chunks
  const chunks = await chunkPdfPages(pdf.pages);

  if (chunks.length === 0) {
    throw new Error('The PDF did not contain any usable text.');
  }

  // 3. Generate an embedding for every chunk
  const documents: StoredDocument[] = [];

  for (const chunk of chunks) {
    const embedding = await embedDocument(chunk.content);

    documents.push({
      content: chunk.content,
      embedding,
      metadata: {
        filename,
        source: filename,
        page: chunk.pageNumber,
        threadId,
      },
    });
  }

  // 4. Store all chunks and embeddings in Supabase
  await storeDocuments(documents);

  return {
    chunksStored: documents.length,
  };
}