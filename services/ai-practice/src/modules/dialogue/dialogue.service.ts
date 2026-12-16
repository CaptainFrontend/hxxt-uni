import { randomUUID } from 'node:crypto';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { LlmMessage, LlmTokenUsage } from '../../providers/llm/llm.interface.js';
import type { LlmProviderRegistry } from '../../providers/llm/llm-registry.js';
import type { PracticeSessionRepository } from '../session/session.repository.js';
import { assembleDialogueMessages, compressHistoryIfNeeded } from './context-assembler.js';

export type DialogueStreamEvent =
  | {
      event: 'message_start';
      data: {
        session_id: string;
        user_message_no: string;
        assistant_message_no: string;
        sequence: number;
      };
    }
  | { event: 'message_delta'; data: { delta: string } }
  | {
      event: 'message_complete';
      data: {
        message_no: string;
        content: string;
        sequence: number;
        total_turns: number;
      };
    }
  | {
      event: 'usage';
      data: {
        provider: string;
        model: string;
        input_tokens: number;
        output_tokens: number;
        total_tokens: number;
        trace_id: string;
      };
    }
  | { event: 'error'; data: { code: number; message: string } };

export interface StreamTurnInput {
  sessionNo: string;
  userId: number;
  message: string;
  providerName?: string;
  model?: string;
  signal?: AbortSignal;
}

const CLOSED_STATUSES = new Set(['FINISHING', 'COMPLETED', 'CANCELLED', 'FAILED']);

export class DialogueService {
  constructor(
    private readonly sessionRepo: PracticeSessionRepository,
    private readonly llmRegistry: LlmProviderRegistry,
  ) {}

  public async *streamTurn(input: StreamTurnInput): AsyncIterable<DialogueStreamEvent> {
    const trimmed = input.message.trim();
    if (!trimmed) {
      throw new AppError('Message content cannot be empty', ErrorCode.BAD_REQUEST, 400);
    }

    const session = await this.sessionRepo.findSessionContext(input.sessionNo, input.userId);
    if (!session) {
      throw new AppError('Session not found or access denied', ErrorCode.NOT_FOUND, 404);
    }

    if (CLOSED_STATUSES.has(session.status)) {
      throw new AppError(
        `Session is already ${session.status} and cannot accept new messages`,
        ErrorCode.CONFLICT,
        409,
      );
    }

    if (session.totalTurns >= session.scenario.maxTurns) {
      throw new AppError(
        `Session reached max turns (${session.scenario.maxTurns})`,
        ErrorCode.CONFLICT,
        409,
      );
    }

    if (session.status === 'CREATED') {
      await this.sessionRepo.updateSessionStatus(session.id, 'ACTIVE');
    }

    const provider = this.llmRegistry.get(input.providerName);
    const model = input.model ?? provider.defaultModel;
    const traceId = randomUUID();

    const existingRecords = await this.sessionRepo.listMessages(session.id);
    const historyLlm: LlmMessage[] = existingRecords
      .filter((m) => m.speaker === 'user' || m.speaker === 'assistant')
      .map((m) => ({
        role: m.speaker === 'user' ? 'user' : 'assistant',
        content: m.content,
      }));

    const compression = await compressHistoryIfNeeded({
      history: historyLlm,
      existingSummary: session.contextSummary,
      provider,
    });

    const userSeq = await this.sessionRepo.getNextSequence(session.id);
    const assistantSeq = userSeq + 1;
    const userMessageNo = `MSG_${randomUUID().replace(/-/g, '')}`;
    const assistantMessageNo = `MSG_${randomUUID().replace(/-/g, '')}`;

    await this.sessionRepo.appendMessage({
      messageNo: userMessageNo,
      sessionId: session.id,
      userId: input.userId,
      speaker: 'user',
      messageType: 'text',
      content: trimmed,
      sequence: userSeq,
      traceId,
    });

    const assembledMessages = assembleDialogueMessages({
      role: session.role,
      scenario: session.scenario,
      roleState: {
        attitudeLevel: session.totalTurns >= 3 ? 'neutral' : 'resistant',
        turnCount: session.totalTurns + 1,
      },
      contextSummary: compression.summary,
      history: [...compression.retainedHistory, { role: 'user', content: trimmed }],
    });

    yield {
      event: 'message_start',
      data: {
        session_id: session.sessionNo,
        user_message_no: userMessageNo,
        assistant_message_no: assistantMessageNo,
        sequence: assistantSeq,
      },
    };

    let fullContent = '';
    let finalUsage: LlmTokenUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

    try {
      for await (const chunk of provider.stream({
        messages: assembledMessages,
        model,
        traceId,
        signal: input.signal,
      })) {
        if (chunk.type === 'delta' && chunk.delta) {
          fullContent += chunk.delta;
          yield { event: 'message_delta', data: { delta: chunk.delta } };
        } else if (chunk.type === 'done' && chunk.usage) {
          finalUsage = chunk.usage;
        }
      }

      await this.sessionRepo.appendMessage({
        messageNo: assistantMessageNo,
        sessionId: session.id,
        userId: input.userId,
        speaker: 'assistant',
        messageType: 'text',
        content: fullContent,
        sequence: assistantSeq,
        provider: provider.providerName,
        model,
        inputTokens: finalUsage.inputTokens,
        outputTokens: finalUsage.outputTokens,
        traceId,
      });

      const nextTurns = session.totalTurns + 1;
      await this.sessionRepo.updateTurnAndSummary(session.id, nextTurns, compression.summary);

      yield {
        event: 'message_complete',
        data: {
          message_no: assistantMessageNo,
          content: fullContent,
          sequence: assistantSeq,
          total_turns: nextTurns,
        },
      };

      yield {
        event: 'usage',
        data: {
          provider: provider.providerName,
          model,
          input_tokens: finalUsage.inputTokens,
          output_tokens: finalUsage.outputTokens,
          total_tokens: finalUsage.totalTokens,
          trace_id: traceId,
        },
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Dialogue stream failed';
      yield {
        event: 'error',
        data: {
          code: ErrorCode.INTERNAL_ERROR,
          message,
        },
      };
    }
  }
}
