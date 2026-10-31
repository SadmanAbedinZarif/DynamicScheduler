#!/usr/bin/env node

/**
 * Multi-File Version Bump Script
 * Simultaneously synchronizes version & build numbers across:
 * 1. package.json ("version")
 * 2. app.json ("expo.version" and "expo.android.versionCode")
 * 3. src/services/AppUpdateService.ts (CURRENT_APP_VERSION and CURRENT_BUILD_NUMBER)
 * 4. android/app/build.gradle ("versionName" and "versionCode", if present)
 */

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

// 1. Read current version from package.json
const pkgPath = path.join(rootDir, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const currentVersion = pkg.version || '1.0.0';

// Parse semver
const parts = currentVersion.split('.').map((n) => parseInt(n, 10) || 0);
while (parts.length < 3) parts.push(0);

const args = process.argv.slice(2);
let bumpType = 'patch';
let customVersion = null;

if (args.includes('--major')) {
  bumpType = 'major';
} else if (args.includes('--minor')) {
  bumpType = 'minor';
} else if (args.length > 0 && /^\d+\.\d+\.\d+/.test(args[0])) {
  customVersion = args[0];
}

let newVersion;
if (customVersion) {
  newVersion = customVersion;
} else if (bumpType === 'major') {
  newVersion = `${parts[0] + 1}.0.0`;
} else if (bumpType === 'minor') {
  newVersion = `${parts[0]}.${parts[1] + 1}.0`;
} else {
  // default: patch bump
  newVersion = `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

// 2. Determine new build code
let currentBuildNumber = 1;
const appJsonPath = path.join(rootDir, 'app.json');
let appJson = null;
if (fs.existsSync(appJsonPath)) {
  appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  if (appJson.expo?.android?.versionCode) {
    currentBuildNumber = parseInt(appJson.expo.android.versionCode, 10) || 1;
  }
}
const newBuildNumber = currentBuildNumber + 1;

console.log(`\n📦 Bumping DynamicScheduler version:`);
console.log(`   Version: ${currentVersion} ➔ ${newVersion} (${bumpType})`);
console.log(`   Build:   ${currentBuildNumber} ➔ ${newBuildNumber}\n`);

// 3. Update package.json
pkg.version = newVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
console.log(`✔ Updated package.json`);

// 4. Update app.json
if (appJson) {
  appJson.expo = appJson.expo || {};
  appJson.expo.version = newVersion;
  appJson.expo.android = appJson.expo.android || {};
  appJson.expo.android.versionCode = newBuildNumber;
  fs.writeFileSync(appJsonPath, JSON.stringify(appJson, null, 2) + '\n', 'utf8');
  console.log(`✔ Updated app.json`);
}

// 5. Update src/services/AppUpdateService.ts
const updateServicePath = path.join(rootDir, 'src', 'services', 'AppUpdateService.ts');
if (fs.existsSync(updateServicePath)) {
  let content = fs.readFileSync(updateServicePath, 'utf8');
  content = content.replace(
    /export const CURRENT_APP_VERSION = ["'][^"']+["'];/,
    `export const CURRENT_APP_VERSION = "${newVersion}";`
  );
  content = content.replace(
    /export const CURRENT_BUILD_NUMBER = \d+;/,
    `export const CURRENT_BUILD_NUMBER = ${newBuildNumber};`
  );
  fs.writeFileSync(updateServicePath, content, 'utf8');
  console.log(`✔ Updated src/services/AppUpdateService.ts`);
}

// 6. Update android/app/build.gradle if present
const gradleAppPath = path.join(rootDir, 'android', 'app', 'build.gradle');
if (fs.existsSync(gradleAppPath)) {
  let gradleContent = fs.readFileSync(gradleAppPath, 'utf8');
  gradleContent = gradleContent.replace(
    /versionCode \d+/,
    `versionCode ${newBuildNumber}`
  );
  gradleContent = gradleContent.replace(
    /versionName ["'][^"']+["']/,
    `versionName "${newVersion}"`
  );
  fs.writeFileSync(gradleAppPath, gradleContent, 'utf8');
  console.log(`✔ Updated android/app/build.gradle`);
}

console.log(`\n🎉 Successfully bumped project to v${newVersion} (Build ${newBuildNumber})!\n`);
