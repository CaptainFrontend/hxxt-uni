import Fastify, { type FastifyInstance } from 'fastify';
import { AppError, ErrorCode } from './common/errors.js';
import type { AppConfig } from './infrastructure/config/env.js';
import { registerHealthRoutes } from './infrastructure/health/health.route.js';
import { createLoggerOptions } from './infrastructure/logger/logger.js';
import { registerAgentRuntimeRoutes } from './modules/agent-runtime/agent-runtime.route.js';
import type { AgentRuntimeService } from './modules/agent-runtime/agent-runtime.service.js';
import { registerAnalyticsRoutes } from './modules/analytics/analytics.route.js';
import type { AnalyticsService } from './modules/analytics/analytics.service.js';
import { registerCommerceRoutes } from './modules/commerce/commerce.route.js';
import type { CommerceService } from './modules/commerce/commerce.service.js';
import { registerDialogueRoutes } from './modules/dialogue/dialogue.route.js';
import type { DialogueService } from './modules/dialogue/dialogue.service.js';
import { registerEduCourseRoutes } from './modules/edu-course/edu-course.route.js';
import type { EduCourseService } from './modules/edu-course/edu-course.service.js';
import { registerEduEnginesRoutes } from './modules/edu-engines/edu-engines.route.js';
import type { EduEnginesService } from './modules/edu-engines/edu-engines.service.js';
import { registerEduLinkageRoutes } from './modules/edu-linkage/edu-linkage.route.js';
import type { EduLinkageService } from './modules/edu-linkage/edu-linkage.service.js';
import { registerEvaluationRoutes } from './modules/evaluation/evaluation.route.js';
import type { EvaluationService } from './modules/evaluation/evaluation.service.js';
import { registerIamRoutes } from './modules/iam/iam.route.js';
import type { IamService } from './modules/iam/iam.service.js';
import { registerLmsRoutes } from './modules/lms/lms.route.js';
import type { LmsService } from './modules/lms/lms.service.js';
import { registerMediaRoutes } from './modules/media/media.route.js';
import type { MediaService } from './modules/media/media.service.js';
import { registerModelGatewayRoutes } from './modules/model-gateway/model-gateway.route.js';
import type { ModelGatewayService } from './modules/model-gateway/model-gateway.service.js';
import { registerModelOpsRoutes } from './modules/model-ops/model-ops.route.js';
import type { ModelOpsService } from './modules/model-ops/model-ops.service.js';
import { registerSceneRoutes } from './modules/scenes/scene.route.js';
import type { SceneEngineService } from './modules/scenes/scene.service.js';
import { registerVideoPracticeRoutes } from './modules/video-practice/video-practice.route.js';
import type { VideoPracticeOrchestrator } from './modules/video-practice/video-practice.orchestrator.js';
import { registerSpeechRoutes } from './modules/speech/speech.route.js';
import type { SpeechService } from './modules/speech/speech.service.js';
import type { PracticeSessionRepository } from './modules/session/session.repository.js';
import { registerUsageRoutes } from './modules/usage/usage.route.js';
import type { UsageService } from './modules/usage/usage.service.js';
import type { LiveKitTokenService } from './modules/voice/livekit-token.service.js';
import { registerVoiceRoutes } from './modules/voice/voice.route.js';

export interface AppDependencies {
  dialogueService?: DialogueService;
  evaluationService?: EvaluationService;
  usageService?: UsageService;
  voiceTokenService?: LiveKitTokenService;
  sessionRepository?: PracticeSessionRepository;
  iamService?: IamService;
  lmsService?: LmsService;
  commerceService?: CommerceService;
  modelGatewayService?: ModelGatewayService;
  agentRuntimeService?: AgentRuntimeService;
  modelOpsService?: ModelOpsService;
  speechService?: SpeechService;
  mediaService?: MediaService;
  analyticsService?: AnalyticsService;
  sceneService?: SceneEngineService;
  videoPracticeOrchestrator?: VideoPracticeOrchestrator;
  eduCourseService?: EduCourseService;
  eduEnginesService?: EduEnginesService;
  eduLinkageService?: EduLinkageService;
}

export function buildApp(config: AppConfig, deps: AppDependencies = {}): FastifyInstance {
  const app = Fastify({
    logger: createLoggerOptions(config.LOG_LEVEL),
  });

  app.addHook('onRequest', async (request, reply) => {
    reply.header('Access-Control-Allow-Origin', '*');
    reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Tenant-Id');
    if (request.method === 'OPTIONS') {
      return reply.status(204).send();
    }
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        code: error.code,
        message: error.message,
        data: null,
      });
    }

    app.log.error(error, 'Unhandled application error');
    return reply.status(500).send({
      code: ErrorCode.INTERNAL_ERROR,
      message: 'Internal server error',
      data: null,
    });
  });

  registerHealthRoutes(app);

  if (deps.dialogueService) {
    registerDialogueRoutes(app, deps.dialogueService, config.INTERNAL_SERVICE_SECRET);
  }
  if (deps.evaluationService) {
    registerEvaluationRoutes(app, deps.evaluationService, config.INTERNAL_SERVICE_SECRET);
  }
  if (deps.usageService) {
    registerUsageRoutes(app, deps.usageService, config.INTERNAL_SERVICE_SECRET);
  }
  if (deps.voiceTokenService && deps.sessionRepository) {
    registerVoiceRoutes(
      app,
      deps.voiceTokenService,
      deps.sessionRepository,
      config.INTERNAL_SERVICE_SECRET,
    );
  }
  if (deps.iamService) {
    registerIamRoutes(app, deps.iamService, config.INTERNAL_SERVICE_SECRET);
    if (deps.lmsService) {
      registerLmsRoutes(app, deps.lmsService, deps.iamService);
    }
    if (deps.commerceService) {
      registerCommerceRoutes(app, deps.commerceService, deps.iamService);
    }
    if (deps.modelGatewayService) {
      registerModelGatewayRoutes(app, deps.modelGatewayService, deps.iamService);
    }
    if (deps.agentRuntimeService) {
      registerAgentRuntimeRoutes(app, deps.agentRuntimeService, deps.iamService);
    }
    if (deps.modelOpsService) {
      registerModelOpsRoutes(app, deps.modelOpsService, deps.iamService);
    }
    if (deps.speechService) {
      registerSpeechRoutes(app, deps.speechService, deps.iamService);
    }
    if (deps.mediaService) {
      registerMediaRoutes(app, deps.mediaService, deps.iamService);
    }
    if (deps.analyticsService) {
      registerAnalyticsRoutes(app, deps.analyticsService, deps.iamService);
    }
    if (deps.sceneService) {
      registerSceneRoutes(app, deps.sceneService, deps.iamService);
    }
    if (deps.videoPracticeOrchestrator) {
      registerVideoPracticeRoutes(
        app,
        deps.videoPracticeOrchestrator,
        deps.iamService,
        config.INTERNAL_SERVICE_SECRET,
      );
    }
    if (deps.eduCourseService) {
      registerEduCourseRoutes(app, deps.eduCourseService, deps.iamService);
    }
    if (deps.eduEnginesService) {
      registerEduEnginesRoutes(app, deps.eduEnginesService, deps.iamService);
    }
    if (deps.eduLinkageService) {
      registerEduLinkageRoutes(app, deps.eduLinkageService, deps.iamService);
    }
  }

  return app;
}
