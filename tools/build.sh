#!/usr/bin/env bash
# Builds the signed APK with the Android SDK tools alone (no Gradle, no downloads): bash tools/build.sh
set -euo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-C:/src/jdk21/jdk-21.0.13.1+2}"
SDK="${ANDROID_HOME:-C:/src/android-sdk}"
BT="$SDK/build-tools/36.0.0"; JAR="$SDK/platforms/android-36/android.jar"; J="$JAVA_HOME/bin"
export PATH="$(cygpath -u "$J"):$PATH"
VERSION="$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' app/AndroidManifest.xml)"
APK="dist/Rishipeetam-Vastu-Compass-v$VERSION.apk"

# Signing key: made once, kept in keys/. Updates to the app need this same key.
if [ ! -f keys/release.jks ]; then
  mkdir -p keys
  PW="$(node -e 'console.log(require("crypto").randomBytes(18).toString("base64url"))')"
  printf '%s' "$PW" > keys/password.txt
  "$J/keytool" -genkeypair -keystore keys/release.jks -storetype PKCS12 -alias rishipeetam \
    -keyalg RSA -keysize 2048 -validity 10000 -storepass "$PW" -keypass "$PW" -dname "CN=Rishipeetam, L=Hyderabad, C=IN" 2>/dev/null
fi

rm -rf build && mkdir -p build/classes build/dex dist
"$BT/aapt2.exe" compile --dir app/res -o build/res.zip
"$BT/aapt2.exe" link -I "$JAR" --manifest app/AndroidManifest.xml --min-sdk-version 24 --target-sdk-version 36 -o build/unsigned.apk build/res.zip
"$J/javac" -encoding utf-8 --release 11 -Xlint:-options -classpath "$JAR" -d build/classes app/src/com/rishipeetam/compass/*.java
find build/classes -name '*.class' > build/classes.txt
"$J/java" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 24 --lib "$JAR" --output build/dex @build/classes.txt
"$J/jar" uf build/unsigned.apk -C app assets -C build/dex classes.dex
"$BT/zipalign.exe" -f -p 4 build/unsigned.apk build/aligned.apk
"$J/java" -jar "$BT/lib/apksigner.jar" sign --ks keys/release.jks --ks-key-alias rishipeetam --ks-pass file:keys/password.txt --out "$APK" build/aligned.apk
"$J/java" -jar "$BT/lib/apksigner.jar" verify --verbose "$APK" | head -4
"$BT/aapt2.exe" dump badging "$APK" | grep -E "^package|targetSdk|application-label:|launchable" || true
ls -l "$APK"
