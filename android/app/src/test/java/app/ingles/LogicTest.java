package app.ingles;

import org.json.JSONObject;
import org.junit.Test;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import app.ingles.tracker.TrackerEngine;

import static org.junit.Assert.*;

public class LogicTest {
    @Test
    public void ocrJuntaLinhasDaMesmaFrase() {
        List<List<String>> blocks = Arrays.asList(
                Arrays.asList("I can't believe you", "did that again.", "Seriously?"),
                Collections.singletonList("Break a leg!"),
                Arrays.asList("extra-", "ordinary thing"));
        assertEquals("I can't believe you did that again.\nSeriously?\n\nBreak a leg!\n\nextraordinary thing", OcrText.join(blocks));
    }

    @Test
    public void nomesDeArquivoSeguros() {
        assertEquals("blob_a_1_.._x.dat", Storage.fileName("blob:a_1/../x"));
    }

    @Test
    public void mergeDeSessoesFicaComAMaisNova() throws Exception {
        JSONObject doc = new JSONObject();
        JSONObject a = new JSONObject().put("id", "s1").put("seconds", 10).put("updatedAt", 5);
        JSONObject b = new JSONObject().put("id", "s1").put("seconds", 30).put("updatedAt", 9);
        JSONObject old = new JSONObject().put("id", "s1").put("seconds", 1).put("updatedAt", 1);
        Storage.mergeSessions(doc, Collections.singletonList(a));
        Storage.mergeSessions(doc, Collections.singletonList(b));
        Storage.mergeSessions(doc, Collections.singletonList(old));
        assertEquals(30, doc.getJSONObject("sessions").getJSONObject("s1").getInt("seconds"));
        assertTrue(doc.has("phrases") && doc.has("settings"));
    }

    @Test
    public void pacotesDeStreaming() {
        assertEquals("netflix", TrackerEngine.PACKAGES.get("com.netflix.mediaclient"));
        assertEquals("youtube", TrackerEngine.PACKAGES.get("com.google.android.youtube"));
        assertTrue(TrackerEngine.isStreaming("com.wbd.stream"));
        assertFalse(TrackerEngine.isStreaming("com.instagram.android"));
    }
}
