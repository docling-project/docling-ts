/**
 * Version-neutral Docling JSON boundary used by the service client.
 *
 * Supply `DoclingClient<import('@docling/docling-core').DoclingDocument>` when
 * an application wants the exact schema version from docling-core. Keeping the
 * remote client generic prevents its release cadence from pinning a document
 * schema version.
 */
export interface DoclingDocument {
  schema_name?: 'DoclingDocument';
  version?: string;
  name: string;
  [key: string]: unknown;
}

export type InputFormat =
  | 'docx'
  | 'doc'
  | 'rtf'
  | 'pptx'
  | 'ppt'
  | 'html'
  | 'mhtml'
  | 'image'
  | 'pdf'
  | 'asciidoc'
  | 'md'
  | 'csv'
  | 'xlsx'
  | 'xls'
  | 'odt'
  | 'ods'
  | 'odp'
  | 'xml_uspto'
  | 'xml_jats'
  | 'xml_xbrl'
  | 'xml_doclang'
  | 'dclx'
  | 'mets_gbs'
  | 'mediawiki'
  | 'json_docling'
  | 'audio'
  | 'video'
  | 'vtt'
  | 'latex'
  | 'email'
  | 'epub'
  | 'boxnote'
  | 'iwork_pages'
  | 'iwork_keynote'
  | 'iwork_numbers'
  | 'ebcdic'
  | 'afp'
  | 'calendar';

export type OutputFormat =
  | 'md'
  | 'json'
  | 'yaml'
  | 'html'
  | 'html_split_page'
  | 'text'
  | 'doctags'
  | 'vtt'
  | 'doclang'
  | 'dclx'
  | 'chunks'
  | 'latex';

export type ProcessingPipeline = 'legacy' | 'standard' | 'native' | 'vlm' | 'asr';
export type TableMode = 'fast' | 'accurate';
export type TableFormerMode = TableMode;
export type ImageExportMode = 'placeholder' | 'embedded' | 'referenced';
export type ImageRefMode = ImageExportMode;
export type PdfBackend =
  | 'pypdfium2'
  | 'docling_parse'
  | 'threaded_docling_parse'
  | '_docling_parse'
  | 'dlparse_v1'
  | 'dlparse_v2'
  | 'dlparse_v4';
export type VlmResponseFormat =
  | 'doctags'
  | 'doclang'
  | 'markdown'
  | 'deepseekocr_markdown'
  | 'unlimited_ocr_markdown'
  | 'unlimited_ocr2'
  | 'lightonocr_markdown'
  | 'html'
  | 'otsl'
  | 'plaintext'
  | 'chandra_html'
  | 'surya_html'
  | 'dots_json'
  | 'nemotron_parse_v2'
  | 'nemotron_parse_v3_5'
  | 'mineru2';
export type ResponseFormat = VlmResponseFormat;
export type VlmInferenceFramework = 'mlx' | 'transformers' | 'vllm';
export type InferenceFramework = VlmInferenceFramework;
export type TransformersModelType =
  'automodel' | 'automodel-causallm' | 'automodel-imagetexttotext';
export type LegacyVlmModelType =
  | 'smoldocling'
  | 'smoldocling_vllm'
  | 'granite_vision'
  | 'granite_vision_vllm'
  | 'granite_vision_ollama'
  | 'got_ocr_2'
  | 'granite_docling'
  | 'granite_docling_vllm'
  | 'nanonets_ocr2'
  | 'nanonets_ocr2_vllm'
  | 'nanonets_ocr2_lmstudio'
  | 'glm_ocr'
  | 'glm_ocr_vllm'
  | 'lightonocr'
  | 'lightonocr_vllm'
  | 'deepseekocr_ollama';
export type VlmModelType = LegacyVlmModelType;
export type PictureClassificationLabel =
  | 'bar_chart'
  | 'box_plot'
  | 'flow_chart'
  | 'line_chart'
  | 'pie_chart'
  | 'scatter_plot'
  | 'table'
  | 'other_chart'
  | 'full_page_image'
  | 'page_thumbnail'
  | 'photograph'
  | 'chemistry_structure'
  | 'bar_code'
  | 'icon'
  | 'logo'
  | 'qr_code'
  | 'signature'
  | 'stamp'
  | 'engineering_drawing'
  | 'screenshot_from_computer'
  | 'screenshot_from_manual'
  | 'geographical_map'
  | 'topographical_map'
  | 'calendar'
  | 'crossword_puzzle'
  | 'music'
  | 'other'
  | 'cad_drawing'
  | 'electrical_diagram'
  | 'map'
  | 'heatmap'
  | 'chemistry_markush_structure'
  | 'chemistry_molecular_structure'
  | 'natural_image'
  | 'picture_group'
  | 'remote_sensing'
  | 'scatter_chart'
  | 'screenshot'
  | 'stacked_bar_chart'
  | 'stratigraphic_chart';

/** @deprecated Prefer picture_description_preset or picture_description_custom_config. */
export interface PictureDescriptionLocal {
  repo_id: string;
  prompt?: string;
  generation_config?: Record<string, unknown>;
  classification_allow?: PictureClassificationLabel[] | null;
  classification_deny?: PictureClassificationLabel[] | null;
  classification_min_confidence?: number;
}

