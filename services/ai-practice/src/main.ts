import mysql from 'mysql2/promise';
import { buildApp } from './app.js';
import { loadConfig } from './infrastructure/config/env.js';
import { HttpDifyClient } from './integrations/dify/dify.client.js';
import { AgentRuntimeService } from './modules/agent-runtime/agent-runtime.service.js';
import { MysqlAgentRuntimeRepository } from './modules/agent-runtime/mysql-agent-runtime.repository.js';
import { AnalyticsService } from './modules/analytics/analytics.service.js';
import { MysqlAnalyticsRepository } from './modules/analytics/mysql-analytics.repository.js';
import { CommerceService } from './modules/commerce/commerce.service.js';
import { MysqlCommerceRepository } from './modules/commerce/mysql-commerce.repository.js';
import { DialogueService } from './modules/dialogue/dialogue.service.js';
import { ActivityRuntimeRegistry } from './modules/edu-activity/activity-runtime.js';
import { EduCourseService } from './modules/edu-course/edu-course.service.js';
import { MysqlEduCourseRepository } from './modules/edu-course/mysql-edu-course.repository.js';
import { EduEnginesService } from './modules/edu-engines/edu-engines.service.js';
import { MysqlEduEnginesRepository } from './modules/edu-engines/mysql-edu-engines.repository.js';
import { EduLinkageService } from './modules/edu-linkage/edu-linkage.service.js';
import { EvaluationService } from './modules/evaluation/evaluation.service.js';
import { MysqlEvaluationRepository } from './modules/evaluation/mysql-evaluation.repository.js';
import { IamService } from './modules/iam/iam.service.js';
import { IamJwtService } from './modules/iam/jwt.service.js';
import { MysqlIamRepository } from './modules/iam/mysql-iam.repository.js';
import { LmsService } from './modules/lms/lms.service.js';
import { MysqlLmsRepository } from './modules/lms/mysql-lms.repository.js';
import { MediaService } from './modules/media/media.service.js';
import { MysqlMediaRepository } from './modules/media/mysql-media.repository.js';
import { ModelGatewayService } from './modules/model-gateway/model-gateway.service.js';
import { MysqlModelGatewayRepository } from './modules/model-gateway/mysql-model-gateway.repository.js';
import { ModelOpsService } from './modules/model-ops/model-ops.service.js';
import { MysqlModelOpsRepository } from './modules/model-ops/mysql-model-ops.repository.js';
import { MysqlSceneRepository } from './modules/scenes/mysql-scene.repository.js';
import { SceneEngineService } from './modules/scenes/scene.service.js';
import { HttpAvatarEngineClient } from './modules/video-practice/avatar-engine.client.js';
import { MysqlVideoPracticeRepository } from './modules/video-practice/mysql-video-practice.repository.js';
import { QwenTtsClient } from './modules/video-practice/qwen-tts.client.js';
import { VideoPracticeOrchestrator } from './modules/video-practice/video-practice.orchestrator.js';
import { SpeechService } from './modules/speech/speech.service.js';
import { MysqlSessionRepository } from './modules/session/mysql-session.repository.js';
import { MysqlUsageRepository } from './modules/usage/mysql-usage.repository.js';
import { UsageService } from './modules/usage/usage.service.js';
import { LiveKitTokenService } from './modules/voice/livekit-token.service.js';
import { createDeepSeekProvider } from './providers/llm/deepseek.provider.js';
import { createDoubaoProvider } from './providers/llm/doubao.provider.js';
import { LlmProviderRegistry } from './providers/llm/llm-registry.js';
import { createPrivateVllmProvider } from './providers/llm/private-vllm.provider.js';
import { createQwenProvider } from './providers/llm/qwen.provider.js';
import { DashScopeQwenTtsClient } from './providers/tts/dashscope-qwen-tts.provider.js';

