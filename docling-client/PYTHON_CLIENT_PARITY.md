# Python client parity

This document compares `@docling/docling-client` with Docling Python 2.159.0
at commit `03cdaad`, specifically:

- `DoclingServiceClient`
- `AsyncDoclingServiceClient`
- `ConversionJob` and `AsyncConversionJob`
- the shared request, response, watcher, scheduler, and error contracts

TypeScript is naturally asynchronous, so Python's synchronous and asynchronous
facades map to one Promise/`AsyncIterable` API. No Python service-client
capability is deferred in this package. Language-specific adaptations and
additional TypeScript capabilities are documented after the parity tables.

## Client configuration

| Python constructor capability | TypeScript                                             | Parity notes                                                                                                              |
| ----------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Service URL                   | `baseUrl`                                              | Both normalize trailing slashes and reject `/v1`, query, and fragment components.                                         |
| API key                       | `apiKey`                                               | HTTP uses `X-Api-Key`; WebSocket uses the query parameter and also the header in Node.                                    |
| Document-version header       | `acceptDocumentVersion`                                | Python always sends `Accept-Docling-Document-Version`; TypeScript sends it on HTTP requests when configured.              |
| Extraction-version header     | always sent                                            | Python and TypeScript both always send `Accept-Docling-Extraction-Version: 1.0.0`; a caller `headers` entry overrides it. |
| Default conversion options    | `options`                                              | Deep-copied at construction; per-call merge is shallow.                                                                   |
| Status watcher                | `statusWatcher`                                        | `websocket` default or `polling`.                                                                                         |
| WebSocket polling fallback    | `webSocketFallbackToPoll`                              | Enabled by default.                                                                                                       |
| Poll server wait              | `pollServerWaitSeconds`                                | Five seconds by default.                                                                                                  |
| Poll client interval          | `pollClientIntervalMs`                                 | Defaults to the server-wait duration.                                                                                     |
| Job timeout                   | `jobTimeoutMs`                                         | Five minutes by default.                                                                                                  |
| Conversion concurrency        | `maxConcurrency`                                       | Eight by default; valid range 1–512.                                                                                      |
| HTTP retries                  | `httpRetries`                                          | Three by default.                                                                                                         |
| HTTP timeout                  | `httpTimeoutMs`                                        | Fetch has one total per-attempt timeout; Python/httpx exposes distinct connect and read/write/pool timeouts.              |
| HTTP backoff                  | `httpBackoffBaseMs`                                    | One second by default.                                                                                                    |
| Artifact timeout and size     | `artifactDownloadTimeout` / `maxArtifactDownloadBytes` | Direct or `artifactDownload.timeoutMs`, `maxBytes`. Same 60-second and 512-MiB defaults.                                  |
| Private artifact override     | `allowPrivateArtifactUrls`                             | Direct or `artifactDownload.allowPrivateUrls`. Now supported in both Python and TypeScript.                               |
| Artifact URL allowlist        | `artifactUrlAllowlist`                                 | Direct or `artifactDownload.artifactUrlAllowlist`. Supported in both Python and TypeScript.                               |
| Owned resource cleanup        | `close()`                                              | TypeScript close is asynchronous, idempotent, closes an injected transport once, and prevents later requests.             |

`fetch`, `transport`, `webSocketFactory`, `artifactDownloader`, and artifact
DNS/fetch injection are TypeScript extensions.

## Public operations

| Capability               | Python                          | TypeScript                             | Result/behavior                                                                                                       |
| ------------------------ | ------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Health                   | `health()`                      | `health()`                             | No retries; validates `HealthCheckResponse`, including the default `"ok"` status.                                     |
| Version                  | `version()`                     | `version()`                            | No retries; requires an object response.                                                                              |
| Close                    | `close()` / `aclose()`          | `close()`                              | Resource cleanup.                                                                                                     |
| Convert one              | sync `convert()`                | async `convert()`                      | High-level `ConversionResult`; presigned-first, safe materialization, narrow in-body fallback, Markdown+JSON default. |
| Convert many             | sync `convert_all()`            | async iterable `convertAll()`          | One task per source, lazy bounded scheduling, input order, per-source failure isolation.                              |
| Submit one               | `submit()`                      | `submitSource()` or `submit()`         | Typed job; explicit in-body target resolves to `ConversionResult`.                                                    |
| URL convenience          | HTTP source model               | `submitUrl()`                          | Adds separate source-fetch headers.                                                                                   |
| Base64 convenience       | file source model               | `submitFile()`                         | Unified base64 source.                                                                                                |
| Local/binary convenience | `Path` / `DocumentStream`       | path string / `submitBinary()`         | Multipart where the route can represent the target; unified base64 otherwise.                                         |
| Batch connectors         | `submit_batch()`                | `submitBatch()`                        | Remote source enumeration and remote/presigned target.                                                                |
| Output-format override   | `output_formats=`               | `outputFormats`                        | Overrides merged `to_formats` for submit/batch convenience calls.                                                     |
| Submit chunk job         | `submit_chunk()`                | `submitChunk*()`                       | Hybrid or hierarchical job.                                                                                           |
| Convert and chunk        | sync `chunk()`                  | async `chunk()`                        | Combined service conversion and chunking.                                                                             |
| Extract one              | sync `extract()`                | async `extract()`                      | High-level `DocumentExtractionResult`; presigned-first with result-file download, narrow in-body fallback.            |
| Extract many             | sync `extract_all()`            | async iterable `extractAll()`          | One job per source, bounded, completion order; connector sources yield every document; failures become results.       |
| Submit extraction job    | `submit_extract()`              | `submitExtract()`                      | Typed job; target decides `ExtractDocumentResponse`, `PresignedUrlConvertResponse`, or outcome counts.                |
| Per-item fan-out         | `submit_and_retrieve_each()`    | `submitAndRetrieveEach()`              | Lazy bounded full-lifecycle scheduling; completion or input order.                                                    |
| Deprecated fan-out name  | `submit_and_retrieve_many()`    | `submitAndRetrieveMany()`              | Alias retained.                                                                                                       |
| Attach to task           | internal job construction       | `job()`                                | TypeScript exposes attachment publicly.                                                                               |
| Poll                     | job `poll()`                    | client/job `poll()`                    | `wait=0` default; task-not-found mapping.                                                                             |
| Watch                    | job `watch()`                   | client/job `watch()`                   | WebSocket handshake/reconnect/fallback or polling.                                                                    |
| Wait                     | job `result()` waits internally | job `wait()` and `result()`            | TypeScript exposes terminal wait separately.                                                                          |
| Fetch typed result       | job `result()`                  | job `getResult()` / `result()`         | Target-specific loader.                                                                                               |
| Fetch raw result         | internal helpers                | `getRawResult()` / `getBinaryResult()` | TypeScript extension for integrations.                                                                                |

The Python asynchronous facade intentionally omits high-level
`convert()`, `convert_all()`, and `chunk()` methods. TypeScript includes them
because async is its native execution model. The Python async facade does have
`extract()`, `extract_all()`, and `submit_extract()`; TypeScript maps them to
the same three methods.

