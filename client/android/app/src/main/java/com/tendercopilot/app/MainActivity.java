package com.tendercopilot.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(TenderNativePlugin.class);
        super.onCreate(savedInstanceState);
        if (bridge == null) return;
        EdgeToEdge.enable(this);
        // Capacitor SystemBars applies native bar, cutout and IME insets.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                bridge.getWebView().evaluateJavascript("window.dispatchEvent(new Event('android-back'))", null);
            }
        });
    }
}
