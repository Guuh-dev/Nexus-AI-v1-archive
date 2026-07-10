package expo.modules.nexuswidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject

class NexusWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    updateWidgets(context, appWidgetManager, appWidgetIds)
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action == ACTION_REFRESH) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(android.content.ComponentName(context, NexusWidgetProvider::class.java))
      updateWidgets(context, manager, ids)
    }
  }

  companion object {
    const val PREFERENCES_NAME = "nexus_widget_data"
    const val PAYLOAD_KEY = "payload"
    const val ACTION_REFRESH = "com.gustavoaraujo.nexusai.NEXUS_WIDGET_REFRESH"

    fun updateWidgets(context: Context, manager: AppWidgetManager, ids: IntArray) {
      ids.forEach { widgetId -> manager.updateAppWidget(widgetId, buildRemoteViews(context)) }
    }

    private fun buildRemoteViews(context: Context): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.nexus_widget)
      val raw = context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE).getString(PAYLOAD_KEY, null)
      val payload = try { if (raw.isNullOrBlank()) null else JSONObject(raw) } catch (_: Exception) { null }
      val appearance = payload?.optJSONObject("appearance")
      val background = appearance?.optString("background", "solid") ?: "solid"
      val backgroundResource = when (background) {
        "amoled" -> R.drawable.nexus_widget_background_amoled
        "translucent" -> R.drawable.nexus_widget_background_translucent
        else -> R.drawable.nexus_widget_background
      }
      views.setInt(R.id.nexus_widget_root, "setBackgroundResource", backgroundResource)

      val showMascot = appearance?.optBoolean("showMascot", true) ?: true
      val showMission = appearance?.optBoolean("showMission", true) ?: true
      val showStreak = appearance?.optBoolean("showStreak", true) ?: true
      val progressStyle = appearance?.optString("progressStyle", "bar") ?: "bar"
      val accentColor = try {
        Color.parseColor(appearance?.optString("accentColor", "#8B5CF6") ?: "#8B5CF6")
      } catch (_: Exception) {
        Color.rgb(139, 92, 246)
      }
      views.setTextColor(R.id.nexus_widget_brand, accentColor)
      views.setViewVisibility(R.id.nexus_widget_mascot, if (showMascot) View.VISIBLE else View.GONE)
      views.setViewVisibility(R.id.nexus_widget_mission, if (showMission) View.VISIBLE else View.GONE)
      views.setViewVisibility(R.id.nexus_widget_streak, if (showStreak) View.VISIBLE else View.GONE)
      views.setViewVisibility(R.id.nexus_widget_progress, if (progressStyle == "text") View.GONE else View.VISIBLE)

      if (payload == null) {
        views.setTextViewText(R.id.nexus_widget_mission, "Abra o Nexus para preparar sua missão")
        views.setTextViewText(R.id.nexus_widget_progress_text, "0/0 concluídas")
        setTask(views, 0, "Seu plano aparecerá aqui", false, accentColor)
        setTask(views, 1, null, false, accentColor)
        setTask(views, 2, null, false, accentColor)
        views.setProgressBar(R.id.nexus_widget_progress, 100, 0, false)
      } else {
        views.setTextViewText(R.id.nexus_widget_mission, payload.optString("mainMission", "Missão de hoje"))
        val completed = payload.optInt("completedCount", 0)
        val total = payload.optInt("totalCount", 0)
        views.setTextViewText(R.id.nexus_widget_progress_text, "$completed/$total concluídas")
        views.setTextViewText(R.id.nexus_widget_streak, "♨ ${payload.optInt("streak", 0)}")
        views.setProgressBar(R.id.nexus_widget_progress, maxOf(1, total), completed, false)
        val tasks = payload.optJSONArray("tasks")
        for (index in 0..2) {
          val task = tasks?.optJSONObject(index)
          setTask(views, index, task?.optString("title"), task?.optBoolean("completed", false) ?: false, accentColor)
        }
      }

      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent(Intent.ACTION_VIEW)
      launchIntent.data = Uri.parse("nexusai://today")
      launchIntent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
      val pendingIntent = PendingIntent.getActivity(
        context,
        9001,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      views.setOnClickPendingIntent(R.id.nexus_widget_root, pendingIntent)
      return views
    }

    private fun setTask(views: RemoteViews, index: Int, title: String?, completed: Boolean, accentColor: Int) {
      val containerIds = intArrayOf(R.id.nexus_widget_task_1, R.id.nexus_widget_task_2, R.id.nexus_widget_task_3)
      val checkIds = intArrayOf(R.id.nexus_widget_check_1, R.id.nexus_widget_check_2, R.id.nexus_widget_check_3)
      val titleIds = intArrayOf(R.id.nexus_widget_task_title_1, R.id.nexus_widget_task_title_2, R.id.nexus_widget_task_title_3)
      if (title.isNullOrBlank()) {
        views.setViewVisibility(containerIds[index], View.GONE)
        return
      }
      views.setViewVisibility(containerIds[index], View.VISIBLE)
      views.setTextViewText(checkIds[index], if (completed) "✓" else "○")
      views.setTextColor(checkIds[index], if (completed) Color.rgb(74, 222, 128) else accentColor)
      views.setTextViewText(titleIds[index], title)
      views.setTextColor(titleIds[index], if (completed) Color.rgb(161, 161, 170) else Color.rgb(247, 247, 248))
    }
  }
}
