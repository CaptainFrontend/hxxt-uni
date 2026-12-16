<template>
  <div class="shell">
    <!-- Top Header -->
    <header class="topbar">
      <div class="brand">
        <span class="brand-dot" />
        <strong>汇贤学堂 V2.0</strong>
        <span class="brand-sub">课程运营管理后台</span>
      </div>
      <div class="topbar-actions">
        <input
          v-model="apiBase"
          class="api-input"
          placeholder="API Base URL"
          @change="saveApiBase"
        />
        <template v-if="authed">
          <span class="status-pill ok">已认证</span>
          <button class="btn ghost" @click="logout">退出登录</button>
        </template>
      </div>
    </header>

    <!-- Login Gate -->
    <main v-if="!authed" class="login-stage">
      <div class="login-card">
        <h2>运营后台登录</h2>
        <p class="muted">使用汇贤学堂 V2.0 IAM 账号登录课程编辑器</p>
        <div class="field">
          <label>账号 / 手机号</label>
          <input v-model="loginForm.username" placeholder="输入账号" />
        </div>
        <div class="field">
          <label>密码</label>
          <input
            v-model="loginForm.password"
            type="password"
            placeholder="输入密码"
            @keyup.enter="handleLogin"
          />
        </div>
        <button class="btn primary full" :disabled="loading" @click="handleLogin">
          {{ loading ? '登录中...' : '登录课程管理台' }}
        </button>
        <p v-if="toast" class="err-msg">{{ toast }}</p>
      </div>
    </main>

    <!-- 3-Pane Course Studio -->
    <main v-else class="studio">
      <!-- Left Sidebar: Courses + Outline -->
      <aside class="pane left">
        <div class="pane-head">
          <h3>课程列表 ({{ courses.length }})</h3>
          <button class="btn primary sm" @click="showCreateCourse = !showCreateCourse">+ 新建</button>
        </div>

        <div v-if="showCreateCourse" class="inline-form">
          <input v-model="newCourse.course_code" placeholder="课程编号如 COURSE-REPORT-001" />
          <input v-model="newCourse.title" placeholder="课程名称" />
          <div class="btn-row">
            <button class="btn primary sm" @click="createCourse">保存</button>
            <button class="btn ghost sm" @click="showCreateCourse = false">取消</button>
          </div>
        </div>

        <div class="course-list">
          <div
            v-for="c in courses"
            :key="c.id"
            class="course-item"
            :class="{ active: activeCourseId === c.id }"
            @click="selectCourse(c.id)"
          >
            <div class="course-title">{{ c.title }}</div>
            <div class="course-meta">
              <span>{{ c.courseCode }}</span>
              <span class="status-tag" :class="c.status.toLowerCase()">
                {{ c.status }} · v{{ c.currentVersion }}
              </span>
            </div>
          </div>
        </div>

        <template v-if="courseDetail">
          <div class="pane-head mt">
            <h3>课程大纲（拖拽排序）</h3>
            <button class="btn sm" @click="addModulePrompt">+ 模块</button>
          </div>

          <div class="outline">
            <div v-for="mod in courseDetail.modules" :key="mod.id" class="mod-node">
              <div class="mod-row">
                <strong>{{ mod.title }}</strong>
                <div class="mini-actions">
                  <button class="icon-btn" title="新增章节" @click="addChapterPrompt(mod.id)">
                    +章
                  </button>
                  <button class="icon-btn danger" title="删除模块" @click="removeModule(mod.id)">
                    删
                  </button>
                </div>
              </div>

              <div v-for="ch in mod.chapters" :key="ch.id" class="ch-node">
                <div class="ch-row">
                  <span>{{ ch.title }}</span>
                  <div class="mini-actions">
                    <button class="icon-btn" @click="openNewActivity(ch.id)">+活动</button>
                    <button class="icon-btn danger" @click="removeChapter(ch.id)">删</button>
                  </div>
                </div>

                <div
                  v-for="act in ch.activities"
                  :key="act.id"
                  class="act-row"
                  :class="{ selected: selectedActivity?.id === act.id }"
                  draggable="true"
                  @dragstart="onDragStart(ch.id, act.id)"
                  @dragover.prevent
                  @drop="onDropActivity(ch.id, act.id)"
                  @click="selectActivity(act)"
                >
                  <span class="drag-handle">⋮⋮</span>
                  <span class="type-pill">{{ act.activityType }}</span>
                  <span class="act-name">{{ act.title }}</span>
                </div>
              </div>
            </div>
          </div>
        </template>
      </aside>

      <!-- Center Pane: Course / Activity Editor -->
      <section class="pane center">
        <div v-if="toast" class="banner">{{ toast }}</div>

        <template v-if="!courseDetail">
          <div class="empty-state">请从左侧选择或新建一门课程开始编排</div>
        </template>

        <template v-else-if="selectedActivity">
          <div class="pane-head">
            <div>
              <h3>编辑教学活动 · {{ selectedActivity.activityType }}</h3>
              <p class="muted">
                活动 ID #{{ selectedActivity.id }} · 版本 v{{ selectedActivity.versionNo }}
              </p>
            </div>
            <div class="btn-row">
              <button class="btn danger sm" @click="removeActivity(selectedActivity.id)">删除活动</button>
              <button class="btn ghost sm" @click="selectedActivity = null">返回课程设置</button>
              <button class="btn primary sm" @click="saveActivity">保存活动配置</button>
            </div>
          </div>

          <div class="editor-body">
            <div class="field-row">
              <div class="field">
                <label>活动标题</label>
                <input v-model="activityDraft.title" />
              </div>
              <div class="field">
                <label>预计时长 (分钟)</label>
                <input v-model.number="activityDraft.estimatedMinutes" type="number" min="1" />
              </div>
            </div>
            <div class="field">
              <label>教学目标</label>
              <input v-model="activityDraft.objective" placeholder="该活动期望学员掌握的能力点" />
            </div>
            <label class="check-line">
              <input v-model="activityDraft.isRequired" type="checkbox" /> 设为必修活动
            </label>

            <ActivityConfigForm
              v-model="activityDraft.config"
              :activity-type="selectedActivity.activityType"
            />
          </div>
        </template>

        <template v-else-if="creatingChapterId">
          <div class="pane-head">
            <h3>新增教学活动（章节 #{{ creatingChapterId }}）</h3>
            <div class="btn-row">
              <button class="btn ghost sm" @click="creatingChapterId = null">取消</button>
              <button class="btn primary sm" @click="submitNewActivity">确认添加</button>
            </div>
          </div>
          <div class="editor-body">
            <div class="field-row">
              <div class="field">
                <label>活动类型</label>
                <select v-model="newActivityDraft.activity_type" @change="resetNewActivityConfig">
                  <option v-for="t in activityTypes" :key="t.type" :value="t.type">
                    {{ t.label }} ({{ t.type }})
                  </option>
                </select>
              </div>
              <div class="field">
                <label>活动标题</label>
                <input v-model="newActivityDraft.title" placeholder="输入活动名称" />
              </div>
            </div>
            <ActivityConfigForm
              v-model="newActivityDraft.config"
              :activity-type="newActivityDraft.activity_type"
            />
          </div>
        </template>

        <template v-else>
          <div class="pane-head">
            <div>
              <h3>{{ courseDetail.course.title }}</h3>
              <p class="muted">
                {{ courseDetail.course.courseCode }} · {{ courseDetail.course.status }} · v{{
                  courseDetail.course.currentVersion
                }}
              </p>
            </div>
            <div class="btn-row">
              <button class="btn sm" @click="previewVisible = true">课程预览</button>
              <button class="btn sm" @click="cloneCurrentCourse">复制课程</button>
              <button class="btn primary sm" @click="publishCurrentCourse">发布新版本</button>
              <button class="btn danger sm" @click="archiveCurrentCourse">下架</button>
            </div>
          </div>

          <div class="editor-body">
            <div class="field-row">
              <div class="field">
                <label>课程名称</label>
                <input v-model="courseForm.title" />
              </div>
              <div class="field">
                <label>分类</label>
                <input v-model="courseForm.category" />
              </div>
            </div>
            <div class="field">
              <label>副标题</label>
              <input v-model="courseForm.subtitle" />
            </div>
            <div class="field">
              <label>课程简介</label>
              <textarea v-model="courseForm.description" rows="4" />
            </div>
            <div class="field-row">
              <div class="field">
                <label>预计学时 (小时)</label>
                <input v-model.number="courseForm.estimatedHours" type="number" step="0.5" />
              </div>
              <div class="field">
                <label>训练周期 (天)</label>
                <input v-model.number="courseForm.durationDays" type="number" />
              </div>
            </div>
            <button class="btn primary" @click="saveCourseMeta">保存课程基本信息</button>
          </div>
        </template>
      </section>

      <!-- Right Pane: Version History & Stats -->
      <aside class="pane right">
        <div class="pane-head">
          <h3>发布版本历史</h3>
        </div>
        <div v-if="!courseDetail" class="empty-state sm">选择课程查看版本</div>
        <div v-else class="version-list">
          <div v-if="courseDetail.versions.length === 0" class="muted">尚未发布过版本</div>
          <div v-for="v in courseDetail.versions" :key="v.id" class="ver-card">
            <div class="ver-head">
              <strong>v{{ v.versionNo }}</strong>
              <span class="status-tag published">{{ v.status }}</span>
            </div>
            <div class="ver-note">{{ v.changeNote || '常规发布' }}</div>
            <div class="muted">
              模块数：{{ v.snapshot?.modules?.length ?? 0 }} · {{ v.publishedAt.slice(0, 16) }}
            </div>
          </div>
        </div>
      </aside>
    </main>

    <CoursePreviewModal
      :visible="previewVisible"
      :detail="courseDetail"
      @close="previewVisible = false"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { eduAdminApi, getApiBase, getToken, setApiBase, setToken } from './api/client';
