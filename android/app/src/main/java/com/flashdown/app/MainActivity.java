package com.flashdown.app;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {
    private String pendingShareText = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        captureShareIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureShareIntent(intent);
        dispatchPendingShare();
    }

    @Override
    public void onResume() {
        super.onResume();
        if (pendingShareText != null && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().postDelayed(this::dispatchPendingShare, 600);
        }
    }

    private void captureShareIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String type = intent.getType();
        if (Intent.ACTION_SEND.equals(action) && "text/plain".equals(type)) {
            String text = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (text != null && !text.trim().isEmpty()) {
                pendingShareText = text.trim();
            }
        }
    }

    private void dispatchPendingShare() {
        if (pendingShareText == null || getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;
        String textToSend = pendingShareText;
        pendingShareText = null;
        String encoded = URLEncoder.encode(textToSend, StandardCharsets.UTF_8).replace("+", "%20");
        String targetPath = "/share-target?text=" + encoded;
        String js = "window.location.assign('" + targetPath + "');";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }
}
