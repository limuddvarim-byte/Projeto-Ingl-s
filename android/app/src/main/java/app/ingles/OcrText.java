package app.ingles;

import com.google.mlkit.vision.text.Text;

import java.util.ArrayList;
import java.util.List;

/** Monta o texto extraído preservando blocos (parágrafos) e linhas. */
public final class OcrText {
    private OcrText() {
    }

    public static String format(Text t) {
        List<List<String>> blocks = new ArrayList<>();
        for (Text.TextBlock b : t.getTextBlocks()) {
            List<String> lines = new ArrayList<>();
            for (Text.Line l : b.getLines()) lines.add(l.getText());
            blocks.add(lines);
        }
        return join(blocks);
    }

    /** Junta linhas de um mesmo bloco; linhas que terminam sem pontuação continuam na mesma frase. */
    public static String join(List<List<String>> blocks) {
        StringBuilder out = new StringBuilder();
        for (List<String> lines : blocks) {
            StringBuilder para = new StringBuilder();
            for (String raw : lines) {
                String line = raw.trim();
                if (line.isEmpty()) continue;
                if (para.length() == 0) para.append(line);
                else if (para.charAt(para.length() - 1) == '-') {
                    para.setLength(para.length() - 1);
                    para.append(line);
                }
                else para.append(endsSentence(para) ? "\n" : " ").append(line);
            }
            if (para.length() == 0) continue;
            if (out.length() > 0) out.append("\n\n");
            out.append(para);
        }
        return out.toString();
    }

    static boolean endsSentence(CharSequence s) {
        char c = s.charAt(s.length() - 1);
        return c == '.' || c == '!' || c == '?' || c == ':' || c == '"' || c == '”';
    }
}
