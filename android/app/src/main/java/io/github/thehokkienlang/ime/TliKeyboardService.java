package io.github.thehokkienlang.ime;

import android.annotation.SuppressLint;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.inputmethodservice.InputMethodService;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;
import android.provider.Settings;
import android.text.InputType;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.json.JSONArray;

/**
 * The TLI system keyboard. The keys, candidates and composition logic are the website's own
 * IME code (assets copied at build time), shown in a WebView; this class passes its output to
 * the focused app.
 */
public class TliKeyboardService extends InputMethodService {
    // A local-only origin: every request is answered from the APK's assets, never the network.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String PAGE = "https://" + HOST + "/keyboard/index.html";
    private static final int HEIGHT_PORTRAIT_DP = 294;
    private static final int HEIGHT_LANDSCAPE_DP = 190;
    // The setup screen cannot reach the keyboard page, so it leaves a request here.
    private static final String SETTINGS = "tli-keyboard";
    private static final String RESET_LEARNED = "resetLearnedChoices";
    private static final int CONTEXT_LENGTH = 200;

    private final Handler main = new Handler(Looper.getMainLooper());
    // Texts copied while the keyboard runs, newest first. Kept in memory only, on this phone.
    private static final int CLIPBOARD_LIMIT = 20;
    private final List<String> clipboardHistory = new ArrayList<>();
    private ClipboardManager clipboard;
    private final ClipboardManager.OnPrimaryClipChangedListener clipChanged = () -> rememberClip(true);
    // What was on the clipboard when the history was cleared: not listed again until copied anew.
    private volatile String clearedClip;
    private WebView keyboard;
    private FrameLayout frame;
    private boolean pageReady;
    private EditorInfo activeField;
    private int generation;
    private volatile int readyGeneration;
    private volatile boolean passwordField = true;
    private boolean composing;
    // Where the composing text starts in the app's text, once the app has reported it; -1 before.
    private int compositionStart = -1;
    // Held in a field because SharedPreferences keeps only a weak reference to its listeners.
    private final SharedPreferences.OnSharedPreferenceChangeListener settingsChanged = (settings, key) -> {
        if (RESET_LEARNED.equals(key)) applyLearnedReset();
    };

    static void requestLearnedReset(Context context) {
        context.getSharedPreferences(SETTINGS, MODE_PRIVATE).edit().putBoolean(RESET_LEARNED, true).apply();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        getSharedPreferences(SETTINGS, MODE_PRIVATE).registerOnSharedPreferenceChangeListener(settingsChanged);
        clipboard = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        if (clipboard != null) clipboard.addPrimaryClipChangedListener(clipChanged);
    }

    /**
     * Adds the clipboard's current text to the history, unless the app that copied it marked it
     * sensitive (a password, for example). Android lets the keyboard in use read the clipboard.
     */
    private void rememberClip(boolean copied) {
        if (copied) clearedClip = null;
        if (clipboard == null) return;
        try {
            ClipData clip = clipboard.getPrimaryClip();
            if (clip == null || clip.getItemCount() == 0) return;
            ClipDescription description = clip.getDescription();
            PersistableBundle extras = description == null ? null : description.getExtras();
            if (extras != null && extras.getBoolean("android.content.extra.IS_SENSITIVE", false)) return;
            CharSequence text = clip.getItemAt(0).coerceToText(this);
            if (text == null || text.length() == 0 || text.toString().equals(clearedClip)) return;
            synchronized (clipboardHistory) {
                clipboardHistory.remove(text.toString());
                clipboardHistory.add(0, text.toString());
                while (clipboardHistory.size() > CLIPBOARD_LIMIT) clipboardHistory.remove(clipboardHistory.size() - 1);
            }
        } catch (RuntimeException ignored) {
            // The clipboard is unavailable just now; the history stays as it was.
        }
    }

