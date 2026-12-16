import type {
  ActivityTypeDescriptor,
  EduActivity,
  EduChapter,
  EduCourse,
  EduCourseDetail,
  EduModule,
} from '../types/edu';

const TOKEN_KEY = 'hxxt_course_admin_token';
const BASE_URL_KEY = 'hxxt_course_admin_api_base';

export function getApiBase(): string {
  return localStorage.getItem(BASE_URL_KEY) || 'http://127.0.0.1:3100/api/v2';
}

export function setApiBase(url: string): void {
  localStorage.setItem(BASE_URL_KEY, url.replace(/\/+$/, ''));
}

export function getToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token: string): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.auth !== false) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${getApiBase()}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const json = (await res.json().catch(() => ({}))) as {
    code?: number;
    message?: string;
    data?: T;
  };
  if (!res.ok || json.code !== 0) {
    throw new Error(json.message || `请求失败 (HTTP ${res.status})`);
  }
  return json.data as T;
}

export const eduAdminApi = {
  async login(username: string, password: string) {
    const data = await request<{ access_token: string; user: { id: number; username: string } }>(
      '/iam/auth/login',
      { method: 'POST', body: { username, password }, auth: false },
    );
    setToken(data.access_token);
    return data;
  },
  listActivityTypes() {
    return request<{ list: ActivityTypeDescriptor[] }>('/edu/activity-types');
  },
  listCourses() {
    return request<{ list: EduCourse[] }>('/edu/courses');
  },
  createCourse(payload: Record<string, unknown>) {
    return request<EduCourse>('/edu/courses', { method: 'POST', body: payload });
  },
  getCourseDetail(courseId: number) {
    return request<EduCourseDetail>(`/edu/courses/${courseId}`);
  },
  updateCourse(courseId: number, payload: Record<string, unknown>) {
    return request<EduCourse>(`/edu/courses/${courseId}`, { method: 'PUT', body: payload });
  },
  publishCourse(courseId: number, changeNote: string) {
    return request<{ course: EduCourse }>(`/edu/courses/${courseId}/publish`, {
      method: 'POST',
      body: { change_note: changeNote },
    });
  },
  archiveCourse(courseId: number) {
    return request<EduCourse>(`/edu/courses/${courseId}/archive`, { method: 'POST', body: {} });
  },
  cloneCourse(courseId: number, courseCode: string, title: string) {
    return request<EduCourseDetail>(`/edu/courses/${courseId}/clone`, {
      method: 'POST',
      body: { course_code: courseCode, title },
    });
  },
  addModule(courseId: number, payload: Record<string, unknown>) {
    return request<EduModule>(`/edu/courses/${courseId}/modules`, { method: 'POST', body: payload });
  },
  updateModule(moduleId: number, payload: Record<string, unknown>) {
    return request<EduModule>(`/edu/modules/${moduleId}`, { method: 'PUT', body: payload });
  },
  deleteModule(moduleId: number) {
    return request<{ deleted: boolean }>(`/edu/modules/${moduleId}`, { method: 'DELETE' });
  },
  reorderModules(courseId: number, orderedIds: number[]) {
    return request(`/edu/courses/${courseId}/modules/reorder`, {
      method: 'PUT',
      body: { ordered_ids: orderedIds },
    });
  },
  addChapter(moduleId: number, payload: Record<string, unknown>) {
    return request<EduChapter>(`/edu/modules/${moduleId}/chapters`, {
      method: 'POST',
      body: payload,
    });
  },
  deleteChapter(chapterId: number) {
    return request(`/edu/chapters/${chapterId}`, { method: 'DELETE' });
  },
  addActivity(chapterId: number, payload: Record<string, unknown>) {
    return request<{ activity: EduActivity; degraded: boolean; warning?: string }>(
      `/edu/chapters/${chapterId}/activities`,
      { method: 'POST', body: payload },
    );
  },
  updateActivity(activityId: number, payload: Record<string, unknown>) {
    return request<{ activity: EduActivity; degraded: boolean; warning?: string }>(
      `/edu/activities/${activityId}`,
      { method: 'PUT', body: payload },
    );
  },
  deleteActivity(activityId: number) {
    return request(`/edu/activities/${activityId}`, { method: 'DELETE' });
  },
  reorderActivities(chapterId: number, orderedIds: number[]) {
    return request(`/edu/chapters/${chapterId}/activities/reorder`, {
      method: 'PUT',
      body: { ordered_ids: orderedIds },
    });
  },
};
