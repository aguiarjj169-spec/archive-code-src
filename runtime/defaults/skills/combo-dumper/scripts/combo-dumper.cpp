#include "CorDrv.hpp"
#include <Windows.h>
#include <TlHelp32.h>
#include <winternl.h>
#include <wincrypt.h>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#pragma comment(lib, "advapi32.lib")

namespace {

std::string JsonEscape(const std::string& s) {
    std::string out;
    out.reserve(s.size() + 8);
    for (unsigned char c : s) {
        if (c == '\\') out += "\\\\";
        else if (c == '"') out += "\\\"";
        else if (c == '\n') out += "\\n";
        else if (c == '\r') out += "\\r";
        else if (c == '\t') out += "\\t";
        else if (c < 0x20) {
            char buf[8];
            snprintf(buf, sizeof(buf), "\\u%04x", c);
            out += buf;
        } else {
            out += static_cast<char>(c);
        }
    }
    return out;
}

std::string Sha256Hex(const uint8_t* data, size_t len) {
    HCRYPTPROV hProv = 0;
    HCRYPTHASH hHash = 0;
    if (!CryptAcquireContextA(&hProv, nullptr, nullptr, PROV_RSA_AES, CRYPT_VERIFYCONTEXT)) return "";
    if (!CryptCreateHash(hProv, CALG_SHA_256, 0, 0, &hHash)) {
        CryptReleaseContext(hProv, 0);
        return "";
    }
    const size_t chunk = 1024 * 1024;
    for (size_t off = 0; off < len; off += chunk) {
        DWORD n = static_cast<DWORD>((len - off) < chunk ? (len - off) : chunk);
        if (!CryptHashData(hHash, data + off, n, 0)) {
            CryptDestroyHash(hHash);
            CryptReleaseContext(hProv, 0);
            return "";
        }
    }
    uint8_t digest[32] = {};
    DWORD dlen = sizeof(digest);
    std::string hex;
    if (CryptGetHashParam(hHash, HP_HASHVAL, digest, &dlen, 0)) {
        char buf[3];
        for (DWORD i = 0; i < dlen; i++) {
            snprintf(buf, sizeof(buf), "%02x", digest[i]);
            hex += buf;
        }
    }
    CryptDestroyHash(hHash);
    CryptReleaseContext(hProv, 0);
    return hex;
}

DWORD FindPidByName(const char* targetName) {
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (snap == INVALID_HANDLE_VALUE) return 0;
    PROCESSENTRY32 pe = {};
    pe.dwSize = sizeof(pe);
    DWORD found = 0;
    if (Process32First(snap, &pe)) {
        do {
            if (_stricmp(pe.szExeFile, targetName) == 0) {
                found = pe.th32ProcessID;
                break;
            }
        } while (Process32Next(snap, &pe));
    }
    CloseHandle(snap);
    return found;
}

bool ResolveModuleToolhelp(DWORD pid, const char* modName, uint64_t& outBase, uint64_t& outSize, std::string& outExeName) {
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, pid);
    if (snap == INVALID_HANDLE_VALUE) return false;
    MODULEENTRY32 me = {};
    me.dwSize = sizeof(me);
    bool ok = false;
    if (Module32First(snap, &me)) {
        if (!modName || !modName[0]) {
            outBase = reinterpret_cast<uint64_t>(me.modBaseAddr);
            outSize = me.modBaseSize;
            outExeName = me.szModule;
            ok = true;
        } else {
            do {
                if (_stricmp(me.szModule, modName) == 0) {
                    outBase = reinterpret_cast<uint64_t>(me.modBaseAddr);
                    outSize = me.modBaseSize;
                    outExeName = me.szModule;
                    ok = true;
                    break;
                }
            } while (Module32Next(snap, &me));
        }
    }
    CloseHandle(snap);
    return ok;
}

bool ResolveMainImageViaNtQuery(DWORD pid, CorDrv& drv, uint64_t dtb, uint64_t& outBase) {
    HANDLE hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!hProc) return false;
    typedef NTSTATUS(NTAPI* PFN_NtQIP)(HANDLE, PROCESSINFOCLASS, PVOID, ULONG, PULONG);
    auto NtQIP = reinterpret_cast<PFN_NtQIP>(GetProcAddress(GetModuleHandleA("ntdll.dll"), "NtQueryInformationProcess"));
    if (!NtQIP) { CloseHandle(hProc); return false; }
    PROCESS_BASIC_INFORMATION pbi = {};
    NTSTATUS st = NtQIP(hProc, ProcessBasicInformation, &pbi, sizeof(pbi), nullptr);
    CloseHandle(hProc);
    if (st != 0 || !pbi.PebBaseAddress) return false;
    uint64_t pebVA = reinterpret_cast<uint64_t>(pbi.PebBaseAddress);
    uint64_t base = 0;
    if (!drv.ReadProcessMemory(dtb, pebVA + 0x10, &base, sizeof(base)) || !base) return false;
    outBase = base;
    return true;
}

