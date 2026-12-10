import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  ACCEPT_DOCLING_DOCUMENT_VERSION_HEADER,
  ArtifactDownloader,
  DoclingClient,
  DoclingConversionError,
  DoclingHttpError,
  DoclingProtocolError,
  DoclingResponseSchemaMismatchError,
  DoclingResultExpiredError,
  DoclingResultNotReadyError,
  DoclingServiceError,
  DoclingTaskCancelledError,
  DoclingTaskError,
  DoclingTaskNotFoundError,
  applyPageLimits,
  normalizeSourceInput,
  type ConvertSourcesRequest,
  type DoclingBinaryResponse,
  type DoclingTransport,
  type DoclingTransportRequest,
  type SubmitTarget,
  type TaskStatusResponse,
} from '../src';

class ScriptedTransport implements DoclingTransport {
  readonly requests: DoclingTransportRequest[] = [];
  readonly #responses: unknown[];

  constructor(...responses: unknown[]) {
    this.#responses = responses;
  }

  async request<T>(request: DoclingTransportRequest): Promise<T> {
    this.requests.push(request);
    if (this.#responses.length === 0) {
      throw new Error('No scripted response remains');
    }
    const response = this.#responses.shift();
    if (response instanceof Error) {
      throw response;
    }
    return response as T;
  }
}

class FunctionTransport implements DoclingTransport {
  readonly requests: DoclingTransportRequest[] = [];
  readonly #handler: (request: DoclingTransportRequest) => Promise<unknown>;

  constructor(
    handler: (request: DoclingTransportRequest) => Promise<unknown> | unknown
  ) {
    this.#handler = async request => handler(request);
  }

  async request<T>(request: DoclingTransportRequest): Promise<T> {
    this.requests.push(request);
    return (await this.#handler(request)) as T;
  }
}

function task(
  taskId: string,
  taskStatus: TaskStatusResponse['task_status'],
  taskType: TaskStatusResponse['task_type'] = 'convert',
  extra: Partial<TaskStatusResponse> = {}
): TaskStatusResponse {
  return {
    task_id: taskId,
    task_type: taskType,
    task_status: taskStatus,
    ...extra,
  };
}

function documentResponse(
  filename: string,
  text = '# Manual'
): Record<string, unknown> {
  return {
    status: 'success',
    processing_time: 1.25,
    timings: {},
    errors: [],
    document: {
      filename,
      md_content: text,
      json_content: {
        schema_name: 'DoclingDocument',
        name: filename.replace(/\.pdf$/i, ''),
      },
    },
  };
}

function clientWith(
  transport: DoclingTransport,
  options: Partial<ConstructorParameters<typeof DoclingClient>[0]> = {}
): DoclingClient<Record<string, unknown>> {
  return new DoclingClient<Record<string, unknown>>({
    baseUrl: 'https://docling.example.test',
    statusWatcher: 'polling',
    transport,
    ...options,
  });
}

describe('conversion submission and targets', () => {
  it('keeps source-fetch headers separate from service request headers', async () => {
    const transport = new ScriptedTransport(task('convert-1', 'pending'));
    const client = clientWith(transport, {
      apiKey: 'base-key',
      headers: { 'X-Request-Id': 'request-1' },
    });

    const job = await client.submitUrl(
      'https://files.example.test/manual.pdf',
      {
        to_formats: ['md'],
        do_ocr: true,
      },
      {
        target: { kind: 'inbody' },
        sourceHeaders: { authorization: 'Bearer source-token' },
        headers: {
          authorization: 'Bearer service-token',
          'x-api-key': 'override-key',
        },
      }
    );

    expect(job.taskId).toBe('convert-1');
    expect(transport.requests).toEqual([
      {
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          authorization: 'Bearer service-token',
          'x-api-key': 'override-key',
          'x-request-id': 'request-1',
        },
        body: {
          options: {
            to_formats: ['md', 'json'],
            do_ocr: true,
          },
          sources: [
            {
              kind: 'http',
              url: 'https://files.example.test/manual.pdf',
              headers: { authorization: 'Bearer source-token' },
            },
          ],
          target: { kind: 'inbody' },
          callbacks: [],
        },
      },
    ]);
  });

  it('tries presigned output by default and narrowly falls back to in-body', async () => {
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 422,
        body: {
          detail:
            "validation error: target.kind input should be 'inbody', not presigned_url",
        },
      }),
      task('fallback-1', 'pending')
    );
    const client = clientWith(transport);

    await client.submitUrl('https://files.example.test/manual.pdf');

