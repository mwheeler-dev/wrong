package com.wrongapp.mobile;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;

/** Save only to the destination explicitly chosen by the player. No storage permission. */
@CapacitorPlugin(name = "WrongImageExport")
public class WrongImageExportPlugin extends Plugin {
    @PluginMethod
    public void saveImage(PluginCall call) {
        String data = call.getString("data");
        String filename = call.getString("filename", "wrong-receipt.png");
        if (data == null || data.length() > 35_000_000 || !filename.matches("wrong-[a-z0-9-]+\\.png")) {
            call.reject("Invalid PNG export.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("image/png");
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        startActivityForResult(call, intent, "saveImageResult");
    }

    @ActivityCallback
    private void saveImageResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) { call.reject("No save destination selected."); return; }
        getBridge().execute(() -> {
            try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "w")) {
                if (output == null) throw new java.io.IOException("Could not open save destination.");
                byte[] png = Base64.decode(call.getString("data"), Base64.DEFAULT);
                output.write(png);
                output.flush();
                call.resolve(new JSObject().put("saved", true).put("uri", uri.toString()));
            } catch (Exception error) {
                call.reject("Could not save image. Please try another destination.", error);
            }
        });
    }
}