bool ExtractPeSizeOfImage(CorDrv& drv, uint64_t dtb, uint64_t base, uint64_t& outSize) {
    uint8_t hdr[0x1000] = {};
    if (!drv.ReadProcessMemory(dtb, base, hdr, sizeof(hdr))) return false;
    if (hdr[0] != 'M' || hdr[1] != 'Z') return false;
    auto* dos = reinterpret_cast<const IMAGE_DOS_HEADER*>(hdr);
    if (dos->e_lfanew <= 0 || static_cast<size_t>(dos->e_lfanew) + sizeof(IMAGE_NT_HEADERS64) > sizeof(hdr)) return false;
    uint32_t peSig = *reinterpret_cast<const uint32_t*>(hdr + dos->e_lfanew);
    if (peSig != IMAGE_NT_SIGNATURE) return false;
    auto* nt64 = reinterpret_cast<const IMAGE_NT_HEADERS64*>(hdr + dos->e_lfanew);
    if (nt64->OptionalHeader.Magic == IMAGE_NT_OPTIONAL_HDR64_MAGIC) {
        outSize = nt64->OptionalHeader.SizeOfImage;
        return outSize > 0 && outSize <= 0x40000000ULL;
    }
    auto* nt32 = reinterpret_cast<const IMAGE_NT_HEADERS32*>(hdr + dos->e_lfanew);
    if (nt32->OptionalHeader.Magic == IMAGE_NT_OPTIONAL_HDR32_MAGIC) {
        outSize = nt32->OptionalHeader.SizeOfImage;
        return outSize > 0 && outSize <= 0x40000000ULL;
    }
    return false;
}

void PrintFail(const std::string& err) {
    printf("{\"ok\":false,\"backend\":\"Cormem.sys\",\"error\":\"%s\"}\n", JsonEscape(err).c_str());
}

void PrintUsage() {
    printf(
        "Combo Dumper (Cormem.sys Physical Memory Backend)\n"
        "Usage:\n"
        "  combo-dumper.exe --status\n"
        "  combo-dumper.exe --pid <PID> --out <file> [--module <name>] [--addr <hex> --size <bytes>] [--full] [--verbose]\n"
        "  combo-dumper.exe --process <exe> --out <file> [--module <name>] [--verbose]\n"
    );
}

} // namespace