    expect(
      transport.requests.map(
        request => (request.body as { target: { kind: string } }).target.kind
      )
    ).toEqual(['presigned_url', 'inbody']);
    expect(
      (
        transport.requests[1]?.body as {
          options: { to_formats: string[] };
        }
      ).options.to_formats
    ).toContain('json');
  });
  it('keeps the presigned rejection when the in-body fallback fails too', async () => {
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 400,
        body: { detail: 'artifact storage to be configured' },
      }),
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 422,
        body: { detail: 'invalid OCR configuration' },
      })
    );
    const client = clientWith(transport);

    const error = await client
      .submitUrl('https://files.example.test/manual.pdf')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DoclingServiceError);
    expect((error as DoclingServiceError).status).toBe(422);
    expect((error as DoclingServiceError).detail).toBe(
      'invalid OCR configuration The client tried the InBody target because the server ' +
        'rejected the presigned_url target: artifact storage to be configured'
    );
    expect(transport.requests).toHaveLength(2);
  });

  it('does not rewrite non-validation in-body fallback failures', async () => {
    const fallbackError = new DoclingHttpError({
      method: 'POST',
      url: 'https://docling.example.test/v1/convert/source/async',
      status: 500,
      body: { detail: 'boom' },
    });
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 400,
        body: { detail: 'artifact storage to be configured' },
      }),
      fallbackError
    );
    const client = clientWith(transport);

    await expect(
      client.submitUrl('https://files.example.test/manual.pdf')
    ).rejects.toBe(fallbackError);
  });

  it('does not hide unrelated presigned-target submission errors', async () => {
    const error = new DoclingHttpError({
      method: 'POST',
      url: 'https://docling.example.test/v1/convert/source/async',
      status: 422,
      body: { detail: 'invalid OCR configuration' },
    });
    const transport = new ScriptedTransport(error);
    const client = clientWith(transport);

    await expect(
      client.submitUrl('https://files.example.test/manual.pdf')
    ).rejects.toBe(error);
    expect(transport.requests).toHaveLength(1);
  });

  it('decodes in-body, ZIP, presigned, and storage-target results by target', async () => {
    const binary: DoclingBinaryResponse = {
      content: new Uint8Array([0, 255, 80, 75]),
      contentType: 'application/zip',
      headers: {
        'content-disposition': 'attachment; filename="converted_docs.zip"',
      },
    };
    const presigned = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 2,
      documents: [],
    };
    const counts = {
      num_converted: 5,
      num_succeeded: 5,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 4,
    };
    const transport = new ScriptedTransport(
      task('inline', 'success'),
      documentResponse('inline.pdf'),
      task('zip', 'success'),
      binary,
      task('presigned', 'success'),
      presigned,
      task('storage', 'success'),
      counts
    );
    const client = clientWith(transport);

    const inline = await (
      await client.submitUrl(
        'https://example.test/inline.pdf',
        {},
        {
          target: { kind: 'inbody' },
        }
      )
    ).result();
    const archive = await (
      await client.submitUrl(
        'https://example.test/archive.pdf',
        {},
        {
          target: { kind: 'zip' },
        }
      )
    ).result();
    const artifactResult = await (
      await client.submitUrl(
        'https://example.test/presigned.pdf',
        {},
        {
          target: { kind: 'presigned_url' },
        }
      )
    ).result();
    const remote = await (
      await client.submitUrl(
        'https://example.test/storage.pdf',
        {},
        {
          target: {
            kind: 's3',
            endpoint: 's3.example.test',
            access_key: 'access',
            secret_key: 'secret',
            bucket: 'out',
          },
        }
      )
    ).result();

    expect(inline.input.filename).toBe('inline.pdf');
    expect(inline.document).toMatchObject({
      schema_name: 'DoclingDocument',
      name: 'inline',
    });
    expect([...archive.content]).toEqual([0, 255, 80, 75]);
    expect(archive.filename).toBe('converted_docs.zip');
    expect(artifactResult).toEqual(presigned);
    expect(remote).toEqual(counts);
  });

  it.each([
    {
      kind: 'put',
      url: 'https://storage.example.test/result',
    },
    {
      kind: 'azure_blob',
      account_name: 'account',
      container: 'output',
      connection_string: 'azure-secret',
    },
    {
      kind: 'google_cloud_storage',
      bucket: 'output',
      service_account_key: {
        project_id: 'project',
        private_key_id: 'key-id',
        private_key: 'private-secret',
        client_email: 'client@example.test',
        client_id: 'client-id',
        auth_uri: 'https://accounts.example.test/auth',
        token_uri: 'https://accounts.example.test/token',
        auth_provider_x509_cert_url: 'https://accounts.example.test/certs',
        client_x509_cert_url: 'https://accounts.example.test/client-cert',
        universe_domain: 'googleapis.com',
      },
    },
    {
      kind: 'google_drive',
      path_id: 'folder-id',
      refresh_token: 'refresh-secret',
      credentials: {
        client_id: 'client-id',
        project_id: 'project',
        auth_uri: 'https://accounts.example.test/auth',
        token_uri: 'https://accounts.example.test/token',
        auth_provider_x509_cert_url: 'https://accounts.example.test/certs',
        client_secret: 'client-secret',
        redirect_uris: ['https://app.example.test/callback'],
      },
    },
  ] satisfies SubmitTarget[])(
    'passes the $kind target contract and plaintext credentials unchanged',
    async target => {
      const counts = {
        num_converted: 1,
        num_succeeded: 1,
        num_partially_succeeded: 0,
        num_failed: 0,
        processing_time: 1,
      };
      const transport = new ScriptedTransport(
        task(`target-${target.kind}`, 'success'),
        counts
      );
      const client = clientWith(transport);

      await (
        await client.submitUrl(
          'https://example.test/manual.pdf',
          {},
          {
            target,
          }
        )
      ).result();

      expect((transport.requests[0]?.body as { target: unknown }).target).toEqual(
        target
      );
    }
  );

  it('uploads binary content through the multipart file endpoint', async () => {
    const transport = new ScriptedTransport(task('multipart', 'pending'));
    const client = clientWith(transport);

    await client.submitBinary(
      {
        filename: 'manual.pdf',
        contentType: 'application/pdf',
        data: new Uint8Array([1, 2, 3]),
      },
      {
        options: {
          do_ocr: false,
          ocr_custom_config: { kind: 'custom', threshold: 0.8 },
        },
        target: { kind: 'zip' },
      }
    );

    const request = transport.requests[0];
    expect(request?.url).toBe('https://docling.example.test/v1/convert/file/async');
    expect(request?.bodyType).toBe('form');
    expect(request?.headers['content-type']).toBeUndefined();
    const form = request?.body as FormData;
    expect(form.get('do_ocr')).toBe('false');
    expect(form.get('ocr_custom_config')).toBe('{"kind":"custom","threshold":0.8}');
    expect(form.get('target_type')).toBe('zip');
    expect((form.get('files') as File).name).toBe('manual.pdf');
  });

  it('emits array option fields as repeated multipart entries', async () => {
    const transport = new ScriptedTransport(task('arrays', 'pending'));
    const client = clientWith(transport);

    await client.submitBinary(
      {
        filename: 'doc.pdf',
        contentType: 'application/pdf',
        data: new Uint8Array([1, 2, 3]),
      },
      {
        options: {
          to_formats: ['md', 'json'],
          from_formats: ['pdf', 'docx'],
          page_range: [1, 20],
          ocr_lang: ['en', 'fr'],
          do_ocr: true,
        },
        target: { kind: 'inbody' },
      }
    );

    const form = transport.requests[0]?.body as FormData;
    expect(form.getAll('to_formats')).toEqual(['md', 'json']);
    expect(form.getAll('from_formats')).toEqual(['pdf', 'docx']);
    expect(form.getAll('page_range')).toEqual(['1', '20']);
    expect(form.getAll('ocr_lang')).toEqual(['en', 'fr']);
    expect(form.get('do_ocr')).toBe('true');
  });

  it('emits callbacks as repeated multipart entries on the file endpoint', async () => {
    const transport = new ScriptedTransport(task('callbacks', 'pending'));
    const client = clientWith(transport);

    await client.submitBinary(
      {
        filename: 'doc.pdf',
        contentType: 'application/pdf',
        data: new Uint8Array([1, 2, 3]),
      },
      {
        options: { to_formats: ['md'] },
        target: { kind: 'inbody' },
        callbacks: [
          { url: 'https://hook.example.com/done' },
          { url: 'https://hook.example.com/notify', headers: { 'X-Token': 'abc' } },
        ],
      }
    );

    const form = transport.requests[0]?.body as FormData;
    const allCallbacks = form.getAll('callbacks') as string[];
    expect(allCallbacks[0]).toBe(
      JSON.stringify({ url: 'https://hook.example.com/done' })
    );
    expect(allCallbacks[1]).toBe(
      JSON.stringify({
        url: 'https://hook.example.com/notify',
        headers: { 'X-Token': 'abc' },
      })
    );
  });

  it('accepts a local Node path and rejects unsupported or ZIP URLs', async () => {
    const transport = new ScriptedTransport(task('path', 'pending'));
    const client = clientWith(transport);

    const readmePath = join(dirname(fileURLToPath(import.meta.url)), '..', 'README.md');
    await client.submitSource(readmePath, {
      target: { kind: 'inbody' },
    });
    expect(transport.requests[0]?.url).toContain('/v1/convert/file/async');
    expect(((transport.requests[0]?.body as FormData).get('files') as File).name).toBe(
      'README.md'
    );

    await expect(client.submitSource('ftp://example.test/manual.pdf')).rejects.toThrow(
      'Unsupported document source URL scheme'
    );
    await expect(
      client.submitSource('https://example.test/archive.ZIP?download=1')
    ).rejects.toThrow('ZIP URLs are not accepted');
  });

  it('allows optional option fields to clear client defaults without mutation', async () => {
    const defaults = {
      do_ocr: true,
      ocr_custom_config: { kind: 'default', language: 'en' },
    };
    const overrides = {
      ocr_custom_config: null,
    };
    const transport = new ScriptedTransport(task('cleared', 'pending'));
    const client = clientWith(transport, { options: defaults });

    await client.submitUrl('https://example.test/manual.pdf', overrides, {
      target: { kind: 'inbody' },
    });

    expect(
      (transport.requests[0]?.body as { options: Record<string, unknown> }).options
    ).toEqual({
      do_ocr: true,
      to_formats: ['md', 'json'],
    });
    expect(defaults).toEqual({
      do_ocr: true,
      ocr_custom_config: { kind: 'default', language: 'en' },
    });
    expect(overrides).toEqual({ ocr_custom_config: null });
  });
});

describe('chunk and batch requests', () => {
  it('converts and chunks with full chunk options and converted document output', async () => {
    const chunkResult = {
      processing_time: 2.5,
      chunks: [
        {
          filename: 'manual.pdf',
          chunk_index: 0,
          text: '# Install\nConnect power.',
          doc_items: ['#/texts/0'],
        },
      ],
      documents: [],
    };
    const transport = new ScriptedTransport(
      task('chunk-1', 'success', 'chunk'),
      chunkResult
    );
    const client = clientWith(transport);

    const result = await (
      await client.submitChunkUrl(
        'https://files.example.test/manual.pdf',
        {
          chunker: 'hybrid',
          convert_options: { do_ocr: true },
          chunking_options: {
            max_tokens: 384,
            include_raw_text: true,
            merge_peers: false,
          },
          include_converted_doc: true,
          callbacks: [
            {
              url: 'https://workflow.example.test/progress',
              headers: { authorization: 'Bearer callback-token' },
            },
          ],
        },
        {
          sourceHeaders: { authorization: 'Bearer source-token' },
        }
      )
    ).result();

    expect(result).toEqual(chunkResult);
    expect(transport.requests[0]?.body).toEqual({
      convert_options: { do_ocr: true },
      chunking_options: {
        chunker: 'hybrid',
        max_tokens: 384,
        include_raw_text: true,
        merge_peers: false,
      },
      sources: [
        {
          kind: 'http',
          url: 'https://files.example.test/manual.pdf',
          headers: { authorization: 'Bearer source-token' },
        },
      ],
      include_converted_doc: true,
      target: { kind: 'inbody' },
      callbacks: [
        {
          url: 'https://workflow.example.test/progress',
          headers: { authorization: 'Bearer callback-token' },
        },
      ],
    });
  });

  it('uses the multipart hierarchical chunk endpoint for binary input', async () => {
    const transport = new ScriptedTransport(task('chunk-file', 'pending', 'chunk'));
    const client = clientWith(transport);

    await client.submitChunkBinary(
      {
        filename: 'manual.pdf',
        data: new Uint8Array([1, 2, 3]),
      },
      {
        chunker: 'hierarchical',
        chunking_options: { use_markdown_tables: true },
        include_converted_doc: true,
      }
    );

    const request = transport.requests[0];
    expect(request?.url).toContain('/v1/chunk/hierarchical/file/async');
    const form = request?.body as FormData;
    expect(form.get('chunking_use_markdown_tables')).toBe('true');
    expect(form.get('include_converted_doc')).toBe('true');
  });

  it('submits batch connector requests and preserves generic secret fields', async () => {
    const counts = {
      num_converted: 2,
      num_succeeded: 2,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 3,
    };
    const transport = new ScriptedTransport(task('batch-1', 'success'), counts);
    const client = clientWith(transport);

    const result = await (
      await client.submitBatch({
        sources: [
          { kind: 'http', url: 'https://example.test/a.pdf' },
          {
            kind: 'filenet',
            repository_id: 'OS1',
            api_key: 'source-secret',
          },
        ],
        target: {
          kind: 'plugin_artifact_store',
          bucket: 'out',
          api_key: 'target-secret',
        },
        callbacks: [{ url: 'https://workflow.example.test/batch' }],
      })
    ).result();

    expect(result).toEqual(counts);
    expect(transport.requests[0]?.url).toContain('/v1/convert/source/batch');
    expect(transport.requests[0]?.body).toMatchObject({
      sources: [{ kind: 'http' }, { kind: 'filenet', api_key: 'source-secret' }],
      target: {
        kind: 'plugin_artifact_store',
        api_key: 'target-secret',
      },
      callbacks: [{ url: 'https://workflow.example.test/batch' }],
    });
  });

  it('rejects malformed known batch connectors instead of treating them as generic', async () => {
    const client = clientWith(new ScriptedTransport());

    await expect(
      client.submitBatch({
        sources: [
          {
            kind: 's3',
            bucket: 'input',
          } as never,
        ],
        target: { kind: 'presigned_url' },
      })
    ).rejects.toThrow('s3 source requires endpoint');

    await expect(
      client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/manual.pdf' }],
        target: {
          kind: 'google_drive',
          path_id: 'folder',
        } as never,
      })
    ).rejects.toThrow('requires token_path or refresh_token');
  });
});

