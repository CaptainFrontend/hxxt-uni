import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { ActivityCompletionRule } from '../edu-activity/activity.types.js';
import type { EduCourseRepository } from './edu-course.repository.js';
import type {
  CreateEduActivityInput,
  CreateEduChapterInput,
  CreateEduCourseInput,
  CreateEduModuleInput,
  EduActivityBookmark,
  EduCourse,
  EduCourseActivity,
  EduCourseChapter,
  EduCourseEnrollment,
  EduCourseLevel,
  EduCourseModule,
  EduCourseStatus,
  EduCourseVersion,
  EduEnrollmentStatus,
  EduLearningProgress,
  EduLearningRecord,
  EduProgressStatus,
  EduRecordEventType,
  UpdateEduActivityInput,
  UpdateEduChapterInput,
  UpdateEduCourseInput,
  UpdateEduModuleInput,
} from './edu-course.types.js';

function toIso(value: Date | string | null | undefined): string {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function toIsoOrNull(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

interface CourseRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  course_code: string;
  title: string;
  subtitle: string;
  cover: string;
  description: string | null;
  category: string;
  level: EduCourseLevel;
  estimated_hours: number | string;
  duration_days: number;
  target_audience: string;
  objectives_json: unknown;
  completion_rule_json: unknown;
  status: EduCourseStatus;
  current_version: number;
  published_version_id: number | null;
  created_by: number;
  created_at: Date | string;
  updated_at: Date | string;
}

interface VersionRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  course_id: number;
  version_no: number;
  title: string;
  change_note: string;
  status: 'PUBLISHED' | 'ARCHIVED';
  snapshot_json: unknown;
  published_by: number;
  published_at: Date | string;
}

interface ModuleRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  course_id: number;
  code: string;
  title: string;
  description: string | null;
  objectives_json: unknown;
  sort_order: number;
  is_required: number;
  unlock_rule_json: unknown;
  estimated_minutes: number;
}

interface ChapterRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  course_id: number;
  module_id: number;
  title: string;
  description: string | null;
  sort_order: number;
  is_required: number;
  estimated_minutes: number;
}

interface ActivityRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  course_id: number;
  module_id: number;
  chapter_id: number;
  activity_type: string;
  title: string;
  objective: string;
  config_json: unknown;
  completion_rule_json: unknown;
  scoring_rule_json: unknown;
  estimated_minutes: number;
  is_required: number;
  sort_order: number;
  version_no: number;
  status: 'ACTIVE' | 'DISABLED';
}

interface EnrollmentRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  course_id: number;
  course_version_id: number;
  user_id: number;
  status: EduEnrollmentStatus;
  progress_percent: number;
  total_points: number;
  last_activity_id: number | null;
  enrolled_at: Date | string;
  paused_at: Date | string | null;
  resumed_at: Date | string | null;
  completed_at: Date | string | null;
  updated_at: Date | string;
}

interface ProgressRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  enrollment_id: number;
  course_id: number;
  course_version_id: number;
  activity_id: number;
  activity_type: string;
  activity_title_snapshot: string;
  user_id: number;
  status: EduProgressStatus;
  progress_percent: number;
  position_seconds: number;
  spent_seconds: number;
  score: number | string | null;
  max_score: number | string | null;
  attempts_count: number;
  state_json: unknown;
  completed_at: Date | string | null;
  updated_at: Date | string;
}

interface RecordRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  enrollment_id: number;
  course_id: number;
  course_version_id: number;
  activity_id: number;
  activity_type: string;
  user_id: number;
  event_type: EduRecordEventType;
  payload_json: unknown;
  created_at: Date | string;
}

interface BookmarkRow extends RowDataPacket {
  id: number;
  tenant_id: number;
  user_id: number;
  course_id: number;
  activity_id: number;
  timestamp_seconds: number;
  label: string;
  note: string;
  created_at: Date | string;
}

export class MysqlEduCourseRepository implements EduCourseRepository {
  constructor(private readonly pool: Pool) {}

