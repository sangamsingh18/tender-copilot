package com.tendercopilot.app;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.security.KeyStore;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "TenderNative")
public class TenderNativePlugin extends Plugin {
    private static final String KEY = "tender-session-v1";
    private boolean saving = false;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences("secure-session", 0);
    }

    private SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (!store.containsAlias(KEY)) {
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(KEY,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
            generator.generateKey();
        }
        return (SecretKey) store.getKey(KEY, null);
    }

    @PluginMethod
    public void readSession(PluginCall call) {
        String value = "";
        try {
            String stored = prefs().getString("token", "");
            if (!stored.isEmpty()) {
                String[] parts = stored.split(":");
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)));
                value = new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), java.nio.charset.StandardCharsets.UTF_8);
            }
        } catch (Exception e) {
            // Key invalidation means a fresh login, never plaintext fallback.
            prefs().edit().clear().commit();
        }
        JSObject result = new JSObject();
        result.put("token", value);
        call.resolve(result);
    }

    @PluginMethod
    public void writeSession(PluginCall call) {
        try {
            String token = call.getString("token", "");
            SharedPreferences.Editor editor = prefs().edit();
            if (token.isEmpty()) editor.clear();
            else {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, key());
                String encrypted = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" +
                    Base64.encodeToString(cipher.doFinal(token.getBytes(java.nio.charset.StandardCharsets.UTF_8)), Base64.NO_WRAP);
                editor.putString("token", encrypted);
            }
            if (!editor.commit()) throw new Exception("Session storage unavailable");
            call.resolve();
        } catch (Exception e) { call.reject("Could not securely store session", e); }
    }

    private File exportFile(String id) {
        if (id == null || !id.matches("[0-9a-f-]{36}")) throw new IllegalArgumentException("Invalid export");
        return new File(getContext().getCacheDir(), "export-" + id);
    }

    @Override
    public void load() {
        File[] files = getContext().getCacheDir().listFiles();
        if (files != null) for (File file : files) {
            if (file.getName().startsWith("export-")) file.delete();
        }
    }

    @PluginMethod
    public void beginExport(PluginCall call) {
        try {
            String id = UUID.randomUUID().toString();
            if (!exportFile(id).createNewFile()) throw new Exception("Cannot create export");
            JSObject result = new JSObject();
            result.put("id", id);
            call.resolve(result);
        } catch (Exception e) { call.reject("Could not start export", e); }
    }

    @PluginMethod
    public void appendExport(PluginCall call) {
        try (FileOutputStream output = new FileOutputStream(exportFile(call.getString("id")), true)) {
            output.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) { call.reject("Could not write export", e); }
    }

    @PluginMethod
    public void saveExport(PluginCall call) {
        if (saving) { call.reject("Finish the current save first"); return; }
        try {
            if (!exportFile(call.getString("id")).isFile()) throw new Exception("Export missing");
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(call.getString("mimeType", "application/octet-stream").split(";")[0]);
            intent.putExtra(Intent.EXTRA_TITLE, call.getString("filename", "export").replaceAll("[/\\\\]", "_"));
            saving = true;
            startActivityForResult(call, intent, "exportSaved");
        } catch (Exception e) { saving = false; call.reject("Could not open file picker", e); }
    }

    @ActivityCallback
    private void exportSaved(PluginCall call, ActivityResult result) {
        saving = false;
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Save cancelled");
            return;
        }
        // Copy on a worker thread; large documents must not freeze the UI.
        new Thread(() -> {
            try (FileInputStream input = new FileInputStream(exportFile(call.getString("id")));
                 OutputStream output = getContext().getContentResolver().openOutputStream(result.getData().getData())) {
                if (output == null) throw new Exception("Destination unavailable");
                byte[] buffer = new byte[65536];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                output.flush();
                call.resolve();
            } catch (Exception e) { call.reject("Could not save file", e); }
        }, "tender-export").start();
    }

    @PluginMethod
    public void discardExport(PluginCall call) {
        try { exportFile(call.getString("id")).delete(); call.resolve(); }
        catch (Exception e) { call.reject("Could not clean export", e); }
    }

    @PluginMethod
    public void minimize(PluginCall call) {
        getActivity().runOnUiThread(() -> { getActivity().moveTaskToBack(true); call.resolve(); });
    }
}