describe('submitBatch target validation and result routing', () => {
  // Mirrors: test_submit_batch_requires_target_or_targets
  it('rejects a call with neither target nor targets', async () => {
    const client = clientWith(new ScriptedTransport());
    await expect(
      client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
      } as never)
    ).rejects.toThrow("requires either 'target' or 'targets'");
  });

  // Mirrors: test_submit_batch_rejects_both_target_and_targets
  it('rejects a call with both target and targets', async () => {
    const client = clientWith(new ScriptedTransport());
    await expect(
      client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        target: { kind: 'presigned_url' },
        targets: [{ kind: 'presigned_url' }],
      })
    ).rejects.toThrow('supply only one');
  });

  // Mirrors: test_submit_batch_posts_targets_list_to_batch_endpoint
  it('sends targets array and omits singular target field when targets is used', async () => {
    const counts = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 1,
    };
    const transport = new ScriptedTransport(task('batch-multi', 'success'), counts);
    const client = clientWith(transport);

    await (
      await client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        targets: [
          {
            kind: 's3',
            endpoint: 's3.example.test',
            access_key: 'a',
            secret_key: 'b',
            bucket: 'out',
          },
          { kind: 'presigned_url' },
        ],
      })
    ).result();

    const body = transport.requests[0]?.body as Record<string, unknown>;
    expect(body['target']).toBeUndefined();
    expect(Array.isArray(body['targets'])).toBe(true);
    expect((body['targets'] as unknown[]).length).toBe(2);
    expect((body['targets'] as Array<{ kind: string }>)[0]!.kind).toBe('s3');
    expect((body['targets'] as Array<{ kind: string }>)[1]!.kind).toBe('presigned_url');
  });

  // Mirrors: test_submit_batch_returns_presigned_result_for_presigned_target
  it('returns full presigned result (with documents) for presigned_url target', async () => {
    const presigned = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 0.25,
      documents: [
        {
          source_index: 0,
          source_uri: 'https://example.test/a.pdf',
          filename: 'a.pdf',
          status: 'success',
          artifacts: [
            {
              artifact_type: 'markdown',
              mime_type: 'text/markdown',
              uri: 'https://download.example.test/a.md',
            },
          ],
          errors: [],
          timings: {},
        },
      ],
    };
    // Two responses: task status + result fetch
    const transport = new ScriptedTransport(
      task('batch-presigned', 'success'),
      presigned
    );
    const client = clientWith(transport);

    const result = await (
      await client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        target: { kind: 'presigned_url' },
      })
    ).result();

    expect(result).toEqual(presigned);
    // presigned result has a `documents` array — counts-only result does not
    expect((result as typeof presigned).documents).toBeDefined();
  });

  it('accepts a chunks artifact in a presigned batch result', async () => {
    const presigned = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 0.25,
      documents: [
        {
          source_index: 0,
          source_uri: 'https://example.test/a.pdf',
          filename: 'a.pdf',
          status: 'success',
          artifacts: [
            {
              artifact_type: 'chunks',
              mime_type: 'application/json',
              uri: 'https://download.example.test/a.chunks.json',
            },
          ],
          errors: [],
          timings: {},
        },
      ],
    };
    const transport = new ScriptedTransport(task('batch-chunks', 'success'), presigned);
    const client = clientWith(transport);

    const result = await (
      await client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        target: { kind: 'presigned_url' },
      })
    ).result();

    expect(result).toEqual(presigned);
  });

  // Mirrors: test_submit_batch_returns_counts_result_for_s3_target
  it('returns counts-only result for s3 target', async () => {
    const counts = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 0.25,
    };
    const transport = new ScriptedTransport(task('batch-s3', 'success'), counts);
    const client = clientWith(transport);

    const result = await (
      await client.submitBatch({
        sources: [
          {
            kind: 's3',
            endpoint: 's3.example.test',
            access_key: 'a',
            secret_key: 'b',
            bucket: 'input',
            key_prefix: 'docs/',
          },
        ],
        target: {
          kind: 's3',
          endpoint: 's3.example.test',
          access_key: 'a',
          secret_key: 'b',
          bucket: 'output',
          key_prefix: 'converted/',
        },
      })
    ).result();

    expect(result).toEqual(counts);
    expect((result as unknown as Record<string, unknown>)['documents']).toBeUndefined();
  });

  // Mirrors: test_submit_batch_returns_counts_result_for_generic_target
  it('returns counts-only result for a generic (plugin) target', async () => {
    const counts = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 0.25,
    };
    const transport = new ScriptedTransport(task('batch-generic', 'success'), counts);
    const client = clientWith(transport);

    const result = await (
      await client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        target: { kind: 'plugin_artifact_store', bucket: 'out' },
      })
    ).result();

    expect(result).toEqual(counts);
    expect((result as unknown as Record<string, unknown>)['documents']).toBeUndefined();
  });

  // Mirrors: test_submit_batch_returns_storage_result_for_targets_list_with_storage_target
  it('returns counts-only result when targets list contains a storage target', async () => {
    const counts = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 0.25,
    };
    const transport = new ScriptedTransport(
      task('batch-multi-storage', 'success'),
      counts
    );
    const client = clientWith(transport);

    const result = await (
      await client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        targets: [
          {
            kind: 's3',
            endpoint: 's3.example.test',
            access_key: 'a',
            secret_key: 'b',
            bucket: 'out',
          },
          { kind: 'presigned_url' },
        ],
      })
    ).result();

    expect(result).toEqual(counts);
    expect((result as unknown as Record<string, unknown>)['documents']).toBeUndefined();
  });

  // Mirrors: test_submit_batch_returns_presigned_result_for_targets_list_without_storage
  it('returns full presigned result when targets list contains only presigned_url', async () => {
    const presigned = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 0.25,
      documents: [],
    };
    const transport = new ScriptedTransport(
      task('batch-multi-presigned', 'success'),
      presigned
    );
    const client = clientWith(transport);

    const result = await (
      await client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        targets: [{ kind: 'presigned_url' }],
      })
    ).result();

    expect(result).toEqual(presigned);
    expect((result as typeof presigned).documents).toBeDefined();
  });
});