/** @deprecated Prefer picture_description_preset or picture_description_custom_config. */
export interface PictureDescriptionApi {
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, unknown>;
  timeout?: number;
  concurrency?: number;
  prompt?: string;
  classification_allow?: PictureClassificationLabel[] | null;
  classification_deny?: PictureClassificationLabel[] | null;
  classification_min_confidence?: number;
}

/** @deprecated Prefer vlm_pipeline_preset or vlm_pipeline_custom_config. */
export interface VlmModelLocal {
  repo_id: string;
  prompt?: string;
  scale?: number;
  response_format: VlmResponseFormat;
  inference_framework: VlmInferenceFramework;
  transformers_model_type?: TransformersModelType;
  extra_generation_config?: Record<string, unknown>;
  temperature?: number;
}

/** @deprecated Prefer vlm_pipeline_preset or vlm_pipeline_custom_config. */
export interface VlmModelApi {
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, unknown>;
  timeout?: number;
  concurrency?: number;
  prompt?: string;
  scale?: number;
  response_format: VlmResponseFormat;
  temperature?: number;
}

/**
 * Fine-tuning options for PDF heading-hierarchy inference, applied when
 * `do_pdf_heading_hierarchy` is enabled.
 *
 * Mirrors Python's `HeadingHierarchyOptions`.
 */
export interface HeadingHierarchyOptions {
  /** Enable inference of section-header levels for the PDF/image pipeline. Default: false. */
  enabled?: boolean;
  /** Use PDF bookmarks/table-of-contents for heading levels. Default: true. */
  use_bookmarks?: boolean;
  /**
   * Use legal/outline numbering (e.g. PART I -> 1. -> 1.1 -> (a) -> (i)) as the primary signal. Default: true.
   */
  use_numbering?: boolean;
  /** @deprecated Alias for `use_numbering`. */
  use_outline_levels?: boolean;
  /** Use font-style differences for heading levels. Default: true. */
  use_style?: boolean;
  /** Refine style fallback with font weight, slant, and all-caps detection. Default: true. */
  use_font_style?: boolean;
  /** Relative difference below which two heading font sizes are treated as one level. Default: 0.05. */
  style_size_tolerance?: number;
  /** Optional override of numbering-scheme precedence (highest level first). Default: null. */
  numbering_schemes?: string[] | null;
  /**
   * Extra keyword markers for the numbering signal, as a mapping from a scheme
   * family to its words, for documents that are not in English. Empty by default.
   */
  numbering_keywords?: Record<string, string[]> | null;
  /**
   * Extra number words that count as the enumerator after a keyword marker, in
   * addition to the English ones ('one', 'first', ...). Empty by default.
   */
  numbering_number_words?: string[] | null;
  /** Maximum inferred heading depth. Default: 6. */
  max_level?: number;
  /** Minimum normalized title-similarity (0..1) for bookmark matches. Default: 0.8. */
  bookmark_match_threshold?: number;
}

/**
 * Common Docling Serve conversion controls.
 *
 * The string index preserves forward compatibility with options added by the
 * selected service. Its live OpenAPI document remains authoritative.
 */
