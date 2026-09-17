import { supabase } from './supabase.js';
import { embedDocument, embedQuery } from './embeddings.js';

export interface DocumentMetadata {
  source?: string;
  filename?: string;
  page?: number;
  threadId: string;
  [key: string]: unknown;
}

export interface StoredDocument {
  content: string;
  metadata: DocumentMetadata;
  embedding: number[];
}

export interface RetrievedDocument {
  id: string;
  content: string;
  metadata: DocumentMetadata;
  similarity: number;
}

export async function storeDocument(
  content: string,
  metadata: DocumentMetadata,
): Promise<void> {
  const embedding = await embedDocument(content);

  const { error } = await supabase.from('documents').insert({
    content,
    metadata,
    embedding,
  });

  if (error) {
    throw new Error(`Failed to store document: ${error.message}`);
  }
}

export async function storeDocuments(
  documents: StoredDocument[],
): Promise<void> {
  if (documents.length === 0) {
    return;
  }

  const rows = documents.map((document) => ({
    content: document.content,
    metadata: document.metadata,
    embedding: document.embedding,
  }));

  const { error } = await supabase.from('documents').insert(rows);

  if (error) {
    throw new Error(`Failed to store documents: ${error.message}`);
  }
}

export async function searchDocuments(
  query: string,
  threadId: string,
  matchCount = 3,
): Promise<RetrievedDocument[]> {
  const normalizedQuery = query.toLowerCase().trim();

  const searchQueries: string[] = [query];

  // Comparison questions often contain multiple concepts.
  // Search each concept separately so retrieval does not favor only one side.
  const differenceMatch = normalizedQuery.match(
    /difference between (.+?) and (.+?)(?:\?|$)/i,
  );

  if (differenceMatch) {
    const firstConcept = differenceMatch[1].trim();
    const secondConcept = differenceMatch[2].trim();

    if (firstConcept && secondConcept) {
      searchQueries.push(firstConcept);
      searchQueries.push(secondConcept);
    }
  }

  const compareMatch = normalizedQuery.match(
    /(?:compare|contrast) (.+?) (?:and|with|to) (.+?)(?:\?|$)/i,
  );

  if (compareMatch) {
    const firstConcept = compareMatch[1].trim();
    const secondConcept = compareMatch[2].trim();

    if (firstConcept && secondConcept) {
      searchQueries.push(firstConcept);
      searchQueries.push(secondConcept);
    }
  }

  const vsMatch = normalizedQuery.match(
    /(.+?)\s+(?:vs\.?|versus)\s+(.+?)(?:\?|$)/i,
  );

  if (vsMatch) {
    const firstConcept = vsMatch[1].trim();
    const secondConcept = vsMatch[2].trim();

    if (firstConcept && secondConcept) {
      searchQueries.push(firstConcept);
      searchQueries.push(secondConcept);
    }
  }

  const uniqueQueries = [...new Set(searchQueries)];

  const results = await Promise.all(
    uniqueQueries.map(async (searchQuery) => {
      const queryEmbedding = await embedQuery(searchQuery);

      const { data, error } = await supabase.rpc('match_documents', {
        query_embedding: queryEmbedding,
        match_count: matchCount,
        filter: {
          threadId,
        },
      });

      if (error) {
        throw new Error(
          `Failed to search documents: ${error.message}`,
        );
      }

      return (data ?? []) as RetrievedDocument[];
    }),
  );

  // Merge results from all searches and remove duplicate chunks.
  const documentsById = new Map<string, RetrievedDocument>();

  for (const documents of results) {
    for (const document of documents) {
      const existing = documentsById.get(document.id);

      if (!existing || document.similarity > existing.similarity) {
        documentsById.set(document.id, document);
      }
    }
  }

  const mergedDocuments = [...documentsById.values()];

  mergedDocuments.sort(
    (a, b) => b.similarity - a.similarity,
  );

  // Normal questions keep the original top-k behavior.
  // Comparison questions can use more context because they contain
  // multiple concepts that need to be represented.
  const resultLimit =
    uniqueQueries.length > 1
      ? Math.max(matchCount * uniqueQueries.length, 6)
      : matchCount;

  return mergedDocuments.slice(0, resultLimit);
}