describe('high-level conversion, limits, and concurrency', () => {
  it('merges client defaults shallowly, caps page range, and materializes inline JSON', async () => {
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 400,
        body: { detail: 'artifact storage to be configured' },
      }),
      task('convert-high', 'success'),
      documentResponse('manual.pdf')
    );
    const client = clientWith(transport, {
      options: {
        do_ocr: true,
        page_range: [2, 100],
        ocr_custom_config: { kind: 'default', language: 'en' },
      },
    });

    const result = await client.convert('https://example.test/manual.pdf', {
      options: {
        ocr_custom_config: { kind: 'replacement' },
      },
      maxNumPages: 10,
    });

    expect(result.document?.schema_name).toBe('DoclingDocument');
    expect(result.input.filename).toBe('manual.pdf');
    const fallbackBody = transport.requests[1]?.body as {
      options: Record<string, unknown>;
    };
    expect(fallbackBody.options).toMatchObject({
      do_ocr: true,
      page_range: [2, 10],
      ocr_custom_config: { kind: 'replacement' },
      to_formats: ['md', 'json'],
    });
  });

  it('skips known oversized input without making a request', async () => {
    const transport = new ScriptedTransport();
    const client = clientWith(transport);

    const result = await client.convert(
      {
        kind: 'file',
        filename: 'large.pdf',
        base64_string: 'AQIDBA==',
      },
      {
        maxFileSize: 3,
        raisesOnError: false,
      }
    );

    expect(result.status).toBe('skipped');
    expect(result.errors[0]?.category).toBe('policy');
    expect(transport.requests).toHaveLength(0);
  });

  it('raises for failed high-level conversion unless disabled', async () => {
    const failure = {
      ...documentResponse('bad.pdf'),
      status: 'failure',
      errors: [
        {
          component_type: 'document_backend',
          module_name: 'parser',
          error_message: 'encrypted',
        },
      ],
    };
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 400,
        body: { detail: 'artifact storage to be configured' },
      }),
      task('bad-1', 'success'),
      failure,
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 400,
        body: { detail: 'artifact storage to be configured' },
      }),
      task('bad-2', 'success'),
      failure
    );
    const client = clientWith(transport);

    await expect(
      client.convert(
        { kind: 'http', url: 'https://example.test/bad.pdf' },
        {
          options: {},
          raisesOnError: true,
        }
      )
    ).rejects.toBeInstanceOf(DoclingConversionError);

    const returned = await client.convert(
      { kind: 'http', url: 'https://example.test/bad.pdf' },
      { raisesOnError: false }
    );
    expect(returned.status).toBe('failure');
  });

  it('streams bounded fan-out in completion order or input order', async () => {
    let active = 0;
    let maximumActive = 0;
    const transport = new FunctionTransport(async request => {
      if (request.url.includes('/convert/source/async')) {
        const url = (request.body as { sources: Array<{ url: string }> }).sources[0]
          ?.url;
        return task(url?.includes('slow') === true ? 'slow' : 'fast', 'pending');
      }
      if (request.url.includes('/status/poll/')) {
        const slow = request.url.includes('slow');
        active += 1;
        maximumActive = Math.max(maximumActive, active);
        await new Promise(resolve => setTimeout(resolve, slow ? 20 : 1));
        active -= 1;
        return task(slow ? 'slow' : 'fast', 'success');
      }
      return {
        num_converted: 1,
        num_succeeded: 1,
        num_partially_succeeded: 0,
        num_failed: 0,
        processing_time: 1,
        documents: [],
      };
    });
    const client = clientWith(transport, { maxConcurrency: 2 });
    const items = [
      { source: { kind: 'http' as const, url: 'https://example.test/slow.pdf' } },
      { source: { kind: 'http' as const, url: 'https://example.test/fast.pdf' } },
    ];

    const completionOrder: string[] = [];
    for await (const [item] of client.submitAndRetrieveEach(items, {
      maxInFlight: 2,
      ordered: false,
    })) {
      completionOrder.push((item.source as { url: string }).url);
    }
    const ordered: string[] = [];
    for await (const [item] of client.submitAndRetrieveEach(items, {
      maxInFlight: 2,
      ordered: true,
    })) {
      ordered.push((item.source as { url: string }).url);
    }

    expect(completionOrder).toEqual([
      'https://example.test/fast.pdf',
      'https://example.test/slow.pdf',
    ]);
    expect(ordered).toEqual([
      'https://example.test/slow.pdf',
      'https://example.test/fast.pdf',
    ]);
    expect(maximumActive).toBeLessThanOrEqual(2);
  });

  it('convertAll submits one task per source and preserves ordered failures', async () => {
    const transport = new FunctionTransport(request => {
      if (request.url.includes('/convert/source/async')) {
        const body = request.body as {
          target: { kind: string };
          sources: Array<{ url: string }>;
        };
        if (body.target.kind === 'presigned_url') {
          throw new DoclingHttpError({
            method: 'POST',
            url: request.url,
            status: 400,
            body: { detail: 'artifact storage to be configured' },
          });
        }
        const filename = new URL(body.sources[0]!.url).pathname.split('/').at(-1)!;
        return task(filename, 'success');
      }
      const taskId = request.url.split('/').at(-1)!;
      return documentResponse(taskId);
    });
    const client = clientWith(transport);

    const results = [];
    for await (const result of client.convertAll(
      [
        'ftp://example.test/unsupported.pdf',
        'https://example.test/one.pdf',
        'https://example.test/two.pdf',
      ],
      { maxConcurrency: 2 }
    )) {
      results.push(result);
    }

    expect(results.map(result => result.status)).toEqual([
      'failure',
      'success',
      'success',
    ]);
    expect(results.map(result => result.input.filename)).toEqual([
      'unsupported.pdf',
      'one.pdf',
      'two.pdf',
    ]);
    expect(
      transport.requests.filter(request =>
        request.url.includes('/convert/source/async')
      )
    ).toHaveLength(4);
  });

  it('materializes the default presigned result for high-level conversion', async () => {
    const presigned = {
      num_converted: 1,
      num_succeeded: 1,
      num_partially_succeeded: 0,
      num_failed: 0,
      processing_time: 2,
      documents: [
        {
          source_index: 0,
          source_uri: 'https://example.test/manual.pdf',
          filename: 'manual.pdf',
          status: 'success',
          errors: [],
          timings: {},
          artifacts: [
            {
              artifact_type: 'json',
              mime_type: 'application/json',
              uri: 'https://artifacts.example.test/manual.json',
            },
          ],
        },
      ],
    };
    const transport = new ScriptedTransport(
      task('presigned-high', 'success'),
      presigned
    );
    const artifactDownloader = new ArtifactDownloader({
      resolver: async () => ['8.8.8.8'],
      fetch: async () =>
        new Response(
          JSON.stringify({
            schema_name: 'DoclingDocument',
            name: 'manual',
          })
        ),
    });
    const client = clientWith(transport, { artifactDownloader });

    const result = await client.convert('https://example.test/manual.pdf');

    expect(result.document).toEqual({
      schema_name: 'DoclingDocument',
      name: 'manual',
    });
    expect(result.input.source).toBe('https://example.test/manual.pdf');
  });
});

describe('task and result lifecycle', () => {
  it('always includes wait=0 and maps poll 404 to task-not-found', async () => {
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'GET',
        url: 'https://docling.example.test/v1/status/poll/missing?wait=0',
        status: 404,
        body: { detail: 'Task not found.' },
      })
    );
    const client = clientWith(transport);

    await expect(client.poll('missing')).rejects.toBeInstanceOf(
      DoclingTaskNotFoundError
    );
    expect(transport.requests[0]?.url).toContain('?wait=0');
  });

  it('maps result not-ready, expired, unknown-task, and terminal failure states', async () => {
    const notReady = () =>
      new DoclingHttpError({
        method: 'GET',
        url: 'https://docling.example.test/v1/result/task',
        status: 404,
        body: {
          detail: 'Task result not found. Please wait for a completion status.',
        },
      });
    const unknown = new DoclingHttpError({
      method: 'GET',
      url: 'https://docling.example.test/v1/result/task',
      status: 404,
      body: { detail: 'Task not found.' },
    });
    const transport = new ScriptedTransport(notReady(), notReady(), unknown, {
      kind: 'TaskFailureResult',
      failure: {
        category: 'backend_failure',
        message: 'authoritative failure',
        retryable: false,
        phase: 'execution',
        details: {},
      },
    });
    const client = clientWith(transport);

    await expect(client.getResult('pending')).rejects.toBeInstanceOf(
      DoclingResultNotReadyError
    );
    await expect(
      client.getResult('expired', {
        lastStatus: task('expired', 'success'),
      })
    ).rejects.toBeInstanceOf(DoclingResultExpiredError);
    await expect(client.getResult('unknown')).rejects.toBeInstanceOf(
      DoclingTaskNotFoundError
    );
    await expect(
      client.getResult('failed', {
        lastStatus: task('failed', 'failure'),
      })
    ).rejects.toMatchObject({
      name: 'DoclingTaskError',
      message: 'authoritative failure',
    });
  });

  it('fetches authoritative result details even when the cached job status failed', async () => {
    const transport = new ScriptedTransport(task('failed-job', 'failure'), {
      kind: 'TaskFailureResult',
      failure: {
        category: 'backend_failure',
        message: 'document is encrypted',
        retryable: false,
        phase: 'execution',
        details: {},
      },
    });
    const client = clientWith(transport);
    const job = await client.submitUrl(
      'https://example.test/bad.pdf',
      {},
      {
        target: { kind: 'inbody' },
      }
    );

    await expect(job.result()).rejects.toBeInstanceOf(DoclingTaskError);
    expect(transport.requests[1]?.url).toContain('/v1/result/failed-job');
  });

  it('uses zero retries for health and version', async () => {
    const transport = new ScriptedTransport({ status: 'ok' }, { version: '1.0.0' });
    const client = clientWith(transport);

    await client.health();
    await client.version();

    expect(transport.requests.map(request => request.retries)).toEqual([0, 0]);
  });

  it('validates health and nested result schemas', async () => {
    const healthClient = clientWith(new ScriptedTransport({}));
    await expect(healthClient.health()).resolves.toEqual({ status: 'ok' });

    const invalidHealth = clientWith(new ScriptedTransport({ status: 42 }));
    await expect(invalidHealth.health()).rejects.toBeInstanceOf(
      DoclingResponseSchemaMismatchError
    );

    const validConfidence = clientWith(
      new ScriptedTransport({
        ...documentResponse('manual.pdf'),
        confidence: {
          parse_score: 0.92,
          layout_score: null,
          mean_grade: 'good',
          low_grade: 'fair',
        },
      })
    );
    await expect(validConfidence.getResult('valid-confidence')).resolves.toMatchObject({
      confidence: {
        parse_score: 0.92,
        layout_score: null,
        mean_grade: 'good',
        low_grade: 'fair',
      },
    });

    const confidenceWithPages = clientWith(
      new ScriptedTransport({
        ...documentResponse('manual.pdf'),
        confidence: {
          parse_score: 0.9,
          mean_grade: 'good',
          low_grade: 'fair',
          pages: {
            1: { parse_score: 0.85, mean_grade: 'fair', low_grade: 'fair' },
            2: { parse_score: 0.95, mean_grade: 'good', low_grade: 'good' },
          },
        },
      })
    );
    await expect(confidenceWithPages.getResult('with-pages')).resolves.toMatchObject({
      confidence: {
        parse_score: 0.9,
        pages: {
          1: { parse_score: 0.85 },
          2: { parse_score: 0.95 },
        },
      },
    });

    const invalidConfidence = clientWith(
      new ScriptedTransport({
        ...documentResponse('manual.pdf'),
        confidence: { mean_grade: 'great' },
      })
    );
    await expect(
      invalidConfidence.getResult('invalid-confidence')
    ).rejects.toBeInstanceOf(DoclingResponseSchemaMismatchError);

    const invalidResult = clientWith(
      new ScriptedTransport({
        ...documentResponse('manual.pdf'),
        errors: [
          {
            component_type: 'made_up',
            module_name: 'test',
            error_message: 'bad wire data',
          },
        ],
      })
    );
    await expect(invalidResult.getResult('invalid')).rejects.toBeInstanceOf(
      DoclingResponseSchemaMismatchError
    );
  });

  it('maps unexpected result 404s to the common service error', async () => {
    const client = clientWith(
      new ScriptedTransport(
        new DoclingHttpError({
          method: 'GET',
          url: 'https://docling.example.test/v1/result/task',
          status: 404,
          body: { detail: 'unexpected lookup response' },
        })
      )
    );
    const error = await client.getResult('task').catch(value => value);
    expect(error).toBeInstanceOf(DoclingServiceError);
    expect(error).toMatchObject({
      message: 'Unexpected result lookup error',
      status: 404,
      detail: 'unexpected lookup response',
    });
  });

  it('watches an already-terminal attached job and closes idempotently', async () => {
    let closeCalls = 0;
    const transport: DoclingTransport = {
      request: async () => task('terminal', 'success') as never,
      close: () => {
        closeCalls += 1;
      },
    };
    const client = clientWith(transport);
    const job = client.job('terminal', task('terminal', 'success'));
    const updates: string[] = [];
    for await (const status of job.watch({ statusWatcher: 'polling' })) {
      updates.push(status.task_status);
    }
    expect(updates).toEqual(['success']);

    await client.close();
    await client.close();
    expect(closeCalls).toBe(1);
    await expect(client.health()).rejects.toBeInstanceOf(DoclingProtocolError);
  });
});