int main(int argc, char** argv) {
    bool statusOnly = false;
    bool verbose = false;
    bool full = false;
    DWORD pid = 0;
    std::string procName;
    std::string modName;
    std::string outPath;
    uint64_t manualAddr = 0;
    uint64_t manualSize = 0;

    for (int i = 1; i < argc; i++) {
        std::string a = argv[i];
        if (a == "--help" || a == "-h") { PrintUsage(); return 0; }
        else if (a == "--status") statusOnly = true;
        else if (a == "--verbose" || a == "-v") verbose = true;
        else if (a == "--full") full = true;
        else if (a == "--pid" && i + 1 < argc) pid = static_cast<DWORD>(strtoul(argv[++i], nullptr, 0));
        else if (a == "--process" && i + 1 < argc) procName = argv[++i];
        else if (a == "--module" && i + 1 < argc) modName = argv[++i];
        else if (a == "--out" && i + 1 < argc) outPath = argv[++i];
        else if (a == "--addr" && i + 1 < argc) manualAddr = strtoull(argv[++i], nullptr, 0);
        else if (a == "--size" && i + 1 < argc) manualSize = strtoull(argv[++i], nullptr, 0);
    }

    CorDrv drv;
    if (!drv.Initialize()) {
        PrintFail("Falha ao abrir \\\\.\\CORMEM. Carregue o driver Cormem.sys primeiro.");
        return 1;
    }

    uint64_t sysDtb = drv.FindSystemDTB();
    if (!sysDtb) {
        PrintFail("Cormem carregado, mas FindSystemDTB() falhou.");
        return 2;
    }

    if (statusOnly) {
        printf("{\"ok\":true,\"driverLoaded\":true,\"device\":\"\\\\\\\\.\\\\CORMEM\",\"systemDtb\":\"0x%llX\"}\n",
            static_cast<unsigned long long>(sysDtb));
        return 0;
    }

    if (!pid && !procName.empty()) {
        pid = FindPidByName(procName.c_str());
    }
    if (!pid) {
        PrintFail("Informe --pid <PID> ou --process <nome.exe> válido.");
        return 3;
    }
    if (outPath.empty()) {
        PrintFail("Informe --out <caminho_arquivo>.");
        return 4;
    }

    uint64_t procDtb = drv.FindProcessDTB(pid);
    if (!procDtb) {
        PrintFail("FindProcessDTB() não encontrou o PID alvo via EPROCESS.");
        return 5;
    }

    uint64_t targetBase = manualAddr;
    uint64_t targetSize = manualSize;
    std::string targetModule = modName;

    if (!targetBase) {
        uint64_t thBase = 0, thSize = 0;
        std::string thName;
        if (ResolveModuleToolhelp(pid, modName.c_str(), thBase, thSize, thName)) {
            targetBase = thBase;
            targetSize = thSize;
            targetModule = thName;
        } else if (modName.empty()) {
            if (!ResolveMainImageViaNtQuery(pid, drv, procDtb, targetBase)) {
                PrintFail("Não foi possível resolver a base do módulo principal.");
                return 6;
            }
            targetModule = procName.empty() ? "main_image" : procName;
        } else {
            PrintFail("Módulo especificado não encontrado no processo.");
            return 6;
        }
    }

    if (!manualAddr) {
        uint64_t peSize = 0;
        if (!ExtractPeSizeOfImage(drv, procDtb, targetBase, peSize)) {
            PrintFail("Cabeçalho MZ/PE inválido ou ilegível na base via Cormem.");
            return 7;
        }
        if (!targetSize || full) targetSize = peSize;
    }

    if (targetSize == 0 || targetSize > 0x40000000ULL) {
        PrintFail("Tamanho de dump inválido ou acima do limite (1 GB).");
        return 8;
    }

    std::vector<uint8_t> buffer(static_cast<size_t>(targetSize), 0);
    uint64_t pagesTotal = (targetSize + 0xFFFULL) >> 12;
    uint64_t pagesRead = 0;
    uint64_t pagesZeroed = 0;

    for (uint64_t off = 0; off < targetSize; off += 0x1000ULL) {
        size_t chunk = static_cast<size_t>((targetSize - off) < 0x1000ULL ? (targetSize - off) : 0x1000ULL);
        if (drv.ReadProcessMemory(procDtb, targetBase + off, buffer.data() + off, chunk)) {
            pagesRead++;
        } else {
            pagesZeroed++;
        }
    }

    if (pagesRead == 0) {
        PrintFail("Nenhuma página foi lida do espaço de endereçamento alvo.");
        return 9;
    }

    std::string tmpPath = outPath + ".tmp";
    FILE* f = fopen(tmpPath.c_str(), "wb");
    if (!f) {
        PrintFail("Falha ao abrir arquivo de saída para escrita.");
        return 10;
    }
    size_t written = fwrite(buffer.data(), 1, buffer.size(), f);
    fclose(f);
    if (written != buffer.size()) {
        DeleteFileA(tmpPath.c_str());
        PrintFail("Escrita incompleta do arquivo de dump.");
        return 11;
    }
    if (!MoveFileExA(tmpPath.c_str(), outPath.c_str(), MOVEFILE_REPLACE_EXISTING)) {
        DeleteFileA(tmpPath.c_str());
        PrintFail("Falha ao finalizar arquivo de dump.");
        return 12;
    }

    std::string sha = Sha256Hex(buffer.data(), buffer.size());
    std::string reportJson =
        std::string("{\"ok\":true,\"backend\":\"Cormem.sys\",\"device\":\"\\\\\\\\.\\\\CORMEM\"") +
        ",\"pid\":" + std::to_string(pid) +
        ",\"module\":\"" + JsonEscape(targetModule) + "\"" +
        ",\"systemDtb\":\"0x" + ([&](){ char b[32]; snprintf(b, sizeof(b), "%llX", static_cast<unsigned long long>(sysDtb)); return std::string(b); })() + "\"" +
        ",\"processDtb\":\"0x" + ([&](){ char b[32]; snprintf(b, sizeof(b), "%llX", static_cast<unsigned long long>(procDtb)); return std::string(b); })() + "\"" +
        ",\"base\":\"0x" + ([&](){ char b[32]; snprintf(b, sizeof(b), "%llX", static_cast<unsigned long long>(targetBase)); return std::string(b); })() + "\"" +
        ",\"size\":" + std::to_string(buffer.size()) +
        ",\"pagesTotal\":" + std::to_string(pagesTotal) +
        ",\"pagesRead\":" + std::to_string(pagesRead) +
        ",\"pagesZeroed\":" + std::to_string(pagesZeroed) +
        ",\"output\":\"" + JsonEscape(outPath) + "\"" +
        ",\"sha256\":\"" + sha + "\"}";

    std::string metaPath = outPath + ".json";
    FILE* mf = fopen(metaPath.c_str(), "wb");
    if (mf) {
        fwrite(reportJson.data(), 1, reportJson.size(), mf);
        fclose(mf);
    }

    if (verbose) {
        fprintf(stderr, "[Cormem] PID=%u DTB=0x%llX Base=0x%llX Size=%zu Pages=%llu/%llu SHA256=%s\n",
            pid, static_cast<unsigned long long>(procDtb), static_cast<unsigned long long>(targetBase),
            buffer.size(), static_cast<unsigned long long>(pagesRead), static_cast<unsigned long long>(pagesTotal),
            sha.c_str());
    }
    printf("%s\n", reportJson.c_str());
    return 0;
}
