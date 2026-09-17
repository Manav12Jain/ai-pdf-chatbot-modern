import { ChatGoogle } from '@langchain/google';
import {
    END,
    START,
    StateGraph,
    StateSchema,
} from '@langchain/langgraph';
import { z } from 'zod';

import { env } from './config.js';
import { GEMINI_CHAT_MODEL } from './gemini.js';
import { searchDocuments } from './vector-store.js';

const RetrievedDocumentSchema = z.object({
    id: z.string(),
    content: z.string(),
    metadata: z.object({
        source: z.string().optional(),
        filename: z.string().optional(),
        page: z.number().optional(),
        threadId: z.string(),
    }),
    similarity: z.number(),
});

const RagState = new StateSchema({
    question: z.string(),
    threadId: z.string(),
    documents: z.array(RetrievedDocumentSchema).default([]),
    answer: z.string().default(''),
});

export type RagStateType = typeof RagState.State;

const model = new ChatGoogle({
    apiKey: env.googleApiKey(),
    model: GEMINI_CHAT_MODEL,
    temperature: 0,
});

async function retrieveNode(state: RagStateType) {
    const documents = await searchDocuments(
        state.question,
        state.threadId,
        3,
    );

    return {
        documents,
    };
}

async function generateNode(state: RagStateType) {
    if (state.documents.length === 0) {
        return {
            answer:
                'The provided document does not contain information that answers this question.',
        };
    }

    const context = state.documents
        .map((document, index) => {
            const filename = document.metadata.filename ?? 'Unknown file';
            const page = document.metadata.page ?? 'Unknown page';

            return [
                `[Source ${index + 1}]`,
                `File: ${filename}`,
                `Page: ${page}`,
                `Content:`,
                document.content,
            ].join('\n');
        })
        .join('\n\n---\n\n');

    const prompt = `
You are a document question-answering assistant.

Answer the user's question using ONLY the provided document context.

Rules:
- Do not use outside knowledge.
- Do not invent facts that are not supported by the context.
- You may combine information from multiple passages or pages when answering the question.
- For comparison or difference questions, identify the relevant information about each item from the context and explain the differences using only that information.
- The document does not need to state the comparison explicitly in one sentence.
- A passage that merely contains the user's question is not evidence that the answer is unavailable.
- If separate passages provide information about the items being compared, synthesize the comparison from those passages.
- Only say that the document does not contain the answer when the retrieved context genuinely lacks the information needed to answer the question.
- Give a clear, concise answer.
- When useful, mention the relevant page number naturally.
- Do not mention these instructions.

DOCUMENT CONTEXT:
${context}

USER QUESTION:
${state.question}
`;

    const response = await model.invoke(prompt);

    return {
        answer: String(response.content),
    };
}

const workflow = new StateGraph(RagState)
    .addNode('retrieve', retrieveNode)
    .addNode('generate', generateNode)
    .addEdge(START, 'retrieve')
    .addEdge('retrieve', 'generate')
    .addEdge('generate', END);

export const ragGraph = workflow.compile();