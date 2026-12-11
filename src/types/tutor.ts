export type Role = 'user' | 'assistant';

export interface GroundingSource {
  title: string;
  uri: string;
}

export type VerificationStatus =
  | 'verified_symbolic'
  | 'verified_numeric'
  | 'discrepancy'
  | 'unverifiable'
  | 'error';

export interface VerificationCheck {
  label: string;
  expression: string;
  expected?: string;
  computed?: string;
  passed: boolean;
  method: 'symbolic' | 'numeric';
  details: string;
}

export interface VerificationReport {
  status: VerificationStatus;
  summary: string;
  checks: VerificationCheck[];
  limitations?: string;
  checkedAt: number;
}

export interface ImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  /** Base64 data URL for display and API submission */
  dataUrl: string;
  /** Confirmed problem transcription from Gemini multimodal inspection */
  confirmedProblemText?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  attachment?: ImageAttachment;
  groundingSources?: GroundingSource[];
  groundingUsed?: boolean;
  groundingUnavailableReason?: string;
  verification?: VerificationReport;
  error?: string;
  isStreaming?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface ImageInterpretationResult {
  readable: boolean;
  problemText: string;
  detectedTopics: string[];
  uncertainties: string[];
  notes: string;
}

export interface ApiErrorPayload {
  code:
    | 'MISSING_API_KEY'
    | 'INVALID_API_KEY'
    | 'QUOTA_EXCEEDED'
    | 'MODEL_NOT_FOUND'
    | 'INVALID_REQUEST'
    | 'UNSUPPORTED_MEDIA'
    | 'PAYLOAD_TOO_LARGE'
    | 'UPSTREAM_ERROR'
    | 'NETWORK_ERROR';
  message: string;
  retryable: boolean;
}
