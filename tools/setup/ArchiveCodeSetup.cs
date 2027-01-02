// Archive Code Setup - instalador do Archive Code (OpenCode modificado + VPN universal).
// Compilado por tools/build-setup.cjs com o csc.exe do .NET Framework 4.x (C# 5).
// Uso: ArchiveCode-Setup.exe [/dir=<pasta>] [/silent] [/no-shortcuts] [/no-launch] [/no-defender] [/no-arsenal] [/wait-pid=<pid>] [/log=<arquivo>]
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Archive Code Setup")]
[assembly: AssemblyProduct("Archive Code")]
[assembly: AssemblyDescription("Instalador do Archive Code: OpenCode modificado + VPN universal")]
[assembly: AssemblyCompany("Archive Code")]
[assembly: AssemblyVersion("2.21.0.0")]
[assembly: AssemblyFileVersion("2.21.0.0")]
[assembly: AssemblyInformationalVersion("2.21.0")]

namespace ArchiveSetup
{
    internal sealed class SetupOptions
    {
        public string InstallDir;
        public bool Silent;
        public bool NoShortcuts;
        public bool NoLaunch;
        public bool NoDefender;
        public bool NoArsenal;
        public string LogFile;
        public int WaitPid;
    }

    internal static class Program
    {
        public const string Version = "2.21.0";
        public const string ResourceName = "payload.zip";

        [STAThread]
        private static int Main(string[] args)
        {
            SetupOptions options;
            try
            {
                options = ParseArgs(args);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("erro: " + ex.Message);
                return 2;
            }

            if (options.Silent)
            {
                try
                {
                    Installer.Run(options, delegate(int percent, string text)
                    {
                        if (options.LogFile != null && percent >= 0) LogLine(options.LogFile, "progresso " + percent + "%");
                        if (options.LogFile != null && percent < 0 && text != null) LogLine(options.LogFile, text);
                    });
                    if (options.LogFile != null) LogLine(options.LogFile, "resultado=ok");
                    return 0;
                }
                catch (Exception ex)
                {
                    if (options.LogFile != null) LogLine(options.LogFile, "resultado=erro " + ex.Message);
                    Console.Error.WriteLine("erro: " + ex.Message);
                    return 1;
                }
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (SetupForm form = new SetupForm(options))
            {
                Application.Run(form);
                return form.ExitCode;
            }
        }

        private static SetupOptions ParseArgs(string[] args)
        {
            string defaultDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "ArchiveOpencode");
            SetupOptions o = new SetupOptions();
            o.InstallDir = defaultDir;
            foreach (string raw in args)
            {
                if (string.IsNullOrEmpty(raw)) continue;
                string a = raw.Trim().Trim('"');
                if (a.Equals("/silent", StringComparison.OrdinalIgnoreCase) || a.Equals("--silent", StringComparison.OrdinalIgnoreCase)) o.Silent = true;
                else if (a.Equals("/no-shortcuts", StringComparison.OrdinalIgnoreCase)) o.NoShortcuts = true;
                else if (a.Equals("/no-launch", StringComparison.OrdinalIgnoreCase)) o.NoLaunch = true;
                else if (a.Equals("/no-defender", StringComparison.OrdinalIgnoreCase)) o.NoDefender = true;
                else if (a.Equals("/no-arsenal", StringComparison.OrdinalIgnoreCase)) o.NoArsenal = true;
                else if (a.StartsWith("/dir=", StringComparison.OrdinalIgnoreCase)) o.InstallDir = a.Substring(5).Trim('"');
                else if (a.StartsWith("--dir=", StringComparison.OrdinalIgnoreCase)) o.InstallDir = a.Substring(6).Trim('"');
                else if (a.StartsWith("/log=", StringComparison.OrdinalIgnoreCase)) o.LogFile = a.Substring(5).Trim('"');
                else if (a.StartsWith("/wait-pid=", StringComparison.OrdinalIgnoreCase))
                {
                    int pid;
                    if (!int.TryParse(a.Substring(10).Trim('"'), out pid) || pid <= 0) throw new ArgumentException("pid invalido em " + raw);
                    o.WaitPid = pid;
                }
                else throw new ArgumentException("argumento desconhecido: " + raw);
            }
            if (string.IsNullOrWhiteSpace(o.InstallDir)) throw new ArgumentException("diretorio de instalacao vazio");
            return o;
        }

        internal static void LogLine(string file, string line)
        {
            if (string.IsNullOrEmpty(file)) return;
            try
            {
                string dir = Path.GetDirectoryName(Path.GetFullPath(file));
                if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                File.AppendAllText(file, line + Environment.NewLine, System.Text.Encoding.UTF8);
            }
            catch { }
        }
    }

    internal static class Installer
    {
        private static readonly string[] RequiredFiles = new string[]
        {
            "electron\\ArchiveCode.exe",
            "electron\\resources\\opencode-cli.exe",
            "runtime\\node.exe",
            "runtime\\warp.cjs",
            "runtime\\screen-stream.cjs",
            "runtime\\archive-mcp.cjs",
            "runtime\\archive-skills.cjs",
            "runtime\\plugins\\archive-agents-control.js",
            "runtime\\defaults\\agents\\master.md",
            "runtime\\defaults\\agents\\analisador.md",
            "runtime\\defaults\\agents\\roteirista.md",
            "runtime\\defaults\\agents\\pesquisador.md",
            "runtime\\defaults\\agents\\diretor-criativo.md",
            "runtime\\defaults\\agents\\storyboard.md",
            "runtime\\defaults\\agents\\prompt-visual.md",
            "runtime\\defaults\\agents\\gerador-imagens.md",
            "runtime\\defaults\\agents\\animador.md",
            "runtime\\defaults\\agents\\locutor.md",
            "runtime\\defaults\\agents\\trilha-sonora.md",
            "runtime\\defaults\\agents\\editor-video.md",
            "runtime\\defaults\\agents\\legendas.md",
            "runtime\\defaults\\agents\\renderizador.md",
            "runtime\\defaults\\agents\\publicador.md",
            "runtime\\defaults\\agents\\programador.md",
            "runtime\\defaults\\agents\\designer-ui.md",
            "runtime\\defaults\\agents\\redator.md",
            "runtime\\defaults\\agents\\revisor.md",
            "runtime\\defaults\\agents\\seguranca-re.md",
            "runtime\\defaults\\skills\\computer-use\\SKILL.md",
            "runtime\\arsenal.cjs",
            "runtime\\arsenal-setup.cjs",
            "runtime\\defaults\\arsenal.json",
            "runtime\\defender-exclusion.ps1",
            "uninstall.exe"
        };

