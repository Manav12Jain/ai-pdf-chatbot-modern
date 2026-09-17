import { readFile } from 'node:fs/promises';
import { PDFParse } from 'pdf-parse';

export interface PdfPage {
  pageNumber: number;
  text: string;
}

export interface ParsedPdf {
  totalPages: number;
  pages: PdfPage[];
}

export async function parsePdf(filePath: string): Promise<ParsedPdf> {
  const data = await readFile(filePath);

  const parser = new PDFParse({ data });

  try {
    const textResult = await parser.getText();
    const infoResult = await parser.getInfo({
      parsePageInfo: true,
    });

    const pages: PdfPage[] = (textResult.pages ?? []).map((page, index) => ({
      pageNumber: page.num ?? index + 1,
      text: page.text.trim(),
    }));

    return {
      totalPages: infoResult.total,
      pages,
    };
  } finally {
    await parser.destroy();
  }
}