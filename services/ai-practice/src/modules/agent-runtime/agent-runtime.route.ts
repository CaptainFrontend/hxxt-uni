import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError, ErrorCode } from '../../common/errors.js';
import type { IamService } from '../iam/iam.service.js';
import { authenticateIamRequest } from '../iam/tenant-auth.middleware.js';
import type { AgentRuntimeService } from './agent-runtime.service.js';

const registerAgentSchema = z.object({
  code: z.string().min(2).max(64),
  name: z.string().min(1).max(120),
  status: z.enum(['ACTIVE', 'DISABLED']).optional(),
  config_json: z.record(z.unknown()).optional(),
});

const createPromptSchema = z.object({
  prompt_content: z.string().min(1),
});

const createWorkflowSchema = z.object({
  name: z.string().min(1).max(128),
  nodes: z
    .array(
      z.object({
        node_key: z.string().min(1).max(64),
        node_type: z.enum(['agent', 'tool', 'approval', 'condition']),
        depends_on: z.array(z.string()).optional(),
        agent_code: z.string().optional(),
        tool_code: z.string().optional(),
        approval_type: z.string().optional(),
        config: z.record(z.unknown()).optional(),
      }),
    )
    .min(1),
});

const runTaskSchema = z.object({
  workflow_id: z.coerce.number().int().positive(),
  input: z.record(z.unknown()).default({}),
  trace_id: z.string().max(100).optional(),
  max_steps: z.coerce.number().int().min(1).max(50).optional(),
});

const approvalDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  comment: z.string().max(255).default(''),
});

export function registerAgentRuntimeRoutes(
  app: FastifyInstance,
  agentRuntimeService: AgentRuntimeService,
  iamService: IamService,
): void {
  app.get('/api/v2/agents', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const list = await agentRuntimeService.listAgents();
    return reply.send({ code: 0, message: 'success', data: { list } });
  });

  app.post('/api/v2/agents', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = registerAgentSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`Agent 注册参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const agent = await agentRuntimeService.registerAgent({
      code: parsed.data.code,
      name: parsed.data.name,
      status: parsed.data.status,
      configJson: parsed.data.config_json,
    });
    return reply.send({ code: 0, message: 'success', data: agent });
  });

  app.post<{ Params: { code: string } }>('/api/v2/agents/:code/prompts', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = createPromptSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`提示词参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const version = await agentRuntimeService.createPromptVersion(
      request.params.code,
      parsed.data.prompt_content,
    );
    return reply.send({ code: 0, message: 'success', data: version });
  });

  app.post('/api/v2/agents/workflows', async (request, reply) => {
    await authenticateIamRequest(request, iamService);
    const parsed = createWorkflowSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`工作流定义无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const workflow = await agentRuntimeService.createWorkflow({
      name: parsed.data.name,
      nodes: parsed.data.nodes.map((n) => ({
        nodeKey: n.node_key,
        nodeType: n.node_type,
        dependsOn: n.depends_on,
        agentCode: n.agent_code,
        toolCode: n.tool_code,
        approvalType: n.approval_type,
        config: n.config,
      })),
    });
    return reply.send({ code: 0, message: 'success', data: workflow });
  });

  app.post('/api/v2/agents/tasks/run', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const parsed = runTaskSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new AppError(`运行任务参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
    }
    const result = await agentRuntimeService.runWorkflowTask({
      tenantId: ctx.tenantId,
      userId: ctx.userId,
      userPermissions: ctx.permissions,
      workflowId: parsed.data.workflow_id,
      input: parsed.data.input,
      traceId: parsed.data.trace_id ?? `agent-tr-${crypto.randomUUID()}`,
      maxSteps: parsed.data.max_steps,
    });
    return reply.send({ code: 0, message: 'success', data: result });
  });

  app.get<{ Params: { id: string } }>('/api/v2/agents/tasks/:id', async (request, reply) => {
    const ctx = await authenticateIamRequest(request, iamService);
    const taskId = Number(request.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      throw new AppError('无效的任务 ID', ErrorCode.BAD_REQUEST, 400);
    }
    const detail = await agentRuntimeService.getTaskDetail(ctx.tenantId, taskId);
    return reply.send({ code: 0, message: 'success', data: detail });
  });

  app.post<{ Params: { id: string } }>(
    '/api/v2/agents/approvals/:id/decision',
    async (request, reply) => {
      const ctx = await authenticateIamRequest(request, iamService);
      const approvalId = Number(request.params.id);
      if (!Number.isInteger(approvalId) || approvalId <= 0) {
        throw new AppError('无效的审批 ID', ErrorCode.BAD_REQUEST, 400);
      }
      const parsed = approvalDecisionSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new AppError(`审批参数无效: ${parsed.error.message}`, ErrorCode.BAD_REQUEST, 400);
      }
      const result = await agentRuntimeService.decideApproval({
        tenantId: ctx.tenantId,
        approvalId,
        approverId: ctx.userId,
        decision: parsed.data.decision,
        comment: parsed.data.comment,
      });
      return reply.send({ code: 0, message: 'success', data: result });
    },
  );
}