        // Chave em HKCU (instalacao por usuario) exibida em Aplicativos / Programas e Recursos.
        internal const string UninstallKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\ArchiveCode";

        private static string Mb(long bytes)
        {
            return (bytes / (1024.0 * 1024.0)).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + " MB";
        }

        public static void Run(SetupOptions options, Action<int, string> progress)
        {
            string installDir = Path.GetFullPath(options.InstallDir).TrimEnd('\\', '/');
            if (File.Exists(installDir)) throw new InvalidOperationException("O destino e um arquivo: " + installDir);
            Directory.CreateDirectory(installDir);

            string root = Path.GetPathRoot(installDir);
            if (string.IsNullOrEmpty(root)) throw new InvalidOperationException("Destino sem unidade: " + installDir);

            long total = 0;
            using (Stream resource = Assembly.GetExecutingAssembly().GetManifestResourceStream(Program.ResourceName))
            {
                if (resource == null) throw new InvalidOperationException("Payload ausente no instalador (payload.zip).");
                using (ZipArchive zip = new ZipArchive(resource, ZipArchiveMode.Read, false))
                {
                    int fileCount = 0;
                    foreach (ZipArchiveEntry entry in zip.Entries)
                    {
                        if (entry.FullName.EndsWith("/", StringComparison.Ordinal)) continue;
                        total += entry.Length;
                        fileCount++;
                    }
                    long required = total + 96L * 1024 * 1024;
                    long available = new DriveInfo(root).AvailableFreeSpace;
                    if (available < required)
                    {
                        throw new InvalidOperationException("Espaco insuficiente em " + root + ": livre " + Mb(available) + ", necessario " + Mb(required) + ".");
                    }

                    progress(-1, "Preparando " + installDir + "...");
                    WaitForPid(options.WaitPid, progress);
                    StopRunning(installDir, progress);
                    progress(0, "Extraindo " + fileCount + " arquivos (" + Mb(total) + ")...");

                    long done = 0;
                    int lastPercent = -1;
                    int lastTick = 0;
                    foreach (ZipArchiveEntry entry in zip.Entries)
                    {
                        string name = entry.FullName.Replace('/', '\\');
                        string dest = Path.GetFullPath(Path.Combine(installDir, name));
                        if (!dest.StartsWith(installDir + "\\", StringComparison.OrdinalIgnoreCase))
                        {
                            throw new InvalidOperationException("Entrada invalida no payload: " + entry.FullName);
                        }
                        if (name.EndsWith("\\", StringComparison.Ordinal))
                        {
                            Directory.CreateDirectory(dest);
                            continue;
                        }
                        string parent = Path.GetDirectoryName(dest);
                        if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
                        if (File.Exists(dest)) File.SetAttributes(dest, FileAttributes.Normal);
                        entry.ExtractToFile(dest, true);
                        done += entry.Length;
                        int percent = total > 0 ? (int)(done * 100L / total) : 100;
                        int tick = Environment.TickCount;
                        if (percent != lastPercent && (tick - lastTick > 150 || percent == 100))
                        {
                            lastPercent = percent;
                            lastTick = tick;
                            progress(percent, "Extraindo... " + percent + "% (" + Mb(done) + " de " + Mb(total) + ")");
                        }
                    }
                    if (lastPercent != 100) progress(100, "Extraindo... 100% (" + Mb(total) + " de " + Mb(total) + ")");
                }
            }

            foreach (string rel in RequiredFiles)
            {
                string file = Path.Combine(installDir, rel);
                if (!File.Exists(file)) throw new InvalidOperationException("Instalacao incompleta: arquivo ausente " + rel);
            }

            List<string> notes = new List<string>();
            if (options.NoShortcuts)
            {
                notes.Add("Atalhos: ignorados (/no-shortcuts)");
            }
            else
            {
                try
                {
                    CreateShortcuts(installDir);
                    notes.Add("Atalhos: Area de Trabalho e Menu Iniciar");
                }
                catch (Exception ex)
                {
                    notes.Add("Atalhos: falha (" + ex.Message + ")");
                }
            }

            notes.Add(RegisterUninstall(installDir, total));

            if (!options.NoDefender)
            {
                string defenderNote = ApplyDefenderExclusions(installDir, progress);
                notes.Add(defenderNote);
                if (options.LogFile != null) Program.LogLine(options.LogFile, "defender: " + defenderNote);
            }
            if (!options.NoArsenal)
            {
                string arsenalNote = InstallArsenal(installDir, progress);
                notes.Add(arsenalNote);
                if (options.LogFile != null) Program.LogLine(options.LogFile, "arsenal: " + arsenalNote);
            }

            progress(100, "Instalado em " + installDir + " (" + Mb(new DriveInfo(root).AvailableFreeSpace) + " livres)");
            foreach (string note in notes)
            {
                progress(-1, note);
                if (options.LogFile != null) Program.LogLine(options.LogFile, "nota " + note);
            }
            if (options.LogFile != null)
            {
                Program.LogLine(options.LogFile, "instalacao=" + installDir);
                Program.LogLine(options.LogFile, "versoes=" + Program.Version);
                Program.LogLine(options.LogFile, "notas=" + string.Join(" | ", notes.ToArray()));
            }
        }

        private static string QuoteArg(string value)
        {
            return "\"" + (value ?? "").Replace("\"", "\\\"") + "\"";
        }

        private static string DefenderMarkerPath()
        {
            return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "ai.archive.desktop", "archive-defender.json");
        }

        private static bool DefenderAlreadyApplied()
        {
            try
            {
                string marker = DefenderMarkerPath();
                if (!File.Exists(marker)) return false;
                return Regex.IsMatch(File.ReadAllText(marker), "\"applied\"\\s*:\\s*true");
            }
            catch { return false; }
        }

