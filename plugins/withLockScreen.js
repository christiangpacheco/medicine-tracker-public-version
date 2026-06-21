const { withAndroidManifest } = require('@expo/config-plugins');

// Adiciona showWhenLocked e turnScreenOn na MainActivity para que o alarme
// consiga acordar e sobrepor a tela de bloqueio do Android.
module.exports = function withLockScreen(config) {
  return withAndroidManifest(config, (cfg) => {
    const activities = cfg.modResults.manifest.application?.[0]?.activity ?? [];
    const mainActivity = activities.find(
      (a) =>
        a.$['android:name'] === '.MainActivity' ||
        a.$['android:name']?.endsWith('MainActivity')
    );
    if (mainActivity) {
      mainActivity.$['android:showWhenLocked'] = 'true';
      mainActivity.$['android:turnScreenOn'] = 'true';
    }
    return cfg;
  });
};
