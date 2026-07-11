export const FAST_MODEL = "deepseek/deepseek-v4-flash:free";
export const SMART_MODEL = "openrouter/free";
export const FREE_ROUTER = "openrouter/free";
export const PRIMARY_MODEL = SMART_MODEL;
export const MODEL_BY_KIND = {
  brain: SMART_MODEL,
  quick_capture: FAST_MODEL,
  replan: SMART_MODEL,
  weekly_review: SMART_MODEL,
  professor: SMART_MODEL,
  habit_suggestion: FAST_MODEL,
} as const;