        // Adiciona as pastas do Archive Code as exclusoes do Defender pelo helper oficial do
        // app. O helper pede UAC e abre um console visivel com o progresso da alteracao;
        // cancelar ou falhar nao cancela a instalacao (da para aplicar depois em Preferencias).
        private static string ApplyDefenderExclusions(string installDir, Action<int, string> progress)
        {
            if (DefenderAlreadyApplied()) return "Defender: exclusoes ja aplicadas";
            string helper = Path.Combine(installDir, "runtime", "defender-exclusion.ps1");
            if (!File.Exists(helper)) return "Defender: helper ausente";
            progress(-1, "Aguardando a confirmacao do UAC para excluir o Archive Code do Windows Defender...");
            string temp = Path.Combine(Path.GetTempPath(), "archive-setup-defender-" + Guid.NewGuid().ToString("N") + ".json");
            try
            {
                string args = "-NoLogo -NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -File "
                    + QuoteArg(helper) + " -Install " + QuoteArg(installDir) + " -JsonOut " + QuoteArg(temp);
                ProcessStartInfo psi = new ProcessStartInfo("powershell.exe", args);
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.WorkingDirectory = installDir;
                int code = -1;
                using (Process p = Process.Start(psi))
                {
                    if (p == null) return "Defender: nao foi possivel iniciar o PowerShell";
                    if (p.WaitForExit(240000)) code = p.ExitCode;
                    else { try { p.Kill(); } catch { } }
                }
                string json = File.Exists(temp) ? File.ReadAllText(temp) : "";
                if (Regex.IsMatch(json, "\"ok\"\\s*:\\s*true"))
                {
                    try
                    {
                        string marker = DefenderMarkerPath();
                        string dir = Path.GetDirectoryName(marker);
                        if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                        string body = "{\"applied\":true,\"at\":\"" + DateTime.UtcNow.ToString("o", CultureInfo.InvariantCulture) + "\",\"source\":\"setup\"}";
                        File.WriteAllText(marker, body, new UTF8Encoding(false));
                    }
                    catch { }
                    return "Defender: exclusoes aplicadas";
                }
                if (code == 2) return "Defender: UAC cancelado ou negado (aplique depois em Preferencias)";
                return "Defender: nao aplicado (codigo " + code + "; aplique depois em Preferencias)";
            }
            catch (Exception ex)
            {
                return "Defender: falha (" + ex.Message + ")";
            }
            finally
            {
                try { if (File.Exists(temp)) File.Delete(temp); } catch { }
            }
        }

        private static string JsonStringField(string line, string name)
        {
            Match m = Regex.Match(line, "\"" + name + "\"\\s*:\\s*\"([^\"]*)\"");
            return m.Success ? m.Groups[1].Value : "";
        }