import ActivityConfigForm from './components/ActivityConfigForm.vue';
import CoursePreviewModal from './components/CoursePreviewModal.vue';
import type { ActivityTypeDescriptor, EduActivity, EduCourse, EduCourseDetail } from './types/edu';

const apiBase = ref(getApiBase());
const authed = ref(Boolean(getToken()));
const loading = ref(false);
const toast = ref('');

const loginForm = reactive({ username: '', password: '' });
const activityTypes = ref<ActivityTypeDescriptor[]>([]);
const courses = ref<EduCourse[]>([]);
const activeCourseId = ref<number | null>(null);
const courseDetail = ref<EduCourseDetail | null>(null);

const showCreateCourse = ref(false);
const newCourse = reactive({ course_code: '', title: '' });
const courseForm = reactive({
  title: '',
  subtitle: '',
  category: '',
  description: '',
  estimatedHours: 6,
  durationDays: 7,
});

const selectedActivity = ref<EduActivity | null>(null);
const activityDraft = reactive<{
  title: string;
  objective: string;
  estimatedMinutes: number;
  isRequired: boolean;
  config: Record<string, unknown>;
}>({
  title: '',
  objective: '',
  estimatedMinutes: 5,
  isRequired: true,
  config: {},
});

const creatingChapterId = ref<number | null>(null);
const newActivityDraft = reactive<{
  activity_type: string;
  title: string;
  config: Record<string, unknown>;
}>({
  activity_type: 'video',
  title: '',
  config: { videoUrl: 'https://cdn.example.com/demo.mp4', durationSeconds: 180, minWatchPercent: 80 },
});