export interface ConvertDocumentsOptions {
  [key: string]: unknown;
  from_formats?: InputFormat[];
  to_formats?: OutputFormat[];
  /**
   * Choose the pipeline to process PDF or image files.
   * If not set (or null), the server uses its default pipeline
   * (`standard` unless the administrator configured another one).
   */
  pipeline?: ProcessingPipeline | null;
  /**
   * Only convert a range of pages (1-based, inclusive). The service default
   * is the whole document, which the client never sends explicitly.
   */
  page_range?: [number, number];
  do_ocr?: boolean;
  force_ocr?: boolean;
  /** @deprecated Use ocr_preset instead. */
  ocr_engine?: string;
  ocr_preset?: string;
  ocr_lang?: string[] | null;
  ocr_custom_config?: Record<string, unknown> | string | null;
  pdf_backend?: PdfBackend;
  table_mode?: TableMode;
  table_cell_matching?: boolean;
  do_table_structure?: boolean;
  /**
   * If enabled, section-header levels are inferred for PDF and image inputs
   * processed by the standard pipeline. When disabled every heading stays at
   * level 1 (flat hierarchy). Default: false.
   */
  do_pdf_heading_hierarchy?: boolean;
  /** Fine-tuning of the heading-level inference. Applied when do_pdf_heading_hierarchy is enabled. */
  pdf_heading_hierarchy_options?: HeadingHierarchyOptions;
  image_export_mode?: ImageExportMode;
  images_scale?: number;
  include_images?: boolean;
  include_page_images?: boolean;
  md_page_break_placeholder?: string;
  do_code_enrichment?: boolean;
  do_formula_enrichment?: boolean;
  do_picture_classification?: boolean;
  do_picture_description?: boolean;
  do_chart_extraction?: boolean;
  /**
   * Preset ID for chart extraction (e.g. "default", "granite_vision_v4",
   * "granite_vision_v4_mlx", "granite_vision_v3_3").
   * Mutually exclusive with chart_extraction_custom_config.
   */
  chart_extraction_preset?: string | null;
  /**
   * Custom chart extraction configuration. Accepts a ChartExtractionVlmEngineOptions-equivalent
   * dict. Only available when the admin allows it. Mutually exclusive with chart_extraction_preset.
   */
  chart_extraction_custom_config?: Record<string, unknown> | string | null;
  picture_description_area_threshold?: number;
  /** @deprecated Prefer picture_description_preset or picture_description_custom_config. */
  picture_description_local?: PictureDescriptionLocal | null;
  /** @deprecated Prefer picture_description_preset or picture_description_custom_config. */
  picture_description_api?: PictureDescriptionApi | null;
  /** @deprecated Prefer vlm_pipeline_preset or vlm_pipeline_custom_config. */
  vlm_pipeline_model?: LegacyVlmModelType | null;
  /** @deprecated Prefer vlm_pipeline_preset or vlm_pipeline_custom_config. */
  vlm_pipeline_model_local?: VlmModelLocal | null;
  /** @deprecated Prefer vlm_pipeline_preset or vlm_pipeline_custom_config. */
  vlm_pipeline_model_api?: VlmModelApi | null;
  /**
   * Preset ID for the VLM pipeline (e.g. "default", "granite_docling",
   * "granite_docling_v2_500m", "granite_docling_v2_2b"). Preset IDs are
   * opaque strings resolved by the service. As of Docling v2.156.0 the
   * service-side default VLM preset is "granite_docling_v2_500m", so omitting
   * this field (or sending "default") selects Granite Docling v2 500M unless
   * the service administrator configures otherwise. Mutually exclusive with
   * vlm_pipeline_custom_config.
   */
  vlm_pipeline_preset?: string | null;
  vlm_pipeline_custom_config?: Record<string, unknown> | null;
  picture_description_preset?: string | null;
  picture_description_custom_config?: Record<string, unknown> | null;
  code_formula_preset?: string | null;
  code_formula_custom_config?: Record<string, unknown> | null;
  table_structure_preset?: string | null;
  table_structure_custom_config?: Record<string, unknown> | string | null;
  layout_preset?: string | null;
  layout_custom_config?: Record<string, unknown> | string | null;
  picture_classification_preset?: string | null;
  picture_classification_custom_config?: Record<string, unknown> | string | null;
  /**
   * Preset ID for automatic speech recognition (ASR) of audio and video inputs
   * (e.g. "default", "whisper_tiny", "whisper_turbo", "granite_speech_5_0_2b",
   * "granite_speech_5_0_470m_turboctc").
   */
  asr_preset?: string | null;
  /** Use compact table format without column padding in markdown output. */
  md_compact_tables?: boolean;
  abort_on_error?: boolean;
  document_timeout?: number | null;
  /**
   * Inline chunker configuration. Mutually exclusive with chunking_preset.
   * Discriminated by a `chunker` field: "hybrid" | "hierarchical".
   */
  chunking_options?:
    | (HybridChunkingOptions & { chunker: 'hybrid' })
    | (HierarchicalChunkingOptions & { chunker: 'hierarchical' })
    | null;
  /**
   * Preset ID for chunking (e.g. "granite_embedding_278m", "minilm_l6", "hierarchical").
   * Mutually exclusive with chunking_options.
   */
  chunking_preset?: string | null;
}

export interface HttpSource {
  kind: 'http';
  url: string;
  headers?: Record<string, unknown>;
}

export interface FileSource {
  kind: 'file';
  base64_string: string;
  filename: string;
}

export type ConversionSource = HttpSource | FileSource;

export interface InBodyTarget {
  kind: 'inbody';
}

export interface ZipTarget {
  kind: 'zip';
}

export interface PresignedUrlTarget {
  kind: 'presigned_url';
}

export interface PutTarget {
  kind: 'put';
  url: string;
}

export interface S3Coordinates {
  endpoint: string;
  verify_ssl?: boolean;
  /** AWS region of the S3 bucket, e.g. 'us-east-2'. Required for correctly signed presigned URLs against real AWS S3 buckets. */
  region?: string | null;
  access_key?: string | null;
  secret_key?: string | null;
  bucket: string;
  key_prefix?: string;
  max_num_elements?: number | null;
}

export interface S3Source extends S3Coordinates {
  kind: 's3';
}

export interface S3Target extends S3Coordinates {
  kind: 's3';
}

export interface AzureBlobCoordinates {
  account_name: string;
  container: string;
  connection_string: string;
  blob_prefix?: string;
  max_num_elements?: number | null;
}

export interface AzureBlobSource extends AzureBlobCoordinates {
  kind: 'azure_blob';
}

export interface AzureBlobTarget extends AzureBlobCoordinates {
  kind: 'azure_blob';
}

export interface GoogleCloudStorageServiceAccountInfo {
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id: string;
  auth_uri: string;
  token_uri: string;
  auth_provider_x509_cert_url: string;
  client_x509_cert_url: string;
  universe_domain: string;
}

export interface GoogleCloudStorageCoordinates {
  bucket: string;
  key_prefix?: string;
  max_num_elements?: number | null;
  project?: string | null;
  service_account_key?: GoogleCloudStorageServiceAccountInfo | null;
}

