const { withAndroidManifest } = require("expo/config-plugins");

const PROVIDER = "expo.modules.nexuswidget.NexusWidgetProvider";

module.exports = function withNexusWidget(config) {
  return withAndroidManifest(config, (configWithManifest) => {
    const application = configWithManifest.modResults.manifest.application?.[0];
    if (!application) throw new Error("Nexus widget: Android application manifest not found");
    application.$ = application.$ ?? {};
    application.$["android:allowBackup"] = "false";
    application.receiver = application.receiver ?? [];
    const exists = application.receiver.some((receiver) => receiver.$?.["android:name"] === PROVIDER);
    if (!exists) {
      application.receiver.push({
        $: {
          "android:name": PROVIDER,
          "android:exported": "true",
          "android:label": "@string/nexus_widget_name",
        },
        "intent-filter": [
          {
            action: [
              { $: { "android:name": "android.appwidget.action.APPWIDGET_UPDATE" } },
              { $: { "android:name": "com.gustavoaraujo.nexusai.NEXUS_WIDGET_REFRESH" } },
            ],
          },
        ],
        "meta-data": [
          {
            $: {
              "android:name": "android.appwidget.provider",
              "android:resource": "@xml/nexus_widget_info",
            },
          },
        ],
      });
    }
    return configWithManifest;
  });
};
