package com.wrongapp.mobile;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WrongImageExportPlugin.class);
        registerPlugin(WrongPushConfigurationPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