export interface GoogleCloudStorageSource extends GoogleCloudStorageCoordinates {
  kind: 'google_cloud_storage';
}

export interface GoogleCloudStorageTarget extends GoogleCloudStorageCoordinates {
  kind: 'google_cloud_storage';
}

export interface GoogleDriveCredentials {
  client_id: string;
  project_id: string;
  auth_uri: string;
  token_uri: string;
  auth_provider_x509_cert_url: string;
  client_secret: string;
  redirect_uris: string[];
}

export interface GoogleDriveCoordinates {
  path_id: string;
  token_path?: string | null;
  refresh_token?: string | null;
  credentials_path?: string | null;
  credentials?: GoogleDriveCredentials | null;
}

export interface GoogleDriveSource extends GoogleDriveCoordinates {
  kind: 'google_drive';
}

export interface GoogleDriveTarget extends GoogleDriveCoordinates {
  kind: 'google_drive';
}

export type GenericSource = {
  kind: string;
} & Record<string, unknown>;

export type GenericTarget = {
  kind: string;
} & Record<string, unknown>;

export type BatchSource =
  | HttpSource
  | S3Source
  | AzureBlobSource
  | GoogleCloudStorageSource
  | GoogleDriveSource
  | GenericSource;

export type BatchTarget = PresignedUrlTarget | StorageTarget | GenericTarget;

export type StorageTarget =
  S3Target | AzureBlobTarget | GoogleCloudStorageTarget | GoogleDriveTarget;

export type SubmitTarget =
  InBodyTarget | ZipTarget | PresignedUrlTarget | PutTarget | StorageTarget;

export interface CallbackSpec {
  url: string;
  headers?: Record<string, string>;
  ca_cert?: string;
  [key: string]: unknown;
}

export type ProgressKind =
  'set_num_docs' | 'update_processed' | 'document_completed' | 'task_completed';

/** Processing steps that report model usage. */
export type ModelUsageStep = 'extraction';

export interface BaseProgress {
  kind: ProgressKind;
}

export interface ProgressSetNumDocs extends BaseProgress {
  kind: 'set_num_docs';
  num_docs: number;
}

export interface ProcessedDocsItem {
  source: string;
  status: ConversionStatus;
  error?: string | null;
}

export interface ProgressUpdateProcessed extends BaseProgress {
  kind: 'update_processed';
  num_processed: number;
  num_succeeded: number;
  num_partially_succeeded: number;
  num_failed: number;
  docs: ProcessedDocsItem[];
}

/** Usage of one model in one processing step of a document. */
export interface ModelUsageItem {
  /**
   * A plain string rather than {@link ModelUsageStep}: a receiver must still
   * parse a payload that names a step added later.
   */
  step: string;
  model?: string | null;
  /** Model predictions that ran for the document, including the failed ones. */
  num_predictions: number;
  num_failed_predictions?: number;
  /** Sum over the predictions that report the count; null when none does. */
  input_tokens?: number | null;
  output_tokens?: number | null;
}

export interface DocumentCompletedItem {
  source: string;
  status: ConversionStatus;
  document_type?: InputFormat | null;
  num_pages?: number | null;
  num_characters?: number | null;
  num_tables?: number | null;
  num_pictures?: number | null;
  processing_time?: number | null;
  doc_hash?: string | null;
  error?: string | null;
  /**
   * One entry for each model step that ran for the document. Null or absent
   * when the task type does not report model usage.
   */
  model_usage?: ModelUsageItem[] | null;
}

export interface ProgressDocumentCompleted extends BaseProgress {
  kind: 'document_completed';
  document: DocumentCompletedItem;
  total_processed: number;
  total_docs?: number | null;
}

export interface ProgressTaskCompleted extends BaseProgress {
  kind: 'task_completed';
  task_status: 'success' | 'failure';
  failure?: PublicFailureInfo | null;
}

export interface ProgressCallbackRequest {
  task_id: string;
  progress:
    | ProgressSetNumDocs
    | ProgressUpdateProcessed
    | ProgressDocumentCompleted
    | ProgressTaskCompleted;
}

export interface ProgressCallbackResponse {
  status: 'ack';
}

export interface ConvertSourcesRequest<TTarget extends SubmitTarget = SubmitTarget> {
  options?: ConvertDocumentsOptions;
  sources: ConversionSource[];
  target?: TTarget;
  callbacks?: CallbackSpec[];
}

export interface BatchConvertSourcesRequest<TTarget extends BatchTarget = BatchTarget> {
  options?: ConvertDocumentsOptions;
  sources: BatchSource[];
  target?: TTarget;
  targets?: TTarget[];
  callbacks?: CallbackSpec[];
}

export const ChunkerKind = {
  HYBRID: 'hybrid',
  HIERARCHICAL: 'hierarchical',
} as const;
export type ChunkerKind = (typeof ChunkerKind)[keyof typeof ChunkerKind];

export const ChunkerType = ChunkerKind;
export type ChunkerType = ChunkerKind;

export interface ChunkingExportOptions {
  include_converted_doc?: boolean;
}

export interface BaseChunkingOptions {
  use_markdown_tables?: boolean;
  use_markdown_images?: boolean;
  image_placeholder?: string;
  include_raw_text?: boolean;
}

