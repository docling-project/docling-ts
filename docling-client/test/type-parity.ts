import {
  ACCEPT_DOCLING_DOCUMENT_VERSION_HEADER,
  ACCEPT_DOCLING_EXTRACTION_VERSION_HEADER,
  type ArtifactType,
  type AutoExtractResult,
  type AutoSubmitResult,
  type BaseProgress,
  ChunkerKind,
  ChunkerType,
  type ChunkedDocumentResult,
  type ClearResponse,
  type ConfidenceScores,
  type ConversionItem,
  type ConversionResult,
  type ConvertDocumentErrorResponse,
  type ConvertDocumentsOptions,
  DoclingClient,
  type DoclingClientOptions,
  type DoclingComponentType,
  type DoclingJob,
  type DoclingTaskResult,
  type DocumentCompletedItem,
  type DocumentExtractionResult,
  EXTRACTION_RESULT_VERSION,
  type ExportDocumentResponse,
  type ExportResult,
  type ExtractDocumentResponse,
  type ExtractDocumentsOptions,
  type ExtractionSpec,
  type ExtractionTaskResult,
  type ExtractJobResult,
  type ExtractResultForTarget,
  type ExtractSourcesRequest,
  type ExtractTargetRequest,
  type FailureCategory,
  type FailurePhase,
  type HeadingHierarchyOptions,
  type ImageRefMode,
  type InBodyTarget,
  type InferenceFramework,
  type InputFormat,
  type MessageKind,
  type ModelUsageItem,
  type OutputFormat,
  type PictureClassificationLabel,
  type PresignedArtifactResult,
  type PresignedUrlConvertResponse,
  type ProcessedDocsItem,
  type ProfilingScope,
  type ProgressCallbackRequest,
  type ProgressCallbackResponse,
  type ProgressDocumentCompleted,
  type ProgressKind,
  type ProgressSetNumDocs,
  type ProgressTaskCompleted,
  type ProgressUpdateProcessed,
  type QualityGrade,
  type ReadinessResponse,
  type RemoteTargetResult,
  type ResponseFormat,
  type ResultType,
  StatusWatcherKind,
  type TaskType,
  type TableFormerMode,
  TargetName as TargetNameConst,
  type UsageLimitExceededResponse,
  type VlmModelType,
  type WebsocketMessage,
  type ZipArchiveResult,
} from '../src';