const previewVisible = ref(false);
let dragState: { chapterId: number; activityId: number } | null = null;

function notify(msg: string) {
  toast.value = msg;
  setTimeout(() => {
    if (toast.value === msg) toast.value = '';
  }, 3500);
}

function saveApiBase() {
  setApiBase(apiBase.value);
  notify('API 地址已更新');
}

function logout() {
  setToken('');
  authed.value = false;
  courses.value = [];
  courseDetail.value = null;
}

async function handleLogin() {
  loading.value = true;
  toast.value = '';
  try {
    await eduAdminApi.login(loginForm.username.trim(), loginForm.password);
    authed.value = true;
    await bootstrapData();
  } catch (err) {
    toast.value = err instanceof Error ? err.message : '登录失败';
  } finally {
    loading.value = false;
  }
}

async function bootstrapData() {
  try {
    const [typesRes, coursesRes] = await Promise.all([
      eduAdminApi.listActivityTypes(),
      eduAdminApi.listCourses(),
    ]);
    activityTypes.value = typesRes.list;
    courses.value = coursesRes.list;
    if (courses.value.length > 0 && !activeCourseId.value) {
      await selectCourse(courses.value[0]!.id);
    }
  } catch (err) {
    notify(err instanceof Error ? err.message : '加载失败');
  }
}

async function selectCourse(courseId: number) {
  activeCourseId.value = courseId;
  selectedActivity.value = null;
  creatingChapterId.value = null;
  try {
    const detail = await eduAdminApi.getCourseDetail(courseId);
    courseDetail.value = detail;
    courseForm.title = detail.course.title;
    courseForm.subtitle = detail.course.subtitle;
    courseForm.category = detail.course.category;
    courseForm.description = detail.course.description;
    courseForm.estimatedHours = detail.course.estimatedHours;
    courseForm.durationDays = detail.course.durationDays;
  } catch (err) {
    notify(err instanceof Error ? err.message : '读取课程详情失败');
  }
}