export type BaseChunkerOptions = BaseChunkingOptions;

export interface HybridChunkingOptions extends BaseChunkingOptions {
  max_tokens?: number | null;
  tokenizer?: string;
  merge_peers?: boolean;
}

export type HybridChunkerOptions = HybridChunkingOptions;

export type HierarchicalChunkingOptions = BaseChunkingOptions;
export type HierarchicalChunkerOptions = HierarchicalChunkingOptions;

export type ChunkingOptionType =
  | (HybridChunkingOptions & { chunker: 'hybrid' })
  | (HierarchicalChunkingOptions & { chunker: 'hierarchical' });

export type FileSourceRequest = FileSource;
export type AnyHttpSourceRequest = HttpSource;
export type HttpSourceRequest = HttpSource;
export type S3SourceRequest = S3Source;
export type AzureBlobSourceRequest = AzureBlobSource;
export type GoogleCloudStorageSourceRequest = GoogleCloudStorageSource;
export type GoogleDriveSourceRequest = GoogleDriveSource;

export const TargetName = {
  INBODY: 'inbody',
  PRESIGNED_URL: 'presigned_url',
  ZIP: 'zip',
} as const;
export type TargetName = (typeof TargetName)[keyof typeof TargetName];

export type KnownBatchSourceRequestItem =
  | AnyHttpSourceRequest
  | S3SourceRequest
  | AzureBlobSourceRequest
  | GoogleCloudStorageSourceRequest
  | GoogleDriveSourceRequest;

export type GenericSourceRequest = GenericSource;
export type BatchSourceRequestItem = KnownBatchSourceRequestItem | GenericSourceRequest;
export type BatchSourceRequestInput = BatchSourceRequestItem | Record<string, unknown>;
export type SourceRequestItem = FileSourceRequest | HttpSourceRequest;
export type TargetRequest = SubmitTarget;
export type KnownBatchTargetRequest =
  | S3Target
  | AzureBlobTarget
  | GoogleCloudStorageTarget
  | GoogleDriveTarget
  | PresignedUrlTarget;
export type GenericTargetRequest = GenericTarget;
export type BatchTargetRequest = KnownBatchTargetRequest | GenericTargetRequest;
export type BatchTargetRequestInput = BatchTargetRequest | Record<string, unknown>;

/** @deprecated Alias for ConvertSourcesRequest */
export type ConvertDocumentsRequest<TTarget extends SubmitTarget = SubmitTarget> =
  ConvertSourcesRequest<TTarget>;

export interface BaseChunkDocumentsRequest {
  convert_options?: ConvertDocumentsOptions;
  sources: SourceRequestItem[];
  include_converted_doc?: boolean;
  target?: TargetRequest;
  callbacks?: CallbackSpec[];
}

export type GenericChunkDocumentsRequest = ChunkSourcesRequest;

export type Target = SubmitTarget;

interface BaseChunkSourcesRequest {
  convert_options?: ConvertDocumentsOptions;
  sources: ConversionSource[];
  include_converted_doc?: boolean;
  target?: InBodyTarget;
  callbacks?: CallbackSpec[];
}

export interface HybridChunkSourcesRequest extends BaseChunkSourcesRequest {
  chunker: 'hybrid';
  chunking_options?: HybridChunkingOptions;
}

export interface HierarchicalChunkSourcesRequest extends BaseChunkSourcesRequest {
  chunker: 'hierarchical';
  chunking_options?: HierarchicalChunkingOptions;
}

/**
 * A Docling Serve chunk job converts each source and then chunks the resulting
 * DoclingDocument in the same task.
 */
export type ChunkSourcesRequest =
  HybridChunkSourcesRequest | HierarchicalChunkSourcesRequest;

export type ChunkSourceOptions =
  | Omit<HybridChunkSourcesRequest, 'sources'>
  | Omit<HierarchicalChunkSourcesRequest, 'sources'>;

/** Any JSON value, as carried by extraction contracts and results. */
export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * What to extract: a validation contract and an optional model-input override.
 *
 * At least one of `json_schema` and `native_template` is required.
 * `json_schema` (JSON Schema Draft 2020-12) always defines output validation.
 * `native_template` overrides the model input only, in the native template
 * format of the selected preset, and never affects validation.
 * `instructions` is free-text guidance added to the prompt.
 */
export interface ExtractionSpec {
  json_schema?: Record<string, JsonValue> | null;
  native_template?: Record<string, JsonValue> | null;
  instructions?: string | null;
}

/** Which payload channel(s) to send the extraction model. */
export type ChannelSelection = 'auto' | 'image' | 'text' | 'image_and_text';

export type ExtractionOutputMode = 'prompt_only' | 'schema_constrained';

/** When the raw model answer is returned in `raw_text`. */
export type ExtractionRawTextPolicy = 'on_failure' | 'always';

/**
 * Operational model configuration for extraction. Every field defaults
 * server-side, so an empty object means "use server defaults".
 */
