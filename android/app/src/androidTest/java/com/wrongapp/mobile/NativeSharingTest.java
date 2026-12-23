package com.wrongapp.mobile;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import androidx.test.uiautomator.Until;
import android.os.SystemClock;
import android.net.Uri;
import java.io.InputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;
import org.json.JSONTokener;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Real system pickers and native bridge; no login or production data mutations. */
@RunWith(AndroidJUnit4.class)
public class NativeSharingTest {
    private static final String PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jfWQAAAAASUVORK5CYII=";
    private String js(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> value = new AtomicReference<>();
        scenario.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(script, result -> { value.set(result); latch.countDown(); }));
        assertTrue("WebView responded", latch.await(10, TimeUnit.SECONDS));
        return value.get();
    }
    private void waitJs(ActivityScenario<MainActivity> scenario, String condition) throws Exception {
        long end = SystemClock.elapsedRealtime() + 45000;
        while (SystemClock.elapsedRealtime() < end) {
            if ("true".equals(js(scenario, "Boolean(" + condition + ")"))) return;
            SystemClock.sleep(150);
        }
        fail("Timed out waiting for " + condition);
    }
    private void ready(ActivityScenario<MainActivity> scenario) throws Exception {
        waitJs(scenario, "document.readyState==='complete' && window.Capacitor && window.Capacitor.nativePromise");
    }
    private void save(ActivityScenario<MainActivity> scenario) throws Exception {
        js(scenario, "window.__qaSave=null;window.Capacitor.nativePromise('WrongImageExport','saveImage',{data:'" + PNG + "',filename:'wrong-qa-receipt.png'}).then(r=>window.__qaSave=r).catch(e=>window.__qaSave={error:e.message});");
    }
    @Test public void savePickerCancellationIsRecoverable() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            ready(scenario); save(scenario);
            UiDevice device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
            assertTrue(device.wait(Until.hasObject(By.text(Pattern.compile("Save", Pattern.CASE_INSENSITIVE))), 15000));
            device.pressBack(); waitJs(scenario, "window.__qaSave!==null");
            assertEquals("false", js(scenario, "window.__qaSave.saved"));
        }
    }
    @Test public void chosenDestinationReceivesActualPngBytes() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            ready(scenario); save(scenario);
            UiDevice device = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
            UiObject2 button = device.wait(Until.findObject(By.text(Pattern.compile("Save", Pattern.CASE_INSENSITIVE))),15000);
            assertNotNull("System save control",button); button.click();
            waitJs(scenario,"window.__qaSave!==null");
            assertEquals("true",js(scenario,"window.__qaSave.saved"));
            String uri=(String)new JSONTokener(js(scenario,"window.__qaSave.uri")).nextValue();
            AtomicReference<byte[]> bytes=new AtomicReference<>();
            scenario.onActivity(a->{try(InputStream stream=a.getContentResolver().openInputStream(Uri.parse(uri))){bytes.set(stream.readAllBytes());}catch(Exception e){throw new AssertionError(e);}});
            assertNotNull(bytes.get()); assertTrue(bytes.get().length>8);
            assertEquals(137,bytes.get()[0]&255);assertEquals('P',bytes.get()[1]);assertEquals('N',bytes.get()[2]);assertEquals('G',bytes.get()[3]);
        }
    }
    @Test public void nativeShareSheetOpensAndCancels() throws Exception {
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
            ready(scenario);
            js(scenario,"window.__qaShare='pending';window.Capacitor.nativePromise('Filesystem','writeFile',{directory:'CACHE',path:'wrong-qa-share.png',data:'"+PNG+"'}).then(r=>window.Capacitor.nativePromise('Share','share',{files:[r.uri],title:'QA receipt',dialogTitle:'Send the receipts'})).then(()=>window.__qaShare='shared').catch(e=>window.__qaShare=/cancel/i.test(e.message)?'cancelled':'error:'+e.message);");
            UiDevice device=UiDevice.getInstance(InstrumentationRegistry.getInstrumentation());
            long end=SystemClock.elapsedRealtime()+15000;String foreground="";
            while(SystemClock.elapsedRealtime()<end){foreground=device.getCurrentPackageName();if("android".equals(foreground)||(foreground!=null&&foreground.contains("intentresolver")))break;SystemClock.sleep(150);}
            assertTrue("Android share sheet is foreground", "android".equals(foreground)||(foreground!=null&&foreground.contains("intentresolver")));
            device.pressBack();waitJs(scenario,"window.__qaShare!=='pending'");
            assertEquals("\"cancelled\"",js(scenario,"window.__qaShare"));
        }
    }
    @Test public void missingFirebaseConfigurationIsReportedWithoutRegistration() throws Exception {
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(MainActivity.class)){
            ready(scenario);
            js(scenario,"window.__qaPush=null;window.Capacitor.nativePromise('WrongPushConfiguration','isConfigured',{}).then(r=>window.__qaPush=r).catch(e=>window.__qaPush={error:e.message});");
            waitJs(scenario,"window.__qaPush!==null");
            assertEquals("false",js(scenario,"window.__qaPush.configured"));
            scenario.moveToState(androidx.lifecycle.Lifecycle.State.CREATED);
            scenario.moveToState(androidx.lifecycle.Lifecycle.State.RESUMED);
            ready(scenario);
        }
    }
    @Test public void coldStartRetainsAppLinkDestination() throws Exception {
        android.content.Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
        android.content.Intent intent=new android.content.Intent(android.content.Intent.ACTION_VIEW,Uri.parse("https://www.wrong-app.com/about?from=qa"),context,MainActivity.class);
        try(ActivityScenario<MainActivity> scenario=ActivityScenario.launch(intent)){
            ready(scenario);
            scenario.onActivity(a -> assertEquals("https://www.wrong-app.com/about?from=qa", a.getBridge().getIntentUri().toString()));
            // A remote document can finish navigation after the initial bridge is ready.
            // Reissue this read-only native call rather than losing a callback with that document.
            String result="null";
            long deadline=SystemClock.elapsedRealtime()+45000;
            while(SystemClock.elapsedRealtime()<deadline){
                js(scenario,"window.__qaLaunch=null;window.Capacitor.nativePromise('App','getLaunchUrl',{}).then(r=>window.__qaLaunch=r.url).catch(e=>window.__qaLaunch='error:'+e.message);");
                SystemClock.sleep(250);
                result=js(scenario,"window.__qaLaunch");
                if("\"https://www.wrong-app.com/about?from=qa\"".equals(result))return;
            }
            assertEquals("Native App.getLaunchUrl after document navigation", "\"https://www.wrong-app.com/about?from=qa\"",result);
        }
    }

}
