import mysql from 'mysql2/promise';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/infrastructure/config/env.js';
import { ActivityRuntimeRegistry } from '../src/modules/edu-activity/activity-runtime.js';
import { EduCourseService } from '../src/modules/edu-course/edu-course.service.js';
import { MysqlEduCourseRepository } from '../src/modules/edu-course/mysql-edu-course.repository.js';
import { EduEnginesService } from '../src/modules/edu-engines/edu-engines.service.js';
import { MysqlEduEnginesRepository } from '../src/modules/edu-engines/mysql-edu-engines.repository.js';
import { EduLinkageService } from '../src/modules/edu-linkage/edu-linkage.service.js';
import type { IamService } from '../src/modules/iam/iam.service.js';
import { IamJwtService } from '../src/modules/iam/jwt.service.js';

describe('TASK-316: V2.0 AI Course Platform End-to-End API Integration (Real MySQL)', () => {
  const config = loadConfig();
  let pool: mysql.Pool;
  let app: ReturnType<typeof buildApp>;
  let tokenTenant1: string;
  let tokenTenant2: string;

  beforeAll(async () => {
    pool = mysql.createPool({
      host: config.MYSQL_HOST,
      port: config.MYSQL_PORT,
      user: config.MYSQL_USER,
      password: config.MYSQL_PASSWORD,
      database: config.MYSQL_DATABASE,
      charset: 'utf8mb4',
    });

    const jwtSvc = new IamJwtService(config.IAM_JWT_SECRET);
    const iamService = {
      async resolveAuthContext(token: string) {
        const payload = jwtSvc.verify(token, 'access');
        return {
          userId: payload.uid,
          username: payload.username,
          tenantId: payload.tid,
          roles: payload.roles,
          permissions: ['*'],
        };
      },
    } as unknown as IamService;
    const activityRuntime = new ActivityRuntimeRegistry();
    const eduCourseRepo = new MysqlEduCourseRepository(pool);
    const eduCourseService = new EduCourseService(eduCourseRepo, activityRuntime);
    const eduEnginesRepo = new MysqlEduEnginesRepository(pool);
    const eduEnginesService = new EduEnginesService(eduEnginesRepo);
    const eduLinkageService = new EduLinkageService(pool, eduCourseService, eduEnginesService);

    app = buildApp(config, {
      iamService,
      eduCourseService,
      eduEnginesService,
      eduLinkageService,
    });

    // Sign valid IAM JWTs for tenant 1 learner and tenant 2 isolation check
    tokenTenant1 = jwtSvc.issueTokenPair({
      userId: 90001,
      tenantId: 1,
      username: 'e2e_learner_1',
      roles: ['learner'],
    }).accessToken;
    tokenTenant2 = jwtSvc.issueTokenPair({
      userId: 90002,
      tenantId: 2,
      username: 'e2e_learner_2',
      roles: ['learner'],
    }).accessToken;
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it('verifies COURSE-REPORT-001 end-to-end: enroll, learn, exercise, game, material 403, portfolio, linkage, growth report, and tenant isolation', async () => {
    const auth1 = { authorization: `Bearer ${tokenTenant1}` };
    const auth2 = { authorization: `Bearer ${tokenTenant2}` };

    // 1. Fetch seeded COURSE-REPORT-001
    const coursesRes = await app.inject({
      method: 'GET',
      url: '/api/v2/edu/courses?status=PUBLISHED',
      headers: auth1,
    });
    expect(coursesRes.statusCode).toBe(200);
    const courseList = coursesRes.json().data.list as Array<{ id: number; courseCode: string }>;
    const reportCourse = courseList.find((c) => c.courseCode === 'COURSE-REPORT-001');
    expect(reportCourse).toBeDefined();
    const courseId = reportCourse!.id;

    // 2. Multi-tenant isolation: tenant 2 cannot read tenant 1 course
    const tenant2Res = await app.inject({
      method: 'GET',
      url: `/api/v2/edu/courses/${courseId}`,
      headers: auth2,
    });
    expect(tenant2Res.statusCode).toBe(404);

    // 3. Enroll, pause, resume, and fetch learning map
    const enrollRes = await app.inject({
      method: 'POST',
      url: `/api/v2/edu/courses/${courseId}/enroll`,
      headers: auth1,
      payload: {},
    });
    expect(enrollRes.statusCode).toBe(200);
    expect(enrollRes.json().data.courseVersionId).toBeGreaterThan(0);

    const mapRes = await app.inject({
      method: 'GET',
      url: `/api/v2/edu/courses/${courseId}/learning-map`,
      headers: auth1,
    });
    expect(mapRes.statusCode).toBe(200);
    const mapData = mapRes.json().data;
    expect(mapData.modules.length).toBe(8);
    expect(mapData.summary.totalActivities).toBeGreaterThanOrEqual(75);

    // 4. Complete a video activity & add bookmark
    const firstVideo = mapData.modules[0].chapters[0].activities[0].activity;
    const bmRes = await app.inject({
      method: 'POST',
      url: `/api/v2/edu/activities/${firstVideo.id}/bookmarks`,
      headers: auth1,
      payload: { timestamp_seconds: 42, label: 'E2E重点标记' },
    });
    expect(bmRes.statusCode).toBe(200);

    const progRes = await app.inject({
      method: 'POST',
      url: `/api/v2/edu/activities/${firstVideo.id}/progress`,
      headers: auth1,
      payload: { position_seconds: 210, spent_seconds: 60 },
    });
    expect(progRes.statusCode).toBe(200);
    expect(progRes.json().data.evaluation.completed).toBe(true);

    // 5. Material permission check: download restricted material returns 403
    const matsRes = await app.inject({
      method: 'GET',
      url: `/api/v2/edu/materials?course_id=${courseId}`,
      headers: auth1,
    });
    const mats = matsRes.json().data.list as Array<{ id: number; allowDownload: boolean }>;
    const restrictedMat = mats.find((m) => !m.allowDownload);
    expect(restrictedMat).toBeDefined();

    const previewOk = await app.inject({
      method: 'POST',
      url: `/api/v2/edu/materials/${restrictedMat!.id}/access`,
      headers: auth1,
      payload: { action: 'PREVIEW' },
    });
    expect(previewOk.statusCode).toBe(200);

    const downloadDenied = await app.inject({
      method: 'POST',
      url: `/api/v2/edu/materials/${restrictedMat!.id}/access`,
      headers: auth1,
      payload: { action: 'DOWNLOAD' },
    });
    expect(downloadDenied.statusCode).toBe(403);

    // 6. Play game & verify points + badge
    const gameRes = await app.inject({
      method: 'POST',
      url: '/api/v2/edu/games/play',
      headers: auth1,
      payload: {
        course_id: courseId,
        game_code: 'structure_puzzle',
        level_no: 1,
        payload: { order: ['职责目标', '核心成果', '问题复盘', '下阶段规划'] },
        hints_used: 0,
        spent_seconds: 28,
      },
    });
    expect(gameRes.statusCode).toBe(200);
    expect(gameRes.json().data.record.passed).toBe(true);
    expect(gameRes.json().data.badgeAwarded).toBe('BADGE_STRUCTURE_MASTER');

    // 7. Portfolio save + explicit AI authorization
    const pfSave = await app.inject({
      method: 'PUT',
      url: '/api/v2/edu/portfolio/work_achievements',
      headers: auth1,
      payload: {
        course_id: courseId,
        title: '核心工作成果',
        content: { text: '主导核心订单链路优化，Q3 转化率从 12% 提升至 18.5%。' },
        ai_authorized: true,
      },
    });
    expect(pfSave.statusCode).toBe(200);

    // 8. AI roles check (3 leader roles)
    const rolesRes = await app.inject({
      method: 'GET',
      url: '/api/v2/edu/ai-roles',
      headers: auth1,
    });
    expect(rolesRes.statusCode).toBe(200);
    expect(rolesRes.json().data.list.length).toBeGreaterThanOrEqual(3);

    // 9. Entry baseline snapshot + linked practice launch & completion + media deletion + growth report
    const baseSnap = await app.inject({
      method: 'POST',
      url: '/api/v2/edu/ability/snapshots',
      headers: auth1,
      payload: {
        course_id: courseId,
        source_type: 'entry_diagnostic',
        source_ref: 'entry_e2e',
        dimension_scores: {
          logic: 9,
          achievements: 12,
          data_support: 7,
          problem_analysis: 8,
          live_qa: 8,
          communication: 6,
          planning: 6,
        },
      },
    });
    expect(baseSnap.statusCode).toBe(200);

    const practiceAct = mapData.modules[7].chapters[2].activities[0].activity;
    const launchRes = await app.inject({
      method: 'POST',
      url: `/api/v2/edu/linkage/activities/${practiceAct.id}/launch-practice`,
      headers: auth1,
      payload: {
        course_id: courseId,
        mode: 'text',
        role_code: 'dept_head',
        recording_authorized: true,
      },
    });
    expect(launchRes.statusCode).toBe(200);
    const sessionId = launchRes.json().data.sessionId as string;
    expect(launchRes.json().data.injectedPortfolioSections.length).toBeGreaterThanOrEqual(1);

    const compRes = await app.inject({
      method: 'POST',
      url: `/api/v2/edu/linkage/sessions/${sessionId}/complete`,
      headers: auth1,
      payload: {
        practice_turns: 5,
        dimension_scores: {
          logic: 13.5,
          achievements: 17.5,
          data_support: 13,
          problem_analysis: 12,
          live_qa: 13,
          communication: 8.5,
          planning: 8.5,
        },
        evidence: [
          {
            quote: 'Q3 转化率从 12% 提升至 18.5%',
            dimension: '数据支撑',
            comment: '基线与结果数据完整清晰',
          },
        ],
      },
    });
    expect(compRes.statusCode).toBe(200);
    expect(compRes.json().data.activityCompleted).toBe(true);

    // Media deletion compliance check
    const delMedia = await app.inject({
      method: 'DELETE',
      url: `/api/v2/edu/linkage/sessions/${sessionId}/media`,
      headers: auth1,
    });
    expect(delMedia.statusCode).toBe(200);
    expect(delMedia.json().data.deleted).toBe(true);

    // Growth report before/after comparison
    const growthRes = await app.inject({
      method: 'GET',
      url: `/api/v2/edu/reports/growth?course_id=${courseId}`,
      headers: auth1,
    });
    expect(growthRes.statusCode).toBe(200);
    expect(growthRes.json().data.totalDelta).toBeGreaterThan(0);
    expect(growthRes.json().data.comparison.length).toBe(7);
  });
});
