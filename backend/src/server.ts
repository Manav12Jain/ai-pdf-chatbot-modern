import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ingestPdf } from './ingestion.js';
import { ragGraph } from './rag-graph.js';

const app = Fastify({
    logger: true,
});

// Allow requests from the Next.js frontend
await app.register(cors, {
    origin: true,
});

// Enable PDF file uploads
await app.register(multipart, {
    limits: {
        fileSize: 20 * 1024 * 1024,
    },
});

// Health check
app.get('/health', async () => {
    return {
        status: 'ok',
        service: 'ai-pdf-chatbot-backend',
    };
});

// Chat endpoint
app.post('/api/chat', async (request, reply) => {
    const body = request.body as {
        question?: string;
        threadId?: string;
    };

    if (!body.question?.trim()) {
        return reply.code(400).send({
            error: 'Question is required.',
        });
    }

    if (!body.threadId?.trim()) {
        return reply.code(400).send({
            error: 'threadId is required.',
        });
    }

    try {
        const result = await ragGraph.invoke({
            question: body.question.trim(),
            threadId: body.threadId.trim(),
        });

        const sources = Array.from(
            new Map(
                result.documents.map((document) => {
                    const filename = document.metadata.filename ?? 'Unknown file';
                    const page = document.metadata.page ?? null;

                    return [
                        `${filename}-${page}`,
                        {
                            filename,
                            page,
                            similarity: document.similarity,
                        },
                    ];
                }),
            ).values(),
        );

        return {
            answer: result.answer,
            sources,
        };
    } catch (error) {
        request.log.error(error);

        return reply.code(500).send({
            error: 'Failed to process the question.',
        });
    }
});

// PDF upload and ingestion endpoint
app.post('/api/upload', async (request, reply) => {
    const file = await request.file();

    if (!file) {
        return reply.code(400).send({
            error: 'PDF file is required.',
        });
    }

    if (file.mimetype !== 'application/pdf') {
        return reply.code(400).send({
            error: 'Only PDF files are allowed.',
        });
    }

    const threadId = randomUUID();
    const filename = file.filename || 'document.pdf';

    const tempFilename = `${randomUUID()}.pdf`;
    const tempDir = path.join(process.cwd(), 'test-data');

    await mkdir(tempDir, { recursive: true });

    const tempPath = path.join(tempDir, tempFilename);

    try {
        const buffer = await file.toBuffer();

        await writeFile(tempPath, buffer);

        const result = await ingestPdf({
            filePath: tempPath,
            filename,
            threadId,
        });

        return {
            message: 'PDF uploaded and indexed successfully.',
            threadId,
            filename,
            chunksStored: result.chunksStored,
        };
    } catch (error) {
        request.log.error(error);

        return reply.code(500).send({
            error: 'Failed to process the PDF.',
        });
    } finally {
        try {
            await unlink(tempPath);
        } catch {
            // Temporary file may not exist if writing failed.
        }
    }
});

// Start server
const port = Number(process.env.PORT ?? 2024);

try {
    await app.listen({
        port,
        host: '127.0.0.1',
    });

    console.log(
        `Backend API running at http://127.0.0.1:${port}`,
    );
} catch (error) {
    app.log.error(error);
    process.exit(1);
}