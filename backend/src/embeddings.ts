import { gemini } from './gemini.js';

export const EMBEDDING_DIMENSIONS = 1536;

export async function embedDocument(text: string): Promise<number[]> {
  const response = await gemini.models.embedContent({
    model: 'gemini-embedding-001',
    contents: text,
    config: {
      taskType: 'RETRIEVAL_DOCUMENT',
      outputDimensionality: EMBEDDING_DIMENSIONS,
    },
  });

  const values = response.embeddings?.[0]?.values;

  if (!values || values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Gemini returned an invalid document embedding. Expected ${EMBEDDING_DIMENSIONS} dimensions.`,
    );
  }

  return values;
}

export async function embedQuery(text: string): Promise<number[]> {
  const response = await gemini.models.embedContent({
    model: 'gemini-embedding-001',
    contents: text,
    config: {
      taskType: 'RETRIEVAL_QUERY',
      outputDimensionality: EMBEDDING_DIMENSIONS,
    },
  });

  const values = response.embeddings?.[0]?.values;

  if (!values || values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Gemini returned an invalid query embedding. Expected ${EMBEDDING_DIMENSIONS} dimensions.`,
    );
  }

  return values;
}