  private mapCourse(r: CourseRow): EduCourse {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseCode: r.course_code,
      title: r.title,
      subtitle: r.subtitle ?? '',
      cover: r.cover ?? '',
      description: r.description ?? '',
      category: r.category ?? '',
      level: r.level,
      estimatedHours: Number(r.estimated_hours ?? 0),
      durationDays: Number(r.duration_days ?? 7),
      targetAudience: r.target_audience ?? '',
      objectives: parseJson<string[]>(r.objectives_json, []),
      completionRule: parseJson<Record<string, unknown>>(r.completion_rule_json, {}),
      status: r.status,
      currentVersion: Number(r.current_version ?? 1),
      publishedVersionId: r.published_version_id ? Number(r.published_version_id) : null,
      createdBy: Number(r.created_by ?? 0),
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    };
  }

  private mapVersion(r: VersionRow): EduCourseVersion {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      versionNo: Number(r.version_no),
      title: r.title,
      changeNote: r.change_note ?? '',
      status: r.status,
      snapshot: parseJson<EduCourseVersion['snapshot']>(r.snapshot_json, {
        course: {
          id: Number(r.course_id),
          courseCode: '',
          title: r.title,
          subtitle: '',
          description: '',
          objectives: [],
          completionRule: {},
        },
        modules: [],
      }),
      publishedBy: Number(r.published_by ?? 0),
      publishedAt: toIso(r.published_at),
    };
  }

  private mapModule(r: ModuleRow): EduCourseModule {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      code: r.code ?? '',
      title: r.title,
      description: r.description ?? '',
      objectives: parseJson<string[]>(r.objectives_json, []),
      sortOrder: Number(r.sort_order ?? 0),
      isRequired: Number(r.is_required ?? 1) === 1,
      unlockRule: parseJson<Record<string, unknown> | null>(r.unlock_rule_json, null),
      estimatedMinutes: Number(r.estimated_minutes ?? 30),
    };
  }

  private mapChapter(r: ChapterRow): EduCourseChapter {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      moduleId: Number(r.module_id),
      title: r.title,
      description: r.description ?? '',
      sortOrder: Number(r.sort_order ?? 0),
      isRequired: Number(r.is_required ?? 1) === 1,
      estimatedMinutes: Number(r.estimated_minutes ?? 15),
    };
  }

  private mapActivity(r: ActivityRow): EduCourseActivity {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      moduleId: Number(r.module_id),
      chapterId: Number(r.chapter_id),
      activityType: r.activity_type,
      title: r.title,
      objective: r.objective ?? '',
      config: parseJson<Record<string, unknown>>(r.config_json, {}),
      completionRule: parseJson<ActivityCompletionRule>(r.completion_rule_json, {
        type: 'manual',
      }),
      scoringRule: parseJson<Record<string, unknown> | null>(r.scoring_rule_json, null),
      estimatedMinutes: Number(r.estimated_minutes ?? 5),
      isRequired: Number(r.is_required ?? 1) === 1,
      sortOrder: Number(r.sort_order ?? 0),
      versionNo: Number(r.version_no ?? 1),
      status: r.status,
    };
  }

  private mapEnrollment(r: EnrollmentRow): EduCourseEnrollment {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      courseId: Number(r.course_id),
      courseVersionId: Number(r.course_version_id ?? 0),
      userId: Number(r.user_id),
      status: r.status,
      progressPercent: Number(r.progress_percent ?? 0),
      totalPoints: Number(r.total_points ?? 0),
      lastActivityId: r.last_activity_id ? Number(r.last_activity_id) : null,
      enrolledAt: toIso(r.enrolled_at),
      pausedAt: toIsoOrNull(r.paused_at),
      resumedAt: toIsoOrNull(r.resumed_at),
      completedAt: toIsoOrNull(r.completed_at),
      updatedAt: toIso(r.updated_at),
    };
  }

  private mapProgress(r: ProgressRow): EduLearningProgress {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      enrollmentId: Number(r.enrollment_id),
      courseId: Number(r.course_id),
      courseVersionId: Number(r.course_version_id ?? 0),
      activityId: Number(r.activity_id),
      activityType: r.activity_type,
      activityTitleSnapshot: r.activity_title_snapshot ?? '',
      userId: Number(r.user_id),
      status: r.status,
      progressPercent: Number(r.progress_percent ?? 0),
      positionSeconds: Number(r.position_seconds ?? 0),
      spentSeconds: Number(r.spent_seconds ?? 0),
      score: r.score !== null && r.score !== undefined ? Number(r.score) : null,
      maxScore: r.max_score !== null && r.max_score !== undefined ? Number(r.max_score) : null,
      attemptsCount: Number(r.attempts_count ?? 0),
      state: parseJson<Record<string, unknown> | null>(r.state_json, null),
      completedAt: toIsoOrNull(r.completed_at),
      updatedAt: toIso(r.updated_at),
    };
  }

  private mapRecord(r: RecordRow): EduLearningRecord {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      enrollmentId: Number(r.enrollment_id),
      courseId: Number(r.course_id),
      courseVersionId: Number(r.course_version_id ?? 0),
      activityId: Number(r.activity_id),
      activityType: r.activity_type,
      userId: Number(r.user_id),
      eventType: r.event_type,
      payload: parseJson<Record<string, unknown> | null>(r.payload_json, null),
      createdAt: toIso(r.created_at),
    };
  }

  private mapBookmark(r: BookmarkRow): EduActivityBookmark {
    return {
      id: Number(r.id),
      tenantId: Number(r.tenant_id),
      userId: Number(r.user_id),
      courseId: Number(r.course_id),
      activityId: Number(r.activity_id),
      timestampSeconds: Number(r.timestamp_seconds ?? 0),
      label: r.label,
      note: r.note ?? '',
      createdAt: toIso(r.created_at),
    };
  }

  public async createCourse(input: CreateEduCourseInput): Promise<EduCourse> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_courses (
        tenant_id, course_code, title, subtitle, cover, description, category, level,
        estimated_hours, duration_days, target_audience, objectives_json, completion_rule_json,
        status, current_version, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', 1, ?)`,
      [
        input.tenantId,
        input.courseCode,
        input.title,
        input.subtitle ?? '',
        input.cover ?? '',
        input.description ?? '',
        input.category ?? '通用职场',
        input.level ?? 'standard',
        input.estimatedHours ?? 6.0,
        input.durationDays ?? 7,
        input.targetAudience ?? '',
        JSON.stringify(input.objectives ?? []),
        JSON.stringify(input.completionRule ?? { requireAllRequiredActivities: true }),
        input.createdBy,
      ],
    );
    const created = await this.findCourseById(input.tenantId, result.insertId);
    if (!created) throw new Error('Failed to load created course');
    return created;
  }

  public async findCourseById(tenantId: number, courseId: number): Promise<EduCourse | null> {
    const [rows] = await this.pool.query<CourseRow[]>(
      `SELECT * FROM edu_courses WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL LIMIT 1`,
      [courseId, tenantId],
    );
    return rows[0] ? this.mapCourse(rows[0]) : null;
  }

  public async findCourseByCode(tenantId: number, courseCode: string): Promise<EduCourse | null> {
    const [rows] = await this.pool.query<CourseRow[]>(
      `SELECT * FROM edu_courses WHERE course_code = ? AND tenant_id = ? AND deleted_at IS NULL LIMIT 1`,
      [courseCode, tenantId],
    );
    return rows[0] ? this.mapCourse(rows[0]) : null;
  }

  public async listCourses(tenantId: number, status?: EduCourseStatus): Promise<EduCourse[]> {
    const params: unknown[] = [tenantId];
    let sql = `SELECT * FROM edu_courses WHERE tenant_id = ? AND deleted_at IS NULL`;
    if (status) {
      sql += ` AND status = ?`;
      params.push(status);
    }
    sql += ` ORDER BY id DESC`;
    const [rows] = await this.pool.query<CourseRow[]>(sql, params);
    return rows.map((r) => this.mapCourse(r));
  }

  public async updateCourse(
    tenantId: number,
    courseId: number,
    input: UpdateEduCourseInput,
  ): Promise<EduCourse | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    if (input.title !== undefined) {
      sets.push('title = ?');
      params.push(input.title);
    }
    if (input.subtitle !== undefined) {
      sets.push('subtitle = ?');
      params.push(input.subtitle);
    }
    if (input.cover !== undefined) {
      sets.push('cover = ?');
      params.push(input.cover);
    }
    if (input.description !== undefined) {
      sets.push('description = ?');
      params.push(input.description);
    }
    if (input.category !== undefined) {
      sets.push('category = ?');
      params.push(input.category);
    }
    if (input.level !== undefined) {
      sets.push('level = ?');
      params.push(input.level);
    }
    if (input.estimatedHours !== undefined) {
      sets.push('estimated_hours = ?');
      params.push(input.estimatedHours);
    }
    if (input.durationDays !== undefined) {
      sets.push('duration_days = ?');
      params.push(input.durationDays);
    }
    if (input.targetAudience !== undefined) {
      sets.push('target_audience = ?');
      params.push(input.targetAudience);
    }
    if (input.objectives !== undefined) {
      sets.push('objectives_json = ?');
      params.push(JSON.stringify(input.objectives));
    }
    if (input.completionRule !== undefined) {
      sets.push('completion_rule_json = ?');
      params.push(JSON.stringify(input.completionRule));
    }

    if (sets.length > 0) {
      params.push(courseId, tenantId);
      await this.pool.query(
        `UPDATE edu_courses SET ${sets.join(', ')} WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
        params,
      );
    }
    return this.findCourseById(tenantId, courseId);
  }

  public async updateCoursePublishState(
    tenantId: number,
    courseId: number,
    status: EduCourseStatus,
    currentVersion: number,
    publishedVersionId: number | null,
  ): Promise<EduCourse | null> {
    await this.pool.query(
      `UPDATE edu_courses
       SET status = ?, current_version = ?, published_version_id = ?
       WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
      [status, currentVersion, publishedVersionId, courseId, tenantId],
    );
    return this.findCourseById(tenantId, courseId);
  }

  public async createCourseVersion(input: {
    tenantId: number;
    courseId: number;
    versionNo: number;
    title: string;
    changeNote: string;
    snapshot: EduCourseVersion['snapshot'];
    publishedBy: number;
  }): Promise<EduCourseVersion> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_course_versions (
        tenant_id, course_id, version_no, title, change_note, status, snapshot_json, published_by
      ) VALUES (?, ?, ?, ?, ?, 'PUBLISHED', ?, ?)`,
      [
        input.tenantId,
        input.courseId,
        input.versionNo,
        input.title,
        input.changeNote,
        JSON.stringify(input.snapshot),
        input.publishedBy,
      ],
    );
    const created = await this.findCourseVersionById(input.tenantId, result.insertId);
    if (!created) throw new Error('Failed to load created course version');
    return created;
  }

  public async findCourseVersionById(
    tenantId: number,
    versionId: number,
  ): Promise<EduCourseVersion | null> {
    const [rows] = await this.pool.query<VersionRow[]>(
      `SELECT * FROM edu_course_versions WHERE id = ? AND tenant_id = ? LIMIT 1`,
      [versionId, tenantId],
    );
    return rows[0] ? this.mapVersion(rows[0]) : null;
  }

  public async listCourseVersions(tenantId: number, courseId: number): Promise<EduCourseVersion[]> {
    const [rows] = await this.pool.query<VersionRow[]>(
      `SELECT * FROM edu_course_versions WHERE tenant_id = ? AND course_id = ? ORDER BY version_no DESC`,
      [tenantId, courseId],
    );
    return rows.map((r) => this.mapVersion(r));
  }

  public async createModule(input: CreateEduModuleInput): Promise<EduCourseModule> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_course_modules (
        tenant_id, course_id, code, title, description, objectives_json,
        sort_order, is_required, unlock_rule_json, estimated_minutes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.courseId,
        input.code ?? '',
        input.title,
        input.description ?? '',
        JSON.stringify(input.objectives ?? []),
        input.sortOrder ?? 0,
        input.isRequired === false ? 0 : 1,
        input.unlockRule ? JSON.stringify(input.unlockRule) : null,
        input.estimatedMinutes ?? 30,
      ],
    );
    const created = await this.findModuleById(input.tenantId, result.insertId);
    if (!created) throw new Error('Failed to load created module');
    return created;
  }

  public async findModuleById(tenantId: number, moduleId: number): Promise<EduCourseModule | null> {
    const [rows] = await this.pool.query<ModuleRow[]>(
      `SELECT * FROM edu_course_modules WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL LIMIT 1`,
      [moduleId, tenantId],
    );
    return rows[0] ? this.mapModule(rows[0]) : null;
  }

  public async listModules(tenantId: number, courseId: number): Promise<EduCourseModule[]> {
    const [rows] = await this.pool.query<ModuleRow[]>(
      `SELECT * FROM edu_course_modules
       WHERE tenant_id = ? AND course_id = ? AND deleted_at IS NULL
       ORDER BY sort_order ASC, id ASC`,
      [tenantId, courseId],
    );
    return rows.map((r) => this.mapModule(r));
  }

  public async updateModule(
    tenantId: number,
    moduleId: number,
    input: UpdateEduModuleInput,
  ): Promise<EduCourseModule | null> {
    const sets: string[] = [];
    const params: unknown[] = [];
    if (input.code !== undefined) {
      sets.push('code = ?');
      params.push(input.code);
    }
    if (input.title !== undefined) {
      sets.push('title = ?');
      params.push(input.title);
    }
    if (input.description !== undefined) {
      sets.push('description = ?');
      params.push(input.description);
    }
    if (input.objectives !== undefined) {
      sets.push('objectives_json = ?');
      params.push(JSON.stringify(input.objectives));
    }
    if (input.sortOrder !== undefined) {
      sets.push('sort_order = ?');
      params.push(input.sortOrder);
    }
    if (input.isRequired !== undefined) {
      sets.push('is_required = ?');
      params.push(input.isRequired ? 1 : 0);
    }
    if (input.unlockRule !== undefined) {
      sets.push('unlock_rule_json = ?');
      params.push(input.unlockRule ? JSON.stringify(input.unlockRule) : null);
    }
    if (input.estimatedMinutes !== undefined) {
      sets.push('estimated_minutes = ?');
      params.push(input.estimatedMinutes);
    }

    if (sets.length > 0) {
      params.push(moduleId, tenantId);
      await this.pool.query(
        `UPDATE edu_course_modules SET ${sets.join(', ')} WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
        params,
      );
    }
    return this.findModuleById(tenantId, moduleId);
  }

  public async deleteModule(tenantId: number, moduleId: number): Promise<boolean> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE edu_course_modules SET deleted_at = NOW() WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
      [moduleId, tenantId],
    );
    return res.affectedRows > 0;
  }

  public async reorderModules(
    tenantId: number,
    courseId: number,
    orderedIds: number[],
  ): Promise<void> {
    for (let idx = 0; idx < orderedIds.length; idx += 1) {
      await this.pool.query(
        `UPDATE edu_course_modules SET sort_order = ? WHERE id = ? AND course_id = ? AND tenant_id = ?`,
        [idx + 1, orderedIds[idx], courseId, tenantId],
      );
    }
  }

  public async createChapter(input: CreateEduChapterInput): Promise<EduCourseChapter> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_course_chapters (
        tenant_id, course_id, module_id, title, description, sort_order, is_required, estimated_minutes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.courseId,
        input.moduleId,
        input.title,
        input.description ?? '',
        input.sortOrder ?? 0,
        input.isRequired === false ? 0 : 1,
        input.estimatedMinutes ?? 15,
      ],
    );
    const created = await this.findChapterById(input.tenantId, result.insertId);
    if (!created) throw new Error('Failed to load created chapter');
    return created;
  }

  public async findChapterById(
    tenantId: number,
    chapterId: number,
  ): Promise<EduCourseChapter | null> {
    const [rows] = await this.pool.query<ChapterRow[]>(
      `SELECT * FROM edu_course_chapters WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL LIMIT 1`,
      [chapterId, tenantId],
    );
    return rows[0] ? this.mapChapter(rows[0]) : null;
  }

  public async listChaptersByCourse(
    tenantId: number,
    courseId: number,
  ): Promise<EduCourseChapter[]> {
    const [rows] = await this.pool.query<ChapterRow[]>(
      `SELECT * FROM edu_course_chapters
       WHERE tenant_id = ? AND course_id = ? AND deleted_at IS NULL
       ORDER BY sort_order ASC, id ASC`,
      [tenantId, courseId],
    );
    return rows.map((r) => this.mapChapter(r));
  }

  public async updateChapter(
    tenantId: number,
    chapterId: number,
    input: UpdateEduChapterInput,
  ): Promise<EduCourseChapter | null> {
    const sets: string[] = [];
    const params: unknown[] = [];
    if (input.title !== undefined) {
      sets.push('title = ?');
      params.push(input.title);
    }
    if (input.description !== undefined) {
      sets.push('description = ?');
      params.push(input.description);
    }
    if (input.sortOrder !== undefined) {
      sets.push('sort_order = ?');
      params.push(input.sortOrder);
    }
    if (input.isRequired !== undefined) {
      sets.push('is_required = ?');
      params.push(input.isRequired ? 1 : 0);
    }
    if (input.estimatedMinutes !== undefined) {
      sets.push('estimated_minutes = ?');
      params.push(input.estimatedMinutes);
    }
    if (sets.length > 0) {
      params.push(chapterId, tenantId);
      await this.pool.query(
        `UPDATE edu_course_chapters SET ${sets.join(', ')} WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
        params,
      );
    }
    return this.findChapterById(tenantId, chapterId);
  }

  public async deleteChapter(tenantId: number, chapterId: number): Promise<boolean> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE edu_course_chapters SET deleted_at = NOW() WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
      [chapterId, tenantId],
    );
    return res.affectedRows > 0;
  }

  public async reorderChapters(
    tenantId: number,
    moduleId: number,
    orderedIds: number[],
  ): Promise<void> {
    for (let idx = 0; idx < orderedIds.length; idx += 1) {
      await this.pool.query(
        `UPDATE edu_course_chapters SET sort_order = ? WHERE id = ? AND module_id = ? AND tenant_id = ?`,
        [idx + 1, orderedIds[idx], moduleId, tenantId],
      );
    }
  }

  public async createActivity(input: CreateEduActivityInput): Promise<EduCourseActivity> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_course_activities (
        tenant_id, course_id, module_id, chapter_id, activity_type, title, objective,
        config_json, completion_rule_json, scoring_rule_json,
        estimated_minutes, is_required, sort_order, version_no, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'ACTIVE')`,
      [
        input.tenantId,
        input.courseId,
        input.moduleId,
        input.chapterId,
        input.activityType,
        input.title,
        input.objective ?? '',
        JSON.stringify(input.config ?? {}),
        JSON.stringify(input.completionRule),
        input.scoringRule ? JSON.stringify(input.scoringRule) : null,
        input.estimatedMinutes ?? 5,
        input.isRequired === false ? 0 : 1,
        input.sortOrder ?? 0,
      ],
    );
    const created = await this.findActivityById(input.tenantId, result.insertId);
    if (!created) throw new Error('Failed to load created activity');
    return created;
  }

  public async findActivityById(
    tenantId: number,
    activityId: number,
  ): Promise<EduCourseActivity | null> {
    const [rows] = await this.pool.query<ActivityRow[]>(
      `SELECT * FROM edu_course_activities WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL LIMIT 1`,
      [activityId, tenantId],
    );
    return rows[0] ? this.mapActivity(rows[0]) : null;
  }

  public async listActivitiesByCourse(
    tenantId: number,
    courseId: number,
  ): Promise<EduCourseActivity[]> {
    const [rows] = await this.pool.query<ActivityRow[]>(
      `SELECT * FROM edu_course_activities
       WHERE tenant_id = ? AND course_id = ? AND deleted_at IS NULL
       ORDER BY sort_order ASC, id ASC`,
      [tenantId, courseId],
    );
    return rows.map((r) => this.mapActivity(r));
  }

  public async updateActivity(
    tenantId: number,
    activityId: number,
    input: UpdateEduActivityInput,
  ): Promise<EduCourseActivity | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    if (input.chapterId !== undefined) {
      sets.push('chapter_id = ?');
      params.push(input.chapterId);
    }
    if (input.moduleId !== undefined) {
      sets.push('module_id = ?');
      params.push(input.moduleId);
    }
    if (input.title !== undefined) {
      sets.push('title = ?');
      params.push(input.title);
    }
    if (input.objective !== undefined) {
      sets.push('objective = ?');
      params.push(input.objective);
    }
    if (input.config !== undefined) {
      sets.push('config_json = ?');
      params.push(JSON.stringify(input.config));
      sets.push('version_no = version_no + 1');
    }
    if (input.completionRule !== undefined) {
      sets.push('completion_rule_json = ?');
      params.push(JSON.stringify(input.completionRule));
    }
    if (input.scoringRule !== undefined) {
      sets.push('scoring_rule_json = ?');
      params.push(input.scoringRule ? JSON.stringify(input.scoringRule) : null);
    }
    if (input.estimatedMinutes !== undefined) {
      sets.push('estimated_minutes = ?');
      params.push(input.estimatedMinutes);
    }
    if (input.isRequired !== undefined) {
      sets.push('is_required = ?');
      params.push(input.isRequired ? 1 : 0);
    }
    if (input.sortOrder !== undefined) {
      sets.push('sort_order = ?');
      params.push(input.sortOrder);
    }
    if (input.status !== undefined) {
      sets.push('status = ?');
      params.push(input.status);
    }

    if (sets.length > 0) {
      params.push(activityId, tenantId);
      await this.pool.query(
        `UPDATE edu_course_activities SET ${sets.join(', ')} WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
        params,
      );
    }
    return this.findActivityById(tenantId, activityId);
  }

  public async deleteActivity(tenantId: number, activityId: number): Promise<boolean> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `UPDATE edu_course_activities SET deleted_at = NOW() WHERE id = ? AND tenant_id = ? AND deleted_at IS NULL`,
      [activityId, tenantId],
    );
    return res.affectedRows > 0;
  }

  public async reorderActivities(
    tenantId: number,
    chapterId: number,
    orderedIds: number[],
    targetModuleId?: number,
  ): Promise<void> {
    for (let idx = 0; idx < orderedIds.length; idx += 1) {
      if (targetModuleId) {
        await this.pool.query(
          `UPDATE edu_course_activities
           SET sort_order = ?, chapter_id = ?, module_id = ?
           WHERE id = ? AND tenant_id = ?`,
          [idx + 1, chapterId, targetModuleId, orderedIds[idx], tenantId],
        );
      } else {
        await this.pool.query(
          `UPDATE edu_course_activities
           SET sort_order = ?, chapter_id = ?
           WHERE id = ? AND tenant_id = ?`,
          [idx + 1, chapterId, orderedIds[idx], tenantId],
        );
      }
    }
  }

  public async upsertEnrollment(input: {
    tenantId: number;
    courseId: number;
    courseVersionId: number;
    userId: number;
  }): Promise<EduCourseEnrollment> {
    await this.pool.query(
      `INSERT INTO edu_course_enrollments (
        tenant_id, course_id, course_version_id, user_id, status
      ) VALUES (?, ?, ?, ?, 'ENROLLED')
      ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP`,
      [input.tenantId, input.courseId, input.courseVersionId, input.userId],
    );
    const existing = await this.findEnrollment(input.tenantId, input.userId, input.courseId);
    if (!existing) throw new Error('Failed to load enrollment');
    return existing;
  }

  public async findEnrollment(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduCourseEnrollment | null> {
    const [rows] = await this.pool.query<EnrollmentRow[]>(
      `SELECT * FROM edu_course_enrollments
       WHERE tenant_id = ? AND user_id = ? AND course_id = ? LIMIT 1`,
      [tenantId, userId, courseId],
    );
    return rows[0] ? this.mapEnrollment(rows[0]) : null;
  }

  public async listEnrollmentsByUser(
    tenantId: number,
    userId: number,
  ): Promise<EduCourseEnrollment[]> {
    const [rows] = await this.pool.query<EnrollmentRow[]>(
      `SELECT * FROM edu_course_enrollments
       WHERE tenant_id = ? AND user_id = ? ORDER BY updated_at DESC`,
      [tenantId, userId],
    );
    return rows.map((r) => this.mapEnrollment(r));
  }

  public async updateEnrollmentState(
    tenantId: number,
    enrollmentId: number,
    patch: {
      status?: EduCourseEnrollment['status'];
      progressPercent?: number;
      totalPoints?: number;
      lastActivityId?: number | null;
      pausedAt?: Date | null;
      resumedAt?: Date | null;
      completedAt?: Date | null;
    },
  ): Promise<EduCourseEnrollment | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    if (patch.status !== undefined) {
      sets.push('status = ?');
      params.push(patch.status);
    }
    if (patch.progressPercent !== undefined) {
      sets.push('progress_percent = ?');
      params.push(patch.progressPercent);
    }
    if (patch.totalPoints !== undefined) {
      sets.push('total_points = ?');
      params.push(patch.totalPoints);
    }
    if (patch.lastActivityId !== undefined) {
      sets.push('last_activity_id = ?');
      params.push(patch.lastActivityId);
    }
    if (patch.pausedAt !== undefined) {
      sets.push('paused_at = ?');
      params.push(patch.pausedAt);
    }
    if (patch.resumedAt !== undefined) {
      sets.push('resumed_at = ?');
      params.push(patch.resumedAt);
    }
    if (patch.completedAt !== undefined) {
      sets.push('completed_at = ?');
      params.push(patch.completedAt);
    }

    if (sets.length > 0) {
      params.push(enrollmentId, tenantId);
      await this.pool.query(
        `UPDATE edu_course_enrollments SET ${sets.join(', ')} WHERE id = ? AND tenant_id = ?`,
        params,
      );
    }
    const [rows] = await this.pool.query<EnrollmentRow[]>(
      `SELECT * FROM edu_course_enrollments WHERE id = ? AND tenant_id = ? LIMIT 1`,
      [enrollmentId, tenantId],
    );
    return rows[0] ? this.mapEnrollment(rows[0]) : null;
  }

  public async upsertLearningProgress(input: {
    tenantId: number;
    enrollmentId: number;
    courseId: number;
    courseVersionId: number;
    activityId: number;
    activityType: string;
    activityTitleSnapshot: string;
    userId: number;
    status: EduProgressStatus;
    progressPercent: number;
    positionSeconds: number;
    spentSecondsDelta: number;
    score?: number | null;
    maxScore?: number | null;
    incrementAttempt?: boolean;
    state?: Record<string, unknown> | null;
    completedAt?: Date | null;
  }): Promise<EduLearningProgress> {
    await this.pool.query(
      `INSERT INTO edu_learning_progress (
        tenant_id, enrollment_id, course_id, course_version_id, activity_id,
        activity_type, activity_title_snapshot, user_id, status, progress_percent,
        position_seconds, spent_seconds, score, max_score, attempts_count, state_json, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        status = IF(status = 'COMPLETED', 'COMPLETED', VALUES(status)),
        progress_percent = GREATEST(progress_percent, VALUES(progress_percent)),
        position_seconds = VALUES(position_seconds),
        spent_seconds = spent_seconds + VALUES(spent_seconds),
        score = IF(VALUES(score) IS NOT NULL, GREATEST(COALESCE(score, 0), VALUES(score)), score),
        max_score = COALESCE(VALUES(max_score), max_score),
        attempts_count = attempts_count + ?,
        state_json = COALESCE(VALUES(state_json), state_json),
        completed_at = COALESCE(completed_at, VALUES(completed_at))`,
      [
        input.tenantId,
        input.enrollmentId,
        input.courseId,
        input.courseVersionId,
        input.activityId,
        input.activityType,
        input.activityTitleSnapshot,
        input.userId,
        input.status,
        input.progressPercent,
        input.positionSeconds,
        Math.max(0, input.spentSecondsDelta),
        input.score ?? null,
        input.maxScore ?? null,
        input.incrementAttempt ? 1 : 0,
        input.state ? JSON.stringify(input.state) : null,
        input.completedAt ?? null,
        input.incrementAttempt ? 1 : 0,
      ],
    );

    const [rows] = await this.pool.query<ProgressRow[]>(
      `SELECT * FROM edu_learning_progress
       WHERE enrollment_id = ? AND activity_id = ? LIMIT 1`,
      [input.enrollmentId, input.activityId],
    );
    if (!rows[0]) throw new Error('Failed to load learning progress');
    return this.mapProgress(rows[0]);
  }

  public async listLearningProgress(
    tenantId: number,
    userId: number,
    courseId: number,
  ): Promise<EduLearningProgress[]> {
    const [rows] = await this.pool.query<ProgressRow[]>(
      `SELECT * FROM edu_learning_progress
       WHERE tenant_id = ? AND user_id = ? AND course_id = ?
       ORDER BY id ASC`,
      [tenantId, userId, courseId],
    );
    return rows.map((r) => this.mapProgress(r));
  }

  public async appendLearningRecord(input: {
    tenantId: number;
    enrollmentId: number;
    courseId: number;
    courseVersionId: number;
    activityId: number;
    activityType: string;
    userId: number;
    eventType: EduRecordEventType;
    payload?: Record<string, unknown> | null;
  }): Promise<EduLearningRecord> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_learning_records (
        tenant_id, enrollment_id, course_id, course_version_id, activity_id,
        activity_type, user_id, event_type, payload_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.enrollmentId,
        input.courseId,
        input.courseVersionId,
        input.activityId,
        input.activityType,
        input.userId,
        input.eventType,
        input.payload ? JSON.stringify(input.payload) : null,
      ],
    );
    const [rows] = await this.pool.query<RecordRow[]>(
      `SELECT * FROM edu_learning_records WHERE id = ? LIMIT 1`,
      [result.insertId],
    );
    if (!rows[0]) throw new Error('Failed to load learning record');
    return this.mapRecord(rows[0]);
  }

  public async listLearningRecords(
    tenantId: number,
    userId: number,
    courseId?: number,
    limit = 50,
  ): Promise<EduLearningRecord[]> {
    const params: unknown[] = [tenantId, userId];
    let sql = `SELECT * FROM edu_learning_records WHERE tenant_id = ? AND user_id = ?`;
    if (courseId) {
      sql += ` AND course_id = ?`;
      params.push(courseId);
    }
    sql += ` ORDER BY id DESC LIMIT ?`;
    params.push(Math.min(200, Math.max(1, limit)));
    const [rows] = await this.pool.query<RecordRow[]>(sql, params);
    return rows.map((r) => this.mapRecord(r));
  }

  public async createBookmark(input: {
    tenantId: number;
    userId: number;
    courseId: number;
    activityId: number;
    timestampSeconds: number;
    label: string;
    note?: string;
  }): Promise<EduActivityBookmark> {
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO edu_activity_bookmarks (
        tenant_id, user_id, course_id, activity_id, timestamp_seconds, label, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.tenantId,
        input.userId,
        input.courseId,
        input.activityId,
        input.timestampSeconds,
        input.label,
        input.note ?? '',
      ],
    );
    const [rows] = await this.pool.query<BookmarkRow[]>(
      `SELECT * FROM edu_activity_bookmarks WHERE id = ? LIMIT 1`,
      [result.insertId],
    );
    if (!rows[0]) throw new Error('Failed to load bookmark');
    return this.mapBookmark(rows[0]);
  }

  public async listBookmarks(
    tenantId: number,
    userId: number,
    activityId: number,
  ): Promise<EduActivityBookmark[]> {
    const [rows] = await this.pool.query<BookmarkRow[]>(
      `SELECT * FROM edu_activity_bookmarks
       WHERE tenant_id = ? AND user_id = ? AND activity_id = ?
       ORDER BY timestamp_seconds ASC, id ASC`,
      [tenantId, userId, activityId],
    );
    return rows.map((r) => this.mapBookmark(r));
  }

  public async deleteBookmark(
    tenantId: number,
    userId: number,
    bookmarkId: number,
  ): Promise<boolean> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `DELETE FROM edu_activity_bookmarks WHERE id = ? AND tenant_id = ? AND user_id = ?`,
      [bookmarkId, tenantId, userId],
    );
    return res.affectedRows > 0;
  }
}