async function bootstrap(): Promise<void> {
  const config = loadConfig();

  const pool = mysql.createPool({
    host: config.MYSQL_HOST,
    port: config.MYSQL_PORT,
    user: config.MYSQL_USER,
    password: config.MYSQL_PASSWORD,
    database: config.MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
  });

  const llmRegistry = new LlmProviderRegistry();
  llmRegistry.register(
    createQwenProvider(config.QWEN_API_KEY, config.QWEN_MODEL),
    config.LLM_PROVIDER === 'qwen',
  );
  llmRegistry.register(
    createDeepSeekProvider(config.DEEPSEEK_API_KEY, config.DEEPSEEK_MODEL),
    config.LLM_PROVIDER === 'deepseek',
  );
  llmRegistry.register(
    createDoubaoProvider(config.DOUBAO_API_KEY, config.DOUBAO_MODEL),
    config.LLM_PROVIDER === 'doubao',
  );
  llmRegistry.register(
    createPrivateVllmProvider(
      config.PRIVATE_LLM_BASE_URL,
      config.PRIVATE_LLM_API_KEY,
      config.PRIVATE_LLM_MODEL,
    ),
    false,
  );

  const sessionRepository = new MysqlSessionRepository(pool);
  const evaluationRepository = new MysqlEvaluationRepository(pool);
  const usageRepository = new MysqlUsageRepository(pool);
  const difyClient = new HttpDifyClient({
    baseUrl: config.DIFY_BASE_URL,
    apiKey: config.DIFY_SCORING_API_KEY,
  });

  const dialogueService = new DialogueService(sessionRepository, llmRegistry);
  const evaluationService = new EvaluationService(
    sessionRepository,
    evaluationRepository,
    difyClient,
  );
  const usageService = new UsageService(usageRepository);
  const voiceTokenService = new LiveKitTokenService(
    sessionRepository,
    config.LIVEKIT_URL,
    config.LIVEKIT_API_KEY,
    config.LIVEKIT_API_SECRET,
  );
  const iamRepository = new MysqlIamRepository(pool);
  const iamJwtService = new IamJwtService(config.IAM_JWT_SECRET);
  const iamService = new IamService(iamRepository, iamJwtService);
  const lmsRepository = new MysqlLmsRepository(pool);
  const lmsService = new LmsService(lmsRepository);
  const commerceRepository = new MysqlCommerceRepository(pool);
  const commerceService = new CommerceService(commerceRepository, config.PAYMENT_CALLBACK_SECRET);
  const modelGatewayRepository = new MysqlModelGatewayRepository(pool);
  const modelGatewayService = new ModelGatewayService(modelGatewayRepository, llmRegistry);
  const agentRuntimeRepository = new MysqlAgentRuntimeRepository(pool);
  const agentRuntimeService = new AgentRuntimeService(agentRuntimeRepository);
  const modelOpsRepository = new MysqlModelOpsRepository(pool);
  const modelOpsService = new ModelOpsService(modelOpsRepository);
  const speechService = new SpeechService({
    asrBaseUrl: config.ASR_API_BASE_URL,
    asrApiKey: config.ASR_API_KEY,
    ttsBaseUrl: config.TTS_API_BASE_URL,
    ttsApiKey: config.TTS_API_KEY,
  });
  const mediaRepository = new MysqlMediaRepository(pool);
  const mediaService = new MediaService(
    mediaRepository,
    config.LIVEKIT_URL,
    config.LIVEKIT_API_KEY,
    config.LIVEKIT_API_SECRET,
  );
  const analyticsRepository = new MysqlAnalyticsRepository(pool);
  const analyticsService = new AnalyticsService(analyticsRepository);
  const sceneRepository = new MysqlSceneRepository(pool);
  const sceneService = new SceneEngineService(sceneRepository);
  const avatarEngineClient = config.AVATAR_ENGINE_URL
    ? new HttpAvatarEngineClient(config.AVATAR_ENGINE_URL)
    : null;
  const videoPracticePersistence = new MysqlVideoPracticeRepository(pool);
  const videoTtsClient = config.QWEN_API_KEY
    ? new DashScopeQwenTtsClient({
        apiKey: config.QWEN_API_KEY,
        model: config.QWEN_TTS_MODEL,
      })
    : null;
  const qwenTtsClient = config.QWEN_API_KEY ? new QwenTtsClient(config.QWEN_API_KEY) : null;
  const videoPracticeOrchestrator = new VideoPracticeOrchestrator(
    sceneService,
    mediaService,
    modelGatewayService,
    avatarEngineClient,
    videoPracticePersistence,
    videoTtsClient,
    qwenTtsClient,
  );
  const activityRuntime = new ActivityRuntimeRegistry();
  const eduCourseRepository = new MysqlEduCourseRepository(pool);
  const eduCourseService = new EduCourseService(eduCourseRepository, activityRuntime);
  const eduEnginesRepository = new MysqlEduEnginesRepository(pool);
  const eduEnginesService = new EduEnginesService(eduEnginesRepository);
  const eduLinkageService = new EduLinkageService(
    pool,
    eduCourseService,
    eduEnginesService,
    videoPracticeOrchestrator,
  );

  const app = buildApp(config, {
    dialogueService,
    evaluationService,
    usageService,
    voiceTokenService,
    sessionRepository,
    iamService,
    lmsService,
    commerceService,
    modelGatewayService,
    agentRuntimeService,
    modelOpsService,
    speechService,
    mediaService,
    analyticsService,
    sceneService,
    videoPracticeOrchestrator,
    eduCourseService,
    eduEnginesService,
    eduLinkageService,
  });

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, 'Shutting down ai-practice service');
    await app.close();
    await pool.end();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await app.listen({ port: config.PORT, host: config.HOST });
    app.log.info(
      { port: config.PORT, host: config.HOST, provider: config.LLM_PROVIDER },
      'ai-practice service started',
    );
  } catch (error) {
    app.log.fatal(error, 'Failed to start ai-practice service');
    await pool.end();
    process.exit(1);
  }
}

void bootstrap();
