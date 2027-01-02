// ReAgent Ghidra headless script: decompile target functions (RVA or VA) read-only.
// Usage (postScript args): <outDir> <targetsFile>
// targetsFile: one or more hex targets per line separated by whitespace or commas; '#' starts a comment.
// Output: <rva_hex>.c per target + decompile_summary.json
import ghidra.app.decompiler.DecompInterface;
import ghidra.app.decompiler.DecompileOptions;
import ghidra.app.decompiler.DecompileResults;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.address.AddressSpace;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionManager;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

public class ReagentDecomp extends GhidraScript {

    private static String jstr(String s) {
        if (s == null) return "\"\"";
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '\\': sb.append("\\\\"); break;
                case '"': sb.append("\\\""); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
            }
        }
        sb.append('"');
        return sb.toString();
    }

    @Override
    public void run() throws Exception {
        String[] args = getScriptArgs();
        if (args.length < 2) {
            println("ReagentDecomp: usage <outDir> <targetsFile>");
            return;
        }
        File out = new File(args[0]);
        if (!out.isAbsolute()) out = new File(System.getProperty("user.dir"), out.getAbsolutePath());
        Files.createDirectories(out.toPath());
        Path targetsFile = Paths.get(args[1]);
        if (!Files.exists(targetsFile)) {
            println("ReagentDecomp: targets file not found: " + targetsFile);
            return;
        }

        long base = currentProgram.getImageBase().getOffset();
        AddressSpace sp = currentProgram.getAddressFactory().getDefaultAddressSpace();
        FunctionManager fm = currentProgram.getFunctionManager();

        DecompInterface ifc = new DecompInterface();
        ifc.toggleCCode(true);
        ifc.toggleSyntaxTree(true);
        ifc.setOptions(new DecompileOptions());
        boolean opened = ifc.openProgram(currentProgram);
        if (!opened) {
            println("ReagentDecomp: openProgram failed");
            return;
        }

        int ok = 0, fail = 0, missing = 0, bad = 0;
        List<String> entries = new ArrayList<>();
        for (String rawLine : Files.readAllLines(targetsFile, StandardCharsets.UTF_8)) {
            String line = rawLine;
            int hash = line.indexOf('#');
            if (hash >= 0) line = line.substring(0, hash);
            line = line.trim();
            if (line.isEmpty()) continue;
            for (String tok : line.split("[\\s,]+")) {
                if (tok.isEmpty()) continue;
                long value;
                try {
                    String t = tok;
                    if (t.startsWith("0x") || t.startsWith("0X")) t = t.substring(2);
                    value = Long.parseUnsignedLong(t, 16);
                } catch (NumberFormatException e) {
                    bad++;
                    entries.add("    {\"target\": " + jstr(tok) + ", \"ok\": false, \"error\": \"bad hex\"}");
                    continue;
                }
                // Treat values inside the program range as virtual addresses; otherwise as RVA from image base.
                long va = value;
                if (value < base || value > base + 0x1000000000L) {
                    va = base + value;
                }
                long rva = va - base;
                String stem = Long.toHexString(rva);
                String vaHex = "0x" + Long.toHexString(va);
                Address a = sp.getAddress(va);
                Function f = a == null ? null : fm.getFunctionContaining(a);
                if (f == null) {
                    missing++;
                    println("ReagentDecomp: no function at 0x" + Long.toHexString(value) + " (va " + vaHex + ")");
                    entries.add("    {\"target\": " + jstr(tok) + ", \"rva\": \"0x" + stem + "\", \"va\": \""
                            + vaHex + "\", \"ok\": false, \"error\": \"no function containing address\"}");
                    continue;
                }
                DecompileResults res = ifc.decompileFunction(f, 120, monitor);
                StringBuilder sb = new StringBuilder();
                sb.append("// ReAgent/Ghidra decompile: ").append(f.getName()).append("\n");
                sb.append("// RVA 0x").append(stem).append(" VA ").append(vaHex)
                  .append(" entry ").append(f.getEntryPoint())
                  .append(" body_size ").append(f.getBody().getNumAddresses()).append("\n");
                boolean good = res != null && res.decompileCompleted();
                String err = "";
                if (good) {
                    String code = res.getDecompiledFunction().getC();
                    sb.append(code == null ? "" : code).append("\n");
                    ok++;
                } else {
                    err = res == null ? "null decompile result"
                            : (res.getErrorMessage() == null ? "decompile failed" : res.getErrorMessage());
                    sb.append("// DECOMP_FAILED: ").append(err).append("\n");
                    fail++;
                }
                String fname = stem + ".c";
                Files.write(Paths.get(out.getAbsolutePath(), fname), sb.toString().getBytes(StandardCharsets.UTF_8));
                entries.add("    {\"target\": " + jstr(tok) + ", \"rva\": \"0x" + stem + "\", \"va\": \""
                        + vaHex + "\", \"function\": " + jstr(f.getName())
                        + ", \"file\": " + jstr(fname) + ", \"ok\": " + good
                        + ", \"error\": " + jstr(err) + "}");
            }
        }
        ifc.dispose();

        String json = "{\n"
                + "  \"program\": " + jstr(currentProgram.getName()) + ",\n"
                + "  \"image_base\": \"0x" + Long.toHexString(base) + "\",\n"
                + "  \"ok\": " + ok + ",\n"
                + "  \"failed\": " + fail + ",\n"
                + "  \"missing\": " + missing + ",\n"
                + "  \"bad\": " + bad + ",\n"
                + "  \"results\": [\n" + String.join(",\n", entries) + (entries.isEmpty() ? "" : "\n") + "  ]\n"
                + "}\n";
        Files.write(Paths.get(out.getAbsolutePath(), "decompile_summary.json"), json.getBytes(StandardCharsets.UTF_8));
        println("ReagentDecomp: ok=" + ok + " fail=" + fail + " missing=" + missing + " bad=" + bad
                + " out=" + out.getAbsolutePath());
    }
}