describe('queued task cancellation', () => {
  it('yields a cancelled status then stops and returns it from wait', async () => {
    let calls = 0;
    const transport = new FunctionTransport(() => {
      calls += 1;
      return calls === 1
        ? task('cancel-watch', 'started')
        : task('cancel-watch', 'cancelled');
    });
    const client = clientWith(transport, {
      pollServerWaitSeconds: 0,
      pollClientIntervalMs: 0,
    });

    const seen: string[] = [];
    for await (const status of client.watch('cancel-watch')) {
      seen.push(status.task_status);
    }
    expect(seen).toEqual(['started', 'cancelled']);

    await expect(client.waitForCompletion('cancel-watch')).resolves.toMatchObject({
      task_status: 'cancelled',
    });
  });

  it('resolves a job wait with the cancelled terminal status', async () => {
    let calls = 0;
    const transport = new FunctionTransport(() => {
      calls += 1;
      return calls === 1
        ? task('cancel-wait', 'pending')
        : task('cancel-wait', 'cancelled');
    });
    const client = clientWith(transport, {
      pollServerWaitSeconds: 0,
      pollClientIntervalMs: 0,
    });
    const job = await client.submitUrl(
      'https://example.test/manual.pdf',
      {},
      { target: { kind: 'inbody' } }
    );

    await expect(job.wait()).resolves.toMatchObject({ task_status: 'cancelled' });
    expect(job.done).toBe(true);
    await expect(job.result()).rejects.toBeInstanceOf(DoclingTaskCancelledError);
  });

  it('fails result retrieval for a known cancelled task without a request', async () => {
    const transport = new ScriptedTransport();
    const client = clientWith(transport);
    const lastStatus = task('cancel-result', 'cancelled');

    await expect(
      client.getResult('cancel-result', { lastStatus })
    ).rejects.toBeInstanceOf(DoclingTaskCancelledError);
    await expect(
      client.getRawResult('cancel-result', { lastStatus })
    ).rejects.toBeInstanceOf(DoclingTaskCancelledError);
    await expect(
      client.getBinaryResult('cancel-result', { lastStatus })
    ).rejects.toBeInstanceOf(DoclingTaskCancelledError);

    const job = client.job('cancel-result', lastStatus);
    expect(job.done).toBe(true);
    await expect(job.result()).rejects.toBeInstanceOf(DoclingTaskCancelledError);
    expect(transport.requests).toHaveLength(0);
  });

  it('maps a structured 409 TASK_CANCELLED result without fabricating task metadata', async () => {
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'GET',
        url: 'https://docling.example.test/v1/result/chunk-task',
        status: 409,
        body: {
          detail: {
            code: 'TASK_CANCELLED',
            message: 'Task was cancelled while queued.',
          },
        },
      })
    );
    const client = clientWith(transport);

    const error = await client.getResult('chunk-task').catch(value => value);
    expect(error).toBeInstanceOf(DoclingTaskCancelledError);
    expect(error).toMatchObject({ taskId: 'chunk-task' });
    expect(error).not.toBeInstanceOf(DoclingTaskError);
  });

  it('maps structured 409 TASK_CANCELLED for raw and binary results without a status request', async () => {
    const conflict = (taskId: string) =>
      new DoclingHttpError({
        method: 'GET',
        url: `https://docling.example.test/v1/result/${taskId}`,
        status: 409,
        body: {
          detail: {
            code: 'TASK_CANCELLED',
            message: 'Task was cancelled while queued.',
          },
        },
      });
    const transport = new ScriptedTransport(
      conflict('raw-task'),
      conflict('binary-task')
    );
    const client = clientWith(transport);

    const rawError = await client.getRawResult('raw-task').catch(value => value);
    expect(rawError).toBeInstanceOf(DoclingTaskCancelledError);
    expect(rawError).toMatchObject({ taskId: 'raw-task' });

    const binaryError = await client
      .getBinaryResult('binary-task')
      .catch(value => value);
    expect(binaryError).toBeInstanceOf(DoclingTaskCancelledError);
    expect(binaryError).toMatchObject({ taskId: 'binary-task' });

    expect(transport.requests.map(request => request.url)).toEqual([
      'https://docling.example.test/v1/result/raw-task',
      'https://docling.example.test/v1/result/binary-task',
    ]);
  });

  it('keeps unrelated 409 responses as service errors', async () => {
    const conflict = () =>
      new DoclingHttpError({
        method: 'GET',
        url: 'https://docling.example.test/v1/result/task',
        status: 409,
        body: {
          detail: { code: 'TASK_ALREADY_STARTED', message: 'Task already started.' },
        },
      });
    const stringDetail = new DoclingHttpError({
      method: 'GET',
      url: 'https://docling.example.test/v1/result/task',
      status: 409,
      body: { detail: 'conflict' },
    });
    const client = clientWith(
      new ScriptedTransport(conflict(), stringDetail, conflict(), conflict())
    );

    await expect(client.getResult('task')).rejects.toBeInstanceOf(DoclingHttpError);
    await expect(client.getResult('task')).rejects.toBeInstanceOf(DoclingHttpError);
    await expect(client.getRawResult('task')).rejects.toBeInstanceOf(DoclingHttpError);
    await expect(client.getBinaryResult('task')).rejects.toBeInstanceOf(
      DoclingHttpError
    );
  });

  it('still rejects an unknown task status', async () => {
    const transport = new ScriptedTransport({
      task_id: 'unknown',
      task_type: 'convert',
      task_status: 'cancelled_extra',
    });
    const client = clientWith(transport);

    await expect(client.poll('unknown')).rejects.toBeInstanceOf(
      DoclingResponseSchemaMismatchError
    );
  });
});

describe('task status contract', () => {
  it('accepts every task status and rejects document-only statuses', async () => {
    for (const status of ['pending', 'started', 'success', 'failure', 'cancelled']) {
      const transport = new ScriptedTransport({
        task_id: 'status',
        task_type: 'convert',
        task_status: status,
      });
      const client = clientWith(transport);

      await expect(client.poll('status')).resolves.toMatchObject({
        task_status: status,
      });
    }

    for (const status of ['partial_success', 'skipped']) {
      const transport = new ScriptedTransport({
        task_id: 'status',
        task_type: 'convert',
        task_status: status,
      });
      const client = clientWith(transport);

      await expect(client.poll('status')).rejects.toBeInstanceOf(
        DoclingResponseSchemaMismatchError
      );
    }
  });

  it('keeps document conversion statuses out of the task status contract', async () => {
    const transport = new ScriptedTransport({
      ...documentResponse('manual.pdf'),
      status: 'partial_success',
    });
    const client = clientWith(transport);

    await expect(client.getResult('status')).resolves.toMatchObject({
      status: 'partial_success',
    });
  });
});

