// Run in mobile/ after downloading the Firebase Android client configuration.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.json");
const configPath = path.join(root, "google-services.json");
const app = JSON.parse(fs.readFileSync(appPath, "utf8"));
const firebase = JSON.parse(fs.readFileSync(configPath, "utf8"));
if (!app.expo?.android?.package || !firebase.client?.some(c => c.client_info?.android_client_info?.package_name === app.expo.android.package))
  throw new Error("Le fichier Firebase doit correspondre au package Android " + app.expo?.android?.package);
if (firebase.private_key || firebase.type === "service_account") throw new Error("Ne placez jamais une clé privée Firebase dans le projet mobile.");
const expo = app.expo;
expo.android.googleServicesFile = "./google-services.json";
// Normal Android permission, no additional runtime prompt.
expo.android.permissions = [...new Set([...(expo.android.permissions ?? []), "android.permission.VIBRATE"])];
const plugins = expo.plugins ?? [];
const index = plugins.findIndex(item => item === "expo-notifications" || (Array.isArray(item) && item[0] === "expo-notifications"));
const old = index >= 0 && Array.isArray(plugins[index]) ? plugins[index][1] : {};
const entry = ["expo-notifications", { ...old, defaultChannel: "daykara" }];
if (index < 0) plugins.push(entry); else plugins[index] = entry;
expo.plugins = plugins;
fs.writeFileSync(appPath, JSON.stringify(app, null, 2) + "\n");
console.log("Configuration des notifications Android ajoutée à app.json.");
