<template>
  <div class="config-form">
    <!-- Video -->
    <template v-if="activityType === 'video'">
      <div class="field">
        <label>视频地址 (videoUrl)</label>
        <input v-model="localConfig.videoUrl" placeholder="https://cdn.example.com/lesson.mp4" />
      </div>
      <div class="field-row">
        <div class="field">
          <label>时长 (秒)</label>
          <input v-model.number="localConfig.durationSeconds" type="number" min="1" />
        </div>
        <div class="field">
          <label>完成观看阈值 (%)</label>
          <input v-model.number="localConfig.minWatchPercent" type="number" min="1" max="100" />
        </div>
      </div>
      <div class="field">
        <label>封面图 URL (posterUrl)</label>
        <input v-model="localConfig.posterUrl" placeholder="可选" />
      </div>
    </template>

    <!-- Article -->
    <template v-else-if="activityType === 'article'">
      <div class="field-row">
        <div class="field">
          <label>内容格式</label>
          <select v-model="localConfig.format">
            <option value="markdown">Markdown</option>
            <option value="html">HTML</option>
          </select>
        </div>
        <div class="field">
          <label>预计阅读时长 (秒)</label>
          <input v-model.number="localConfig.estimatedReadSeconds" type="number" min="10" />
        </div>
      </div>
      <div class="field">
        <label>正文内容</label>
        <textarea v-model="localConfig.content" rows="6" placeholder="输入图文正文..." />
      </div>
    </template>

    <!-- Interactive -->
    <template v-else-if="activityType === 'interactive'">
      <div class="field-row">
        <div class="field">
          <label>互动题型</label>
          <select v-model="localConfig.exerciseType">
            <option value="single_choice">单选</option>
            <option value="multiple_choice">多选</option>
            <option value="true_false">判断</option>
            <option value="fill_blank">填空</option>
            <option value="drag_sort">拖拽排序</option>
            <option value="matching">内容匹配</option>
            <option value="text_rewrite">文本改写</option>
          </select>
        </div>
        <div class="field">
          <label>及格分</label>
          <input v-model.number="localConfig.passScore" type="number" min="0" />
        </div>
      </div>
      <div class="field">
        <label>题干 / 练习说明</label>
        <textarea v-model="localConfig.prompt" rows="3" placeholder="输入互动练习说明..." />
      </div>
    </template>

    <!-- Game -->
    <template v-else-if="activityType === 'game'">
      <div class="field-row">
        <div class="field">
          <label>游戏关卡标识 (gameCode)</label>
          <select v-model="localConfig.gameCode">
            <option value="structure_puzzle">述职结构拼图</option>
            <option value="data_spotter">数据找茬</option>
            <option value="challenge_60s">60秒表达挑战</option>
            <option value="scenario_decision">情景决策</option>
            <option value="leader_followup">领导连续追问</option>
          </select>
        </div>
        <div class="field">
          <label>关卡序号</label>
          <input v-model.number="localConfig.levelNo" type="number" min="1" />
        </div>
      </div>
      <div class="field-row">
        <div class="field">
          <label>限时 (秒)</label>
          <input v-model.number="localConfig.timeLimitSeconds" type="number" min="0" />
        </div>
        <div class="field">
          <label>通关积分奖励</label>
          <input v-model.number="localConfig.pointsReward" type="number" min="0" />
        </div>
      </div>
    </template>

    <!-- Material -->
    <template v-else-if="activityType === 'material'">
      <div class="field-row">
        <div class="field">
          <label>素材类型</label>
          <select v-model="localConfig.fileType">
            <option value="pdf">PDF</option>
            <option value="ppt">PPT</option>
            <option value="doc">文档</option>
            <option value="video">视频</option>
            <option value="audio">音频</option>
            <option value="image">图片</option>
          </select>
        </div>
        <div class="field">
          <label>文件名称</label>
          <input v-model="localConfig.fileName" placeholder="述职PPT模板.pptx" />
        </div>
      </div>
      <div class="field">
        <label>素材 URL</label>
        <input v-model="localConfig.fileUrl" placeholder="https://cdn.example.com/template.pdf" />
      </div>
      <label class="check-line">
        <input v-model="localConfig.allowDownload" type="checkbox" /> 允许学员下载
      </label>
    </template>

    <!-- Assignment -->
    <template v-else-if="activityType === 'assignment'">
      <div class="field-row">
        <div class="field">
          <label>提交形式</label>
          <select v-model="localConfig.assignmentType">
            <option value="text">文本作业</option>
            <option value="file">文件作业</option>
            <option value="voice">语音作业</option>
            <option value="mixed">混合提交</option>
          </select>
        </div>
        <div class="field">
          <label>沉淀到个人档案栏目</label>
          <input v-model="localConfig.portfolioSection" placeholder="work_achievements / outline" />
        </div>
      </div>
      <div class="field">
        <label>作业要求</label>
        <textarea v-model="localConfig.prompt" rows="4" placeholder="描述作业提交要求与评分标准" />
      </div>
    </template>

    <!-- Quiz / Assessment -->
    <template v-else-if="activityType === 'quiz' || activityType === 'assessment'">
      <div class="field-row">
        <div v-if="activityType === 'assessment'" class="field">
          <label>测评阶段</label>
          <select v-model="localConfig.stage">
            <option value="entry_diagnostic">入营诊断</option>
            <option value="chapter_quiz">章节测验</option>
            <option value="stage_exam">阶段测评</option>
            <option value="final_exam">结课测评</option>
          </select>
        </div>
        <div class="field">
          <label>及格分数</label>
          <input v-model.number="localConfig.passScore" type="number" min="0" />
        </div>
        <div class="field">
          <label>限时 (秒)</label>
          <input v-model.number="localConfig.timeLimitSeconds" type="number" min="0" />
        </div>
      </div>
    </template>

    <!-- AI Practice / Video Practice -->
    <template v-else-if="activityType === 'ai_practice' || activityType === 'video_practice'">
      <div class="field-row">
        <div class="field">
          <label>关联场景编号</label>
          <input v-model="localConfig.sceneCode" placeholder="SC-REPORT-001" />
        </div>
        <div class="field">
          <label>AI 领导角色</label>
          <select v-model="localConfig.roleCode">
            <option value="direct_manager">直属领导</option>
            <option value="dept_head">部门负责人</option>
            <option value="review_panel">评审领导小组</option>
          </select>
        </div>
      </div>
      <div class="field-row">
        <div class="field">
          <label>难度等级</label>
          <select v-model="localConfig.difficulty">
            <option value="beginner">初级</option>
            <option value="intermediate">中级</option>
            <option value="advanced">高级</option>
          </select>
        </div>
        <div class="field">
          <label>最少对话轮次</label>
          <input v-model.number="localConfig.minTurns" type="number" min="1" />
        </div>
      </div>
      <div v-if="activityType === 'video_practice'" class="field-row">
        <div class="field">
          <label>数字人形象 ID</label>
          <input v-model="localConfig.avatarId" placeholder="avatar_leader_male_01" />
        </div>
        <div class="field">
          <label>音色 ID</label>
          <input v-model="localConfig.voiceId" placeholder="longxiaochun" />
        </div>
      </div>
      <label class="check-line">
        <input v-model="localConfig.injectPortfolio" type="checkbox" />
        自动注入学员已授权的个人述职档案
      </label>
    </template>

    <!-- Raw JSON Inspector / Fallback -->
    <div class="field json-box">
      <label>高级配置 JSON（实时同步，未知活动类型也可直接配置）</label>
      <textarea :value="jsonText" rows="5" @change="onJsonChange" />
      <span v-if="jsonError" class="err-msg">{{ jsonError }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';

const props = defineProps<{
  activityType: string;
  modelValue: Record<string, unknown>;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, unknown>): void;
}>();

const localConfig = reactive<Record<string, any>>({ ...props.modelValue });
const jsonError = ref('');

watch(
  () => props.modelValue,
  (val) => {
    for (const k of Object.keys(localConfig)) delete localConfig[k];
    Object.assign(localConfig, val ?? {});
  },
  { deep: true },
);

watch(
  localConfig,
  () => {
    emit('update:modelValue', { ...localConfig });
  },
  { deep: true },
);

const jsonText = computed(() => JSON.stringify(localConfig, null, 2));

function onJsonChange(e: Event) {
  const raw = (e.target as HTMLTextAreaElement).value;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    jsonError.value = '';
    for (const k of Object.keys(localConfig)) delete localConfig[k];
    Object.assign(localConfig, parsed);
  } catch (err) {
    jsonError.value = `JSON 格式错误: ${err instanceof Error ? err.message : String(err)}`;
  }
}
</script>