    /** Applies a waiting reset now if the page is loaded, otherwise when it next is. */
    private void applyLearnedReset() {
        SharedPreferences settings = getSharedPreferences(SETTINGS, MODE_PRIVATE);
        if (keyboard == null || !pageReady || !settings.getBoolean(RESET_LEARNED, false)) return;
        keyboard.evaluateJavascript("Boolean(window.TliKeyboard && window.TliKeyboard.resetLearned())", done -> {
            if ("true".equals(done)) settings.edit().remove(RESET_LEARNED).apply();
        });
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    public View onCreateInputView() {
        if (keyboard == null) {
            keyboard = new WebView(this);
            keyboard.setVisibility(View.INVISIBLE);
            WebSettings settings = keyboard.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true); // learned candidate preferences
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            settings.setTextZoom(100);
            keyboard.setBackgroundColor(0xFFE6EBF2);
            keyboard.setOverScrollMode(View.OVER_SCROLL_NEVER);
            keyboard.setVerticalScrollBarEnabled(false);
            keyboard.setHorizontalScrollBarEnabled(false);
            keyboard.setHapticFeedbackEnabled(false);
            keyboard.setWebViewClient(new AssetClient());
            keyboard.addJavascriptInterface(new Bridge(), "TliHost");
            keyboard.loadUrl(PAGE);
        }
        // Android gives the input view a wrap-content height, which collapses a WebView whose page
        // fills its viewport. The fixed height therefore lives on the WebView inside this frame.
        if (frame == null) {
            frame = new FrameLayout(this);
            frame.addView(keyboard);
        }
        ViewGroup parent = (ViewGroup) frame.getParent();
        if (parent != null) parent.removeView(frame);
        applyHeight();
        return frame;
    }

