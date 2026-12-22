package game.candybakery;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.print.PrintManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.IOException;
import java.util.Locale;
import java.util.Map;

/** Shows the game's files from inside the app. Links to recipe pages open in the phone's browser. */
public class MainActivity extends Activity {
  // Google keeps this address free for files inside an app. Nothing is fetched from it.
  private static final String HOST = "appassets.androidplatform.net";
  private static final Map<String, String> TYPES = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css",
      "json", "application/json", "webmanifest", "application/manifest+json", "webp", "image/webp", "png", "image/png", "woff2", "font/woff2");
  private WebView web;
  private TextToSpeech voice;
  private boolean voiceReady;
  private Runnable waiting; // the line asked for before the voice had started

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    web = new WebView(this);
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setDomStorageEnabled(true);
    web.getSettings().setTextZoom(100); // the game has its own big text switch
    web.addJavascriptInterface(new Phone(), "Phone");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!HOST.equals(r.getUrl().getHost())) return null;
        String path = r.getUrl().getPath().substring(1);
        if (path.isEmpty()) path = "index.html";
        try {
          return new WebResourceResponse(TYPES.get(path.substring(path.lastIndexOf('.') + 1)), "utf-8", getAssets().open(path));
        } catch (IOException e) {
          return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(), null);
        }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (HOST.equals(r.getUrl().getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { /* no browser on this device */ }
        return true;
      }
    });
    FrameLayout frame = new FrameLayout(this);
    frame.setFitsSystemWindows(true); // keeps the game clear of the status bar and camera
    frame.addView(web);
    setContentView(frame);

    voice = new TextToSpeech(this, status -> runOnUiThread(() -> {
      if (status != TextToSpeech.SUCCESS) return;
      voice.setLanguage(Locale.US);
      voiceReady = true;
      if (waiting != null) waiting.run();
      waiting = null;
    }));
    voice.setOnUtteranceProgressListener(new UtteranceProgressListener() {
      @Override public void onStart(String id) { }
      @Override public void onRangeStart(String id, int start, int end, int frameAt) { said(id, start); }
      @Override public void onDone(String id) { said(id, -1); }
      @Override public void onError(String id) { said(id, -1); }
    });
    web.loadUrl("https://" + HOST + "/");
  }

  private void said(String id, int at) {
    runOnUiThread(() -> web.evaluateJavascript("phoneSaid(" + id + "," + at + ")", null));
  }

  /** What app.js may ask of the phone. Calls arrive on another thread. */
  private class Phone {
    @JavascriptInterface public void speak(int id, String text, float rate) {
      Runnable say = () -> {
        voice.setSpeechRate(rate);
        voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, String.valueOf(id));
      };
      runOnUiThread(() -> { if (voiceReady) say.run(); else waiting = say; });
    }
    @JavascriptInterface public void hush() {
      runOnUiThread(() -> { waiting = null; if (voiceReady) voice.stop(); });
    }
    @JavascriptInterface public void stayOn(boolean on) {
      runOnUiThread(() -> {
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      });
    }
    @JavascriptInterface public void print() {
      runOnUiThread(() -> getSystemService(PrintManager.class).print("Candy Bakery", web.createPrintDocumentAdapter("Candy Bakery"), null));
    }
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("phoneBack()", stayed -> { if (!"true".equals(stayed)) finish(); });
  }
  @Override protected void onPause() { if (voiceReady) voice.stop(); web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { voice.shutdown(); web.destroy(); super.onDestroy(); }
}