export interface ExtractDocumentsOptions {
  /**
   * `prompt_only` guides the model with the prompt only. `schema_constrained`
   * also constrains the decoder with `extraction_spec.json_schema`; it requires
   * `json_schema` and the vLLM API engine. Default: `prompt_only`.
   */
  extraction_output_mode?: ExtractionOutputMode;
  /**
   * Preset ID naming a registered extraction model (e.g. "default",
   * "nuextract_2b", "granite_vision_4_1"). Mutually exclusive with
   * `extraction_custom_config`.
   */
  extraction_preset?: string | null;
  /**
   * Custom extraction model configuration (model spec and engine options).
   * Only honored when the operator enables custom config.
   */
  extraction_custom_config?: Record<string, unknown> | null;
  /** Defaults to `auto` server-side (image for PDF/image, text for DOCX/HTML/MD/DCLX). */
  extraction_input_channels?: ChannelSelection | null;
  /** Only extract a range of pages (1-based, inclusive). */
  page_range?: [number, number];
  /** Default: `on_failure`. */
  extraction_raw_text?: ExtractionRawTextPolicy;
}

export type ExtractTargetRequest =
  | InBodyTarget
  | S3Target
  | AzureBlobTarget
  | GoogleCloudStorageTarget
  | GoogleDriveTarget
  | PresignedUrlTarget;

export type KnownExtractSourceRequestItem =
  | FileSourceRequest
  | AnyHttpSourceRequest
  | S3SourceRequest
  | AzureBlobSourceRequest
  | GoogleCloudStorageSourceRequest
  | GoogleDriveSourceRequest;

export type ExtractSourceRequestItem =
  KnownExtractSourceRequestItem | GenericSourceRequest;
export type ExtractSourceRequestInput =
  ExtractSourceRequestItem | Record<string, unknown>;

/** Batch-capable request for asynchronous source extraction. */
export interface ExtractSourcesRequest<
  TTarget extends ExtractTargetRequest = ExtractTargetRequest,
> {
  extraction_spec: ExtractionSpec;
  sources: ExtractSourceRequestItem[];
  options?: ExtractDocumentsOptions;
  /** Defaults to in-body on the wire. */
  target?: TTarget;
  callbacks?: CallbackSpec[];
}

/** Version of the extraction result schema carried by this client. */
export const EXTRACTION_RESULT_VERSION = '1.0.0';

export interface DocumentScope {
  kind: 'document';
}

export interface PageScope {
  kind: 'page';
  /** 1-based page number. */
  page_no: number;
}

export type ExtractionScope = DocumentScope | PageScope;

/**
 * Outcome of validating one item against the spec's `json_schema`:
 * `not_requested` (no schema), `not_run` (inference or JSON parsing failed
 * first), `passed` or `failed`.
 */
export type ExtractionValidationStatus =
  'not_requested' | 'not_run' | 'passed' | 'failed';

export type VlmStopReason =
  | 'length'
  | 'stop_sequence'
  | 'end_of_sequence'
  | 'content_filter'
  | 'repetition'
  | 'inference_error'
  | 'unspecified';

/** Backend inference telemetry; absent for items with no model prediction. */
export interface VlmInferenceMetadata {
  /** Seconds; -1 when unknown. */
  generation_time: number;
  num_tokens?: number | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  usage?: Record<string, JsonValue> | null;
  stop_reason: VlmStopReason;
}

/** One durable extraction outcome, without source content or image resources. */
export interface ExtractionItem {
  scope: ExtractionScope;
  extracted_data?: Record<string, JsonValue> | null;
  raw_text?: string | null;
  errors: ErrorItem[];
  validation_status: ExtractionValidationStatus;
  inference_metadata?: VlmInferenceMetadata | null;
}

/** Extraction envelope owned by one expanded source document. */
export interface ExtractionDocumentResult {
  version: string;
  source_index: number;
  source_uri: string;
  filename: string;
  status: ConversionStatus;
  errors: ErrorItem[];
  items: ExtractionItem[];
}

/** In-body extraction result envelope inside a task result. */
export interface ExtractionTaskResult {
  kind: 'ExtractionResult';
  documents: ExtractionDocumentResult[];
}

/** In-body extraction response with task-level counts and timing. */
export interface ExtractDocumentResponse extends OutcomeCounts {
  version: string;
  documents: ExtractionDocumentResult[];
  processing_time: number;
}

/**
 * JavaScript counterpart of Python's high-level `DocumentExtractionResult`:
 * ordered extraction outcomes owned by one input document.
 */
export interface DocumentExtractionResult {
  input: ConversionInput;
  status: ConversionStatus;
  errors: ErrorItem[];
  items: ExtractionItem[];
}

export type TaskType = 'convert' | 'chunk' | 'extract';
export type TaskStatus =
  'pending' | 'started' | 'success' | 'failure' | 'partial_success' | 'skipped';

export interface TaskProcessingMeta {
  num_docs: number;
  num_processed: number;
  num_succeeded: number;
  num_partially_succeeded: number;
  num_failed: number;
}

export type FailurePhase =
  'admission' | 'source_enumeration' | 'execution' | 'orchestration';

export interface PublicFailureInfo {
  category: FailureCategory;
  message: string;
  retryable: boolean;
  phase: FailurePhase;
  details: Record<string, string>;
}

export interface TaskStatusResponse {
  task_id: string;
  task_type: TaskType;
  task_status: TaskStatus;
  task_position?: number | null;
  task_meta?: TaskProcessingMeta | null;
  error_message?: string | null;
  failure?: PublicFailureInfo | null;
}

