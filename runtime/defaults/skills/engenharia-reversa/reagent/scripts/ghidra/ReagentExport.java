// ReAgent Ghidra headless script: export program metadata (functions/imports/strings) as TSV + JSON.
// Usage (postScript args): <outDir>
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.address.AddressIterator;
import ghidra.program.model.listing.Data;
import ghidra.program.model.listing.DataIterator;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionManager;
import ghidra.program.model.listing.Listing;
import ghidra.program.model.symbol.ExternalLocation;
import ghidra.program.model.symbol.Symbol;
import ghidra.program.model.symbol.SymbolTable;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

public class ReagentExport extends GhidraScript {

    private static String esc(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\t", "\\t")
                .replace("\r", "\\r").replace("\n", "\\n");
    }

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

    private static PrintWriter open(File dir, String name) throws Exception {
        return new PrintWriter(new OutputStreamWriter(
                new FileOutputStream(new File(dir, name)), StandardCharsets.UTF_8));
    }

    @Override
    public void run() throws Exception {
        String[] args = getScriptArgs();
        File out = new File(args.length > 0 ? args[0] : "reagent_export");
        if (!out.isAbsolute()) out = new File(System.getProperty("user.dir"), out.getAbsolutePath());
        Files.createDirectories(out.toPath());

        Address imageBaseAddr = currentProgram.getImageBase();
        long imageBase = imageBaseAddr.getOffset();
        FunctionManager fm = currentProgram.getFunctionManager();
        Listing lst = currentProgram.getListing();
        SymbolTable st = currentProgram.getSymbolTable();

        // Functions: entry, rva, body_size, name
        int funcCount = 0;
        long minAddr = Long.MAX_VALUE, maxAddr = 0;
        try (PrintWriter w = open(out, "functions.tsv")) {
            w.println("#entry\trva\tsize\tname");
            for (Function f : fm.getFunctions(true)) {
                Address entry = f.getEntryPoint();
                long off = entry.getOffset();
                long rva = off - imageBase;
                long sz = f.getBody().getNumAddresses();
                w.println(entry + "\t0x" + Long.toHexString(rva) + "\t" + sz + "\t" + esc(f.getName()));
                funcCount++;
                if (off < minAddr) minAddr = off;
                if (off > maxAddr) maxAddr = off;
            }
        }

        // Imports / external symbols: slot, name, library
        int impCount = 0;
        try (PrintWriter w = open(out, "imports.tsv")) {
            w.println("#slot\tname\tlibrary");
            for (Symbol s : st.getExternalSymbols()) {
                ExternalLocation el = currentProgram.getExternalManager().getExternalLocation(s);
                String lib = el == null ? "" : el.getLibraryName();
                String slot = "";
                try {
                    Address a = s.getAddress();
                    if (a != null) slot = a.toString();
                } catch (Throwable ignored) {
                }
                w.println(esc(slot) + "\t" + esc(s.getName()) + "\t" + esc(lib));
                impCount++;
            }
        }

        // Strings (defined data with a string value): address, value
        int strCount = 0;
        try (PrintWriter w = open(out, "strings.tsv")) {
            w.println("#address\tvalue");
            DataIterator di = lst.getDefinedData(true);
            while (di.hasNext() && !monitor.isCancelled()) {
                Data d = di.next();
                if (!d.hasStringValue()) continue;
                Object v = d.getValue();
                String sv = v == null ? "" : v.toString();
                w.println(d.getAddress() + "\t" + esc(sv));
                strCount++;
            }
        }

        String execPath = "";
        String execSha = "";
        String execMd5 = "";
        try { execPath = currentProgram.getExecutablePath() == null ? "" : currentProgram.getExecutablePath(); } catch (Throwable ignored) {
        }
        try { execSha = currentProgram.getExecutableSHA256() == null ? "" : currentProgram.getExecutableSHA256(); } catch (Throwable ignored) {
        }
        try { execMd5 = currentProgram.getExecutableMD5() == null ? "" : currentProgram.getExecutableMD5(); } catch (Throwable ignored) {
        }

        String lang = "";
        String compiler = "";
        try { lang = currentProgram.getLanguageID().toString(); } catch (Throwable ignored) {
        }
        try { compiler = currentProgram.getCompilerSpec().getCompilerSpecID().toString(); } catch (Throwable ignored) {
        }

        String json = "{\n"
                + "  \"program\": " + jstr(currentProgram.getName()) + ",\n"
                + "  \"image_base\": \"0x" + Long.toHexString(imageBase) + "\",\n"
                + "  \"min_address\": \"" + (funcCount > 0 ? "0x" + Long.toHexString(minAddr) : "") + "\",\n"
                + "  \"max_address\": \"" + (funcCount > 0 ? "0x" + Long.toHexString(maxAddr) : "") + "\",\n"
                + "  \"functions\": " + funcCount + ",\n"
                + "  \"imports\": " + impCount + ",\n"
                + "  \"strings\": " + strCount + ",\n"
                + "  \"language\": " + jstr(lang) + ",\n"
                + "  \"compiler\": " + jstr(compiler) + ",\n"
                + "  \"executable_path\": " + jstr(execPath) + ",\n"
                + "  \"executable_sha256\": " + jstr(execSha) + ",\n"
                + "  \"executable_md5\": " + jstr(execMd5) + "\n"
                + "}\n";
        Files.write(Paths.get(out.getAbsolutePath(), "summary.json"), json.getBytes(StandardCharsets.UTF_8));
        println("ReagentExport: program=" + currentProgram.getName() + " base=0x" + Long.toHexString(imageBase)
                + " functions=" + funcCount + " imports=" + impCount + " strings=" + strCount
                + " out=" + out.getAbsolutePath());
    }
}
