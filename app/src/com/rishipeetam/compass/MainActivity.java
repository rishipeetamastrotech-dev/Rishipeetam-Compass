package com.rishipeetam.compass;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.SizeF;
import android.view.Surface;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;

/** Shows the compass pages in a WebView and gives them the phone's sensors, camera, gallery and printer. */
public class MainActivity extends Activity implements SensorEventListener {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/index.html";
    private static final int REQ_FILE = 1, REQ_SAVE = 2, REQ_LOCATION = 3, REQ_CAMERA = 4;

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> fileCallback;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private PermissionRequest cameraRequest;
    private byte[] pending;             // a picture waiting for a place, on phones before Android 10

    private SensorManager sensors;
    private boolean visible;
    private final float[] mag = new float[3];
    private double field, dip;          // microtesla; degrees below the horizon
    private int accuracy = SensorManager.SENSOR_STATUS_ACCURACY_HIGH;
    private volatile String reading = "";   // the newest reading; the page fetches it before each frame

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        sensors = (SensorManager) getSystemService(Context.SENSOR_SERVICE);

        web = new WebView(this);
        web.setBackgroundColor(0xFF06112A);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setMinimumFontSize(1);        // the line under the logo is small and must keep its width
        s.setMinimumLogicalFontSize(1);
        s.setMediaPlaybackRequiresUserGesture(false); // the live camera picture

        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        // Keep the page clear of the status bar, navigation bar and keyboard.
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF06112A);
        root.addView(web);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            return insets;
        });
        setContentView(root);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web.loadUrl(START);
    }

    private class Client extends WebViewClient {
        /** The phone ended the page to free memory: start it again; the readings are kept in the phone. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            fileCallback = null;
            cameraRequest = null;
            root.removeView(view);
            view.destroy();
            web = null;
            recreate();
            return true;
        }

        /** Serves the bundled files from an https address, so storage, camera and location work. */
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            if (!HOST.equals(u.getHost()) || u.getPath() == null || !u.getPath().startsWith("/assets/")) return null;
            String path = u.getPath().substring("/assets/".length());
            try {
                InputStream in = getAssets().open(path);
                String mime = path.endsWith(".html") ? "text/html"
                        : path.endsWith(".js") ? "application/javascript"
                        : path.endsWith(".css") ? "text/css"
                        : path.endsWith(".png") ? "image/png"
                        : path.endsWith(".ttf") ? "font/ttf" : "application/octet-stream";
                return new WebResourceResponse(mime, "utf-8", in);
            } catch (IOException e) {
                return null;
            }
        }

        /** Every link outside the app opens in WhatsApp, the browser, the dialler and so on. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            if (HOST.equals(u.getHost()) || !request.isForMainFrame()) return false;
            String scheme = u.getScheme() == null ? "" : u.getScheme();
            if (!(scheme.equals("https") || scheme.equals("mailto") || scheme.equals("tel"))) return true;
            try {
                startActivity(new Intent(scheme.equals("tel") ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, u));
            } catch (ActivityNotFoundException e) {
                say(noApp);
            }
            return true;
        }
    }

    private boolean has(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), REQ_FILE);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
            return true;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            if (has(Manifest.permission.ACCESS_FINE_LOCATION) || has(Manifest.permission.ACCESS_COARSE_LOCATION)) {
                callback.invoke(origin, true, false);
                return;
            }
            geoCallback = callback;
            geoOrigin = origin;
            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
        }

        /** Only our own page, and only the camera picture: never the microphone. */
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            boolean video = false;
            for (String r : request.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) video = true;
            if (!video || !HOST.equals(request.getOrigin().getHost())) {
                request.deny();
            } else if (has(Manifest.permission.CAMERA)) {
                request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            } else {
                cameraRequest = request;
                requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA);
            }
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (request == cameraRequest) cameraRequest = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        boolean granted = false;
        for (int r : results) if (r == PackageManager.PERMISSION_GRANTED) granted = true;
        if (code == REQ_LOCATION && geoCallback != null) {
            geoCallback.invoke(geoOrigin, granted, false);
            geoCallback = null;
        } else if (code == REQ_CAMERA && cameraRequest != null) {
            if (granted) cameraRequest.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else cameraRequest.deny();
            cameraRequest = null;
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == REQ_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(uri == null ? null : new Uri[]{uri});
            fileCallback = null;
        } else if (code == REQ_SAVE) {
            if (uri != null && pending != null) {
                boolean ok = write(uri, pending);
                js("window.onNativeSaved && onNativeSaved(" + ok + ")");
            }
            pending = null;
        }
    }

    private boolean write(Uri uri, byte[] bytes) {
        try (OutputStream out = getContentResolver().openOutputStream(uri, "w")) {
            if (out == null) return false;
            out.write(bytes);
            return true;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    /** Puts a picture in the phone's gallery (Android 10 on). */
    private Uri gallery(String name, byte[] jpeg) {
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Rishipeetam Compass");
        try {
            Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (uri == null) return null;
            if (write(uri, jpeg)) return uri;
            getContentResolver().delete(uri, null, null);
        } catch (RuntimeException e) {
            // the phone's storage refused it
        }
        return null;
    }

    /** What is said when no app can open a link, in the language of the page. */
    private volatile String noApp = "దీనిని తెరవడానికి యాప్ లేదు";

    private void say(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    /** Methods the page calls as window.Android.*; they arrive off the UI thread. */
    private class Bridge {
        @JavascriptInterface
        public void setNoApp(String text) {
            noApp = text;
        }

        /** "accuracy,field,dip,r0..r8", or empty while there is no reading. */
        @JavascriptInterface
        public String sensor() {
            return reading;
        }

        @JavascriptInterface
        public boolean hasCompass() {
            return rotation() != null && sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD) != null;
        }

        /** The earth's own field at a place: "declination,dip,microtesla". */
        @JavascriptInterface
        public String geomag(double lat, double lng) {
            GeomagneticField g = new GeomagneticField((float) lat, (float) lng, 0, System.currentTimeMillis());
            return String.format(Locale.US, "%.3f,%.2f,%.2f", g.getDeclination(), g.getInclination(), g.getFieldStrength() / 1000);
        }

        /** How wide the back camera sees along its long side, in degrees; 0 when unknown. */
        @JavascriptInterface
        public double cameraFov() {
            try {
                CameraManager m = (CameraManager) getSystemService(Context.CAMERA_SERVICE);
                for (String id : m.getCameraIdList()) {
                    CameraCharacteristics c = m.getCameraCharacteristics(id);
                    Integer facing = c.get(CameraCharacteristics.LENS_FACING);
                    if (facing == null || facing != CameraCharacteristics.LENS_FACING_BACK) continue;
                    SizeF size = c.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE);
                    float[] f = c.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS);
                    if (size == null || f == null || f.length == 0) continue;
                    return Math.toDegrees(2 * Math.atan(Math.max(size.getWidth(), size.getHeight()) / 2 / f[0]));
                }
            } catch (Exception e) {
                // some phones do not tell
            }
            return 0;
        }

        /** A light touch as the needle enters a new pada; a firmer one when a measurement is done. */
        @JavascriptInterface
        public void tick(int ms) {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            int t = Math.max(1, Math.min(ms, 80));
            if (Build.VERSION.SDK_INT >= 29 && t < 20) v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK));
            else if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(t, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(t);
        }

        @JavascriptInterface
        public void setBars(String hex) {
            runOnUiThread(() -> {
                int c = Color.parseColor(hex);
                root.setBackgroundColor(c);
                if (web != null) web.setBackgroundColor(c);
                getWindow().setStatusBarColor(c);
                getWindow().setNavigationBarColor(c);
            });
        }

        /** Saves a JPEG in the gallery; on older phones asks where. */
        @JavascriptInterface
        public void saveImage(String name, String base64) {
            byte[] jpeg = Base64.decode(base64, Base64.DEFAULT);
            if (Build.VERSION.SDK_INT >= 29) {
                boolean ok = gallery(name, jpeg) != null;
                runOnUiThread(() -> js("window.onNativeSaved && onNativeSaved(" + ok + ")"));
                return;
            }
            runOnUiThread(() -> {
                pending = jpeg;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE).setType("image/jpeg").putExtra(Intent.EXTRA_TITLE, name), REQ_SAVE);
                } catch (ActivityNotFoundException e) {
                    pending = null;
                    js("window.onNativeSaved && onNativeSaved(false)");
                }
            });
        }

        @JavascriptInterface
        public void shareImage(String name, String base64, String text) {
            if (Build.VERSION.SDK_INT < 29) {
                saveImage(name, base64);
                return;
            }
            Uri uri = gallery(name, Base64.decode(base64, Base64.DEFAULT));
            runOnUiThread(() -> {
                if (uri == null) {
                    js("window.onNativeSaved && onNativeSaved(false)");
                    return;
                }
                Intent i = new Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, uri)
                        .putExtra(Intent.EXTRA_TEXT, text).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                i.setClipData(android.content.ClipData.newRawUri(name, uri));
                startActivity(Intent.createChooser(i, "Share"));
            });
        }

        @JavascriptInterface
        public void share(String text) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(i, "Share")));
        }

        @JavascriptInterface
        public void print(String title) {
            runOnUiThread(() -> {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (web != null) pm.print(title, web.createPrintDocumentAdapter(title),
                        new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            });
        }
    }

    private Sensor rotation() {
        Sensor s = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        return s != null ? s : sensors.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
    }

    private void listen() {
        sensors.unregisterListener(this);
        Sensor m = sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD), r = rotation();
        if (m == null || r == null) return;
        sensors.registerListener(this, r, SensorManager.SENSOR_DELAY_GAME);
        // The magnetometer is watched for its calibration and for iron or magnets nearby.
        sensors.registerListener(this, m, SensorManager.SENSOR_DELAY_UI);
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        if (e.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
            boolean first = field == 0;
            for (int i = 0; i < 3; i++) mag[i] = first ? e.values[i] : mag[i] + (e.values[i] - mag[i]) * 0.25f;
            double now = Math.sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]);
            field = first ? now : field + (now - field) * 0.2;
            return;
        }
        float[] m = new float[9], r = new float[9];
        SensorManager.getRotationMatrixFromVector(m, e.values);
        // the field is measured along the phone's own axes, so it is turned by m, not by r
        double up = m[6] * mag[0] + m[7] * mag[1] + m[8] * mag[2];
        double len = Math.sqrt(mag[0] * mag[0] + mag[1] * mag[1] + mag[2] * mag[2]);
        if (len > 0) dip = Math.toDegrees(Math.asin(Math.max(-1, Math.min(1, -up / len))));

        int x = SensorManager.AXIS_X, y = SensorManager.AXIS_Y;
        int turn = getWindowManager().getDefaultDisplay().getRotation();
        if (turn == Surface.ROTATION_90) { x = SensorManager.AXIS_Y; y = SensorManager.AXIS_MINUS_X; }
        else if (turn == Surface.ROTATION_180) { x = SensorManager.AXIS_MINUS_X; y = SensorManager.AXIS_MINUS_Y; }
        else if (turn == Surface.ROTATION_270) { x = SensorManager.AXIS_MINUS_Y; y = SensorManager.AXIS_X; }
        SensorManager.remapCoordinateSystem(m, x, y, r);
        StringBuilder b = new StringBuilder(110).append(accuracy);
        b.append(',').append(Math.round(field * 10) / 10.0).append(',').append(Math.round(dip * 10) / 10.0);
        for (float v : r) b.append(',').append(v);
        reading = b.toString();
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int value) {
        if (sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) accuracy = value;
    }

    private void js(String code) {
        if (web != null) web.evaluateJavascript(code, null);
    }

    @Override
    public void onBackPressed() {
        if (web == null) return;
        web.evaluateJavascript("window.appBack ? appBack() : false", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    protected void onPause() {
        sensors.unregisterListener(this);
        js("window.appPause && appPause()");
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        listen();
        js("window.appResume && appResume()");
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
