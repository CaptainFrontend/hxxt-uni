<template>
  <div v-if="visible && detail" class="modal-mask" @click.self="$emit('close')">
    <div class="modal-panel">
      <div class="modal-head">
        <div>
          <h3>学员视角课程预览：{{ detail.course.title }}</h3>
          <p class="muted">
            {{ detail.course.courseCode }} · 当前版本 v{{ detail.course.currentVersion }} · 共
            {{ detail.modules.length }} 个模块
          </p>
        </div>
        <button class="btn ghost" @click="$emit('close')">关闭预览</button>
      </div>
      <div class="preview-body">
        <div v-for="(mod, idx) in detail.modules" :key="mod.id" class="preview-mod">
          <div class="preview-mod-head">
            <span class="badge">模块 {{ idx }}</span>
            <strong>{{ mod.title }}</strong>
            <span class="muted">约 {{ mod.estimatedMinutes }} 分钟</span>
          </div>
          <div v-for="ch in mod.chapters" :key="ch.id" class="preview-ch">
            <div class="preview-ch-title">{{ ch.title }}</div>
            <div class="preview-acts">
              <div v-for="act in ch.activities" :key="act.id" class="preview-act-pill">
                <span class="tag">{{ act.activityType }}</span>
                <span>{{ act.title }}</span>
                <span v-if="act.isRequired" class="req">必修</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { EduCourseDetail } from '../types/edu';

defineProps<{
  visible: boolean;
  detail: EduCourseDetail | null;
}>();

defineEmits<{ (e: 'close'): void }>();
</script>