describe('parity edge cases', () => {
  it('preserves external target configuration for binary inputs via unified JSON', async () => {
    const transport = new ScriptedTransport(task('binary-s3', 'pending'));
    const client = clientWith(transport);
    const target: SubmitTarget = {
      kind: 's3',
      endpoint: 's3.example.test',
      access_key: 'access',
      secret_key: 'secret',
      bucket: 'converted',
      key_prefix: 'out/',
    };

    await client.submitBinary(
      {
        data: new Uint8Array([1, 2, 3]),
        filename: 'manual.pdf',
        contentType: 'application/pdf',
      },
      { target }
    );

    expect(transport.requests[0]?.url).toContain('/v1/convert/source/async');
    expect(transport.requests[0]?.body).toMatchObject({
      sources: [
        {
          kind: 'file',
          filename: 'manual.pdf',
          base64_string: 'AQID',
        },
      ],
      target,
    });
  });

  it('applies batch outputFormats and rejects malformed connector/callback shapes', async () => {
    const transport = new ScriptedTransport(task('batch', 'pending'));
    const client = clientWith(transport, { options: { do_ocr: true } });
    await client.submitBatch(
      {
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        target: { kind: 'presigned_url' },
      },
      { outputFormats: ['json'] }
    );
    expect(transport.requests[0]?.body).toMatchObject({
      options: { do_ocr: true, to_formats: ['json'] },
    });

    await expect(
      client.submitBatch({
        sources: [{ kind: 'http', url: 'ftp://example.test/a.pdf' }],
        target: { kind: 'presigned_url' },
      })
    ).rejects.toBeInstanceOf(DoclingProtocolError);
    await expect(
      client.submitBatch({
        sources: [{ kind: 'http', url: 'https://example.test/a.pdf' }],
        target: { kind: 'presigned_url' },
        callbacks: [
          {
            url: 'https://callback.example.test',
            headers: { authorization: 42 } as never,
          },
        ],
      })
    ).rejects.toBeInstanceOf(DoclingProtocolError);
  });

  it('propagates input iterator errors from convertAll', async () => {
    const client = clientWith(new ScriptedTransport());
    const failure = new Error('input iterator failed');
    async function* sources(): AsyncGenerator<string> {
      yield 'ftp://example.test/unsupported.pdf';
      throw failure;
    }

    await expect(collectAsync(client.convertAll(sources()))).rejects.toBe(failure);
  });

  it('propagates pre-aborted convertAll cancellation and isolates malformed URLs', async () => {
    const client = clientWith(new ScriptedTransport());
    const controller = new AbortController();
    const reason = new Error('stop batch');
    controller.abort(reason);
    await expect(
      collectAsync(
        client.convertAll(['https://example.test/a.pdf'], {
          signal: controller.signal,
        })
      )
    ).rejects.toBe(reason);

    const results = await collectAsync(
      client.convertAll([
        { kind: 'http', url: 'not a URL' },
        'ftp://example.test/also-invalid.pdf',
      ] as never)
    );
    expect(results.map(result => result.status)).toEqual(['failure', 'failure']);
  });

  it('supports includeConvertedDoc on the Python-shaped chunk overload', async () => {
    const transport = new ScriptedTransport(task('chunk', 'success', 'chunk'), {
      chunks: [],
      documents: [],
      processing_time: 0,
    });
    const client = clientWith(transport);
    await client.chunk(
      'https://example.test/manual.pdf',
      'hybrid',
      {},
      {
        includeConvertedDoc: true,
      }
    );
    expect(transport.requests[0]?.body).toMatchObject({
      include_converted_doc: true,
    });
  });

  it('validates nested conversion and chunk options before submission', async () => {
    expect(() =>
      clientWith(new ScriptedTransport(), {
        options: {
          picture_description_local: { repo_id: 'local-model' },
          picture_description_api: {
            url: 'https://models.example.test',
          },
        },
      })
    ).toThrow(DoclingProtocolError);
    expect(() =>
      clientWith(new ScriptedTransport(), {
        options: {
          picture_description_local: {
            repo_id: 'local-model',
            classification_allow: ['not-a-docling-label'],
          } as never,
        },
      })
    ).toThrow(DoclingProtocolError);
    expect(() =>
      clientWith(new ScriptedTransport(), {
        options: {
          vlm_pipeline_model_local: {
            repo_id: 'model',
            response_format: 'doctags',
            inference_framework: 'not-a-framework',
          } as never,
        },
      })
    ).toThrow(DoclingProtocolError);

    const transport = new ScriptedTransport(task('chunk-options', 'pending', 'chunk'));
    const client = clientWith(transport);
    await expect(
      client.submitChunk({
        chunker: 'hybrid',
        sources: [{ kind: 'http', url: 'https://example.test/manual.pdf' }],
        chunking_options: { merge_peers: 'yes' } as never,
      })
    ).rejects.toBeInstanceOf(DoclingProtocolError);

    await client.submitChunk({
      chunker: 'hybrid',
      sources: [{ kind: 'http', url: 'https://example.test/manual.pdf' }],
      chunking_options: { chunker: 'hierarchical' } as never,
    });
    expect(transport.requests[0]?.body).toMatchObject({
      chunking_options: { chunker: 'hybrid' },
    });
  });

  it('fills Python response defaults in cached task metadata and failures', async () => {
    const transport = new ScriptedTransport({
      task_id: 'normalized-status',
      task_type: 'convert',
      task_status: 'pending',
      task_meta: { num_docs: 2 },
      failure: {
        category: 'unknown',
        message: 'not terminal',
        retryable: false,
        phase: 'orchestration',
      },
    });
    const client = clientWith(transport);
    const job = await client.submitUrl(
      'https://example.test/manual.pdf',
      {},
      { target: { kind: 'inbody' } }
    );

    expect(job.status.task_meta).toEqual({
      num_docs: 2,
      num_processed: 0,
      num_succeeded: 0,
      num_partially_succeeded: 0,
      num_failed: 0,
    });
    expect(job.status.failure?.details).toEqual({});
  });

  it('preserves raw JSON-labeled binary bytes and annotates schema errors', async () => {
    const bytes = new TextEncoder().encode('{not-json');
    const binaryClient = clientWith(
      new ScriptedTransport({
        content: bytes,
        contentType: 'application/json',
        headers: {},
      } satisfies DoclingBinaryResponse)
    );
    await expect(binaryClient.getBinaryResult('raw')).resolves.toMatchObject({
      content: bytes,
      content_type: 'application/json',
    });

    const schemaClient = clientWith(new ScriptedTransport({ unexpected: 'response' }));
    await expect(schemaClient.getResult('schema')).rejects.toMatchObject({
      name: 'DoclingResponseSchemaMismatchError',
      status: 200,
    });
  });

  it('cancels source normalization before and during binary materialization', async () => {
    const transport = new ScriptedTransport();
    const client = clientWith(transport);
    const preAborted = new AbortController();
    preAborted.abort('stop before reading');
    await expect(
      client.submitSource('/path/that/must/not/be/read.pdf', {
        signal: preAborted.signal,
        target: { kind: 'inbody' },
      })
    ).rejects.toMatchObject({ name: 'AbortError' });

    class SlowBlob extends Blob {
      override async arrayBuffer(): Promise<ArrayBuffer> {
        await new Promise(resolve => setTimeout(resolve, 10));
        return super.arrayBuffer();
      }
    }
    const duringRead = new AbortController();
    const reason = new Error('stop while materializing');
    const submission = client.submitBinary(
      {
        data: new SlowBlob(['document']),
        filename: 'manual.pdf',
      },
      {
        signal: duringRead.signal,
        target: {
          kind: 's3',
          endpoint: 's3.example.test',
          access_key: 'key',
          secret_key: 'secret',
          bucket: 'documents',
        },
      }
    );
    duringRead.abort(reason);
    await expect(submission).rejects.toBe(reason);
    expect(transport.requests).toHaveLength(0);
  });
});

async function collectAsync<T>(values: AsyncIterable<T>): Promise<T[]> {
  const results: T[] = [];
  for await (const value of values) {
    results.push(value);
  }
  return results;
}