async function createCourse() {
  if (!newCourse.course_code.trim() || !newCourse.title.trim()) return;
  try {
    const created = await eduAdminApi.createCourse({
      course_code: newCourse.course_code.trim(),
      title: newCourse.title.trim(),
    });
    showCreateCourse.value = false;
    newCourse.course_code = '';
    newCourse.title = '';
    await bootstrapData();
    await selectCourse(created.id);
    notify('课程已创建');
  } catch (err) {
    notify(err instanceof Error ? err.message : '创建失败');
  }
}

async function saveCourseMeta() {
  if (!activeCourseId.value) return;
  try {
    await eduAdminApi.updateCourse(activeCourseId.value, {
      title: courseForm.title,
      subtitle: courseForm.subtitle,
      category: courseForm.category,
      description: courseForm.description,
      estimated_hours: courseForm.estimatedHours,
      duration_days: courseForm.durationDays,
    });
    await bootstrapData();
    await selectCourse(activeCourseId.value);
    notify('课程信息已保存');
  } catch (err) {
    notify(err instanceof Error ? err.message : '保存失败');
  }
}

async function publishCurrentCourse() {
  if (!activeCourseId.value) return;
  const note = window.prompt('请输入本次版本发布说明：', '内容更新发布') ?? '常规发布';
  try {
    await eduAdminApi.publishCourse(activeCourseId.value, note);
    await bootstrapData();
    await selectCourse(activeCourseId.value);
    notify('课程已发布新版本快照');
  } catch (err) {
    notify(err instanceof Error ? err.message : '发布失败');
  }
}

async function archiveCurrentCourse() {
  if (!activeCourseId.value) return;
  try {
    await eduAdminApi.archiveCourse(activeCourseId.value);
    await bootstrapData();
    await selectCourse(activeCourseId.value);
    notify('课程已下架（历史学员记录已保留）');
  } catch (err) {
    notify(err instanceof Error ? err.message : '下架失败');
  }
}

async function cloneCurrentCourse() {
  if (!activeCourseId.value || !courseDetail.value) return;
  const code = window.prompt('新课程编号：', `${courseDetail.value.course.courseCode}-COPY`);
  const title = window.prompt('新课程名称：', `${courseDetail.value.course.title}（副本）`);
  if (!code || !title) return;
  try {
    const cloned = await eduAdminApi.cloneCourse(activeCourseId.value, code.trim(), title.trim());
    await bootstrapData();
    await selectCourse(cloned.course.id);
    notify('课程已复制');
  } catch (err) {
    notify(err instanceof Error ? err.message : '复制失败');
  }
}

async function addModulePrompt() {
  if (!activeCourseId.value) return;
  const title = window.prompt('输入模块标题（如：模块1：述职认知）：');
  if (!title?.trim()) return;
  try {
    await eduAdminApi.addModule(activeCourseId.value, {
      title: title.trim(),
      sort_order: (courseDetail.value?.modules.length ?? 0) + 1,
    });
    await selectCourse(activeCourseId.value);
  } catch (err) {
    notify(err instanceof Error ? err.message : '新增模块失败');
  }
}

async function removeModule(moduleId: number) {
  if (!activeCourseId.value || !window.confirm('确认删除该模块？')) return;
  await eduAdminApi.deleteModule(moduleId);
  await selectCourse(activeCourseId.value);
}

async function addChapterPrompt(moduleId: number) {
  if (!activeCourseId.value) return;
  const title = window.prompt('输入章节标题：');
  if (!title?.trim()) return;
  await eduAdminApi.addChapter(moduleId, { title: title.trim() });
  await selectCourse(activeCourseId.value);
}

async function removeChapter(chapterId: number) {
  if (!activeCourseId.value || !window.confirm('确认删除该章节？')) return;
  await eduAdminApi.deleteChapter(chapterId);
  await selectCourse(activeCourseId.value);
}

