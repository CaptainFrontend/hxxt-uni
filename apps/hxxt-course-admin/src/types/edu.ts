export interface ActivityTypeDescriptor {
  type: string;
  label: string;
  category: string;
  degraded: boolean;
  defaultCompletionRule: {
    type: string;
    threshold?: number;
    requirePass?: boolean;
  };
}

export interface EduCourse {
  id: number;
  courseCode: string;
  title: string;
  subtitle: string;
  cover: string;
  description: string;
  category: string;
  level: 'beginner' | 'standard' | 'advanced' | 'enterprise';
  estimatedHours: number;
  durationDays: number;
  targetAudience: string;
  objectives: string[];
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  currentVersion: number;
  publishedVersionId: number | null;
}

export interface EduActivity {
  id: number;
  courseId: number;
  moduleId: number;
  chapterId: number;
  activityType: string;
  title: string;
  objective: string;
  config: Record<string, unknown>;
  completionRule: { type: string; threshold?: number; requirePass?: boolean };
  estimatedMinutes: number;
  isRequired: boolean;
  sortOrder: number;
  versionNo: number;
  status: 'ACTIVE' | 'DISABLED';
}

export interface EduChapter {
  id: number;
  courseId: number;
  moduleId: number;
  title: string;
  description: string;
  sortOrder: number;
  isRequired: boolean;
  estimatedMinutes: number;
  activities: EduActivity[];
}

export interface EduModule {
  id: number;
  courseId: number;
  code: string;
  title: string;
  description: string;
  objectives: string[];
  sortOrder: number;
  isRequired: boolean;
  estimatedMinutes: number;
  chapters: EduChapter[];
}

export interface EduCourseVersion {
  id: number;
  courseId: number;
  versionNo: number;
  title: string;
  changeNote: string;
  status: 'PUBLISHED' | 'ARCHIVED';
  publishedAt: string;
  snapshot: {
    modules: EduModule[];
  };
}

export interface EduCourseDetail {
  course: EduCourse;
  modules: EduModule[];
  versions: EduCourseVersion[];
}