describe('v2.130.0 new fields', () => {
  it('accepts md_compact_tables boolean option and sends it in the request body', async () => {
    const transport = new ScriptedTransport(task('compact-1', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      { md_compact_tables: true },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.md_compact_tables).toBe(true);
  });

  it('rejects md_compact_tables with a non-boolean value', async () => {
    const client = clientWith(new ScriptedTransport());
    await expect(
      client.submitUrl(
        'https://files.example.test/manual.pdf',
        { md_compact_tables: 'yes' as never },
        { target: { kind: 'inbody' } }
      )
    ).rejects.toBeInstanceOf(DoclingProtocolError);
  });

  it('accepts s3 source with optional region field', async () => {
    const transport = new ScriptedTransport(task('s3-region', 'pending'));
    const client = clientWith(transport);

    await client.submitBatch({
      sources: [
        {
          kind: 's3',
          endpoint: 's3.us-east-2.amazonaws.com',
          region: 'us-east-2',
          bucket: 'input',
        },
      ],
      target: { kind: 'presigned_url' },
    });

    const body = transport.requests[0]?.body as {
      sources: Array<Record<string, unknown>>;
    };
    expect(body.sources[0]).toMatchObject({
      kind: 's3',
      region: 'us-east-2',
      endpoint: 's3.us-east-2.amazonaws.com',
      bucket: 'input',
    });
  });

  it('accepts s3 source and target with null access_key and secret_key (ambient credentials)', async () => {
    const transport = new ScriptedTransport(task('s3-ambient', 'pending'));
    const client = clientWith(transport);

    await client.submitBatch({
      sources: [
        {
          kind: 's3',
          endpoint: 's3.example.test',
          access_key: null,
          secret_key: null,
          bucket: 'input',
        },
      ],
      target: { kind: 'presigned_url' },
    });

    const body = transport.requests[0]?.body as {
      sources: Array<Record<string, unknown>>;
    };
    expect(body.sources[0]?.['access_key']).toBeNull();
    expect(body.sources[0]?.['secret_key']).toBeNull();
  });
});

describe('v2.131.0 new fields', () => {
  it('accepts do_pdf_heading_hierarchy boolean option and sends it in the request body', async () => {
    const transport = new ScriptedTransport(task('heading-1', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      { do_pdf_heading_hierarchy: true },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.do_pdf_heading_hierarchy).toBe(true);
  });

  it('accepts pdf_heading_hierarchy_options and forwards them in the request body', async () => {
    const transport = new ScriptedTransport(task('heading-opts', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      {
        do_pdf_heading_hierarchy: true,
        pdf_heading_hierarchy_options: {
          enabled: true,
          use_bookmarks: false,
          use_numbering: true,
          use_font_style: true,
          style_size_tolerance: 0.1,
          numbering_schemes: ['arabic'],
          numbering_keywords: { chapter: ['rozdział'], article: ['art.', 'artykuł'] },
          numbering_number_words: ['premier', 'deuxième'],
          max_level: 3,
          bookmark_match_threshold: 0.75,
        },
      },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.pdf_heading_hierarchy_options).toEqual({
      enabled: true,
      use_bookmarks: false,
      use_numbering: true,
      use_font_style: true,
      style_size_tolerance: 0.1,
      numbering_schemes: ['arabic'],
      numbering_keywords: { chapter: ['rozdział'], article: ['art.', 'artykuł'] },
      numbering_number_words: ['premier', 'deuxième'],
      max_level: 3,
      bookmark_match_threshold: 0.75,
    });
  });

  it('allows pipeline option to be null or optional', async () => {
    const transport = new ScriptedTransport(task('pipeline-null', 'pending'));
    const client = clientWith(transport, { options: { pipeline: 'standard' } });

    // pipeline: null should clear the default pipeline option (omitted from body.options)
    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      {
        pipeline: null,
      },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.pipeline).toBeUndefined();
  });

  it('rejects do_pdf_heading_hierarchy with a non-boolean value', async () => {
    const client = clientWith(new ScriptedTransport());
    await expect(
      client.submitUrl(
        'https://files.example.test/manual.pdf',
        { do_pdf_heading_hierarchy: 'yes' as never },
        { target: { kind: 'inbody' } }
      )
    ).rejects.toBeInstanceOf(DoclingProtocolError);
  });

  it('accepts chart_extraction_preset string option and sends it in the request body', async () => {
    const transport = new ScriptedTransport(task('chart-preset', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      { do_chart_extraction: true, chart_extraction_preset: 'granite_vision_v4' },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.chart_extraction_preset).toBe('granite_vision_v4');
  });

  it('accepts chart_extraction_custom_config object and sends it in the request body', async () => {
    const transport = new ScriptedTransport(task('chart-custom', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      {
        do_chart_extraction: true,
        chart_extraction_custom_config: {
          model_spec: { name: 'Granite-Vision-4.1-4B' },
        },
      },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.chart_extraction_custom_config).toEqual({
      model_spec: { name: 'Granite-Vision-4.1-4B' },
    });
  });

  it('decodes chart_extraction_custom_config JSON string option into an object', async () => {
    const transport = new ScriptedTransport(task('chart-custom-json', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      {
        do_chart_extraction: true,
        chart_extraction_custom_config: JSON.stringify({
          model_spec: { name: 'Granite-Vision-4.1-4B' },
        }),
      },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.chart_extraction_custom_config).toEqual({
      model_spec: { name: 'Granite-Vision-4.1-4B' },
    });
  });

  it('rejects chart_extraction_preset combined with chart_extraction_custom_config', async () => {
    const client = clientWith(new ScriptedTransport());
    await expect(
      client.submitUrl(
        'https://files.example.test/manual.pdf',
        {
          chart_extraction_preset: 'granite_vision',
          chart_extraction_custom_config: { model_spec: { name: 'X' } },
        } as never,
        { target: { kind: 'inbody' } }
      )
    ).rejects.toBeInstanceOf(DoclingProtocolError);
  });

  it('accepts chunking_preset string option and sends it in the request body', async () => {
    const transport = new ScriptedTransport(task('chunking-preset', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      { chunking_preset: 'granite_embedding_278m' },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.chunking_preset).toBe('granite_embedding_278m');
  });

  it('rejects chunking_preset combined with chunking_options', async () => {
    const client = clientWith(new ScriptedTransport());
    await expect(
      client.submitUrl(
        'https://files.example.test/manual.pdf',
        {
          chunking_preset: 'granite_embedding_278m',
          chunking_options: { chunker: 'hybrid', max_tokens: 512 },
        },
        { target: { kind: 'inbody' } }
      )
    ).rejects.toBeInstanceOf(DoclingProtocolError);
  });

  it('accepts inline chunking_options with chunker discriminator in the request body', async () => {
    const transport = new ScriptedTransport(task('chunking-inline', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      {
        chunking_options: {
          chunker: 'hybrid',
          max_tokens: 256,
          tokenizer: 'sentence-transformers/all-MiniLM-L6-v2',
        },
      },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.chunking_options).toEqual({
      chunker: 'hybrid',
      max_tokens: 256,
      tokenizer: 'sentence-transformers/all-MiniLM-L6-v2',
    });
  });

  it('accepts new input and output formats and pipeline options in request options', async () => {
    const transport = new ScriptedTransport(task('formats-test', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/document.rtf',
      {
        from_formats: ['rtf', 'mhtml', 'iwork_pages', 'iwork_keynote', 'ebcdic', 'afp'],
        to_formats: ['latex', 'md'],
        pipeline: 'native',
        pdf_backend: '_docling_parse',
      },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.pipeline).toBe('native');
    expect(body.options.pdf_backend).toBe('_docling_parse');
    expect(body.options.from_formats).toEqual([
      'rtf',
      'mhtml',
      'iwork_pages',
      'iwork_keynote',
      'ebcdic',
      'afp',
    ]);
  });
});

describe('v2.157.0 mediawiki input format', () => {
  it('accepts the mediawiki input format in request options', async () => {
    const transport = new ScriptedTransport(task('mediawiki-test', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/article.wiki',
      { from_formats: ['mediawiki'] },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.from_formats).toEqual(['mediawiki']);
  });

  it.each(['wiki', 'wikitext', 'xml.gz', 'wiki.gz', 'wikitext.gz'])(
    'guesses the mediawiki input format for .%s files',
    async extension => {
      const normalized = await normalizeSourceInput({
        kind: 'file',
        base64_string: 'PT0gSGVsbG8gPT0=',
        filename: `Article.${extension.toUpperCase()}`,
      });
      expect(normalized.descriptor.format).toBe('mediawiki');
    }
  );

  it('keeps the .tar.gz METS mapping and the PDF fallback for plain .gz files', async () => {
    const mets = await normalizeSourceInput({
      kind: 'file',
      base64_string: 'AA==',
      filename: 'book.tar.gz',
    });
    const plain = await normalizeSourceInput({
      kind: 'file',
      base64_string: 'AA==',
      filename: 'archive.gz',
    });
    expect(mets.descriptor.format).toBe('mets_gbs');
    expect(plain.descriptor.format).toBe('pdf');
  });
});

describe('v2.148.0 calendar input format and VLM response formats', () => {
  it('accepts the calendar input format in request options', async () => {
    const transport = new ScriptedTransport(task('calendar-test', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/events.ics',
      { from_formats: ['calendar'] },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.from_formats).toEqual(['calendar']);
  });

  it.each(['ics', 'ical', 'icalendar', 'ifb'])(
    'guesses the calendar input format for .%s files',
    async extension => {
      const normalized = await normalizeSourceInput({
        kind: 'file',
        base64_string: 'QkVHSU46VkNBTEVOREFS',
        filename: `events.${extension}`,
      });
      expect(normalized.descriptor.format).toBe('calendar');
    }
  );

  it.each([
    'unlimited_ocr2',
    'lightonocr_markdown',
    'surya_html',
    'nemotron_parse_v3_5',
  ] as const)('accepts the %s VLM response format', responseFormat => {
    expect(() =>
      clientWith(new ScriptedTransport(), {
        options: {
          vlm_pipeline_model_local: {
            repo_id: 'model',
            response_format: responseFormat,
            inference_framework: 'transformers',
          },
        },
      })
    ).not.toThrow();
  });
});

describe('v2.133.0 ExportResult.document field rename', () => {
  it('parses a chunk response where the service sends ExportResult with content field (legacy wire)', async () => {
    const chunkResult = {
      processing_time: 1.5,
      chunks: [
        {
          filename: 'manual.pdf',
          chunk_index: 0,
          text: '# Intro\nSome text.',
          doc_items: ['#/texts/0'],
        },
      ],
      documents: [
        {
          kind: 'ExportResult',
          content: {
            filename: 'manual.pdf',
            md_content: '# Intro\nSome text.',
            json_content: { schema_name: 'DoclingDocument', name: 'manual' },
          },
          status: 'success',
          errors: [],
          timings: {},
        },
      ],
    };
    const transport = new ScriptedTransport(
      task('chunk-doc-rename', 'success', 'chunk'),
      chunkResult
    );
    const client = clientWith(transport);

    const result = await (
      await client.submitChunkUrl('https://files.example.test/manual.pdf', {
        chunker: 'hybrid',
      })
    ).result();

    const firstDoc = result.documents[0];
    expect(firstDoc).toBeDefined();
    expect(firstDoc?.document).toEqual(chunkResult.documents[0]?.content);
    expect(firstDoc?.content).toEqual(chunkResult.documents[0]?.content);
    expect(firstDoc?.status).toBe('success');
  });

  it('parses a chunk response where the service sends ExportResult with document field (v2.133.0+ wire)', async () => {
    const chunkResult = {
      processing_time: 1.5,
      chunks: [],
      documents: [
        {
          kind: 'ExportResult',
          document: {
            filename: 'report.pdf',
            md_content: '# Report',
            json_content: { schema_name: 'DoclingDocument', name: 'report' },
          },
          status: 'success',
          errors: [],
          timings: {},
        },
      ],
    };
    const transport = new ScriptedTransport(
      task('chunk-doc-new-wire', 'success', 'chunk'),
      chunkResult
    );
    const client = clientWith(transport);

    const result = await (
      await client.submitChunkUrl('https://files.example.test/report.pdf', {
        chunker: 'hierarchical',
      })
    ).result();

    const firstDoc = result.documents[0];
    expect(firstDoc?.document).toEqual(chunkResult.documents[0]?.document);
    expect(firstDoc?.status).toBe('success');
  });
});

describe('v2.134.0 new features', () => {
  it('recognizes iwork_numbers (.numbers) files and passes iwork_numbers in from_formats', async () => {
    const transport = new ScriptedTransport(
      task('convert-numbers', 'success', 'convert'),
      documentResponse('budget.numbers', '# Budget Table')
    );
    const client = clientWith(transport);

    const job = await client.submitUrl(
      'https://files.example.test/budget.numbers',
      {
        from_formats: ['iwork_numbers'],
      },
      {
        target: { kind: 'inbody' },
      }
    );
    const result = await job.result();

    const submitReq = transport.requests[0];
    const parsedBody = submitReq?.body as ConvertSourcesRequest;
    expect(parsedBody?.options?.from_formats).toEqual(['iwork_numbers']);
    expect(result.status).toBe('success');
    expect(result.input.filename).toBe('budget.numbers');
    expect(result.input.format).toBe('iwork_numbers');
  });
});

describe('v2.145.0 service client changes', () => {
  it('does not send the default page range in request options', async () => {
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 400,
        body: { detail: 'artifact storage to be configured' },
      }),
      task('convert-default-range', 'success'),
      documentResponse('manual.pdf')
    );
    const client = clientWith(transport);

    await client.convert('https://example.test/manual.pdf');

    for (const request of transport.requests.slice(0, 2)) {
      const body = request.body as { options: Record<string, unknown> };
      expect(body.options).not.toHaveProperty('page_range');
    }
  });

  it('sends an explicit page range and caps open-ended ranges with maxNumPages', async () => {
    const transport = new ScriptedTransport(
      new DoclingHttpError({
        method: 'POST',
        url: 'https://docling.example.test/v1/convert/source/async',
        status: 400,
        body: { detail: 'artifact storage to be configured' },
      }),
      task('convert-range', 'success'),
      documentResponse('manual.pdf')
    );
    const client = clientWith(transport);

    await client.convert('https://example.test/manual.pdf', { maxNumPages: 5 });

    const body = transport.requests[1]?.body as { options: Record<string, unknown> };
    expect(body.options.page_range).toEqual([1, 5]);
  });

  it('omits an all-pages range from applyPageLimits output', () => {
    expect(applyPageLimits({}, [1, Number.MAX_SAFE_INTEGER])).not.toHaveProperty(
      'page_range'
    );
    expect(applyPageLimits({}, [2, 4]).page_range).toEqual([2, 4]);
  });
});

describe('v2.153.0 Accept-Docling-Document-Version header', () => {
  it('does not send the header unless acceptDocumentVersion is configured', async () => {
    const transport = new ScriptedTransport({ status: 'ok' });
    const client = clientWith(transport);

    await client.health();

    expect(transport.requests[0]?.headers).not.toHaveProperty(
      'accept-docling-document-version'
    );
  });

  it('stamps the configured document version on every HTTP request', async () => {
    const transport = new ScriptedTransport(
      { status: 'ok' },
      task('convert-version', 'pending')
    );
    const client = clientWith(transport, {
      apiKey: 'base-key',
      acceptDocumentVersion: '1.12.0',
    });

    await client.health();
    await client.submitUrl(
      'https://files.example.test/manual.pdf',
      {},
      { target: { kind: 'inbody' } }
    );

    expect(ACCEPT_DOCLING_DOCUMENT_VERSION_HEADER).toBe(
      'Accept-Docling-Document-Version'
    );
    for (const request of transport.requests) {
      expect(request.headers).toMatchObject({
        accept: 'application/json',
        'accept-docling-document-version': '1.12.0',
        'x-api-key': 'base-key',
      });
    }
  });

  it('rejects an empty or non-ASCII document version', () => {
    for (const value of ['', ' 1.12.0', '1.12.0\r\nx-injected: 1', '１.12.0']) {
      expect(
        () =>
          new DoclingClient({
            baseUrl: 'https://docling.example.test',
            transport: new ScriptedTransport(),
            acceptDocumentVersion: value,
          })
      ).toThrow(DoclingProtocolError);
    }
  });
});

describe('v2.154.0 iWork input formats', () => {
  it.each([
    ['pages', 'iwork_pages'],
    ['key', 'iwork_keynote'],
    ['numbers', 'iwork_numbers'],
  ])('guesses the iWork input format for .%s files', async (extension, format) => {
    const normalized = await normalizeSourceInput({
      kind: 'file',
      base64_string: 'aVdvcmsgYXJjaGl2ZQ==',
      filename: `document.${extension}`,
    });
    expect(normalized.descriptor.format).toBe(format);
  });

  it('accepts every iWork input format in request options', async () => {
    const transport = new ScriptedTransport(task('iwork-test', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/budget.numbers',
      { from_formats: ['iwork_pages', 'iwork_keynote', 'iwork_numbers'] },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.from_formats).toEqual([
      'iwork_pages',
      'iwork_keynote',
      'iwork_numbers',
    ]);
  });
});

describe('v2.155.0 Granite Docling v2 VLM presets', () => {
  it.each(['granite_docling_v2_500m', 'granite_docling_v2_2b'])(
    'forwards the %s preset ID unchanged in request options',
    async preset => {
      const transport = new ScriptedTransport(task('granite-v2-test', 'pending'));
      const client = clientWith(transport);

      await client.submitUrl(
        'https://files.example.test/report.pdf',
        { pipeline: 'vlm', vlm_pipeline_preset: preset },
        { target: { kind: 'inbody' } }
      );

      const body = transport.requests[0]?.body as {
        options: Record<string, unknown>;
      };
      expect(body.options.pipeline).toBe('vlm');
      expect(body.options.vlm_pipeline_preset).toBe(preset);
    }
  );

  it('rejects a Granite Docling v2 preset combined with a custom config', async () => {
    const transport = new ScriptedTransport(task('granite-v2-conflict', 'pending'));
    const client = clientWith(transport);

    await expect(
      client.submitUrl(
        'https://files.example.test/report.pdf',
        {
          vlm_pipeline_preset: 'granite_docling_v2_2b',
          vlm_pipeline_custom_config: { model_spec: { name: 'GraniteDoclingV2' } },
        },
        { target: { kind: 'inbody' } }
      )
    ).rejects.toThrow(DoclingProtocolError);
    expect(transport.requests).toHaveLength(0);
  });
});

describe('v2.156.0 default VLM preset', () => {
  it('does not inject a client-side VLM preset when none is configured', async () => {
    const transport = new ScriptedTransport(task('vlm-default-omitted', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/report.pdf',
      { pipeline: 'vlm' },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.pipeline).toBe('vlm');
    expect(body.options).not.toHaveProperty('vlm_pipeline_preset');
  });

  it('forwards the explicit "default" preset ID unchanged', async () => {
    const transport = new ScriptedTransport(task('vlm-default-explicit', 'pending'));
    const client = clientWith(transport);

    await client.submitUrl(
      'https://files.example.test/report.pdf',
      { pipeline: 'vlm', vlm_pipeline_preset: 'default' },
      { target: { kind: 'inbody' } }
    );

    const body = transport.requests[0]?.body as {
      options: Record<string, unknown>;
    };
    expect(body.options.vlm_pipeline_preset).toBe('default');
  });
});
