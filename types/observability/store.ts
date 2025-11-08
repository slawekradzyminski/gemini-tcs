export type StoreDocumentDescriptor = {
  storeName: string;
  documentDisplayName: string;
  documentName?: string;
};

export type StoreUploadPayload = StoreDocumentDescriptor & {
  filePath: string;
  mimeType: string;
  metadata?: Record<string, string | number>;
};

export type StoreFailurePayload = StoreDocumentDescriptor & {
  stage: 'upload' | 'activation';
  message: string;
};

export type StoreSelectedDocument = {
  uploadId: string;
  originalName: string;
  documentName: string;
  metadata?: Record<string, string | number>;
};

export type StoreSelectionPayload = {
  fileSearchStoreName?: string;
  documents: StoreSelectedDocument[];
};

export type StoreTraceEvent =
  | {
      type: 'store.upload.started';
      traceId: string;
      payload: StoreUploadPayload;
    }
  | {
      type: 'store.upload.completed';
      traceId: string;
      payload: StoreDocumentDescriptor & { documentName: string };
    }
  | {
      type: 'store.upload.failed';
      traceId: string;
      payload: StoreFailurePayload;
    }
  | {
      type: 'store.document.ready';
      traceId: string;
      payload: StoreDocumentDescriptor & { documentName: string };
    }
  | {
      type: 'store.document.failed';
      traceId: string;
      payload: StoreFailurePayload & { documentName?: string };
    }
  | {
      type: 'store.documents.selected';
      traceId: string;
      payload: StoreSelectionPayload;
    };
