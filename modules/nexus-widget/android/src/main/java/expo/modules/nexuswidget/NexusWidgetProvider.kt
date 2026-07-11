package expo.modules.nexuswidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.util.UUID

class NexusWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) = updateWidgets(context, appWidgetManager, appWidgetIds)
  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) { manager.updateAppWidget(appWidgetId, buildRemoteViews(context, appWidgetId, newOptions)) }
  override fun onDeleted(context: Context, appWidgetIds: IntArray) { val edit = context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE).edit(); appWidgetIds.forEach { edit.remove("config_$it") }; edit.apply() }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      ACTION_REFRESH -> refreshAll(context)
      ACTION_TASK_TOGGLE -> toggleTaskSnapshot(context, intent)
    }
  }

  companion object {
    const val PREFERENCES_NAME = "nexus_widget_data"
    const val PAYLOAD_KEY = "payload"
    const val ACTION_QUEUE_KEY = "action_queue"
    const val ACTION_REFRESH = "com.gustavoaraujo.nexusai.NEXUS_WIDGET_REFRESH"
    const val ACTION_TASK_TOGGLE = "com.gustavoaraujo.nexusai.NEXUS_WIDGET_TASK_TOGGLE"

    fun updateWidgets(context: Context, manager: AppWidgetManager, ids: IntArray) { ids.forEach { id -> manager.updateAppWidget(id, buildRemoteViews(context, id, manager.getAppWidgetOptions(id))) } }
    private fun refreshAll(context: Context) { val manager = AppWidgetManager.getInstance(context); val ids = manager.getAppWidgetIds(ComponentName(context, NexusWidgetProvider::class.java)); updateWidgets(context, manager, ids) }

    private fun toggleTaskSnapshot(context: Context, intent: Intent) {
      val taskId = intent.getStringExtra("taskId") ?: return
      val expected = intent.getBooleanExtra("expected", false)
      val preferences = context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
      val payload = try { JSONObject(preferences.getString(PAYLOAD_KEY, "{}") ?: "{}") } catch (_: Exception) { return }
      val tasks = payload.optJSONArray("tasks") ?: return
      var changed = false
      for (index in 0 until tasks.length()) {
        val task = tasks.optJSONObject(index) ?: continue
        if (task.optString("id") == taskId && task.optBoolean("completed", false) == expected) { task.put("completed", !expected); changed = true; break }
      }
      if (!changed) return
      var completed = 0
      for (index in 0 until tasks.length()) if (tasks.optJSONObject(index)?.optBoolean("completed", false) == true) completed += 1
      payload.put("completedCount", completed)
      val queue = try { JSONArray(preferences.getString(ACTION_QUEUE_KEY, "[]") ?: "[]") } catch (_: Exception) { JSONArray() }
      val action = JSONObject().put("id", UUID.randomUUID().toString()).put("type", "set_task_completed").put("taskId", taskId).put("completed", !expected).put("createdAt", Instant.now().toString())
      queue.put(action)
      val trimmed = JSONArray(); for (index in maxOf(0, queue.length() - 100) until queue.length()) trimmed.put(queue.get(index))
      preferences.edit().putString(PAYLOAD_KEY, payload.toString()).putString(ACTION_QUEUE_KEY, trimmed.toString()).apply()
      refreshAll(context)
    }

    private fun buildRemoteViews(context: Context, widgetId: Int, options: Bundle): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.nexus_widget)
      val preferences = context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
      val payload = try { JSONObject(preferences.getString(PAYLOAD_KEY, "{}") ?: "{}") } catch (_: Exception) { JSONObject() }
      val config = resolveConfig(payload, widgetId)
      val minWidth = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
      val minHeight = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110)
      val compact = minWidth < 180 || minHeight < 90
      val large = minWidth >= 250 && minHeight >= 180
      val accent = parseColor(config.optString("accentColor", payload.optJSONObject("appearance")?.optString("accentColor", "#8B5CF6") ?: "#8B5CF6"))
      val style = config.optString("style", "nexus")
      views.setInt(R.id.nexus_widget_root, "setBackgroundResource", when(style) { "amoled" -> R.drawable.nexus_widget_background_amoled; "transparente", "glass" -> R.drawable.nexus_widget_background_translucent; "privacy" -> R.drawable.nexus_widget_background_privacy; else -> R.drawable.nexus_widget_background })
      views.setTextColor(R.id.nexus_widget_brand, accent)
      views.setTextViewText(R.id.nexus_widget_brand, if (compact) "NEXUS" else "NEXUS AI")
      val privacy = config.optBoolean("privacyMode", false)
      val showMascot = config.optBoolean("showMascot", true)
      val showMission = config.optBoolean("showMission", true) && !compact
      val showStreak = config.optBoolean("showStreak", true) && !compact
      views.setViewVisibility(R.id.nexus_widget_mascot, if (showMascot) View.VISIBLE else View.GONE)
      views.setViewVisibility(R.id.nexus_widget_mission, if (showMission) View.VISIBLE else View.GONE)
      views.setViewVisibility(R.id.nexus_widget_streak, if (showStreak) View.VISIBLE else View.GONE)
      views.setTextViewText(R.id.nexus_widget_mission, if (privacy) "Missão protegida" else payload.optString("mainMission", "Abra o Nexus"))
      val completed = payload.optInt("completedCount", 0); val total = payload.optInt("totalCount", 0)
      views.setTextViewText(R.id.nexus_widget_progress_text, "$completed/$total")
      views.setTextViewText(R.id.nexus_widget_streak, "♨ ${payload.optInt("streak", 0)}")
      views.setTextViewText(R.id.nexus_widget_meta, if (privacy) "Conteúdo oculto" else "${payload.optInt("totalXp", 0)} XP • Nv ${payload.optInt("level", 1)}")
      views.setViewVisibility(R.id.nexus_widget_meta, if (large) View.VISIBLE else View.GONE)
      views.setProgressBar(R.id.nexus_widget_progress, maxOf(1, total), completed, false)
      val tasks = payload.optJSONArray("tasks") ?: JSONArray(); val wanted = if (compact) 0 else minOf(if (large) 5 else 3, config.optInt("taskCount", 3), tasks.length())
      for (index in 0..4) {
        val task = tasks.optJSONObject(index)
        val visible = index < wanted && task != null
        setTask(context, views, widgetId, index, if (privacy) "Tarefa privada" else task?.optString("title"), task?.optString("id"), task?.optBoolean("completed", false) ?: false, accent, visible)
      }
      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent(Intent.ACTION_VIEW)
      launch.data = Uri.parse("nexusai://${config.optString("tapAction", "today")}")
      launch.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
      views.setOnClickPendingIntent(R.id.nexus_widget_root, PendingIntent.getActivity(context, widgetId, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
      return views
    }

    private fun resolveConfig(payload: JSONObject, widgetId: Int): JSONObject { val instances = payload.optJSONArray("instances") ?: return JSONObject(); for (index in 0 until instances.length()) { val item = instances.optJSONObject(index) ?: continue; if (item.optInt("appWidgetId", -1) == widgetId) return item }; return instances.optJSONObject(0) ?: JSONObject() }
    private fun setTask(context: Context, views: RemoteViews, widgetId: Int, index: Int, title: String?, taskId: String?, completed: Boolean, accent: Int, visible: Boolean) {
      val rows = intArrayOf(R.id.nexus_widget_task_1,R.id.nexus_widget_task_2,R.id.nexus_widget_task_3,R.id.nexus_widget_task_4,R.id.nexus_widget_task_5)
      val checks = intArrayOf(R.id.nexus_widget_check_1,R.id.nexus_widget_check_2,R.id.nexus_widget_check_3,R.id.nexus_widget_check_4,R.id.nexus_widget_check_5)
      val titles = intArrayOf(R.id.nexus_widget_task_title_1,R.id.nexus_widget_task_title_2,R.id.nexus_widget_task_title_3,R.id.nexus_widget_task_title_4,R.id.nexus_widget_task_title_5)
      views.setViewVisibility(rows[index], if (visible) View.VISIBLE else View.GONE); if (!visible || title.isNullOrBlank() || taskId.isNullOrBlank()) return
      views.setTextViewText(checks[index], if (completed) "✓" else "○"); views.setTextColor(checks[index], if (completed) Color.rgb(74,222,128) else accent); views.setTextViewText(titles[index], title); views.setTextColor(titles[index], if (completed) Color.rgb(161,161,170) else Color.rgb(247,247,248))
      val intent = Intent(context, NexusWidgetProvider::class.java).setAction(ACTION_TASK_TOGGLE).putExtra("taskId", taskId).putExtra("expected", completed)
      views.setOnClickPendingIntent(rows[index], PendingIntent.getBroadcast(context, ("$widgetId:$taskId:$completed").hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
    }
    private fun parseColor(value: String): Int = try { Color.parseColor(value) } catch (_: Exception) { Color.rgb(139,92,246) }
  }
}
