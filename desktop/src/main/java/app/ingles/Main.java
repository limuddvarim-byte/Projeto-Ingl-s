package app.ingles;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/** Ponto de entrada. Garante uma única instância: se já estiver aberto, só traz a janela para frente. */
public final class Main {
    static final int INSTANCE_PORT = 47231;
    static ServerSocket instanceSocket;

    public static void main(String[] args) {
        try {
            instanceSocket = new ServerSocket(INSTANCE_PORT, 5, InetAddress.getLoopbackAddress());
        } catch (Exception alreadyRunning) {
            try (Socket s = new Socket(InetAddress.getLoopbackAddress(), INSTANCE_PORT);
                 PrintWriter w = new PrintWriter(s.getOutputStream(), true, StandardCharsets.UTF_8)) {
                w.println("show");
                return;
            } catch (Exception ignored) {
                // porta ocupada por outro programa: segue sem instância única
            }
        }
        if (instanceSocket != null) {
            Thread t = new Thread(Main::listen, "instancia-unica");
            t.setDaemon(true);
            t.start();
        }
        App.launchApp(args);
    }

    private static void listen() {
        while (!instanceSocket.isClosed()) {
            try (Socket s = instanceSocket.accept();
                 BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.UTF_8))) {
                if ("show".equals(r.readLine())) App.bringToFront();
            } catch (Exception ignored) {
            }
        }
    }
}