        // Baixa e instala o Arsenal (runtime/arsenal) com o proprio CLI do app: HTTPS dos
        // enderecos oficiais e SHA-256 conferido contra runtime/defaults/arsenal.json.
        // O progresso por linha JSON vira texto e barra na janela do setup.
        private static string InstallArsenal(string installDir, Action<int, string> progress)
        {
            string node = Path.Combine(installDir, "runtime", "node.exe");
            string cli = Path.Combine(installDir, "runtime", "arsenal-setup.cjs");
            if (!File.Exists(node) || !File.Exists(cli)) return "Arsenal: arquivos do Arsenal ausentes";
            int totalItems = 1;
            try
            {
                string manifestText = File.ReadAllText(Path.Combine(installDir, "runtime", "defaults", "arsenal.json"));
                totalItems = Math.Max(1, Regex.Matches(manifestText, "\"id\"\\s*:").Count);
            }
            catch { }
            progress(0, "Arsenal: iniciando o download das ferramentas (~961 MB)...");
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo(node, QuoteArg(cli) + " --install --json");
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.WorkingDirectory = installDir;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.StandardOutputEncoding = Encoding.UTF8;
                psi.StandardErrorEncoding = Encoding.UTF8;
                int finished = 0;
                int failures = 0;
                int lastPercent = 0;
                using (Process p = Process.Start(psi))
                {
                    if (p == null) return "Arsenal: nao foi possivel iniciar o node";
                    Task<string> errTask = p.StandardError.ReadToEndAsync();
                    string line;
                    while ((line = p.StandardOutput.ReadLine()) != null)
                    {
                        if (line.Length == 0) continue;
                        string phase = JsonStringField(line, "phase");
                        string id = JsonStringField(line, "id");
                        if (phase == "start")
                        {
                            progress(lastPercent, "Arsenal: baixando " + id + "...");
                        }
                        else if (phase == "download")
                        {
                            Match pm = Regex.Match(line, "\"percent\"\\s*:\\s*(\\d+)");
                            int itemPercent = pm.Success ? int.Parse(pm.Groups[1].Value, CultureInfo.InvariantCulture) : 0;
                            int overall = (int)Math.Min(99, ((finished * 100) + itemPercent) / totalItems);
                            if (overall != lastPercent)
                            {
                                lastPercent = overall;
                                progress(overall, "Arsenal: " + id + " " + itemPercent + "% (" + finished + "/" + totalItems + ")");
                            }
                        }
                        else if (phase == "extract")
                        {
                            progress(lastPercent, "Arsenal: extraindo " + id + "...");
                        }
                        else if (phase == "installed" || phase == "skip")
                        {
                            finished++;
                            lastPercent = (int)Math.Min(99, (finished * 100) / totalItems);
                            progress(lastPercent, "Arsenal: " + (phase == "skip" ? "ja instalado " : "instalado ") + id + " (" + finished + "/" + totalItems + ")");
                        }
                        else if (phase == "error")
                        {
                            failures++;
                        }
                    }
                    if (!p.WaitForExit(1200000))
                    {
                        try { p.Kill(); } catch { }
                        return "Arsenal: tempo esgotado (instale depois em Preferencias)";
                    }
                    try { if (errTask.Wait(3000)) { string ignored = errTask.Result; } } catch { }
                    if (p.ExitCode != 0 && failures == 0) failures = 1;
                }
                if (failures > 0) return "Arsenal: " + finished + " de " + totalItems + " instaladas; o resto fica para Preferencias > Archive Code";
                return "Arsenal: " + finished + "/" + totalItems + " instaladas em runtime\\arsenal";
            }
            catch (Exception ex)
            {
                return "Arsenal: falha (" + ex.Message + ")";
            }
        }

        // O atualizador automatico inicia o instalador com /wait-pid=<pid do app>; espera o app
        // fechar sozinho antes de encerrar qualquer processo remanescente da instalacao.
        private static void WaitForPid(int pid, Action<int, string> progress)
        {
            if (pid <= 0) return;
            try
            {
                Process p = Process.GetProcessById(pid);
                progress(-1, "Aguardando o Archive Code fechar para atualizar...");
                if (!p.WaitForExit(20000))
                {
                    try { p.Kill(); p.WaitForExit(5000); } catch { }
                }
                p.Dispose();
                System.Threading.Thread.Sleep(700);
            }
            catch { }
        }

        private static void StopRunning(string installDir, Action<int, string> progress)
        {
            string prefix = installDir + "\\";
            // O motor CLI se copia para %APPDATA%\ai.archive.desktop\cli\<versao> e roda de la,
            // e os MCPs sao node.exe filhos segurando runtime\node.exe. Feche todos antes de extrair.
            string cliPrefix = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "ai.archive.desktop", "cli") + "\\";
            string[] names = new string[] { "ArchiveCode", "opencode-cli", "whisper-cli", "node" };
            bool announced = false;
            foreach (string name in names)
            {
                Process[] processes;
                try { processes = Process.GetProcessesByName(name); }
                catch { continue; }
                foreach (Process p in processes)
                {
                    string path = null;
                    try { path = p.MainModule.FileName; } catch { path = null; }
                    if (path == null) continue;
                    bool inInstall = path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase);
                    bool ownCli = name == "opencode-cli" && path.StartsWith(cliPrefix, StringComparison.OrdinalIgnoreCase);
                    if (!inInstall && !ownCli) continue;
                    if (!announced)
                    {
                        progress(-1, "Fechando Archive Code em execucao (" + installDir + ")...");
                        announced = true;
                    }
                    try
                    {
                        if (name == "ArchiveCode")
                        {
                            p.CloseMainWindow();
                            if (!p.WaitForExit(2500)) p.Kill();
                        }
                        else
                        {
                            p.Kill();
                        }
                        p.WaitForExit(5000);
                    }
                    catch { }
                    finally { try { p.Dispose(); } catch { } }
                }
            }
            if (announced) System.Threading.Thread.Sleep(800);
        }

        private static void CreateShortcuts(string installDir)
        {
            string wscript = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "wscript.exe");
            string vbs = Path.Combine(installDir, "shortcuts", "ArchiveCode.vbs");
            string icon = Path.Combine(installDir, "shortcuts", "icon.ico") + ",0";
            if (!File.Exists(vbs) || !File.Exists(wscript)) throw new InvalidOperationException("launcher ausente em shortcuts");
            string[] targets = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Archive Code.lnk"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Archive Code.lnk")
            };
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) throw new InvalidOperationException("WScript.Shell indisponivel");
            object shell = Activator.CreateInstance(shellType);
            foreach (string lnk in targets)
            {
                object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnk });
                Type t = shortcut.GetType();
                t.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { wscript });
                t.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut, new object[] { "\"" + vbs + "\"" });
                t.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { installDir });
                t.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { icon });
                t.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { "Archive Code" });
                t.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, new object[0]);
            }
        }

        // Grava a entrada de desinstalacao em HKCU: Aplicativos e Programas e Recursos
        // listam "Archive Code" e chamam uninstall.exe.
        private static string RegisterUninstall(string installDir, long installedBytes)
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.CreateSubKey(UninstallKeyPath))
                {
                    if (key == null) return "Registro: chave de desinstalacao indisponivel";
                    string uninstaller = Path.Combine(installDir, "uninstall.exe");
                    key.SetValue("DisplayName", "Archive Code", RegistryValueKind.String);
                    key.SetValue("DisplayVersion", Program.Version, RegistryValueKind.String);
                    key.SetValue("Publisher", "Archive Code", RegistryValueKind.String);
                    key.SetValue("Comments", "OpenCode modificado com VPN universal, visao em tempo real e ditado local", RegistryValueKind.String);
                    key.SetValue("InstallLocation", installDir, RegistryValueKind.String);
                    key.SetValue("DisplayIcon", Path.Combine(installDir, "shortcuts", "icon.ico") + ",0", RegistryValueKind.String);
                    key.SetValue("UninstallString", "\"" + uninstaller + "\"", RegistryValueKind.String);
                    key.SetValue("QuietUninstallString", "\"" + uninstaller + "\" /silent", RegistryValueKind.String);
                    key.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd", CultureInfo.InvariantCulture), RegistryValueKind.String);
                    key.SetValue("EstimatedSize", (int)Math.Min(int.MaxValue, Math.Max(1024L, installedBytes / 1024L)), RegistryValueKind.DWord);
                    key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                    key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                    key.SetValue("URLInfoAbout", "https://github.com/aguiarjj169-spec/archive-code-src", RegistryValueKind.String);
                }
                return "Registro: Archive Code listado em Aplicativos/Programas e Recursos";
            }
            catch (Exception ex)
            {
                return "Registro: falha ao criar entrada de desinstalacao (" + ex.Message + ")";
            }
        }

    }

    // Paleta e formas do instalador: janela escura, cartoes arredondados e acento azul.
    internal static class SetupTheme
    {
        public static readonly Color Bg = Color.FromArgb(11, 14, 20);
        public static readonly Color Surface = Color.FromArgb(18, 23, 34);
        public static readonly Color SurfaceHover = Color.FromArgb(24, 31, 45);
        public static readonly Color Border = Color.FromArgb(37, 48, 71);
        public static readonly Color BorderStrong = Color.FromArgb(58, 75, 105);
        public static readonly Color Ink = Color.FromArgb(238, 243, 250);
        public static readonly Color Muted = Color.FromArgb(163, 175, 194);
        public static readonly Color Faint = Color.FromArgb(118, 131, 154);
        public static readonly Color Accent = Color.FromArgb(59, 140, 255);
        public static readonly Color AccentHover = Color.FromArgb(90, 159, 255);
        public static readonly Color AccentDown = Color.FromArgb(45, 118, 224);
        public static readonly Color AccentSoft = Color.FromArgb(87, 199, 255);
        public static readonly Color Ok = Color.FromArgb(79, 209, 138);
        public static readonly Color Danger = Color.FromArgb(255, 99, 99);

        public static GraphicsPath Round(Rectangle r, int radius)
        {
            GraphicsPath path = new GraphicsPath();
            int d = Math.Min(radius * 2, Math.Min(r.Width, r.Height));
            if (d <= 0)
            {
                path.AddRectangle(r);
                return path;
            }
            path.AddArc(r.X, r.Y, d, d, 180, 90);
            path.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            path.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            path.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }
    }

    internal enum ButtonKind
    {
        Primary,
        Secondary
    }

    internal sealed class RoundButton : Button
    {
        private bool hover;
        private bool down;
        public ButtonKind Kind = ButtonKind.Primary;

        public RoundButton()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            FlatStyle = FlatStyle.Flat;
            FlatAppearance.BorderSize = 0;
            Font = new Font("Segoe UI Semibold", 9.5F, FontStyle.Regular, GraphicsUnit.Point);
            BackColor = SetupTheme.Bg;
            Cursor = Cursors.Hand;
            UseVisualStyleBackColor = false;
        }

        protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { hover = false; down = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs mevent) { if (mevent.Button == MouseButtons.Left) { down = true; Invalidate(); } base.OnMouseDown(mevent); }
        protected override void OnMouseUp(MouseEventArgs mevent) { down = false; Invalidate(); base.OnMouseUp(mevent); }
        protected override void OnEnabledChanged(EventArgs e) { hover = false; down = false; Cursor = Enabled ? Cursors.Hand : Cursors.Default; Invalidate(); base.OnEnabledChanged(e); }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); }
        protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }

        protected override void OnPaint(PaintEventArgs pevent)
        {
            Graphics g = pevent.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Parent != null ? Parent.BackColor : SetupTheme.Bg);
            Rectangle r = new Rectangle(0, 0, Width - 1, Height - 1);
            Color fill;
            Color text;
            Color border;
            if (Kind == ButtonKind.Primary)
            {
                fill = !Enabled ? Color.FromArgb(30, 40, 57) : (down ? SetupTheme.AccentDown : (hover ? SetupTheme.AccentHover : SetupTheme.Accent));
                text = !Enabled ? SetupTheme.Faint : Color.White;
                border = fill;
            }
            else
            {
                fill = !Enabled ? Color.FromArgb(17, 21, 30) : (down ? Color.FromArgb(27, 35, 51) : (hover ? SetupTheme.SurfaceHover : SetupTheme.Surface));
                text = !Enabled ? SetupTheme.Faint : SetupTheme.Ink;
                border = hover && Enabled ? SetupTheme.BorderStrong : SetupTheme.Border;
            }
            using (GraphicsPath path = SetupTheme.Round(r, 7))
            {
                using (SolidBrush brush = new SolidBrush(fill)) g.FillPath(brush, path);
                using (Pen pen = new Pen(border, 1F)) g.DrawPath(pen, path);
                if (Focused && Enabled)
                {
                    Rectangle fr = Rectangle.Inflate(r, -3, -3);
                    using (GraphicsPath fp = SetupTheme.Round(fr, 5))
                    using (Pen fpen = new Pen(Color.FromArgb(150, 87, 199, 255), 1F)) g.DrawPath(fpen, fp);
                }
            }
            TextRenderer.DrawText(g, Text, Font, new Rectangle(0, 0, Width, Height), text, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPrefix);
        }
    }

    internal sealed class AccentProgressBar : Control
    {
        private int value;
        private bool failed;

        public AccentProgressBar()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
        }

        public int Value
        {
            get { return value; }
            set
            {
                int next = Math.Max(0, Math.Min(100, value));
                if (next != this.value) { this.value = next; Invalidate(); }
            }
        }

        public bool Failed
        {
            get { return failed; }
            set { if (failed != value) { failed = value; Invalidate(); } }
        }

        protected override void OnPaint(PaintEventArgs pevent)
        {
            Graphics g = pevent.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Parent != null ? Parent.BackColor : SetupTheme.Bg);
            Rectangle track = new Rectangle(0, 0, Width - 1, Height - 1);
            using (GraphicsPath tp = SetupTheme.Round(track, Height / 2))
            {
                using (SolidBrush brush = new SolidBrush(Color.FromArgb(26, 34, 51))) g.FillPath(brush, tp);
                using (Pen pen = new Pen(Color.FromArgb(33, 42, 62), 1F)) g.DrawPath(pen, tp);
                if (value > 0)
                {
                    int w = Math.Max(Height, (int)Math.Round((Width - 1) * (value / 100.0), MidpointRounding.AwayFromZero));
                    if (w > Width - 1) w = Width - 1;
                    Rectangle fill = new Rectangle(0, 0, w, Height - 1);
                    using (GraphicsPath fp = SetupTheme.Round(fill, Height / 2))
                    {
                        if (failed)
                        {
                            using (SolidBrush brush = new SolidBrush(SetupTheme.Danger)) g.FillPath(brush, fp);
                        }
                        else
                        {
                            using (LinearGradientBrush lb = new LinearGradientBrush(new Rectangle(0, 0, Math.Max(2, w), Math.Max(2, Height)), SetupTheme.Accent, SetupTheme.AccentSoft, LinearGradientMode.Horizontal))
                            {
                                g.FillPath(lb, fp);
                            }
                        }
                    }
                }
            }
        }
    }

    internal sealed class CategoryCard : Control
    {
        private readonly Font descFont = new Font("Segoe UI", 8.5F, FontStyle.Regular, GraphicsUnit.Point);
        private bool isChecked;
        private bool hover;
        private bool optionEnabled = true;
        private string title = "";
        private string description = "";

        public CategoryCard()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw | ControlStyles.Selectable, true);
            Font = new Font("Segoe UI Semibold", 10F, FontStyle.Regular, GraphicsUnit.Point);
            BackColor = SetupTheme.Bg;
            Cursor = Cursors.Hand;
            TabStop = true;
        }

        public bool Checked
        {
            get { return isChecked; }
            set { if (isChecked != value) { isChecked = value; Invalidate(); } }
        }

        public bool OptionEnabled
        {
            get { return optionEnabled; }
            set
            {
                if (optionEnabled != value)
                {
                    optionEnabled = value;
                    if (!value) { isChecked = false; hover = false; Cursor = Cursors.Default; }
                    Invalidate();
                }
            }
        }

        public string Title { get { return title; } set { title = value ?? ""; Invalidate(); } }
        public string Description { get { return description; } set { description = value ?? ""; Invalidate(); } }

        protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { hover = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Left && optionEnabled) { Focus(); isChecked = !isChecked; Invalidate(); }
            base.OnMouseDown(e);
        }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); }
        protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }
        protected override void OnKeyDown(KeyEventArgs e)
        {
            if (e.KeyCode == Keys.Space && optionEnabled) { isChecked = !isChecked; Invalidate(); e.Handled = true; }
            base.OnKeyDown(e);
        }

        protected override void OnPaint(PaintEventArgs pevent)
        {
            Graphics g = pevent.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(SetupTheme.Bg);
            Rectangle r = new Rectangle(0, 0, Width - 1, Height - 1);
            using (GraphicsPath path = SetupTheme.Round(r, 8))
            {
                Color fill = !optionEnabled ? Color.FromArgb(15, 19, 28) : (hover ? SetupTheme.SurfaceHover : SetupTheme.Surface);
                using (SolidBrush brush = new SolidBrush(fill)) g.FillPath(brush, path);
                Color border = Focused && optionEnabled ? SetupTheme.Accent : (isChecked && optionEnabled ? Color.FromArgb(70, 110, 175) : SetupTheme.Border);
                using (Pen pen = new Pen(border, 1F)) g.DrawPath(pen, path);
            }
            Rectangle box = new Rectangle(18, (Height - 20) / 2, 20, 20);
            using (GraphicsPath bp = SetupTheme.Round(box, 5))
            {
                if (isChecked && optionEnabled)
                {
                    using (SolidBrush brush = new SolidBrush(SetupTheme.Accent)) g.FillPath(brush, bp);
                }
                else
                {
                    using (SolidBrush brush = new SolidBrush(Color.FromArgb(13, 18, 27))) g.FillPath(brush, bp);
                    using (Pen pen = new Pen(optionEnabled ? SetupTheme.BorderStrong : Color.FromArgb(40, 49, 66), 1.4F)) g.DrawPath(pen, bp);
                }
            }
            if (isChecked && optionEnabled)
            {
                using (Pen pen = new Pen(Color.White, 2F))
                {
                    pen.StartCap = LineCap.Round;
                    pen.EndCap = LineCap.Round;
                    pen.LineJoin = LineJoin.Round;
                    Point[] pts = new Point[]
                    {
                        new Point(box.X + 5, box.Y + 10),
                        new Point(box.X + 9, box.Y + 14),
                        new Point(box.X + 15, box.Y + 6)
                    };
                    g.DrawLines(pen, pts);
                }
            }
            int textLeft = 52;
            int textWidth = Width - textLeft - 16;
            Color titleColor = optionEnabled ? SetupTheme.Ink : SetupTheme.Faint;
            Color descColor = optionEnabled ? SetupTheme.Muted : Color.FromArgb(96, 108, 128);
            TextRenderer.DrawText(g, title, Font, new Rectangle(textLeft, 12, textWidth, 22), titleColor, TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
            TextRenderer.DrawText(g, description, descFont, new Rectangle(textLeft, 35, textWidth, Height - 43), descColor, TextFormatFlags.WordBreak | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
        }
    }

    internal sealed class CardPanel : Panel
    {
        public CardPanel()
        {
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            BackColor = SetupTheme.Bg;
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(SetupTheme.Bg);
            Rectangle r = new Rectangle(0, 0, Width - 1, Height - 1);
            using (GraphicsPath path = SetupTheme.Round(r, 8))
            {
                using (SolidBrush fill = new SolidBrush(SetupTheme.Surface)) g.FillPath(fill, path);
                using (Pen pen = new Pen(SetupTheme.Border, 1F)) g.DrawPath(pen, path);
            }
        }
    }

    internal sealed class HeaderPanel : Panel
    {
        private readonly Bitmap logo;
        private readonly string version;

        public HeaderPanel(Bitmap logo, string version)
        {
            this.logo = logo;
            this.version = version;
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
            BackColor = SetupTheme.Bg;
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            using (LinearGradientBrush bg = new LinearGradientBrush(new Rectangle(0, 0, Math.Max(2, Width), Math.Max(2, Height)), Color.FromArgb(19, 33, 57), SetupTheme.Bg, 90F))
            {
                g.FillRectangle(bg, ClientRectangle);
            }
            using (LinearGradientBrush accent = new LinearGradientBrush(new Rectangle(0, 0, Math.Max(2, Width), 8), SetupTheme.Accent, SetupTheme.AccentSoft, LinearGradientMode.Horizontal))
            {
                g.FillRectangle(accent, 0, 0, Width, 3);
            }
            if (logo != null)
            {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.DrawImage(logo, new Rectangle(28, 30, 46, 46));
            }
            using (Font titleFont = new Font("Segoe UI Semibold", 19F, FontStyle.Regular, GraphicsUnit.Point))
            {
                TextRenderer.DrawText(g, "Archive Code", titleFont, new Point(88, 24), SetupTheme.Ink, TextFormatFlags.NoPrefix);
            }
            using (Font subFont = new Font("Segoe UI", 9F, FontStyle.Regular, GraphicsUnit.Point))
            {
                TextRenderer.DrawText(g, "OpenCode modificado com VPN universal, visão em tempo real e ditado local", subFont, new Rectangle(90, 60, Width - 118, 20), SetupTheme.Muted, TextFormatFlags.NoPrefix | TextFormatFlags.EndEllipsis);
            }
            using (Font badgeFont = new Font("Segoe UI Semibold", 8.5F, FontStyle.Regular, GraphicsUnit.Point))
            {
                string badge = "v" + version + " · Windows x64";
                Size sz = TextRenderer.MeasureText(g, badge, badgeFont, new Size(400, 30), TextFormatFlags.NoPrefix);
                Rectangle pill = new Rectangle(Width - 28 - sz.Width - 22, 34, sz.Width + 22, 26);
                using (GraphicsPath path = SetupTheme.Round(pill, 13))
                {
                    using (SolidBrush fill = new SolidBrush(Color.FromArgb(28, 44, 72))) g.FillPath(fill, path);
                    using (Pen pen = new Pen(Color.FromArgb(64, 96, 148), 1F)) g.DrawPath(pen, path);
                }
                TextRenderer.DrawText(g, badge, badgeFont, pill, Color.FromArgb(180, 214, 255), TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix);
            }
            using (Pen line = new Pen(Color.FromArgb(28, 36, 52), 1F))
            {
                g.DrawLine(line, 0, Height - 1, Width, Height - 1);
            }
        }
    }

    internal sealed class SetupForm : Form
    {
        private readonly SetupOptions options;
        private readonly Label installToLabel;
        private readonly CardPanel pathCard;
        private readonly Label pathLabel;
        private readonly RoundButton changeButton;
        private readonly CategoryCard defenderCard;
        private readonly CategoryCard arsenalCard;
        private readonly AccentProgressBar bar;
        private readonly Label percentLabel;
        private readonly Label statusLabel;
        private readonly Label detailLabel;
        private readonly Label footerLabel;
        private readonly RoundButton installButton;
        private readonly RoundButton closeButton;
        private readonly RoundButton openButton;
        private readonly List<string> notes = new List<string>();
        private bool started;
        private bool finished;
        private bool success;
        private string errorMessage = "";
        private int exitCode;

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);

        // Barra de titulo escura nas versoes do Windows que suportam o atributo (20 no Win10 2004+/11, 19 antes).
        private void TryDarkTitleBar()
        {
            try
            {
                int on = 1;
                if (DwmSetWindowAttribute(Handle, 20, ref on, sizeof(int)) != 0)
                {
                    int legacy = 1;
                    DwmSetWindowAttribute(Handle, 19, ref legacy, sizeof(int));
                }
            }
            catch { }
        }

        public int ExitCode { get { return exitCode; } }

        public SetupForm(SetupOptions options)
        {
            this.options = options;
            Text = "Instalação do Archive Code " + Program.Version;
            Font = new Font("Segoe UI", 9F, FontStyle.Regular, GraphicsUnit.Point);
            AutoScaleMode = AutoScaleMode.Font;
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            ClientSize = new Size(680, 544);
            BackColor = SetupTheme.Bg;
            ForeColor = SetupTheme.Ink;
            DoubleBuffered = true;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            Bitmap logo = null;
            try
            {
                using (Icon exeIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath))
                {
                    if (exeIcon != null)
                    {
                        using (Icon sized = new Icon(exeIcon, 48, 48)) logo = sized.ToBitmap();
                    }
                }
            }
            catch { }
            HeaderPanel header = new HeaderPanel(logo, Program.Version);
            header.Location = new Point(0, 0);
            header.Size = new Size(680, 108);
            header.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            Controls.Add(header);

            installToLabel = new Label();
            installToLabel.Text = "Instalar em";
            installToLabel.Font = new Font("Segoe UI Semibold", 9.5F, FontStyle.Regular, GraphicsUnit.Point);
            installToLabel.ForeColor = SetupTheme.Ink;
            installToLabel.AutoSize = true;
            installToLabel.Location = new Point(28, 122);
            Controls.Add(installToLabel);

            pathCard = new CardPanel();
            pathCard.Location = new Point(28, 146);
            pathCard.Size = new Size(624, 54);
            pathCard.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            Controls.Add(pathCard);

            pathLabel = new Label();
            pathLabel.Text = options.InstallDir;
            pathLabel.BackColor = SetupTheme.Surface;
            pathLabel.ForeColor = SetupTheme.Ink;
            pathLabel.AutoEllipsis = true;
            pathLabel.AutoSize = false;
            pathLabel.TextAlign = ContentAlignment.MiddleLeft;
            pathLabel.Location = new Point(14, 7);
            pathLabel.Size = new Size(522, 40);
            pathLabel.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            pathCard.Controls.Add(pathLabel);

            changeButton = new RoundButton();
            changeButton.Kind = ButtonKind.Secondary;
            changeButton.Text = "Alterar…";
            changeButton.Font = new Font("Segoe UI Semibold", 8.5F, FontStyle.Regular, GraphicsUnit.Point);
            changeButton.Location = new Point(544, 12);
            changeButton.Size = new Size(68, 30);
            changeButton.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            changeButton.Click += delegate { ChangeFolder(); };
            pathCard.Controls.Add(changeButton);

            defenderCard = new CategoryCard();
            defenderCard.Title = "Excluir o Archive Code do Windows Defender";
            defenderCard.Description = "Adiciona as pastas do app às exclusões locais do antivírus. Pede confirmação de administrador no UAC; o estado fica registrado e pode ser desfeito em Preferências → Archive Code.";
            defenderCard.Location = new Point(28, 212);
            defenderCard.Size = new Size(624, 80);
            defenderCard.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            defenderCard.Checked = !options.NoDefender;
            defenderCard.OptionEnabled = !options.NoDefender;
            Controls.Add(defenderCard);

            arsenalCard = new CategoryCard();
            arsenalCard.Title = "Instalar o Arsenal de engenharia reversa";
            arsenalCard.Description = "Ghidra 12.2 + JDK 25, x64dbg com ScyllaHide, dnSpy, ILSpy, jadx, apktool, DIE, PE-bear, UPX, Il2CppDumper e 7-Zip (~961 MB). Downloads oficiais do GitHub com SHA-256 conferido.";
            arsenalCard.Location = new Point(28, 300);
            arsenalCard.Size = new Size(624, 80);
            arsenalCard.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            arsenalCard.Checked = !options.NoArsenal;
            arsenalCard.OptionEnabled = !options.NoArsenal;
            Controls.Add(arsenalCard);

            statusLabel = new Label();
            statusLabel.Text = "Pronto para instalar.";
            statusLabel.Font = new Font("Segoe UI Semibold", 10F, FontStyle.Regular, GraphicsUnit.Point);
            statusLabel.ForeColor = SetupTheme.Ink;
            statusLabel.AutoEllipsis = true;
            statusLabel.AutoSize = false;
            statusLabel.Location = new Point(28, 416);
            statusLabel.Size = new Size(624, 22);
            statusLabel.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            Controls.Add(statusLabel);

            detailLabel = new Label();
            detailLabel.Text = "A instalação é por usuário (sem administrador). As duas opções podem ser mudadas depois em Preferências → Archive Code.";
            detailLabel.ForeColor = SetupTheme.Muted;
            detailLabel.AutoEllipsis = true;
            detailLabel.AutoSize = false;
            detailLabel.Location = new Point(28, 440);
            detailLabel.Size = new Size(624, 32);
            detailLabel.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            Controls.Add(detailLabel);

            bar = new AccentProgressBar();
            bar.Value = 0;
            bar.Location = new Point(28, 392);
            bar.Size = new Size(568, 10);
            bar.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            Controls.Add(bar);

            percentLabel = new Label();
            percentLabel.Text = "0%";
            percentLabel.Font = new Font("Segoe UI Semibold", 9F, FontStyle.Regular, GraphicsUnit.Point);
            percentLabel.ForeColor = SetupTheme.Muted;
            percentLabel.AutoSize = false;
            percentLabel.TextAlign = ContentAlignment.MiddleRight;
            percentLabel.Location = new Point(604, 384);
            percentLabel.Size = new Size(48, 24);
            percentLabel.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            Controls.Add(percentLabel);

            footerLabel = new Label();
            footerLabel.Text = "Archive Code " + Program.Version + " · instalação por usuário, sem administrador";
            footerLabel.Font = new Font("Segoe UI", 8F, FontStyle.Regular, GraphicsUnit.Point);
            footerLabel.ForeColor = SetupTheme.Faint;
            footerLabel.AutoSize = false;
            footerLabel.Location = new Point(28, 504);
            footerLabel.Size = new Size(380, 18);
            footerLabel.Anchor = AnchorStyles.Bottom | AnchorStyles.Left;
            Controls.Add(footerLabel);

            installButton = new RoundButton();
            installButton.Kind = ButtonKind.Primary;
            installButton.Text = "Instalar";
            installButton.Location = new Point(512, 494);
            installButton.Size = new Size(140, 36);
            installButton.Anchor = AnchorStyles.Bottom | AnchorStyles.Right;
            installButton.Click += delegate { StartInstall(); };
            Controls.Add(installButton);

            closeButton = new RoundButton();
            closeButton.Kind = ButtonKind.Secondary;
            closeButton.Text = "Fechar";
            closeButton.Location = new Point(408, 494);
            closeButton.Size = new Size(96, 36);
            closeButton.Anchor = AnchorStyles.Bottom | AnchorStyles.Right;
            closeButton.Click += delegate { Close(); };
            Controls.Add(closeButton);

            openButton = new RoundButton();
            openButton.Kind = ButtonKind.Primary;
            openButton.Text = "Abrir Archive Code";
            openButton.Location = new Point(476, 494);
            openButton.Size = new Size(176, 36);
            openButton.Anchor = AnchorStyles.Bottom | AnchorStyles.Right;
            openButton.Visible = false;
            openButton.Enabled = false;
            openButton.Click += delegate
            {
                try
                {
                    ProcessStartInfo psi = new ProcessStartInfo(Path.Combine(options.InstallDir, "electron", "ArchiveCode.exe"));
                    psi.UseShellExecute = true;
                    psi.WorkingDirectory = Path.Combine(options.InstallDir, "electron");
                    Process.Start(psi);
                }
                catch (Exception ex)
                {
                    MessageBox.Show(this, "Não foi possível abrir o Archive Code: " + ex.Message, "Instalação do Archive Code", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                }
                Close();
            };
            Controls.Add(openButton);

            AcceptButton = installButton;
            CancelButton = closeButton;
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            TryDarkTitleBar();
        }

        private void StartInstall()
        {
            if (started) return;
            started = true;
            options.NoDefender = !defenderCard.Checked;
            options.NoArsenal = !arsenalCard.Checked;
            defenderCard.OptionEnabled = false;
            arsenalCard.OptionEnabled = false;
            changeButton.Visible = false;
            installButton.Visible = false;
            closeButton.Enabled = false;
            percentLabel.ForeColor = SetupTheme.Muted;
            statusLabel.Text = "Preparando a instalação…";
            Task.Factory.StartNew(delegate
            {
                try
                {
                    Installer.Run(options, Report);
                    success = true;
                }
                catch (Exception ex)
                {
                    errorMessage = ex.Message;
                }
                try { BeginInvoke(new Action(Finish)); } catch { }
            });
        }

        private void ChangeFolder()
        {
            using (FolderBrowserDialog dialog = new FolderBrowserDialog())
            {
                dialog.Description = "Escolha a pasta de instalação do Archive Code";
                dialog.ShowNewFolderButton = true;
                dialog.SelectedPath = options.InstallDir;
                if (dialog.ShowDialog(this) != DialogResult.OK || string.IsNullOrWhiteSpace(dialog.SelectedPath)) return;
                string chosen = dialog.SelectedPath;
                string chosenRoot = Path.GetPathRoot(chosen);
                if (!string.IsNullOrEmpty(chosenRoot) && chosen.TrimEnd('\\').Equals(chosenRoot.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase))
                {
                    MessageBox.Show(this, "Escolha uma pasta dentro de uma unidade, não a raiz.", "Instalação do Archive Code", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                options.InstallDir = chosen;
                pathLabel.Text = chosen;
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (started && !finished)
            {
                e.Cancel = true;
                return;
            }
            base.OnFormClosing(e);
        }

        private void Report(int percent, string text)
        {
            if (IsDisposed) return;
            try { BeginInvoke(new Action<int, string>(ApplyProgress), percent, text); } catch { }
        }

        private void ApplyProgress(int percent, string text)
        {
            if (IsDisposed) return;
            if (percent >= 0)
            {
                bar.Value = percent;
                percentLabel.Text = Math.Max(0, Math.Min(100, percent)) + "%";
                if (percent > 0) percentLabel.ForeColor = SetupTheme.Ink;
            }
            if (text == null) return;
            if (percent < 0 && (text.StartsWith("Atalhos:", StringComparison.Ordinal) || text.StartsWith("Registro:", StringComparison.Ordinal) || text.StartsWith("Defender:", StringComparison.Ordinal) || text.StartsWith("Arsenal:", StringComparison.Ordinal)))
            {
                notes.Add(text);
            }
            statusLabel.Text = text;
        }

        private void Finish()
        {
            finished = true;
            if (success)
            {
                exitCode = 0;
                bar.Failed = false;
                bar.Value = 100;
                percentLabel.Text = "100%";
                percentLabel.ForeColor = SetupTheme.Ok;
                statusLabel.Text = "Instalação concluída";
                detailLabel.Text = notes.Count > 0 ? string.Join(" · ", notes.ToArray()) : ("Instalado em " + options.InstallDir);
                if (!options.NoLaunch)
                {
                    openButton.Visible = true;
                    openButton.Enabled = true;
                    closeButton.Location = new Point(openButton.Left - 8 - closeButton.Width, closeButton.Top);
                    openButton.Focus();
                }
                else
                {
                    closeButton.Location = new Point(ClientSize.Width - 28 - closeButton.Width, closeButton.Top);
                    closeButton.Focus();
                }
                closeButton.Text = "Fechar";
                closeButton.Enabled = true;
            }
            else
            {
                exitCode = 1;
                bar.Failed = true;
                percentLabel.ForeColor = SetupTheme.Danger;
                statusLabel.Text = "A instalação falhou";
                detailLabel.Text = errorMessage;
                closeButton.Text = "Fechar";
                closeButton.Enabled = true;
                MessageBox.Show(this, "A instalação falhou:\n\n" + errorMessage, "Instalação do Archive Code", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }
}