    private void applyHeight() {
        boolean landscape = getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        float density = getResources().getDisplayMetrics().density;
        int height = Math.round((landscape ? HEIGHT_LANDSCAPE_DP : HEIGHT_PORTRAIT_DP) * density);
        keyboard.setLayoutParams(new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, height));
    }

    @Override
    public boolean onEvaluateFullscreenMode() {
        return false; // keep the app visible in landscape
    }

    private void closeField() {
        readyGeneration = 0;
        generation++;
        activeField = null;
        passwordField = true;
        composing = false;
        compositionStart = -1;
        if (keyboard != null) keyboard.setVisibility(View.INVISIBLE);
    }

    private void configureField() {
        if (activeField == null || !pageReady || keyboard == null) return;
        int type = activeField.inputType & InputType.TYPE_MASK_CLASS;
        int variation = activeField.inputType & InputType.TYPE_MASK_VARIATION;
        boolean pin = type == InputType.TYPE_CLASS_NUMBER && variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD;
        passwordField = pin || (type == InputType.TYPE_CLASS_TEXT &&
                (variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
                 variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD ||
                 variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD));
        boolean learn = !passwordField && (activeField.imeOptions & EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING) == 0;
        int field = generation;
        keyboard.evaluateJavascript("window.TliKeyboard && window.TliKeyboard.startField("
                + passwordField + "," + learn + "," + pin + ")", result -> {
            if (field != generation || !"true".equals(result)) return;
            keyboard.postVisualStateCallback(field, new WebView.VisualStateCallback() {
                @Override
                public void onComplete(long id) {
                    if (id != generation) return;
                    readyGeneration = field;
                    keyboard.setVisibility(View.VISIBLE);
                }
            });
        });
    }

    @Override
    public void onStartInput(EditorInfo info, boolean restarting) {
        super.onStartInput(info, restarting);
        closeField();
    }

    @Override
    public void onStartInputView(EditorInfo info, boolean restarting) {
        super.onStartInputView(info, restarting);
        closeField();
        activeField = info;
        configureField();
    }

    @Override
    public void onFinishInputView(boolean finishingInput) {
        super.onFinishInputView(finishingInput);
        closeField();
        resetPage();
    }

    @Override
    public void onUpdateSelection(int oldSelStart, int oldSelEnd, int newSelStart, int newSelEnd,
                                  int candidatesStart, int candidatesEnd) {
        super.onUpdateSelection(oldSelStart, oldSelEnd, newSelStart, newSelEnd, candidatesStart, candidatesEnd);
        if (!composing) return;
        boolean ended = candidatesStart < 0;
        boolean inside = !ended && newSelStart == newSelEnd
                && newSelEnd >= candidatesStart && newSelEnd <= candidatesEnd;
        if (inside) {
            // The cursor is still in the composing text (at its end, or moved back by the user):
            // the page offers the menu for what comes before it. A report about text the page has
            // already changed has a different length, and the page ignores it.
            compositionStart = candidatesStart;
            if (keyboard != null && pageReady) {
                keyboard.evaluateJavascript("window.TliKeyboard && window.TliKeyboard.moveCursor("
                        + (newSelEnd - candidatesStart) + "," + (candidatesEnd - candidatesStart) + ")", null);
            }
            return;
        }
        // The app ended the composition, or the user moved the cursor out of it or selected text:
        // keep the text, start afresh.
        InputConnection connection = getCurrentInputConnection();
        if (!ended && connection != null) connection.finishComposingText();
        resetPage();
    }

    @Override
    public void onDestroy() {
        closeField();
        getSharedPreferences(SETTINGS, MODE_PRIVATE).unregisterOnSharedPreferenceChangeListener(settingsChanged);
        if (clipboard != null) clipboard.removePrimaryClipChangedListener(clipChanged);
        if (keyboard != null) {
            keyboard.destroy();
            keyboard = null;
            frame = null;
            pageReady = false;
        }
        super.onDestroy();
    }

    private void resetPage() {
        composing = false;
        compositionStart = -1;
        if (keyboard != null && pageReady) {
            keyboard.evaluateJavascript("window.TliKeyboard && window.TliKeyboard.reset()", null);
        }
    }

    /** Serves the page from the APK's assets, laid out like the website's root. */
    private final class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            if (HOST.equals(uri.getHost()) && path != null && path.length() > 1 && !path.contains("..")) {
                try {
                    return new WebResourceResponse(mimeType(path), encoding(path), getAssets().open(path.substring(1)));
                } catch (IOException missing) {
                    // fall through to the empty response
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null,
                    new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return true; // the keyboard page never navigates
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            pageReady = true;
            configureField();
            applyLearnedReset();
        }
    }

    private static String mimeType(String path) {
        String name = path.toLowerCase(Locale.ROOT);
        if (name.endsWith(".html")) return "text/html";
        if (name.endsWith(".js")) return "text/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".json")) return "application/json";
        if (name.endsWith(".woff2")) return "font/woff2";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    private static String encoding(String path) {
        String name = path.toLowerCase(Locale.ROOT);
        return name.endsWith(".woff2") || name.endsWith(".png") ? null : "utf-8";
    }

    /** Called by keyboard.js. WebView calls these off the main thread. */
    private final class Bridge {
        private void postInput(Runnable action) {
            int field = readyGeneration;
            if (field == 0) return;
            main.post(() -> {
                if (field == readyGeneration) action.run();
            });
        }

        // The toolbar's settings button: the phone's keyboard settings.
        @JavascriptInterface
        public void openSettings() {
            main.post(() -> {
                Intent intent = new Intent(Settings.ACTION_INPUT_METHOD_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    startActivity(intent);
                } catch (RuntimeException ignored) {
                    // No settings screen on this phone.
                }
            });
        }

        // The clipboard panel's list, newest first, as a JSON array of strings. What is on the
        // clipboard now is added first, in case it was copied before the keyboard started.
        @JavascriptInterface
        public String clipboardItems() {
            rememberClip(false);
            synchronized (clipboardHistory) {
                return new JSONArray(clipboardHistory).toString();
            }
        }

        @JavascriptInterface
        public void clearClipboardHistory() {
            synchronized (clipboardHistory) {
                if (!clipboardHistory.isEmpty()) clearedClip = clipboardHistory.get(0);
                clipboardHistory.clear();
            }
        }

        @JavascriptInterface
        public void setComposing(final String text) {
            postInput(() -> {
                InputConnection connection = getCurrentInputConnection();
                if (connection == null) return;
                if (text.isEmpty()) {
                    connection.commitText("", 1);
                    composing = false;
                    compositionStart = -1;
                } else {
                    connection.setComposingText(text, 1);
                    composing = true;
                }
            });
        }

        // The composing text with the cursor `cursor` characters into it, where the user moved
        // it. Only the end can be said through setComposingText, so the cursor is then placed.
        @JavascriptInterface
        public void setComposingAt(final String text, final int cursor) {
            postInput(() -> {
                InputConnection connection = getCurrentInputConnection();
                if (connection == null) return;
                connection.setComposingText(text, 1);
                composing = true;
                if (cursor < text.length() && compositionStart >= 0) {
                    connection.setSelection(compositionStart + cursor, compositionStart + cursor);
                }
            });
        }

        @JavascriptInterface
        public void commit(final String text) {
            postInput(() -> {
                InputConnection connection = getCurrentInputConnection();
                if (connection == null) return;
                composing = false;
                compositionStart = -1;
                connection.commitText(text, 1);
            });
        }

        // Takes back an autocorrection: if the text before the cursor still ends with what was
        // sent, it is replaced by what had been typed, composing again. Otherwise returns false
        // and changes nothing. It runs on the main thread, after the commits already waiting
        // there, and the page waits for its answer.
        @JavascriptInterface
        public boolean revertLastCommit(final String sent, final String typed) {
            int field = readyGeneration;
            if (field == 0 || passwordField) return false;
            FutureTask<Boolean> task = new FutureTask<>(() -> {
                if (field != readyGeneration) return false;
                InputConnection connection = getCurrentInputConnection();
                if (connection == null || sent.isEmpty() || typed.isEmpty()) return false;
                CharSequence before = connection.getTextBeforeCursor(sent.length(), 0);
                if (before == null || !sent.contentEquals(before)) return false;
                CharSequence selected = connection.getSelectedText(0);
                if (selected != null && selected.length() > 0) return false;
                connection.beginBatchEdit();
                connection.deleteSurroundingText(sent.length(), 0);
                connection.setComposingText(typed, 1);
                connection.endBatchEdit();
                composing = true;
                compositionStart = -1;
                return true;
            });
            main.post(task);
            try {
                return task.get(1, TimeUnit.SECONDS);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            } catch (ExecutionException | TimeoutException unavailable) {
                // The app did not answer: Backspace then deletes as usual.
            }
            task.cancel(false);
            return false;
        }

        // What the app holds before the cursor, or null if it cannot say. The page only checks it
        // for an apostrophe since the last space; it is not stored.
        @JavascriptInterface
        public String textBeforeCursor() {
            int field = readyGeneration;
            if (field == 0 || passwordField) return null;
            InputConnection connection = getCurrentInputConnection();
            if (connection == null) return null;
            CharSequence text = connection.getTextBeforeCursor(CONTEXT_LENGTH, 0);
            return text == null || field != readyGeneration ? null : text.toString();
        }

        @JavascriptInterface
        public void deleteBackward() {
            postInput(() -> sendDownUpKeyEvents(KeyEvent.KEYCODE_DEL));
        }

        @JavascriptInterface
        public void enter() {
            postInput(() -> {
                InputConnection connection = getCurrentInputConnection();
                EditorInfo info = getCurrentInputEditorInfo();
                if (connection == null) return;
                int action = info == null ? EditorInfo.IME_ACTION_NONE : info.imeOptions & EditorInfo.IME_MASK_ACTION;
                boolean plainEnter = info == null
                        || (info.imeOptions & EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0
                        || action == EditorInfo.IME_ACTION_NONE
                        || action == EditorInfo.IME_ACTION_UNSPECIFIED;
                if (plainEnter) sendDownUpKeyEvents(KeyEvent.KEYCODE_ENTER);
                else connection.performEditorAction(action);
            });
        }

        @JavascriptInterface
        public void showKeyboardPicker() {
            main.post(() -> {
                InputMethodManager manager = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                if (manager != null) manager.showInputMethodPicker();
            });
        }
    }
}
