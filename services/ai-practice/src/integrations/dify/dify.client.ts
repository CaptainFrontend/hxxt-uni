import { AppError, ErrorCode } from '../../common/errors.js';

export interface DifyWorkflowRunRequest {
  inputs: Record<string, unknown>;
  user: string;
  timeoutMs?: number;
}

export interface DifyWorkflowRunResponse {
  workflowRunId: string;
  taskId: string;
  status: string;
  outputs: Record<string, unknown>;
  error?: string | null;
}

export interface DifyClient {
  runWorkflow(request: DifyWorkflowRunRequest): Promise<DifyWorkflowRunResponse>;
}

interface DifyApiJson {
  workflow_run_id?: string;
  task_id?: string;
  data?: {
    status?: string;
    outputs?: Record<string, unknown>;
    error?: string | null;
  };
}

export class HttpDifyClient implements DifyClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: { baseUrl: string; apiKey: string; fetchImpl?: typeof fetch }) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  public async runWorkflow(request: DifyWorkflowRunRequest): Promise<DifyWorkflowRunResponse> {
    if (!this.baseUrl || !this.apiKey) {
      throw new AppError('Dify workflow client is not configured', ErrorCode.INTERNAL_ERROR, 500);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), request.timeoutMs ?? 60_000);

    try {
      const response = await this.fetchImpl(`${this.baseUrl}/workflows/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          inputs: request.inputs,
          response_mode: 'blocking',
          user: request.user,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new AppError(
          `Dify workflow HTTP ${response.status}: ${text.slice(0, 200)}`,
          ErrorCode.INTERNAL_ERROR,
          502,
        );
      }

      const json = (await response.json()) as DifyApiJson;
      const status = json.data?.status ?? 'failed';
      if (status !== 'succeeded') {
        throw new AppError(
          `Dify workflow failed: ${json.data?.error ?? status}`,
          ErrorCode.INTERNAL_ERROR,
          502,
        );
      }

      return {
        workflowRunId: json.workflow_run_id ?? '',
        taskId: json.task_id ?? '',
        status,
        outputs: json.data?.outputs ?? {},
        error: json.data?.error ?? null,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(
        `Dify request failed: ${error instanceof Error ? error.message : String(error)}`,
        ErrorCode.INTERNAL_ERROR,
        502,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