export type ConversionStatus =
  'pending' | 'started' | 'success' | 'partial_success' | 'skipped' | 'failure';

export type FailureCategory =
  | 'policy'
  | 'capacity'
  | 'source_unavailable'
  | 'target_unavailable'
  | 'timeout'
  | 'internal'
  | 'backend_failure'
  | 'inference_failure'
  | 'unknown';

export type DoclingComponentType =
  'document_backend' | 'model' | 'doc_assembler' | 'user_input' | 'pipeline';

export type QualityGrade = 'poor' | 'fair' | 'good' | 'excellent' | 'unspecified';

export interface ConfidenceScores {
  parse_score?: number | null;
  layout_score?: number | null;
  table_score?: number | null;
  ocr_score?: number | null;
  mean_score?: number | null;
  low_score?: number | null;
  mean_grade?: QualityGrade;
  low_grade?: QualityGrade;
  /** Per-page confidence breakdown keyed by 1-based page number. */
  pages?: Record<number, ConfidenceScores> | null;
}

export interface ErrorItem {
  component_type: DoclingComponentType;
  module_name: string;
  error_message: string;
  category?: FailureCategory;
  page_no?: number | null;
}

export type ProfilingScope = 'page' | 'document';

export interface ProfilingItem {
  scope: ProfilingScope;
  count: number;
  times: number[];
  start_timestamps?: string[];
}

export interface ExportDocumentResponse<TDocument = DoclingDocument> {
  filename: string;
  md_content?: string | null;
  json_content?: TDocument | null;
  html_content?: string | null;
  text_content?: string | null;
  doctags_content?: string | null;
  doclang_content?: string | null;
}

export interface ExportResult<TDocument = DoclingDocument> {
  kind: 'ExportResult';
  document: ExportDocumentResponse<TDocument>;
  /** @deprecated Use `document` instead. */
  content: ExportDocumentResponse<TDocument>;
  status: ConversionStatus;
  errors: ErrorItem[];
  timings: Record<string, ProfilingItem>;
  confidence?: ConfidenceScores | null;
}

export type DocumentResultItem<TDocument = DoclingDocument> = ExportResult<TDocument>;

export interface ZipArchiveResult {
  kind: 'ZipArchiveResult';
  content: Uint8Array | unknown;
  /**
   * Suggested download name for the archive, e.g. derived from the source
   * document when the task had a single input. Absent or null when no specific
   * name applies.
   */
  filename?: string | null;
}

export interface RemoteTargetResult {
  kind: 'RemoteTargetResult';
}

export interface PresignedArtifactResult {
  kind: 'PresignedArtifactResult';
  documents: DocumentArtifactItem[];
}

export type ConvertedOutcomeCountsMixin = OutcomeCounts;

export type ResultType<TDocument = DoclingDocument> =
  | ExportResult<TDocument>
  | ZipArchiveResult
  | RemoteTargetResult
  | ChunkedDocumentResult<TDocument>
  | PresignedArtifactResult
  | ExtractionTaskResult;

export interface DoclingTaskResult<TDocument = DoclingDocument> extends OutcomeCounts {
  result: ResultType<TDocument>;
  processing_time: number;
}

/** @deprecated Use DoclingTaskResult instead. */
export type ConvertDocumentResult<TDocument = DoclingDocument> =
  DoclingTaskResult<TDocument>;

export interface ReadinessResponse {
  status: string;
}

export interface ClearResponse {
  status: string;
}

export interface ConvertDocumentErrorResponse {
  status: ConversionStatus;
}

export interface UsageLimitExceededDetails {
  currentUsage: number;
  limit: number;
}

export interface UsageLimitExceededResponse {
  error: 'usage_limit_exceeded';
  message: string;
  details: UsageLimitExceededDetails;
}

export type MessageKind = 'connection' | 'update' | 'error';

export interface WebsocketMessage {
  message: MessageKind;
  task?: TaskStatusResponse | null;
  error?: string | null;
}

export type ArtifactType =
  | 'json'
  | 'html'
  | 'markdown'
  | 'text'
  | 'doctags'
  | 'doclang'
  | 'dclx'
  | 'resource_bundle'
  | 'chunks'
  | 'extraction';

export interface ArtifactRef {
  artifact_type: ArtifactType;
  mime_type: string;
  uri: string;
  url_expires_at?: string | null;
}

export interface DocumentArtifactItem {
  source_index: number;
  source_uri: string;
  filename: string;
  status: ConversionStatus;
  errors: ErrorItem[];
  timings: Record<string, ProfilingItem>;
  artifacts: ArtifactRef[];
  confidence?: ConfidenceScores | null;
}

export interface OutcomeCounts {
  num_converted: number;
  num_succeeded: number;
  num_partially_succeeded: number;
  num_failed: number;
}

export interface PresignedUrlConvertDocumentResponse extends OutcomeCounts {
  processing_time: number;
}

export interface PresignedUrlConvertResponse extends PresignedUrlConvertDocumentResponse {
  documents: DocumentArtifactItem[];
}

export interface RawServiceResult {
  content: Uint8Array;
  content_type: string;
  filename: string | null;
}

