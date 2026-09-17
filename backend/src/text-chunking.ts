import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import type { PdfPage } from './pdf-ingestion.js';

export interface TextChunk {
  content: string;
  pageNumber: number;
}

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 150,
});

export async function chunkPdfPages(
  pages: PdfPage[],
): Promise<TextChunk[]> {
  const chunks: TextChunk[] = [];

  for (const page of pages) {
    if (!page.text.trim()) {
      continue;
    }

    const pageChunks = await splitter.splitText(page.text);

    for (const content of pageChunks) {
      chunks.push({
        content,
        pageNumber: page.pageNumber,
      });
    }
  }

  return chunks;
}