function defaultConfigFor(type: string): Record<string, unknown> {
  switch (type) {
    case 'video':
      return { videoUrl: 'https://cdn.example.com/lesson.mp4', durationSeconds: 180, minWatchPercent: 80 };
    case 'article':
      return { format: 'markdown', content: '# 课程要点\n请在此输入图文内容', estimatedReadSeconds: 120 };
    case 'interactive':
      return { exerciseType: 'single_choice', prompt: '请选择最佳述职表达方式', passScore: 60 };
    case 'game':
      return { gameCode: 'structure_puzzle', levelNo: 1, timeLimitSeconds: 120, pointsReward: 50 };
    case 'material':
      return { fileType: 'pdf', fileName: '述职模板.pdf', fileUrl: 'https://cdn.example.com/tpl.pdf', allowDownload: true };
    case 'assignment':
      return { assignmentType: 'text', prompt: '请梳理你的 3 项核心工作成果', portfolioSection: 'work_achievements' };
    case 'assessment':
      return { stage: 'chapter_quiz', passScore: 60, timeLimitSeconds: 900, useSevenDimensions: true };
    case 'ai_practice':
      return { sceneCode: 'SC-REPORT-001', mode: 'text', roleCode: 'direct_manager', difficulty: 'intermediate', minTurns: 3, injectPortfolio: true };
    case 'video_practice':
      return { sceneCode: 'SC-REPORT-001', roleCode: 'dept_head', avatarId: 'avatar_leader_male_01', voiceId: 'longxiaochun', difficulty: 'intermediate', minTurns: 4, injectPortfolio: true };
    default:
      return { passScore: 60 };
  }
}

function openNewActivity(chapterId: number) {
  selectedActivity.value = null;
  creatingChapterId.value = chapterId;
  newActivityDraft.activity_type = 'video';
  newActivityDraft.title = '';
  newActivityDraft.config = defaultConfigFor('video');
}

function resetNewActivityConfig() {
  newActivityDraft.config = defaultConfigFor(newActivityDraft.activity_type);
}

async function submitNewActivity() {
  if (!creatingChapterId.value || !activeCourseId.value || !newActivityDraft.title.trim()) return;
  try {
    const res = await eduAdminApi.addActivity(creatingChapterId.value, {
      activity_type: newActivityDraft.activity_type,
      title: newActivityDraft.title.trim(),
      config: newActivityDraft.config,
    });
    creatingChapterId.value = null;
    await selectCourse(activeCourseId.value);
    notify(res.warning || '活动已添加');
  } catch (err) {
    notify(err instanceof Error ? err.message : '添加活动失败');
  }
}

function selectActivity(act: EduActivity) {
  creatingChapterId.value = null;
  selectedActivity.value = act;
  activityDraft.title = act.title;
  activityDraft.objective = act.objective;
  activityDraft.estimatedMinutes = act.estimatedMinutes;
  activityDraft.isRequired = act.isRequired;
  activityDraft.config = { ...act.config };
}

async function saveActivity() {
  if (!selectedActivity.value || !activeCourseId.value) return;
  try {
    const res = await eduAdminApi.updateActivity(selectedActivity.value.id, {
      title: activityDraft.title,
      objective: activityDraft.objective,
      estimated_minutes: activityDraft.estimatedMinutes,
      is_required: activityDraft.isRequired,
      config: activityDraft.config,
    });
    await selectCourse(activeCourseId.value);
    notify(res.warning || '活动配置已保存');
  } catch (err) {
    notify(err instanceof Error ? err.message : '保存活动失败');
  }
}

async function removeActivity(activityId: number) {
  if (!activeCourseId.value || !window.confirm('确认删除该活动？')) return;
  await eduAdminApi.deleteActivity(activityId);
  selectedActivity.value = null;
  await selectCourse(activeCourseId.value);
}

function onDragStart(chapterId: number, activityId: number) {
  dragState = { chapterId, activityId };
}

async function onDropActivity(targetChapterId: number, targetActivityId: number) {
  if (!dragState || !courseDetail.value || !activeCourseId.value) return;
  if (dragState.activityId === targetActivityId) return;

  for (const mod of courseDetail.value.modules) {
    const ch = mod.chapters.find((c) => c.id === targetChapterId);
    if (ch) {
      const ids = ch.activities.map((a) => a.id).filter((id) => id !== dragState!.activityId);
      const targetIdx = ids.indexOf(targetActivityId);
      ids.splice(targetIdx >= 0 ? targetIdx : ids.length, 0, dragState.activityId);
      await eduAdminApi.reorderActivities(targetChapterId, ids);
      await selectCourse(activeCourseId.value);
      notify('活动顺序已更新');
      break;
    }
  }
  dragState = null;
}

onMounted(() => {
  if (authed.value) {
    void bootstrapData();
  }
});
</script>