export interface ChunkedDocumentResultItem {
  filename: string;
  chunk_index: number;
  text: string;
  raw_text?: string | null;
  num_tokens?: number | null;
  headings?: string[] | null;
  captions?: string[] | null;
  doc_items: string[];
  page_numbers?: number[] | null;
  metadata?: Record<string, unknown> | null;
}

export interface ChunkedDocumentResult<TDocument = DoclingDocument> {
  kind: 'ChunkedDocumentResponse';
  chunks: ChunkedDocumentResultItem[];
  documents: ExportResult<TDocument>[];
  chunking_info?: Record<string, unknown> | null;
}

export interface ChunkDocumentResponse<TDocument = DoclingDocument> {
  chunks: ChunkedDocumentResultItem[];
  documents: ExportResult<TDocument>[];
  processing_time: number;
}

export interface ConvertDocumentResponse<TDocument = DoclingDocument> {
  document: ExportDocumentResponse<TDocument>;
  status: ConversionStatus;
  errors: ErrorItem[];
  processing_time: number;
  timings: Record<string, ProfilingItem>;
  confidence?: ConfidenceScores | null;
}

export interface ConversionInput {
  filename: string;
  source: string;
  format?: InputFormat;
  file_size?: number | null;
}

/**
 * JavaScript counterpart of Python's high-level ConversionResult.
 *
 * The document remains plain Docling JSON so it works with @docling/docling-core
 * traversal utilities without embedding a conversion runtime.
 */
export interface ConversionResult<TDocument = DoclingDocument> {
  input: ConversionInput;
  document: TDocument;
  status: ConversionStatus;
  errors: ErrorItem[];
  processing_time: number;
  timings: Record<string, ProfilingItem>;
  confidence?: ConfidenceScores | null;
}

export type SubmitResultForTarget<
  TTarget extends SubmitTarget,
  TDocument = DoclingDocument,
> = TTarget extends InBodyTarget
  ? ConversionResult<TDocument>
  : TTarget extends ZipTarget
    ? RawServiceResult
    : TTarget extends PresignedUrlTarget
      ? PresignedUrlConvertResponse
      : PresignedUrlConvertDocumentResponse;

export type AutoSubmitResult<TDocument = DoclingDocument> =
  ConversionResult<TDocument> | PresignedUrlConvertResponse;

/** Clearer alias for the legacy Python-compatible counts response name. */
export type RemoteTargetResponse = PresignedUrlConvertDocumentResponse;

export type BatchResultForTarget<TTarget extends BatchTarget> =
  TTarget extends PresignedUrlTarget
    ? PresignedUrlConvertResponse
    : PresignedUrlConvertDocumentResponse;

/** Sources accepted by `extract()`: one that cannot expand into many documents. */
export type SingleExtractSource = ConversionSourceInput;

/** Sources accepted by `extractAll()` and `submitExtract()`, including connector items. */
export type ExtractSourceInput = ConversionSourceInput | ExtractSourceRequestInput;

/** Result of an extraction job whose target the client chose automatically. */
export type AutoExtractResult = ExtractDocumentResponse | PresignedUrlConvertResponse;

export type ExtractResultForTarget<TTarget extends ExtractTargetRequest> =
  TTarget extends InBodyTarget
    ? ExtractDocumentResponse
    : TTarget extends PresignedUrlTarget
      ? PresignedUrlConvertResponse
      : PresignedUrlConvertDocumentResponse;

export type ExtractJobResult =
  | ExtractDocumentResponse
  | PresignedUrlConvertResponse
  | PresignedUrlConvertDocumentResponse;

export type InBodyConversionResponse<TDocument = DoclingDocument> =
  ConvertDocumentResponse<TDocument> | ChunkDocumentResponse<TDocument>;

export interface TaskFailureResult {
  kind: 'TaskFailureResult';
  failure: PublicFailureInfo;
}

export interface HealthCheckResponse {
  status: string;
}

export const StatusWatcherKind = {
  WEBSOCKET: 'websocket',
  POLLING: 'polling',
} as const;
export type StatusWatcherKind =
  (typeof StatusWatcherKind)[keyof typeof StatusWatcherKind];

export interface WaitForTaskOptions {
  timeoutMs?: number;
  pollIntervalMs?: number;
  serverWaitSeconds?: number;
  statusWatcher?: StatusWatcherKind;
  signal?: AbortSignal;
  onStatus?: (status: TaskStatusResponse) => void | Promise<void>;
}

export interface DocumentLimits {
  maxNumPages?: number;
  maxFileSize?: number;
  pageRange?: [number, number];
}

export interface ConversionItem {
  source: ConversionSourceInput;
  options?: ConvertDocumentsOptions;
  headers?: Record<string, string>;
  metadata?: unknown;
}

export interface BinaryFileSource {
  data: Blob | ArrayBuffer | ArrayBufferView;
  filename: string;
  contentType?: string;
}

export type ConversionSourceInput = ConversionSource | URL | string | BinaryFileSource;

export interface SubmitAndRetrieveOptions<TTarget extends SubmitTarget> {
  maxInFlight?: number;
  ordered?: boolean;
  target?: TTarget;
  signal?: AbortSignal;
}