## Sources

| Source                               | Ordinary conversion/chunk | Batch | Notes                                                                      |
| ------------------------------------ | ------------------------- | ----- | -------------------------------------------------------------------------- |
| HTTP(S)                              | Yes                       | Yes   | Headers are preserved; ordinary conversion rejects `.zip` URLs.            |
| Base64 file                          | Yes                       | No    | JSON `FileSource`.                                                         |
| Local path                           | Yes, Node                 | No    | Read lazily when normalized, then multipart or base64 depending on target. |
| `Blob` / `ArrayBuffer` / typed array | Yes                       | No    | TypeScript extension for Node/browser integrations.                        |
| S3                                   | No                        | Yes   | Endpoint, SSL flag, optional region, optional keys, bucket, prefix, limit. |
| Azure Blob                           | No                        | Yes   | Account, container, connection string, prefix, enumeration limit.          |
| Google Cloud Storage                 | No                        | Yes   | Bucket, prefix, project/ADC, optional service-account object.              |
| Google Drive                         | No                        | Yes   | Path, token/refresh token, credentials path/object.                        |
| Generic connector                    | No                        | Yes   | Forward-compatible `kind` plus connector fields.                           |

Extraction (`/v1/extract/source/async`) accepts JSON sources only: HTTP(S), base64
file, S3, Azure Blob, Google Cloud Storage, Google Drive, and generic connector
items. `.zip` file names and URL paths are rejected locally with Python's
message. Local paths and binaries are base64-encoded for extraction. See
[Service client changes (v2.159.0)](#service-client-changes-v21590).

TypeScript mirrors Python's extension-to-input-format map, including Office
templates/macros, images, XML variants, `tar.gz`, audio/video, email, EPUB,
Box Note, iWork (`.pages`, `.key`, `.numbers`), EBCDIC, AFP, RTF, and MHTML. Unknown
extensions use the same PDF fallback. Local multipart MIME is inferred from the
filename when known.

## Targets and target-specific results

| Target               | Ordinary          | Batch | TypeScript job result                                         |
| -------------------- | ----------------- | ----- | ------------------------------------------------------------- |
| In body              | Yes               | No    | `ConversionResult`                                            |
| ZIP                  | Yes               | No    | `RawServiceResult`                                            |
| Presigned URL        | Yes               | Yes   | `PresignedUrlConvertResponse` with documents/artifacts/counts |
| S3                   | Yes               | Yes   | outcome counts                                                |
| Azure Blob           | Yes               | Yes   | outcome counts                                                |
| Google Cloud Storage | Yes               | Yes   | outcome counts                                                |
| Google Drive         | Yes               | Yes   | outcome counts                                                |
| Generic              | Python batch only | Yes   | outcome counts                                                |
| Put URL              | Wire model only   | No    | TypeScript low-level ordinary-target extension                |

`RemoteTargetResponse` is the clearer TypeScript alias for Python's historical
`PresignedUrlConvertDocumentResponse` counts-only name.

When a binary/local source uses Put or a storage target, TypeScript uses the
unified base64 endpoint rather than dropping target coordinates in the
multipart `target_type` field. This is stricter and more functional than the
overbroad Python multipart target annotation.

## Conversion options and limits

The explicit TypeScript option surface covers every field in Python
`ConvertDocumentsOptions`:

- `from_formats`, `to_formats`, `pipeline`, `page_range`
- `image_export_mode`, `include_images`, `include_page_images`, `images_scale`
- `do_ocr`, `force_ocr`, `ocr_engine`, `ocr_preset`, `ocr_lang`,
  `ocr_custom_config`
- `pdf_backend`
- `table_mode`, `table_cell_matching`, `do_table_structure`
- `do_pdf_heading_hierarchy`, `pdf_heading_hierarchy_options`
  (`HeadingHierarchyOptions` with `enabled`, `use_bookmarks`, `use_numbering`,
  `use_outline_levels`, `use_style`, `use_font_style`, `style_size_tolerance`,
  `numbering_schemes`, `max_level`, `bookmark_match_threshold`)
- `do_code_enrichment`, `do_formula_enrichment`
- `do_picture_classification`, `do_picture_description`,
  `do_chart_extraction`, `picture_description_area_threshold`
- `chart_extraction_preset`, `chart_extraction_custom_config`
- the deprecated `picture_description_local`, `picture_description_api`,
  `vlm_pipeline_model`, `vlm_pipeline_model_local`, and
  `vlm_pipeline_model_api`
- VLM, picture-description, code/formula, chart-extraction, table-structure,
  layout, and picture-classification preset/custom-config pairs, plus `asr_preset`
- `chunking_options` (inline `HybridChunkingOptions | HierarchicalChunkingOptions`)
  and `chunking_preset` for inline chunking within a convert job
- `document_timeout`, `abort_on_error`, Markdown page-break placeholder,
  and `md_compact_tables`

Known enums, page ranges, primitive shapes, and nested option object boundaries
are checked locally. Legacy VLM/picture-description model objects and the
Python model's preset/custom and legacy/new mutual-exclusion rules are also
validated before submission, including the exact Docling Core picture
classification labels. The string index accepts options introduced by a newer
managed service without forcing a client release.

Constructor options are copied. Per-call fields replace constructor fields at
the top level; `undefined` means no override and `null` clears an optional
default. Neither caller object is mutated.

High-level limits match Python:

- `maxNumPages` caps the effective page-range end.
- `pageRange` overrides the option's page range.
- `maxFileSize` preflights local, base64, and binary sources.
- Oversized input becomes a skipped result unless `raisesOnError` is enabled.
- Remote URL size remains unknown before service fetch.

TypeScript restricts limit values to safe integers, which is stricter than
Python's unbounded integer type.

## Service client changes (v2.159.0)

Python v2.159.0 at commit `03cdaad` adds the service-facing extraction API
("Create service models for extraction APIs", #4218): a
`POST /v1/extract/source/async` route, the `ExtractSourcesRequest` family, the
`ExtractionDocumentResult` result envelope, and the high-level
`extract()`, `extract_all()`, and `submit_extract()` client methods. The watcher,
scheduler, and job modules and the convert/chunk models are unchanged;
extraction fan-out reuses the existing bounded scheduler.

- `ExtractionSpec` (`json_schema`, `native_template`, `instructions`) is the
  contract. At least one of `json_schema` and `native_template` is required.
  `ExtractDocumentsOptions` is operational: `extraction_output_mode`,
  `extraction_preset`, `extraction_custom_config`, `extraction_input_channels`,
  `page_range`, and `extraction_raw_text`. `extraction_preset` and
  `extraction_custom_config` are mutually exclusive, and `schema_constrained`
  requires `json_schema`. TypeScript validates all of this before any HTTP call.
- `ExtractSourcesRequest` takes one or more JSON sources, an optional target
  (in body, presigned URL, S3, Azure Blob, Google Cloud Storage, or Google
  Drive; no ZIP and no Put), and callbacks. Without a target the client tries
  `presigned_url` and falls back to `inbody` under the same narrow rule as
  `convert()`, then combines both rejections if the fallback fails too.
- `extract()` rejects arrays and connector sources, applies the local
  `maxFileSize` preflight (a `skipped` result with a `policy` error), requires
  exactly one result document, and raises `DoclingExtractionError` for a
  non-success status unless `raisesOnError` is `false`. The presigned result
  file is downloaded and parsed; an unreadable file gives a `failure` document
  and the other documents stay available.
- `extractAll()` runs one job per source with bounded concurrency, yields in
  completion order, expands a connector source into all of its documents, turns a
  failing source into a `failure` result, and switches to polling above 64
  concurrent websocket jobs like `submitAndRetrieveEach()`.
- `ArtifactRef.artifact_type` gains `"extraction"`, `TaskType` gains
  `"extract"`, `ResultType` gains `ExtractionTaskResult` (`kind:
"ExtractionResult"`), and `DocumentCompletedItem.model_usage` carries
  `ModelUsageItem` entries (`ModelUsageStep` is `"extraction"`).
- Every HTTP request carries `Accept-Docling-Extraction-Version` with
  `EXTRACTION_RESULT_VERSION` (`1.0.0`). The server-side downgrade projectors
  of `extraction_compat.py` have no client surface.

| Python (v2.159.0)                  | TypeScript                                 | Notes                                                                |
| ---------------------------------- | ------------------------------------------ | -------------------------------------------------------------------- |
| `ExtractionSpec`                   | `ExtractionSpec`                           | Locally validated; `extra=forbid` mirrored by the validator.         |
| `ExtractDocumentsOptions`          | `ExtractDocumentsOptions`                  | Enums, preset/custom exclusivity, and page range validated.          |
| `ChannelSelection`                 | `ChannelSelection`                         | `auto`, `image`, `text`, `image_and_text`.                           |
| `ExtractSourcesRequest`            | `ExtractSourcesRequest`                    | ZIP rejection and `schema_constrained` check mirrored.               |
| `ExtractTargetRequest`             | `ExtractTargetRequest`                     | In body, presigned, and storage targets; no ZIP or Put.              |
| `ExtractionDocumentResult`         | `ExtractionDocumentResult`                 | Defaults: version `1.0.0`; items/errors empty; `source_index >= 0`.  |
| `ExtractionItem`, scopes           | `ExtractionItem`, `ExtractionScope`        | `page_no >= 1`; `validation_status` default `not_requested`.         |
| `VlmInferenceMetadata`             | `VlmInferenceMetadata`                     | `generation_time` default `-1`; `stop_reason` default `unspecified`. |
| `ExtractionTaskResult`             | `ExtractionTaskResult`                     | Member of `ResultType`.                                              |
| `ExtractDocumentResponse`          | `ExtractDocumentResponse`                  | Counts, version, documents, processing time.                         |
| `DocumentExtractionResult`         | `DocumentExtractionResult`                 | Plain object: `input`, `status`, `errors`, `items`.                  |
| `ExtractionError`                  | `DoclingExtractionError`                   | Failure and fan-out errors of `extract()`.                           |
| `extract()` / `extract_all()`      | `extract()` / `extractAll()`               | See the operations table.                                            |
| `submit_extract()`                 | `submitExtract()`                          | Target-aware generic result type.                                    |
| `ModelUsageItem`                   | `ModelUsageItem`                           | Optional `DocumentCompletedItem.model_usage`.                        |
| `ACCEPT_EXTRACTION_VERSION_HEADER` | `ACCEPT_DOCLING_EXTRACTION_VERSION_HEADER` | Sent on every request.                                               |

References:

```
https://github.com/docling-project/docling/blob/v2.159.0/docling/datamodel/service/options.py#L1232
https://github.com/docling-project/docling/blob/v2.159.0/docling/datamodel/service/requests.py#L258
https://github.com/docling-project/docling/blob/v2.159.0/docling/datamodel/service/responses.py#L226
https://github.com/docling-project/docling/blob/v2.159.0/docling/datamodel/service/callbacks.py#L63
https://github.com/docling-project/docling/blob/v2.159.0/docling/datamodel/service/extraction_compat.py#L39
https://github.com/docling-project/docling/blob/v2.159.0/docling/datamodel/extraction.py#L117
https://github.com/docling-project/docling/blob/v2.159.0/docling/service_client/client.py#L1834
https://github.com/docling-project/docling/blob/v2.159.0/docling/service_client/_async_client.py#L471
https://github.com/docling-project/docling/blob/v2.159.0/docling/service_client/exceptions.py#L106
```

## Service client changes (v2.158.0)

Python v2.158.0 at commit `b7d528c` adds one service-facing option to
`ConvertDocumentsOptions`: `asr_preset` for automatic speech recognition (ASR)
of audio and video inputs. The `DoclingServiceClient`,
`AsyncDoclingServiceClient`, watcher, scheduler, job, and exception modules and
the remaining `docling.datamodel.service` models (`requests.py`, `responses.py`,
`sources.py`, `targets.py`, `callbacks.py`, `chunking.py`, `tasks.py`) were
re-checked against the TypeScript contracts and are unchanged. The other
`InputFormat`, `OutputFormat`, `PdfBackend`, `ProcessingPipeline`,
`ResponseFormat`, `VlmModelType`, `InferenceFramework`, and
`TransformersModelType` values and all other `ConvertDocumentsOptions` fields match
the existing TypeScript unions.

- `ConvertDocumentsOptions.asr_preset` is an optional string (default `None`/`null`
  on the wire) for selecting an ASR model preset (e.g. `"default"`, `"whisper_tiny"`,
  `"whisper_turbo"`, `"granite_speech_5_0_2b"`, `"granite_speech_5_0_470m_turboctc"`).
  The TypeScript `ConvertDocumentsOptions` interface includes `asr_preset?: string | null;`
  and the request-option validator checks it via `STRING_OPTIONS`.

| Python (v2.158.0)                    | TypeScript                           | Wire key     | Notes                                                       |
| ------------------------------------ | ------------------------------------ | ------------ | ----------------------------------------------------------- |
| `ConvertDocumentsOptions.asr_preset` | `ConvertDocumentsOptions.asr_preset` | `asr_preset` | Optional string; preset ID for speech recognition pipeline. |

References:

```
https://github.com/docling-project/docling/blob/v2.158.0/docling/datamodel/service/options.py#L952
https://github.com/docling-project/docling/blob/v2.158.0/docling/datamodel/asr_preset_registry.py#L26
https://github.com/docling-project/docling/blob/v2.158.0/docling/datamodel/asr_presets.py#L85
https://github.com/docling-project/docling/blob/v2.158.0/docling/service_client/client.py#L920
https://github.com/docling-project/docling/blob/v2.158.0/docling/service_client/_async_client.py#L109
```

## Service client changes (v2.157.0)

Python v2.157.0 at commit `260458b` adds one service-facing change since
v2.156.0: the `InputFormat.MEDIAWIKI` (`"mediawiki"`) input format for the new
MediaWiki backend. The `DoclingServiceClient`, `AsyncDoclingServiceClient`,
watcher, scheduler, job, and exception modules and the remaining
`docling.datamodel.service` models (`options.py`, `requests.py`, `responses.py`,
`sources.py`, `targets.py`, `callbacks.py`, `chunking.py`, `tasks.py`) were
re-checked against the TypeScript contracts and are unchanged. The other
`InputFormat`, `OutputFormat`, `PdfBackend`, `ProcessingPipeline`,
`ResponseFormat`, `VlmModelType`, `InferenceFramework`, and
`TransformersModelType` values and the `ConvertDocumentsOptions` fields match
the existing TypeScript unions.

- `InputFormat.MEDIAWIKI` is a new enum member, so
  `ConvertDocumentsOptions.from_formats` (which defaults to every `InputFormat`)
  can now contain `"mediawiki"`. The TypeScript `InputFormat` union and the
  `from_formats` validator accept it.
- Python maps the extensions `wiki`, `wikitext`, `xml.gz`, `wiki.gz`, and
  `wikitext.gz` to it in `FormatToExtensions`; the service client builds its
  extension table from that mapping, and `_guess_input_format()` now checks the
  compound suffixes `tar.gz`, `xml.gz`, `wiki.gz`, and `wikitext.gz` before
  falling back to the last extension. The TypeScript source normalizer adds the
  same five extensions to `EXTENSION_FORMATS` and checks the same compound
  suffixes (plus the existing `dclg.xml`) in `guessInputFormat()`. Other
  `.gz` files still fall back to `pdf`, as in Python.
- The MIME types for the format (`text/plain`, `application/xml`) are
  server-side detection data. The client sends no MIME type for it, and
  `guessMimeType()` is unchanged.

| Python (v2.157.0)                               | TypeScript                         | Wire key       | Notes                                                                 |
| ----------------------------------------------- | ---------------------------------- | -------------- | --------------------------------------------------------------------- |
| `InputFormat.MEDIAWIKI`                         | `InputFormat` member `'mediawiki'` | `from_formats` | Accepted by option validation; also the normalized source format.     |
| `FormatToExtensions[MEDIAWIKI]`                 | `EXTENSION_FORMATS` entries        | n/a            | `wiki`, `wikitext`, `xml.gz`, `wiki.gz`, `wikitext.gz`.               |
| `_BaseDoclingServiceClient._guess_input_format` | `guessInputFormat()`               | n/a            | Compound suffixes `tar.gz`, `xml.gz`, `wiki.gz`, `wikitext.gz` first. |

References:

```
https://github.com/docling-project/docling/blob/v2.157.0/docling/datamodel/base_models.py#L124
https://github.com/docling-project/docling/blob/v2.157.0/docling/datamodel/base_models.py#L180
https://github.com/docling-project/docling/blob/v2.157.0/docling/datamodel/base_models.py#L257
https://github.com/docling-project/docling/blob/v2.157.0/docling/service_client/client.py#L601
https://github.com/docling-project/docling/blob/v2.157.0/docling/service_client/client.py#L912
```

## Service client changes (v2.156.0)

Python v2.156.0 at commit `24b03bb` adds no service-client or service-datamodel
API surface. `DoclingServiceClient`, `AsyncDoclingServiceClient`, the watcher,
scheduler, job, and exception modules, and the `docling.datamodel.service`
models (`options.py`, `requests.py`, `responses.py`, `sources.py`, `targets.py`,
`callbacks.py`, `chunking.py`, `tasks.py`) were re-checked against the
TypeScript contracts. The `InputFormat`, `OutputFormat`, `ResponseFormat`,
`VlmModelType`, `InferenceFramework`, and `TransformersModelType` enums and the
`ConvertDocumentsOptions` fields are unchanged, so no TypeScript runtime
behavior changed.

The release's one feature is server-side: Granite Docling v2 500M
(`granite_docling_v2_500m`) becomes the default VLM preset
(the `PipelineOptions.vlm_options` default).
The service resolves the `default` preset and an omitted `vlm_pipeline_preset`
itself, so the TypeScript client sends no preset unless the caller sets one and
needs no new enum or option. `vlm_pipeline_preset` JSDoc now documents the new
default, and tests confirm that an omitted preset is not injected and an
explicit `"default"` is forwarded unchanged. The remaining changes (MinerU
equation delimiters, backend serializer alignment, MLX multi-token-prediction
decoding) have no service-client surface.

| Python (v2.156.0)                              | TypeScript                                    | Wire key              | Notes                                                                   |
| ---------------------------------------------- | --------------------------------------------- | --------------------- | ----------------------------------------------------------------------- |
| `ConvertDocumentsOptions.vlm_pipeline_preset`  | `ConvertDocumentsOptions.vlm_pipeline_preset` | `vlm_pipeline_preset` | Opaque string; JSDoc documents the new service-side default preset.     |
| `PipelineOptions` default `vlm_options` preset | none (server-side)                            | n/a                   | Not injected by the client; tests cover omitted and `"default"` values. |

References:

```
https://github.com/docling-project/docling/blob/v2.156.0/docling/datamodel/service/options.py#L791
https://github.com/docling-project/docling/blob/v2.156.0/docling/datamodel/pipeline_options.py#L1391
https://github.com/docling-project/docling/blob/v2.156.0/docling/datamodel/pipeline_options.py#L1765
```

## Service client changes (v2.155.0)

Python v2.155.0 at commit `4335cd3` adds no service-client or service-datamodel
API surface. `DoclingServiceClient`, `AsyncDoclingServiceClient`, the watcher,
scheduler, job, and exception modules, and the `docling.datamodel.service`
models (`options.py`, `requests.py`, `responses.py`, `sources.py`, `targets.py`,
`callbacks.py`, `chunking.py`, `tasks.py`) were re-checked against the
TypeScript contracts. The `InputFormat`, `OutputFormat`, `ResponseFormat`,
`VlmModelType`, `PdfBackend`, and `ProcessingPipeline` enums, the
`ConvertDocumentsOptions` and `HeadingHierarchyOptions` fields, and the
extension-to-format table are unchanged, so no TypeScript runtime behavior
changed.

The release's one feature is server-side: the Granite Docling v2 VLM presets
(`granite_docling_v2_500m`, `granite_docling_v2_2b`) with MLX, doclang tasks,
and a crop-based layout path. Presets travel as opaque strings in
`vlm_pipeline_preset`, which the service resolves, so no new enum or option is
needed. `vlm_pipeline_preset` now documents these IDs, and tests confirm they
are forwarded unchanged and stay mutually exclusive with
`vlm_pipeline_custom_config`. The remaining fixes (PPTX chart titles, table
native line cells) have no service-client surface.

| Python (v2.155.0)                             | TypeScript                                    | Wire key                                                 | Notes                                                           |
| --------------------------------------------- | --------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------- |
| `ConvertDocumentsOptions.vlm_pipeline_preset` | `ConvertDocumentsOptions.vlm_pipeline_preset` | `vlm_pipeline_preset` (`granite_docling_v2_500m`, `_2b`) | Opaque string; JSDoc lists the new IDs; forwarding tests added. |
| `ConvertDocumentsOptions` preset/custom check | `validateOptionExclusivity` (`sources.ts`)    | `vlm_pipeline_preset` / `vlm_pipeline_custom_config`     | Unchanged; conflict test uses a Granite Docling v2 preset.      |

References:

```
https://github.com/docling-project/docling/blob/v2.155.0/docling/datamodel/service/options.py#L791
https://github.com/docling-project/docling/blob/v2.155.0/docling/datamodel/service/options.py#L820
https://github.com/docling-project/docling/blob/v2.155.0/docling/datamodel/service/options.py#L1077
```

## Service client changes (v2.154.0)

Python v2.154.0 at commit `6b5ab0d` adds no service-client or service-datamodel
API surface. `DoclingServiceClient`, `AsyncDoclingServiceClient`, the watcher,
scheduler, job, and exception modules, and the `docling.datamodel.service`
models (`options.py`, `requests.py`, `responses.py`, `sources.py`, `targets.py`,
`callbacks.py`, `chunking.py`, `tasks.py`) were re-checked field by field and
match the TypeScript contracts, so no TypeScript type, option, or runtime
behavior changed. `ConvertDocumentsOptions`, `HeadingHierarchyOptions`, and the
`InputFormat`, `OutputFormat`, `ResponseFormat`, `PdfBackend`, and
`ProcessingPipeline` enums are unchanged, and the TypeScript extension table
still equals the table Python builds in `_build_extension_to_format_map()`.

The release's changes are server-side or core-library behavior:

- iWork backend: Pages and Keynote tables now read number, date, and checkbox
  cells. The input formats (`iwork_pages`, `iwork_keynote`, `iwork_numbers`) and
  their `pages`, `key`, and `numbers` extensions already exist in TypeScript.
  Regression tests now cover them.
- Generic ZIP inputs have a default expansion limit, the Tesseract CLI DPI hint
  is optional, and the Unlimited-OCR VLM presets default to a local server.
  These act on the server pipeline and are not exposed as service options.
- The remaining fixes (email, mets, pptx, docx, latex, xlsx, epub, nemotron-parse,
  and the `convert-remote` CLI `.env` handling) have no service-client surface.

| Python (v2.154.0)                                                 | TypeScript                                   | Wire key                                        | Notes                                |
| ----------------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------- | ------------------------------------ |
| `InputFormat.IWORK_PAGES/KEYNOTE/NUMBERS`                         | `InputFormat` / `INPUT_FORMATS`              | `iwork_pages`, `iwork_keynote`, `iwork_numbers` | Unchanged; tests added.              |
| `FormatToExtensions[IWORK_*]`                                     | `EXTENSION_FORMATS`                          | `pages`, `key`, `numbers`                       | Unchanged; extension guessing tests. |
| `DoclingServiceClient.__init__` `Accept-Docling-Document-Version` | `DoclingClientOptions.acceptDocumentVersion` | `Accept-Docling-Document-Version`               | Unchanged since v2.153.0.            |

References:

```
https://github.com/docling-project/docling/blob/v2.154.0/docling/datamodel/base_models.py#L131
https://github.com/docling-project/docling/blob/v2.154.0/docling/datamodel/base_models.py#L186
https://github.com/docling-project/docling/blob/v2.154.0/docling/service_client/client.py#L915
https://github.com/docling-project/docling/blob/v2.154.0/docling/datamodel/service/options.py#L302
```

## Service client changes (v2.153.0)

Python v2.153.0 at commit `33f33aa` adds one service-client behavior. The
service datamodels (`options.py`, `requests.py`, `responses.py`, `sources.py`,
`targets.py`, `callbacks.py`, `chunking.py`, `tasks.py`) and the watcher,
scheduler, job, and exception modules were re-checked field by field and
already match the TypeScript contracts, so no other TypeScript type or option
changed.

- Both `DoclingServiceClient` and `AsyncDoclingServiceClient` now stamp an
  `Accept-Docling-Document-Version` header on every HTTP request. Its value is
  the newest DoclingDocument schema version (`CURRENT_VERSION`) the installed
  docling-core can read, so the service can down-project newer documents. The
  WebSocket status stream does not carry the header.
- TypeScript keeps the remote client schema-neutral and does not depend on
  `@docling/docling-core`, so it cannot know which schema version the
  application reads. The header is therefore opt-in through
  `acceptDocumentVersion`; pass `CURRENT_VERSION` from
  `@docling/docling-core` to match Python. The dedicated option overrides a
  same-named entry in `headers`, mirrors Python's client-level (not per-call)
  placement, and rejects empty or non-visible-ASCII values. Artifact downloads
  never receive it, like `X-Api-Key`.

| Python change (v2.153.0)                        | TypeScript                                   | Wire key                          | Notes                                                        |
| ----------------------------------------------- | -------------------------------------------- | --------------------------------- | ------------------------------------------------------------ |
| Client stamps `Accept-Docling-Document-Version` | `DoclingClientOptions.acceptDocumentVersion` | `Accept-Docling-Document-Version` | Opt-in; client-level header on every HTTP request.           |
| Header name used by both sync and async clients | `ACCEPT_DOCLING_DOCUMENT_VERSION_HEADER`     | `Accept-Docling-Document-Version` | Exported constant; stored lowercase like other HTTP headers. |

References:

```
https://github.com/docling-project/docling/blob/v2.153.0/docling/service_client/client.py#L969
https://github.com/docling-project/docling/blob/v2.153.0/docling/service_client/_async_client.py#L155
```

## Service client changes (v2.152.0)

Python v2.152.0 at commit `311b683` introduces options for customizing heading numbering and changes the default pipeline behavior on the wire.

- In `ConvertDocumentsOptions`, `pipeline` is now an optional `ProcessingPipeline` and defaults to `None`/`null` on the wire. This allows the server to select its configured default pipeline (normally `standard` unless overridden by an administrator) rather than forcing `standard` from the client.
- In `HeadingHierarchyOptions` (nested fine-tuning under `pdf_heading_hierarchy_options`), two new options have been introduced: `numbering_keywords` (a mapping of numeral scheme families to non-English keyword arrays) and `numbering_number_words` (extra number words for enumerators).

| Python change (v2.152.0)                         | TypeScript                                              | Option/Wire key          | Notes                                                             |
| ------------------------------------------------ | ------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------- |
| `ConvertDocumentsOptions.pipeline` is optional   | `pipeline?: ProcessingPipeline \| null`                 | `pipeline`               | Defaults to `null` so the server can choose its default pipeline. |
| `HeadingHierarchyOptions.numbering_keywords`     | `numbering_keywords?: Record<string, string[]> \| null` | `numbering_keywords`     | Mapping for non-English numbering keyword families.               |
| `HeadingHierarchyOptions.numbering_number_words` | `numbering_number_words?: string[] \| null`             | `numbering_number_words` | Extra number words for matching enumerators.                      |

References:

```
https://github.com/docling-project/docling/blob/v2.152.0/docling/datamodel/service/options.py#L459
https://github.com/docling-project/docling/blob/v2.152.0/docling/datamodel/pipeline_options.py#L2201
https://github.com/docling-project/docling/blob/v2.152.0/docling/datamodel/pipeline_options.py#L2219
```

## Service client changes (v2.151.1)

Python v2.151.1 at commit `56d39ff` (including v2.151.0 and v2.150.1) changes
two service-client behaviors and one service-datamodel description. The remaining
changes (backend, CLI, and pipeline fixes) are server-side or core-library
behavior with no service-client or service-datamodel surface.

| Python change                                                                | TypeScript                          | Notes                                                                                                  |
| ---------------------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| WebSocket poll fallback stays within the original timeout (#5121)            | `watchTask()`                       | The fallback polls with the time left; exhausted or expired budgets raise the caller's timeout.        |
| Input iterator errors propagate from batch scheduling (#5013)                | `boundedOutcomes()`, `convertAll()` | Already matched: iterator failures reject the generator and cancel active work. Regression test added. |
| Chart extraction preset examples list `granite_vision_v4_mlx` and `..._v3_3` | `ConvertDocumentsOptions`           | Documentation comment on `chart_extraction_preset` updated; the field remains `string \| null`.        |

References:

```
https://github.com/docling-project/docling/blob/v2.151.1/docling/service_client/watchers.py#L98
https://github.com/docling-project/docling/blob/v2.151.1/docling/service_client/watchers.py#L184
https://github.com/docling-project/docling/blob/v2.151.1/docling/service_client/_scheduler.py#L86
https://github.com/docling-project/docling/blob/v2.151.1/docling/datamodel/service/options.py#L650
```

## Service client changes (v2.150.0)

Python v2.150.0 at commit `6852c27` is a release bump over v2.149.0.
All service-client and service datamodel APIs, options, enums, endpoints,
watchers, schedulers, and error models remain in full parity:

- `DoclingServiceClient` and `AsyncDoclingServiceClient`:
  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/client.py#L914
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/_async_client.py#L109
  ```
- Service datamodels and options in `docling.datamodel.service`:
  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/options.py#L302
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/requests.py#L199
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/responses.py#L264
  ```
- Task status watchers and jobs:
  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/watchers.py#L92
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/job.py#L67
  ```

## Service client changes (v2.149.0)

Python v2.149.0 at commit `8103d81` is a release bump over v2.148.0.
All service-client and service datamodel APIs, options, enums, endpoints,
watchers, schedulers, and error models remain in full parity:

- `DoclingServiceClient` and `AsyncDoclingServiceClient`:
  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/client.py#L914
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/_async_client.py#L109
  ```
- Service datamodels and options in `docling.datamodel.service`:
  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/options.py#L302
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/requests.py#L199
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/responses.py#L264
  ```
- Task status watchers and jobs:
  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/watchers.py#L92
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/job.py#L67
  ```

## Service client changes (v2.148.0)

Python v2.148.0 at commit `0fa0918` adds two service-facing changes since
v2.147.0. The remaining changes (superscript/subscript detection, backend
fixes) are server-side or core-library behavior with no service-client or
service-datamodel surface.

- `InputFormat.CALENDAR` (`"calendar"`) for the new iCalendar backend, with the
  extensions `ics`, `ical`, `icalendar`, and `ifb` and the `text/calendar` MIME
  type. `ConvertDocumentsOptions.from_formats` defaults to every `InputFormat`:

  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/base_models.py#L136
  ```

  The TypeScript `InputFormat` union includes `'calendar'`, the `from_formats`
  validator accepts it, and the source normalizer maps those extensions to it
  through the same extension table that Python builds in
  `_build_extension_to_format_map()`:

  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/client.py#L906
  ```

- `ResponseFormat` gained `SURYA_HTML` (Surya OCR 2.5), `UNLIMITED_OCR2`,
  `LIGHTONOCR_MARKDOWN`, and `NEMOTRON_PARSE_V3_5`, used by
  `VlmModelLocal.response_format` and `VlmModelApi.response_format`:

  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/pipeline_options_vlm_model.py#L120
  ```

  The TypeScript `VlmResponseFormat` (alias `ResponseFormat`) union and the
  request-option validator accept the new values.

| Python (v2.148.0)                    | TypeScript                                   | Wire key              |
| ------------------------------------ | -------------------------------------------- | --------------------- |
| `InputFormat.CALENDAR`               | `InputFormat` / `INPUT_FORMATS`              | `calendar`            |
| `FormatToExtensions[CALENDAR]`       | `EXTENSION_FORMATS` / `guessMimeType()`      | `ics`, `ifb`, ...     |
| `ResponseFormat.SURYA_HTML`          | `VlmResponseFormat` / `VLM_RESPONSE_FORMATS` | `surya_html`          |
| `ResponseFormat.UNLIMITED_OCR2`      | `VlmResponseFormat` / `VLM_RESPONSE_FORMATS` | `unlimited_ocr2`      |
| `ResponseFormat.LIGHTONOCR_MARKDOWN` | `VlmResponseFormat` / `VLM_RESPONSE_FORMATS` | `lightonocr_markdown` |
| `ResponseFormat.NEMOTRON_PARSE_V3_5` | `VlmResponseFormat` / `VLM_RESPONSE_FORMATS` | `nemotron_parse_v3_5` |

## Service client changes (v2.147.0)

Python v2.147.0 at commit `e3681a6` formally exposes `artifact_url_allowlist` and `_allow_private_artifact_urls` in `DoclingServiceClient.__init__`:

```
https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/client.py#L933
```

TypeScript fully supports these options:

- `artifactUrlAllowlist` (and nested `artifactDownload.artifactUrlAllowlist`) parses origins to selectively trust internal endpoints.
- `allowPrivateArtifactUrls` (and nested `artifactDownload.allowPrivateUrls`) completely bypasses public-address checks when desired.

| Python (v2.147.0)              | TypeScript                 | Option Key                 |
| ------------------------------ | -------------------------- | -------------------------- |
| `artifact_url_allowlist`       | `artifactUrlAllowlist`     | `artifactUrlAllowlist`     |
| `_allow_private_artifact_urls` | `allowPrivateArtifactUrls` | `allowPrivateArtifactUrls` |

## Service client changes (v2.146.0)

Python v2.146.0 at commit `c622bcb` includes two service-facing fixes since
v2.145.0. The remaining v2.146.0 changes (VLM presets, LightOnOCR-3,
Nemotron parsing, and backend fixes) are server-side or core-library behavior
with no service-client or service-datamodel surface.

- `ArtifactRef.artifact_type` now allows `"chunks"`:

  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/responses.py#L138
  ```

  The TypeScript `ArtifactType` union includes `'chunks'` and the presigned
  response validator accepts it. `selectDocumentArtifact()` still materializes
  only `resource_bundle` or `json` artifacts, so a `chunks` artifact is never
  mistaken for a document.

- The presigned-first auto-target path no longer hides the presigned rejection
  when the `InBody` fallback is also refused. When the fallback fails with HTTP
  400 or 422, Python raises a combined `ServiceError` that keeps the fallback
  status and appends the presigned detail:

  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/client.py#L857
  ```

  TypeScript `combineInBodyFallbackError()` mirrors this and throws a
  `DoclingServiceError` with the fallback status and the combined `detail`
  that appends "The client tried the InBody target because the server rejected
  the presigned_url target: <presigned detail>" to the fallback detail. Other
  fallback failures propagate unchanged.

| Python (v2.146.0)           | TypeScript                     | Wire key        |
| --------------------------- | ------------------------------ | --------------- |
| `ArtifactRef.artifact_type` | `ArtifactType`                 | `artifact_type` |
| `_inbody_fallback_error()`  | `combineInBodyFallbackError()` | `detail`        |

## Service client changes (v2.145.0)

Python v2.145.0 at commit `45d334e` includes two service-facing changes since
v2.142.0. Everything else in the v2.143.0–v2.145.0 range (OCR, VLM, ASR,
backend fixes, mixed-format ZIP inputs) is server-side or core-library
behavior with no service-client or service-datamodel surface.

- `ZipArchiveResult` gained an optional `filename` (v2.143.0), a suggested
  download name for the archive:

  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/responses.py#L122
  ```

  The TypeScript `ZipArchiveResult` interface exposes `filename?: string | null`.
  Raw ZIP downloads already surfaced the `Content-Disposition` name through
  `RawServiceResult.filename`.

- The service client no longer sends the default page range in request options
  (v2.145.0). Python's `_resolve_options()` only writes `page_range` back when
  the effective range differs from the merged options:

  ```
  https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/client.py#L431
  ```

  TypeScript `applyPageLimits()` mirrors this: with no `page_range`, `pageRange`,
  or `maxNumPages`, no `page_range` is sent, and an unset range is never
  materialized as the all-pages default.

| Python (v2.145.0)               | TypeScript                  | Wire key     |
| ------------------------------- | --------------------------- | ------------ |
| `ZipArchiveResult.filename`     | `ZipArchiveResult.filename` | `filename`   |
| `_resolve_options()` page range | `applyPageLimits()`         | `page_range` |

## Version bump (v2.142.0)

Python v2.142.0 at commit `6aaf87e` is a version-only bump over v2.141.0.
No new fields, types, or operations were added to the service client or
service datamodel APIs. All TypeScript types, interfaces, methods, and
validation logic added in previous releases remain in full parity.

## Internal scheduler refactoring (v2.141.0)

`AsyncDoclingServiceClient.submit_and_retrieve_each()` was refactored in
Python v2.141.0 to use an internal `_run_bounded()` helper from
`docling/service_client/_scheduler.py` for bounded concurrency fan-out:

```
https://github.com/docling-project/docling/blob/v2.150.0/docling/service_client/_scheduler.py#L31
```

The TypeScript scheduler already implements equivalent bounded-concurrency
semantics via `boundedOutcomes()` in `scheduler.ts`. No TypeScript API
changes are needed; this is a pure internal refactoring on the Python side.

## Response model changes (v2.139.0)

`ConfidenceScores` gained a recursive `pages` field in Python v2.139.0:

```
https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/responses.py#L45
```

When present, it maps 1-based page numbers to per-page `ConfidenceScores`
objects. The TypeScript `ConfidenceScores` interface includes the
`pages` field (`Record<number, ConfidenceScores> | null | undefined`) and the
`parseConfidence` validator recursively validates each page entry.

| Python field (v2.139.0)  | TypeScript field         | Wire key |
| ------------------------ | ------------------------ | -------- |
| `ConfidenceScores.pages` | `ConfidenceScores.pages` | `pages`  |

## Response model changes (v2.133.0)

`DocumentResultItem` (exported as `ExportResult`) renamed its field
`content` to `document` in Python v2.133.0:

```
https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/responses.py#L80
```

Pydantic continues to serialize the field as `content` on the wire via
`serialize_by_alias`, so all current service deployments still send `content`
in the JSON response. The TypeScript client:

- accepts **both** `content` (legacy wire) and `document` (future wire) when
  parsing `ExportResult` objects returned inside `ChunkDocumentResponse`;
- exposes the canonical Python name `document` on the TypeScript
  `ExportResult` interface and retains deprecated `content` for compatibility;
- retains backwards-compatible parse logic via `value.content ?? value.document`
  in the internal `parseExportResult` helper.

| Python field (v2.133.0)       | TypeScript field        | Wire key sent by service |
| ----------------------------- | ----------------------- | ------------------------ |
| `DocumentResultItem.document` | `ExportResult.document` | `content` (alias)        |

## Chunking

Both clients call the dedicated async routes:

```text
POST /v1/chunk/hybrid/source/async
POST /v1/chunk/hybrid/file/async
POST /v1/chunk/hierarchical/source/async
POST /v1/chunk/hierarchical/file/async
```

Both support:

- conversion options;
- hybrid `max_tokens`, `tokenizer`, and `merge_peers`;
- shared `use_markdown_tables`, `use_markdown_images`, `image_placeholder`,
  and `include_raw_text`;
- `include_converted_doc`;
- in-body `ChunkDocumentResponse`;
- URL/base64/local/binary input.

TypeScript additionally exposes multi-source JSON chunk jobs, all chunker
options directly, and callbacks on JSON chunk requests. The multipart Serve
route has no callback form field, so the client rejects callbacks there rather
than silently discarding them. Known chunk-option primitives are validated
locally, and the route-selected chunker discriminator cannot be overridden by
an untyped payload.

`OutputFormat` still contains `"chunks"` because the Python enum does. That
value does not select a Serve chunk task; callers use the chunk routes.

## Jobs, watchers, and scheduling

| Behavior                  | Python                                             | TypeScript                                                                                                       |
| ------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Initial task data         | task id, submitted time, status, position          | Same                                                                                                             |
| `status` property         | status string                                      | Full cached `TaskStatusResponse`                                                                                 |
| Queue position            | Yes                                                | Yes                                                                                                              |
| Done state                | success/failure                                    | Same                                                                                                             |
| Poll default              | `wait=0`                                           | Same                                                                                                             |
| Default watch             | WebSocket                                          | Same                                                                                                             |
| WebSocket auth            | query plus header                                  | Query plus header in Node; browser WebSocket APIs prohibit custom headers, so browsers use the query credential. |
| Serve handshake           | sends `"next"` after nonterminal update            | Same                                                                                                             |
| Transport reconnects      | Three with exponential delays                      | Same                                                                                                             |
| Protocol/server error     | no transport reconnect                             | Same                                                                                                             |
| Poll fallback             | configurable                                       | Same                                                                                                             |
| Poll cadence              | minimum client interval when server returns early  | Same                                                                                                             |
| Terminal cached `watch()` | contacts watcher and yields current service status | Same                                                                                                             |
| Cancellation              | coroutine/task cancellation                        | `AbortSignal`                                                                                                    |

WebSockets and pending event waits are closed on success, error, timeout,
cancellation, callback failure, and early iterator return. A server error
falls back immediately when configured; only transport/connection failures
consume reconnect attempts.

Source normalization is cancellation-aware as well: pre-aborted calls do no
file I/O, Node path reads receive the caller signal, and binary materialization
checks cancellation before and after asynchronous reads.

Both schedulers:

- validate concurrency from 1 through 512;
- start lazily and bound complete submit/watch/result lifecycles;
- support completion order or input order;
- isolate ordinary item failures as values;
- cancel active work and close the input iterator when the consumer stops;
- switch fan-out waits above 64 in-flight jobs from WebSockets to polling.

Python's `submit_and_retrieve_each()` default is always eight even if the
client's conversion concurrency differs; TypeScript matches that behavior.
TypeScript also accepts `AsyncIterable`, preserves generic metadata, and
provides compile-time-correct auto-target result unions.

## HTTP policy

The built-in transport matches Python:

| Condition                                | Policy                                   |
| ---------------------------------------- | ---------------------------------------- |
| HTTP 500 or 502                          | Retry every method, exponential backoff  |
| HTTP 429 or 503 with valid `Retry-After` | Retry after numeric seconds or HTTP date |
| HTTP 429 or 503 without valid header     | Do not retry                             |
| Network/transport failure                | Retry GET, HEAD, and OPTIONS only        |
| Caller cancellation                      | Never retry                              |
| Health/version                           | Zero retries                             |
| Successful service response              | Exactly HTTP 200                         |

Retried response bodies are canceled, zero-delay retries do not sleep, and the
exhausted error preserves status and service detail. The Fetch implementation
uses one total timeout per attempt instead of httpx's separate phase timeouts.

A custom `DoclingTransport` replaces the complete built-in HTTP policy. That
is an integration boundary, not a partial hook: the host owns response status,
headers, binary handling, retries, quotas, timeout, and error mapping.

## Error mapping

| Python error                             | TypeScript                           |
| ---------------------------------------- | ------------------------------------ |
| `DoclingServiceClientError`              | `DoclingError`                       |
| `ServiceError`                           | `DoclingServiceError`                |
| generic non-retryable HTTP service error | `DoclingHttpError`                   |
| `ServiceUnavailableError`                | `DoclingServiceUnavailableError`     |
| `ResponseSchemaMismatchError`            | `DoclingResponseSchemaMismatchError` |
| `UsageLimitExceededError`                | `DoclingUsageLimitExceededError`     |
| `TaskExecutionError`                     | `DoclingTaskError`                   |
| `TaskTimeoutError`                       | `DoclingTimeoutError`                |
| `TaskNotFoundError`                      | `DoclingTaskNotFoundError`           |
| `ResultNotReadyError`                    | `DoclingResultNotReadyError`         |
| `ResultExpiredError`                     | `DoclingResultExpiredError`          |
| `ArtifactDownloadError`                  | `DoclingArtifactDownloadError`       |
| `ConversionError`                        | `DoclingConversionError`             |
| `BatchConversionError`                   | `DoclingBatchConversionError`        |

All service-originated TypeScript errors share `DoclingServiceError`, including
HTTP, availability, quota, and schema failures. Quota errors preserve the
service message, current usage, and limit.

Result lookup implements all Python branches:

- `"Task not found."` becomes task-not-found;
- missing result plus cached failure becomes authoritative task failure;
- missing result plus cached success becomes expired;
- missing result before a terminal state becomes not-ready;
- unexpected 404 detail remains a service error with status/detail;
- terminal task failure still fetches the result to recover structured failure
  information.

## Response and artifact validation

TypeScript validates the complete service boundary it consumes:

- task id/type (`convert`, `chunk`, `extract`)/status, position, progress counts, and structured failure;
- every in-body extraction document, item, scope, validation status, and
  inference metadata block, and the downloaded extraction result files;
- converted document wrapper, status, errors, timings, confidence, and
  processing time;
- every chunk and per-document chunk result;
- every presigned count, document item, artifact type, MIME, URI, error, and
  timing;
- task-failure category, phase, retryability, and string details;
- health/version and binary metadata.

The exported `FailureCategory`, `DoclingComponentType`, `ProfilingScope`,
`QualityGrade`, and `ConfidenceScores` types mirror the corresponding Python
wire contracts; the public result types use those structured definitions
rather than unbounded strings or generic records.

Python Pydantic reconstructs and validates the complete version-pinned
`DoclingDocument`. TypeScript intentionally validates the document identity
(`schema_name` and `name`) at the client boundary and leaves the remaining
version-specific JSON generic. Applications can parameterize
`DoclingClient<TDocument>` with their installed
`@docling/docling-core` type. This avoids coupling the transport package to a
stale or mismatched core schema.

Presigned materialization otherwise matches Python and adds stricter checks:

- dedicated header-free artifact transport;
- public-address SSRF protection on every redirect;
- all DNS answers must be globally routable, rather than checking one answer;
- five redirect, timeout, and compressed-size limits;
- bounded streaming ZIP inflation, uncompressed-size and entry-count limits;
- path traversal rejection;
- exactly one top-level Docling JSON document;
- image MIME/signature validation before embedding.

## TypeScript-only capabilities

These are deliberately richer than the Python client:

- `AbortSignal` on submissions, polling, watching, result fetching, artifact
  download, and fan-out;
- injectable HTTP transport/fetch, WebSocket factory, artifact downloader,
  artifact fetch, DNS resolver, sleep function, and private-URL policy;
- public task attachment and raw JSON/binary result methods;
- full cached status objects and a public `wait()` method;
- browser `Blob`, `ArrayBuffer`, typed-array, and base64 sources;
- `AsyncIterable` fan-out;
- low-level Put target support;
- complete target-aware generic return types and typed auto-target unions;
- batch callbacks and output-format override;
- full chunk options, multi-source JSON chunking, callbacks, and
  `include_converted_doc`;
- `AbortSignal` and injectable artifact downloads for extraction result files;
- stricter all-address artifact DNS validation and bounded bundle inflation;
- external-target binary submission that preserves coordinates by choosing the
  unified JSON route;
- a version-neutral document boundary that can be parameterized with any
  installed Docling Core schema.

## Deliberate language adaptations

These are implemented adaptations, not postponed features:

- There is no blocking TypeScript facade; all I/O returns Promises or async
  iterables.
- TypeScript `ConversionResult` carries a plain document JSON object, input
  descriptor, status, errors, timings, confidence, and processing time.
  Python additionally constructs a lightweight `InputDocument` and empty
  `AssembledUnit`, which are Python runtime classes with no meaningful
  JavaScript equivalent.
- On a failed/skipped result or missing JSON, TypeScript constructs a minimal
  `{schema_name: "DoclingDocument", name}` document, matching Python's
  non-null empty-document behavior.
- Fetch exposes a total attempt timeout rather than distinct socket phases.
- Node can enforce DNS-based artifact SSRF checks directly. Browser callers
  must inject a trusted resolver/policy because browser APIs intentionally hide
  DNS answers.
- The package uses camelCase for client control arguments and preserves
  snake_case for Serve wire models.