export function compileTimeParity(client: DoclingClient): unknown[] {
  const auto = client.submitUrl('https://example.test/manual.pdf');
  const autoCheck: Promise<DoclingJob<AutoSubmitResult>> = auto;

  const inBody = client.submitUrl(
    'https://example.test/manual.pdf',
    {},
    { target: { kind: 'inbody' } satisfies InBodyTarget }
  );
  const inBodyCheck: Promise<DoclingJob<ConversionResult>> = inBody;

  const presigned = client.submitFile(
    'ZmlsZQ==',
    'manual.pdf',
    {},
    {
      target: { kind: 'presigned_url' },
    }
  );
  const presignedCheck: Promise<DoclingJob<PresignedUrlConvertResponse>> = presigned;

  const autoFanout: AsyncGenerator<
    [ConversionItem & { metadata?: unknown }, AutoSubmitResult | Error]
  > = client.submitAndRetrieveEach([{ source: 'https://example.test/a.pdf' }]);

  const confidence = {
    parse_score: 0.91,
    layout_score: null,
    mean_grade: 'good',
    low_grade: 'fair',
  } satisfies ConfidenceScores;
  const confidenceWithPages = {
    parse_score: 0.9,
    mean_grade: 'good',
    low_grade: 'fair',
    pages: {
      1: { parse_score: 0.85, mean_grade: 'fair' as const, low_grade: 'fair' as const },
      2: { parse_score: 0.95, mean_grade: 'good' as const, low_grade: 'good' as const },
    },
  } satisfies ConfidenceScores;
  const category: FailureCategory = 'backend_failure';
  const component: DoclingComponentType = 'document_backend';
  const scope: ProfilingScope = 'document';
  const grade: QualityGrade = 'excellent';
  const pictureLabel: PictureClassificationLabel = 'engineering_drawing';
  const pictureOptions: ConvertDocumentsOptions = {
    picture_description_local: {
      repo_id: 'model',
      classification_allow: [pictureLabel],
    },
  };

  const compactTablesOptions: ConvertDocumentsOptions = {
    md_compact_tables: true,
  };

  const s3WithRegion = {
    kind: 's3' as const,
    endpoint: 's3.us-east-2.amazonaws.com',
    region: 'us-east-2',
    bucket: 'input',
  };

  // PDF heading hierarchy
  const headingHierarchyOpts: HeadingHierarchyOptions = {
    enabled: true,
    use_bookmarks: true,
    use_numbering: true,
    use_outline_levels: false,
    use_style: true,
    use_font_style: true,
    style_size_tolerance: 0.05,
    numbering_schemes: ['arabic', 'roman_u'],
    numbering_keywords: { chapter: ['rozdział'], article: ['art.', 'artykuł'] },
    numbering_number_words: ['premier', 'deuxième'],
    max_level: 4,
    bookmark_match_threshold: 0.8,
  };
  const pdfHeadingOptions: ConvertDocumentsOptions = {
    do_pdf_heading_hierarchy: true,
    pdf_heading_hierarchy_options: headingHierarchyOpts,
  };

  // Chart extraction preset/custom config
  const chartExtractionPresetOptions: ConvertDocumentsOptions = {
    do_chart_extraction: true,
    chart_extraction_preset: 'granite_vision_v4',
  };
  const chartExtractionCustomOptions: ConvertDocumentsOptions = {
    do_chart_extraction: true,
    chart_extraction_custom_config: {
      model_spec: { name: 'Granite-Vision-4.1-4B' },
      chart2csv: true,
    },
  };

  // Inline chunking in convert options
  const chunkingPresetOptions: ConvertDocumentsOptions = {
    chunking_preset: 'granite_embedding_278m',
  };
  const chunkingInlineOptions: ConvertDocumentsOptions = {
    chunking_options: {
      chunker: 'hybrid',
      max_tokens: 512,
      tokenizer: 'sentence-transformers/all-MiniLM-L6-v2',
    },
  };

  const exportDocPayload: ExportDocumentResponse = {
    filename: 'manual.pdf',
    md_content: '# Title',
  };
  const exportResult: ExportResult = {
    kind: 'ExportResult',
    document: exportDocPayload,
    content: exportDocPayload,
    status: 'success',
    errors: [],
    timings: {},
  };
  const _exportResultContent: ExportDocumentResponse = exportResult.content;

  // Formats and pipeline options
  const nativePipelineOptions: ConvertDocumentsOptions = {
    pipeline: 'native',
    pdf_backend: '_docling_parse',
    from_formats: [
      'rtf',
      'mhtml',
      'iwork_pages',
      'iwork_keynote',
      'iwork_numbers',
      'ebcdic',
      'afp',
      'calendar',
      'mediawiki',
    ],
    to_formats: ['latex'],
  };

  // Callback types parity
  const progressKind: ProgressKind = 'document_completed';
  const baseProgress: BaseProgress = { kind: progressKind };
  const setNumDocsProgress: ProgressSetNumDocs = {
    kind: 'set_num_docs',
    num_docs: 5,
  };
  const processedDocItem: ProcessedDocsItem = {
    source: 'doc1.pdf',
    status: 'success',
    error: null,
  };
  const updateProcessedProgress: ProgressUpdateProcessed = {
    kind: 'update_processed',
    num_processed: 1,
    num_succeeded: 1,
    num_partially_succeeded: 0,
    num_failed: 0,
    docs: [processedDocItem],
  };
  const docCompletedItem: DocumentCompletedItem = {
    source: 'sheet.numbers',
    status: 'success',
    document_type: 'iwork_numbers',
    num_pages: 1,
    num_tables: 2,
    model_usage: [
      {
        step: 'extraction',
        model: 'granite_vision_4_1',
        num_predictions: 3,
        num_failed_predictions: 1,
        input_tokens: 120,
        output_tokens: null,
      },
    ],
  };
  const docCompletedProgress: ProgressDocumentCompleted = {
    kind: 'document_completed',
    document: docCompletedItem,
    total_processed: 1,
    total_docs: 5,
  };
  const taskCompletedProgress: ProgressTaskCompleted = {
    kind: 'task_completed',
    task_status: 'success',
  };
  const callbackRequest: ProgressCallbackRequest = {
    task_id: 'task-123',
    progress: docCompletedProgress,
  };
  const callbackResponse: ProgressCallbackResponse = {
    status: 'ack',
  };

  // FailurePhase parity
  const failurePhase: FailurePhase = 'admission';

  // Task & Response Models parity
  const readiness: ReadinessResponse = { status: 'ok' };
  const clear: ClearResponse = { status: 'ok' };
  const convertDocError: ConvertDocumentErrorResponse = { status: 'failure' };
  const usageExceeded: UsageLimitExceededResponse = {
    error: 'usage_limit_exceeded',
    message: 'Quota exceeded',
    details: { currentUsage: 100, limit: 100 },
  };
  const messageKind: MessageKind = 'update';
  const wsMessage: WebsocketMessage = {
    message: messageKind,
  };
  const zipResult: ZipArchiveResult = {
    kind: 'ZipArchiveResult',
    content: new Uint8Array(),
    filename: 'converted_docs.zip',
  };
  const unnamedZipResult: ZipArchiveResult = {
    kind: 'ZipArchiveResult',
    content: new Uint8Array(),
    filename: null,
  };
  const zipResultWithoutFilename: ZipArchiveResult = {
    kind: 'ZipArchiveResult',
    content: new Uint8Array(),
  };
  const remoteResult: RemoteTargetResult = {
    kind: 'RemoteTargetResult',
  };
  const presignedArtifactResult: PresignedArtifactResult = {
    kind: 'PresignedArtifactResult',
    documents: [],
  };
  const chunkedDocResult: ChunkedDocumentResult = {
    kind: 'ChunkedDocumentResponse',
    chunks: [],
    documents: [],
  };
  const taskResult: DoclingTaskResult = {
    num_converted: 1,
    num_succeeded: 1,
    num_partially_succeeded: 0,
    num_failed: 0,
    processing_time: 1.2,
    result: exportResult,
  };
  const targetNameInBody = TargetNameConst.INBODY;

  // v2.146.0 parity: ArtifactRef.artifact_type accepts "chunks"
  const chunksArtifactType: ArtifactType = 'chunks';

  // v2.140.0 parity: alias type tests
  const tableFormerModeVal: TableFormerMode = 'accurate';
  const imageRefModeVal: ImageRefMode = 'placeholder';
  const responseFormatVal: ResponseFormat = 'doctags';
  const v2148ResponseFormats: ResponseFormat[] = [
    'unlimited_ocr2',
    'lightonocr_markdown',
    'surya_html',
    'nemotron_parse_v3_5',
  ];
  const inferenceFrameworkVal: InferenceFramework = 'transformers';
  const vlmModelTypeVal: VlmModelType = 'granite_docling';
  const statusWatcherKindVal: StatusWatcherKind = StatusWatcherKind.WEBSOCKET;
  const chunkerKindVal: ChunkerKind = ChunkerKind.HYBRID;
  const chunkerTypeVal: ChunkerType = ChunkerType.HIERARCHICAL;

  // v2.153.0 parity: Python stamps the newest readable DoclingDocument version on
  // every HTTP request; TypeScript exposes the same header as an opt-in option.
  // https://github.com/docling-project/docling/blob/v2.153.0/docling/service_client/client.py#L969
  const clientOptionsV2153: DoclingClientOptions = {
    baseUrl: 'https://docling.example.test',
    acceptDocumentVersion: '1.12.0',
  };
  const acceptVersionHeader: 'Accept-Docling-Document-Version' =
    ACCEPT_DOCLING_DOCUMENT_VERSION_HEADER;

  // v2.154.0 parity: the iWork input formats (Pages, Keynote, Numbers) remain part
  // of the InputFormat enum, and v2.154.0 reads number, date and checkbox cells in them.
  // https://github.com/docling-project/docling/blob/v2.154.0/docling/datamodel/base_models.py#L131
  const v2154IworkFormats: InputFormat[] = [
    'iwork_pages',
    'iwork_keynote',
    'iwork_numbers',
  ];

  // v2.155.0 parity: the Granite Docling v2 VLM presets are plain preset IDs on the
  // wire, so they are accepted by `vlm_pipeline_preset` without a new enum.
  // https://github.com/docling-project/docling/blob/v2.155.0/docling/datamodel/service/options.py#L791
  const v2155VlmPresetOptions: ConvertDocumentsOptions = {
    pipeline: 'vlm',
    vlm_pipeline_preset: 'granite_docling_v2_2b',
  };
  const v2155VlmPresetOptionsSmall: ConvertDocumentsOptions = {
    pipeline: 'vlm',
    vlm_pipeline_preset: 'granite_docling_v2_500m',
  };
  // v2.156.0 parity: Granite Docling v2 500M becomes the service-side default VLM
  // preset. The wire contract is unchanged: `vlm_pipeline_preset` stays an optional
  // opaque string, so both the omitted default and the explicit "default" ID type-check.
  // https://github.com/docling-project/docling/blob/v2.156.0/docling/datamodel/service/options.py#L791
  const v2156VlmDefaultPresetOptions: ConvertDocumentsOptions = {
    pipeline: 'vlm',
    vlm_pipeline_preset: 'default',
  };
  const v2156VlmOmittedPresetOptions: ConvertDocumentsOptions = { pipeline: 'vlm' };

  // v2.158.0 parity: asr_preset option for speech recognition of audio/video inputs.
  // https://github.com/docling-project/docling/blob/v2.158.0/docling/datamodel/service/options.py#L952
  const v2158AsrPresetOptions: ConvertDocumentsOptions = {
    pipeline: 'asr',
    asr_preset: 'whisper_tiny',
  };
  const v2158AsrDefaultPresetOptions: ConvertDocumentsOptions = {
    pipeline: 'asr',
    asr_preset: 'default',
  };

  // v2.150.0 parity: verify all ConvertDocumentsOptions fields from
  // https://github.com/docling-project/docling/blob/v2.150.0/docling/datamodel/service/options.py#L302
  const fullOptionsV2150: ConvertDocumentsOptions = {
    // from_formats / to_formats
    from_formats: ['pdf', 'docx'] satisfies InputFormat[],
    to_formats: ['md', 'json'] satisfies OutputFormat[],
    // pipeline / page_range
    pipeline: 'standard',
    page_range: [1, 10],
    // OCR
    do_ocr: true,
    force_ocr: false,
    ocr_preset: 'auto',
    ocr_lang: ['en', 'de'],
    ocr_custom_config: { kind: 'easyocr', lang: ['en'] },
    // PDF backend / table
    pdf_backend: 'threaded_docling_parse',
    table_mode: 'accurate',
    table_cell_matching: true,
    do_table_structure: true,
    table_structure_preset: 'tableformer_v1_accurate',
    table_structure_custom_config: { kind: 'docling_tableformer', mode: 'fast' },
    // Heading hierarchy
    do_pdf_heading_hierarchy: false,
    pdf_heading_hierarchy_options: {
      enabled: false,
      use_bookmarks: true,
      use_numbering: true,
      use_style: true,
      use_font_style: true,
      style_size_tolerance: 0.05,
      numbering_schemes: null,
      max_level: 4,
      bookmark_match_threshold: 0.8,
    },
    // Layout
    layout_preset: 'default',
    layout_custom_config: { kind: 'docling_layout_default' },
    // Image export
    image_export_mode: 'placeholder',
    images_scale: 2.0,
    include_images: true,
    include_page_images: false,
    // Markdown
    md_page_break_placeholder: '<!-- page-break -->',
    md_compact_tables: false,
    // Enrichments
    do_code_enrichment: false,
    do_formula_enrichment: false,
    code_formula_preset: 'default',
    code_formula_custom_config: { kind: 'default_formula' },
    // Picture classification
    do_picture_classification: false,
    picture_classification_preset: 'default',
    picture_classification_custom_config: { kind: 'document_picture_classifier' },
    // Picture description
    do_picture_description: false,
    picture_description_area_threshold: 0.01,
    picture_description_preset: 'smolvlm',
    picture_description_custom_config: { model_spec: { name: 'SmolVLM' } },
    // Chart extraction
    do_chart_extraction: false,
    chart_extraction_preset: 'granite_vision_v4',
    chart_extraction_custom_config: {
      model_spec: { name: 'Granite-Vision-4.1-4B' },
      chart2csv: true,
    },
    // VLM pipeline (new preset/custom)
    vlm_pipeline_preset: 'granite_docling',
    vlm_pipeline_custom_config: { model_spec: { name: 'GraniteDocling' } },
    // ASR
    asr_preset: 'whisper_tiny',
    // Chunking
    chunking_preset: 'granite_embedding_278m',
    // Limits / behaviour
    document_timeout: 60,
    abort_on_error: false,
    // ocr_engine (deprecated in favour of ocr_preset, keep for backwards compat)
    ocr_engine: 'auto',
  };

  // v2.159.0: extraction API.
  const extractionSpec: ExtractionSpec = {
    json_schema: { type: 'object', properties: { total: { type: 'number' } } },
    instructions: 'Return the invoice total',
  };
  const extractOptionsV2159: ExtractDocumentsOptions = {
    extraction_output_mode: 'schema_constrained',
    extraction_preset: 'nuextract_2b',
    extraction_input_channels: 'image_and_text',
    extraction_raw_text: 'always',
    page_range: [1, 3],
  };
  const invalidOutputMode: ExtractDocumentsOptions = {
    // @ts-expect-error The output mode is an exact enum.
    extraction_output_mode: 'strict',
  };
  const extractRequest: ExtractSourcesRequest = {
    extraction_spec: extractionSpec,
    sources: [{ kind: 'http', url: 'https://example.test/invoice.pdf', headers: {} }],
    options: extractOptionsV2159,
    target: { kind: 'presigned_url' },
  };
  // @ts-expect-error Put targets are not accepted for extraction.
  const putExtractTarget: ExtractTargetRequest = { kind: 'put', url: 'https://x.test' };
  const extractionResult: ExtractionTaskResult = {
    kind: 'ExtractionResult',
    documents: [
      {
        version: EXTRACTION_RESULT_VERSION,
        source_index: 0,
        source_uri: 'https://example.test/invoice.pdf',
        filename: 'invoice.pdf',
        status: 'success',
        errors: [],
        items: [
          {
            scope: { kind: 'page', page_no: 1 },
            extracted_data: { total: 12 },
            errors: [],
            validation_status: 'passed',
            inference_metadata: { generation_time: 0.5, stop_reason: 'unspecified' },
          },
        ],
      },
    ],
  };
  const extractResponse: ExtractDocumentResponse = {
    version: EXTRACTION_RESULT_VERSION,
    documents: extractionResult.documents,
    processing_time: 1,
    num_converted: 1,
    num_succeeded: 1,
    num_partially_succeeded: 0,
    num_failed: 0,
  };
  const highLevelExtraction: DocumentExtractionResult = {
    input: { filename: 'invoice.pdf', source: 'invoice.pdf' },
    status: 'success',
    errors: [],
    items: extractionResult.documents[0]?.items ?? [],
  };
  const extractTaskType: TaskType = 'extract';
  const extractionArtifactType: ArtifactType = 'extraction';
  const extractionTaskResultInUnion: ResultType = extractionResult;
  const modelUsage: ModelUsageItem = { step: 'extraction', num_predictions: 1 };
  const extractAuto = client.submitExtract(
    'https://example.test/invoice.pdf',
    extractionSpec
  );
  const extractAutoCheck: Promise<DoclingJob<AutoExtractResult>> = extractAuto;
  const extractInBody = client.submitExtract(
    'https://example.test/invoice.pdf',
    extractionSpec,
    {
      target: { kind: 'inbody' },
    }
  );
  const extractInBodyCheck: Promise<
    DoclingJob<ExtractResultForTarget<{ kind: 'inbody' }>>
  > = extractInBody;
  const extractJobResult: ExtractJobResult = extractResponse;
  const extractOne: Promise<DocumentExtractionResult> = client.extract(
    'https://example.test/invoice.pdf',
    extractionSpec,
    { pageRange: [1, 2], maxFileSize: 1024, raisesOnError: false }
  );
  const extractMany: AsyncGenerator<DocumentExtractionResult> = client.extractAll(
    ['https://example.test/invoice.pdf'],
    extractionSpec,
    { maxConcurrency: 2 }
  );
  const extractionVersionHeader: 'Accept-Docling-Extraction-Version' =
    ACCEPT_DOCLING_EXTRACTION_VERSION_HEADER;

  // @ts-expect-error Python's wire contract does not accept arbitrary categories.
  const invalidCategory: FailureCategory = 'made_up';
  // @ts-expect-error Python's wire contract does not accept arbitrary grades.
  const invalidGrade: QualityGrade = 'great';
  // @ts-expect-error Python's wire contract does not accept arbitrary scopes.
  const invalidScope: ProfilingScope = 'task';
  // @ts-expect-error Picture labels are the exact Docling Core enum.
  const invalidPictureLabel: PictureClassificationLabel = 'diagram';

  return [
    autoCheck,
    inBodyCheck,
    presignedCheck,
    autoFanout,
    confidence,
    confidenceWithPages,
    category,
    component,
    scope,
    grade,
    invalidCategory,
    invalidGrade,
    invalidScope,
    pictureOptions,
    invalidPictureLabel,
    compactTablesOptions,
    s3WithRegion,
    headingHierarchyOpts,
    pdfHeadingOptions,
    chartExtractionPresetOptions,
    chartExtractionCustomOptions,
    chunkingPresetOptions,
    chunkingInlineOptions,
    nativePipelineOptions,
    exportResult,
    _exportResultContent,
    progressKind,
    baseProgress,
    setNumDocsProgress,
    processedDocItem,
    updateProcessedProgress,
    docCompletedItem,
    docCompletedProgress,
    taskCompletedProgress,
    callbackRequest,
    callbackResponse,
    failurePhase,
    readiness,
    clear,
    convertDocError,
    usageExceeded,
    messageKind,
    wsMessage,
    zipResult,
    unnamedZipResult,
    zipResultWithoutFilename,
    remoteResult,
    presignedArtifactResult,
    chunkedDocResult,
    taskResult,
    targetNameInBody,
    chunksArtifactType,
    tableFormerModeVal,
    imageRefModeVal,
    responseFormatVal,
    v2148ResponseFormats,
    inferenceFrameworkVal,
    vlmModelTypeVal,
    statusWatcherKindVal,
    chunkerKindVal,
    chunkerTypeVal,
    fullOptionsV2150,
    clientOptionsV2153,
    v2154IworkFormats,
    v2155VlmPresetOptions,
    v2155VlmPresetOptionsSmall,
    v2156VlmDefaultPresetOptions,
    v2156VlmOmittedPresetOptions,
    v2158AsrPresetOptions,
    v2158AsrDefaultPresetOptions,
    acceptVersionHeader,
    extractionSpec,
    extractOptionsV2159,
    invalidOutputMode,
    extractRequest,
    putExtractTarget,
    extractionResult,
    extractResponse,
    highLevelExtraction,
    extractTaskType,
    extractionArtifactType,
    extractionTaskResultInUnion,
    modelUsage,
    extractAutoCheck,
    extractInBodyCheck,
    extractJobResult,
    extractOne,
    extractMany,
    extractionVersionHeader,
  ];
}
