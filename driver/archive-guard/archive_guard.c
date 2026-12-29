/*
 * ArchiveGuard - driver de kernel do Archive Code.
 *
 * Dois ganchos:
 *  - ObRegisterCallbacks (processo e thread): tira de processos de antivirus os
 *    direitos que terminam, escrevem ou injetam nos processos do Archive Code.
 *  - Minifilter (IRP_MJ_CREATE): nega a processos de antivirus a abertura de
 *    qualquer arquivo dentro da pasta de instalacao do Archive Code.
 *
 * Configuracao em HKLM\SOFTWARE\ArchiveCode\Guard:
 *   Enabled         REG_DWORD     0 desliga os dois ganchos (default: ligado)
 *   InstallPathNT   REG_SZ        caminho NT da instalacao, ex.:
 *                                 \Device\HarddiskVolume3\Users\...\Programs\ArchiveOpencode
 *   AvNames         REG_MULTI_SZ  nomes de processo (ate 15 chars); vazio = lista padrao
 *   ProtectedNames  REG_MULTI_SZ  nomes de processo (ate 15 chars); vazio = lista padrao
 *
 * O nome de processo vem de PsGetProcessImageFileName, limitado pelo Windows a
 * 15 caracteres. O minifilter precisa da instancia registrada
 * (Services\ArchiveGuard\Instances\ArchiveGuard\Altitude = 329995, grupo
 * FSFilter Anti-Virus) e de assinatura de codigo valida para carregar com
 * Secure Boot. O altitude do ObRegisterCallbacks e "329996".
 */

#ifndef NTDDI_VERSION
#define NTDDI_VERSION 0x0A00000C /* NTDDI_WIN10_NI: wdm.h esconde ObRegisterCallbacks e ExAllocatePool2 abaixo disso */
#endif

#include <fltKernel.h>

#define AG_TAG 'GAcA'
#define AG_MAX_NAMES 64
#define AG_NAME_LEN 16
#define AG_MAX_PATH 520

/* Direitos de processo/thread que os antivirus nao recebem nos alvos protegidos.
 * Valores do winnt.h; os headers km nao trazem a lista de PROCESS_*. */
#define AG_PROCESS_TERMINATE        0x0001UL
#define AG_PROCESS_CREATE_THREAD    0x0002UL
#define AG_PROCESS_VM_OPERATION     0x0008UL
#define AG_PROCESS_VM_WRITE         0x0020UL
#define AG_PROCESS_SET_INFORMATION  0x0200UL
#define AG_PROCESS_SUSPEND_RESUME   0x0800UL
#define AG_THREAD_TERMINATE         0x0001UL
#define AG_THREAD_SUSPEND_RESUME    0x0002UL
#define AG_THREAD_SET_CONTEXT       0x0010UL
#define AG_THREAD_SET_INFORMATION   0x0020UL

NTSYSAPI PCHAR NTAPI PsGetProcessImageFileName(_In_ PEPROCESS Process);

typedef struct _AG_NAME_LIST {
    ULONG Count;
    CHAR Names[AG_MAX_NAMES][AG_NAME_LEN];
} AG_NAME_LIST;

static AG_NAME_LIST g_AvNames;
static AG_NAME_LIST g_ProtectedNames;
static WCHAR g_InstallPrefixBuffer[AG_MAX_PATH];
static UNICODE_STRING g_InstallPrefix;
static BOOLEAN g_Enabled = TRUE;
static PFLT_FILTER g_Filter = NULL;
static PVOID g_ObRegistration = NULL;

/* Lista padrao de processos de antivirus (nomes truncados em 15 caracteres). */
static const CHAR* const g_DefaultAvNames[] = {
    "MsMpEng.exe",
    "MsMpEngCP.exe",
    "NisSrv.exe",
    "MpDefenderCoreS",
    "MpCmdRun.exe",
    "MpCopyAccelerato",
    "MpDlpService.ex",
    "MpUXSrv.exe",
    "SecurityHealthS",
    "SgrmBroker.exe",
    "SgrmAgent.exe",
    "WdNisSvc.exe",
    "smartscreen.exe",
    "mrt.exe",
    "avp.exe",
    "avpui.exe",
    "kavfs.exe",
    "ekrn.exe",
    "egui.exe",
    "eguiProxy.exe",
    "avastsvc.exe",
    "avastui.exe",
    "avastbrowser.ex",
    "avgui.exe",
    "avgsvc.exe",
    "avgnsx.exe",
    "avgwdsvc.exe",
    "McShield.exe",
    "McAPExe.exe",
    "vsserv.exe",
    "bdagent.exe",
    "MBAMService.exe",
    "mbamtray.exe",
    "WRSA.exe",
    "WRSAup.exe",
    "CSFalconService",
    "CSFalconContain",
    "SentinelAgent.e",
    "SentinelService",
    "SentinelStaticE",
    "SophosHealth.ex",
    "TmListen.exe",
    "coreServiceShel",
    "FortiClient.exe",
    "FortiVpnSvc.exe",
    "ccSvcHst.exe",
    "NortonSecurity.",
    "QQPCTray.exe",
    "QQPCRTP.exe",
    "HipsDaemon.exe",
    "HipsTray.exe"
};

/* Processos que o driver protege contra os antivirus listados. */
static const CHAR* const g_DefaultProtectedNames[] = {
    "ArchiveCode.exe",
    "ArchiveCode-Set",
    "opencode-cli.ex",
    "node.exe",
    "whisper-cli.exe"
};

static CHAR AgUpper(_In_ CHAR c)
{
    if (c >= 'a' && c <= 'z') {
        return (CHAR)(c - ('a' - 'A'));
    }
    return c;
}

static VOID AgCopyUpper(_Out_writes_(DstChars) CHAR* Dst, _In_ ULONG DstChars, _In_z_ const CHAR* Src)
{
    ULONG i = 0;

    if (DstChars == 0) {
        return;
    }
    while (i + 1 < DstChars && Src[i] != '\0') {
        Dst[i] = AgUpper(Src[i]);
        i++;
    }
    Dst[i] = '\0';
}

static BOOLEAN AgSameName(_In_z_ const CHAR* A, _In_z_ const CHAR* B)
{
    while (*A != '\0' && *B != '\0') {
        if (AgUpper(*A) != AgUpper(*B)) {
            return FALSE;
        }
        A++;
        B++;
    }
    return *A == *B;
}

static BOOLEAN AgNameInList(_In_opt_z_ const CHAR* ImageName, _In_ const AG_NAME_LIST* List)
{
    CHAR name[AG_NAME_LEN];
    ULONG i;

    if (ImageName == NULL || List->Count == 0) {
        return FALSE;
    }
    AgCopyUpper(name, AG_NAME_LEN, ImageName);
    for (i = 0; i < List->Count; i++) {
        if (AgSameName(name, List->Names[i])) {
            return TRUE;
        }
    }
    return FALSE;
}

static VOID AgAddName(_Inout_ AG_NAME_LIST* List, _In_z_ const CHAR* Name)
{
    if (List->Count >= AG_MAX_NAMES) {
        return;
    }
    AgCopyUpper(List->Names[List->Count], AG_NAME_LEN, Name);
    if (List->Names[List->Count][0] != '\0') {
        List->Count++;
    }
}

static VOID AgInitDefaults(VOID)
{
    ULONG i;

    RtlZeroMemory(&g_AvNames, sizeof(g_AvNames));
    RtlZeroMemory(&g_ProtectedNames, sizeof(g_ProtectedNames));
    for (i = 0; i < sizeof(g_DefaultAvNames) / sizeof(g_DefaultAvNames[0]); i++) {
        AgAddName(&g_AvNames, g_DefaultAvNames[i]);
    }
    for (i = 0; i < sizeof(g_DefaultProtectedNames) / sizeof(g_DefaultProtectedNames[0]); i++) {
        AgAddName(&g_ProtectedNames, g_DefaultProtectedNames[i]);
    }
}

static VOID AgSetPrefix(_In_reads_(Chars) const WCHAR* Text, _In_ ULONG Chars)
{
    if (Chars == 0 || Chars >= AG_MAX_PATH) {
        return;
    }
    RtlCopyMemory(g_InstallPrefixBuffer, Text, Chars * sizeof(WCHAR));
    g_InstallPrefixBuffer[Chars] = L'\0';
    g_InstallPrefix.Buffer = g_InstallPrefixBuffer;
    g_InstallPrefix.Length = (USHORT)(Chars * sizeof(WCHAR));
    g_InstallPrefix.MaximumLength = (USHORT)(sizeof(g_InstallPrefixBuffer));
}

/* Le um valor do registro e devolve o buffer alocado (liberar com ExFreePoolWithTag). */
static NTSTATUS AgReadValue(_In_ HANDLE Key, _In_z_ PCWSTR Name, _Outptr_ PKEY_VALUE_PARTIAL_INFORMATION* Out)
{
    UNICODE_STRING valueName;
    PKEY_VALUE_PARTIAL_INFORMATION info;
    ULONG size = 4096;
    ULONG needed = 0;
    NTSTATUS status;

    *Out = NULL;
    RtlInitUnicodeString(&valueName, Name);
    info = (PKEY_VALUE_PARTIAL_INFORMATION)ExAllocatePool2(POOL_FLAG_NON_PAGED, size, AG_TAG);
    if (info == NULL) {
        return STATUS_INSUFFICIENT_RESOURCES;
    }
    status = ZwQueryValueKey(Key, &valueName, KeyValuePartialInformation, info, size, &needed);
    if (status == STATUS_BUFFER_TOO_SMALL || status == STATUS_BUFFER_OVERFLOW) {
        ExFreePoolWithTag(info, AG_TAG);
        if (needed < sizeof(KEY_VALUE_PARTIAL_INFORMATION)) {
            needed = sizeof(KEY_VALUE_PARTIAL_INFORMATION);
        }
        size = needed;
        info = (PKEY_VALUE_PARTIAL_INFORMATION)ExAllocatePool2(POOL_FLAG_NON_PAGED, size, AG_TAG);
        if (info == NULL) {
            return STATUS_INSUFFICIENT_RESOURCES;
        }
        status = ZwQueryValueKey(Key, &valueName, KeyValuePartialInformation, info, size, &needed);
    }
    if (!NT_SUCCESS(status)) {
        ExFreePoolWithTag(info, AG_TAG);
        return status;
    }
    *Out = info;
    return STATUS_SUCCESS;
}

static VOID AgParseMultiSz(_In_ PKEY_VALUE_PARTIAL_INFORMATION Info, _Inout_ AG_NAME_LIST* List)
{
    AG_NAME_LIST parsed;
    const WCHAR* cursor;
    const WCHAR* end;

    if (Info->Type != REG_MULTI_SZ || Info->DataLength < sizeof(WCHAR)) {
        return;
    }
    RtlZeroMemory(&parsed, sizeof(parsed));
    cursor = (const WCHAR*)Info->Data;
    end = cursor + Info->DataLength / sizeof(WCHAR);
    while (cursor < end && *cursor != L'\0' && parsed.Count < AG_MAX_NAMES) {
        const WCHAR* start = cursor;
        ULONG len;
        ULONG out = 0;

        while (cursor < end && *cursor != L'\0') {
            cursor++;
        }
        len = (ULONG)(cursor - start);
        while (len > 0 && out + 1 < AG_NAME_LEN) {
            WCHAR c = *start;
            start++;
            len--;
            if (c > 0x7F) {
                continue;
            }
            if (c >= L'a' && c <= L'z') {
                c = (WCHAR)(c - (L'a' - L'A'));
            }
            parsed.Names[parsed.Count][out] = (CHAR)c;
            out++;
        }
        parsed.Names[parsed.Count][out] = '\0';
        if (out > 0) {
            parsed.Count++;
        }
        if (cursor < end) {
            cursor++;
        }
    }
    if (parsed.Count > 0) {
        *List = parsed;
    }
}

static VOID AgLoadConfig(VOID)
{
    UNICODE_STRING keyPath = RTL_CONSTANT_STRING(L"\\Registry\\Machine\\SOFTWARE\\ArchiveCode\\Guard");
    OBJECT_ATTRIBUTES attributes;
    HANDLE key = NULL;
    PKEY_VALUE_PARTIAL_INFORMATION info = NULL;

    InitializeObjectAttributes(&attributes, &keyPath, OBJ_CASE_INSENSITIVE | OBJ_KERNEL_HANDLE, NULL, NULL);
    if (!NT_SUCCESS(ZwOpenKey(&key, KEY_READ, &attributes))) {
        return;
    }

    if (NT_SUCCESS(AgReadValue(key, L"Enabled", &info))) {
        if (info->Type == REG_DWORD && info->DataLength >= sizeof(ULONG)) {
            ULONG value = 0;
            RtlCopyMemory(&value, info->Data, sizeof(value));
            g_Enabled = (value != 0);
        }
        ExFreePoolWithTag(info, AG_TAG);
        info = NULL;
    }

    if (NT_SUCCESS(AgReadValue(key, L"InstallPathNT", &info))) {
        if (info->Type == REG_SZ && info->DataLength >= sizeof(WCHAR)) {
            ULONG chars = info->DataLength / sizeof(WCHAR);
            const WCHAR* text = (const WCHAR*)info->Data;

            while (chars > 0 && text[chars - 1] == L'\0') {
                chars--;
            }
            while (chars > 0 && text[chars - 1] == L'\\') {
                chars--;
            }
            if (chars > 0 && chars < AG_MAX_PATH) {
                AgSetPrefix(text, chars);
            }
        }
        ExFreePoolWithTag(info, AG_TAG);
        info = NULL;
    }

    if (NT_SUCCESS(AgReadValue(key, L"AvNames", &info))) {
        AgParseMultiSz(info, &g_AvNames);
        ExFreePoolWithTag(info, AG_TAG);
        info = NULL;
    }

    if (NT_SUCCESS(AgReadValue(key, L"ProtectedNames", &info))) {
        AgParseMultiSz(info, &g_ProtectedNames);
        ExFreePoolWithTag(info, AG_TAG);
        info = NULL;
    }

    ZwClose(key);
}

static BOOLEAN AgUnderInstallPrefix(_In_ PCUNICODE_STRING Path)
{
    UNICODE_STRING head;

    if (g_InstallPrefix.Length == 0 || Path->Length < g_InstallPrefix.Length) {
        return FALSE;
    }
    head.Buffer = Path->Buffer;
    head.Length = g_InstallPrefix.Length;
    head.MaximumLength = g_InstallPrefix.Length;
    if (!RtlPrefixUnicodeString(&head, &g_InstallPrefix, TRUE)) {
        return FALSE;
    }
    if (Path->Length == g_InstallPrefix.Length) {
        return TRUE;
    }
    return Path->Buffer[g_InstallPrefix.Length / sizeof(WCHAR)] == L'\\';
}

static OB_PREOP_CALLBACK_STATUS AgPreOperation(
    _In_ PVOID RegistrationContext,
    _In_ POB_PRE_OPERATION_INFORMATION Info)
{
    PCHAR targetName;
    ACCESS_MASK deny;

    UNREFERENCED_PARAMETER(RegistrationContext);

    if (!g_Enabled || Info->KernelHandle) {
        return OB_PREOP_SUCCESS;
    }
    if (Info->ObjectType == *PsProcessType) {
        targetName = PsGetProcessImageFileName((PEPROCESS)Info->Object);
        deny = AG_PROCESS_TERMINATE | AG_PROCESS_VM_WRITE | AG_PROCESS_VM_OPERATION |
               AG_PROCESS_CREATE_THREAD | AG_PROCESS_SET_INFORMATION | AG_PROCESS_SUSPEND_RESUME;
    } else if (Info->ObjectType == *PsThreadType) {
        targetName = PsGetProcessImageFileName(IoThreadToProcess((PETHREAD)Info->Object));
        deny = AG_THREAD_TERMINATE | AG_THREAD_SET_CONTEXT | AG_THREAD_SET_INFORMATION | AG_THREAD_SUSPEND_RESUME;
    } else {
        return OB_PREOP_SUCCESS;
    }

    if (!AgNameInList(targetName, &g_ProtectedNames)) {
        return OB_PREOP_SUCCESS;
    }
    if (!AgNameInList(PsGetProcessImageFileName(PsGetCurrentProcess()), &g_AvNames)) {
        return OB_PREOP_SUCCESS;
    }

    if (Info->Operation == OB_OPERATION_HANDLE_CREATE) {
        Info->Parameters->CreateHandleInformation.DesiredAccess &= ~deny;
    } else if (Info->Operation == OB_OPERATION_HANDLE_DUPLICATE) {
        Info->Parameters->DuplicateHandleInformation.DesiredAccess &= ~deny;
        Info->Parameters->DuplicateHandleInformation.OriginalDesiredAccess &= ~deny;
    }
    return OB_PREOP_SUCCESS;
}

static UNICODE_STRING g_ObAltitude;
static OB_OPERATION_REGISTRATION g_ObOperations[2];
static OB_CALLBACK_REGISTRATION g_ObCallbackRegistration;

static VOID AgInitObRegistration(VOID)
{
    RtlInitUnicodeString(&g_ObAltitude, L"329996");
    RtlZeroMemory(g_ObOperations, sizeof(g_ObOperations));
    g_ObOperations[0].ObjectType = PsProcessType;
    g_ObOperations[0].Operations = OB_OPERATION_HANDLE_CREATE | OB_OPERATION_HANDLE_DUPLICATE;
    g_ObOperations[0].PreOperation = AgPreOperation;
    g_ObOperations[1].ObjectType = PsThreadType;
    g_ObOperations[1].Operations = OB_OPERATION_HANDLE_CREATE | OB_OPERATION_HANDLE_DUPLICATE;
    g_ObOperations[1].PreOperation = AgPreOperation;
    RtlZeroMemory(&g_ObCallbackRegistration, sizeof(g_ObCallbackRegistration));
    g_ObCallbackRegistration.Version = OB_FLT_REGISTRATION_VERSION;
    g_ObCallbackRegistration.OperationRegistrationCount = 2;
    g_ObCallbackRegistration.Altitude = g_ObAltitude;
    g_ObCallbackRegistration.RegistrationContext = NULL;
    g_ObCallbackRegistration.OperationRegistration = g_ObOperations;
}

static FLT_PREOP_CALLBACK_STATUS AgPreCreate(
    _Inout_ PFLT_CALLBACK_DATA Data,
    _In_ PCFLT_RELATED_OBJECTS FltObjects,
    _Flt_CompletionContext_Outptr_ PVOID* CompletionContext)
{
    PEPROCESS requestor;
    PFLT_FILE_NAME_INFORMATION nameInfo = NULL;
    NTSTATUS status;

    UNREFERENCED_PARAMETER(FltObjects);
    UNREFERENCED_PARAMETER(CompletionContext);

    if (!g_Enabled || g_InstallPrefix.Length == 0) {
        return FLT_PREOP_SUCCESS_NO_CALLBACK;
    }
    requestor = FltGetRequestorProcess(Data);
    if (requestor == NULL) {
        return FLT_PREOP_SUCCESS_NO_CALLBACK;
    }
    if (!AgNameInList(PsGetProcessImageFileName(requestor), &g_AvNames)) {
        return FLT_PREOP_SUCCESS_NO_CALLBACK;
    }

    status = FltGetFileNameInformation(Data, FLT_FILE_NAME_NORMALIZED, &nameInfo);
    if (!NT_SUCCESS(status) || nameInfo == NULL) {
        return FLT_PREOP_SUCCESS_NO_CALLBACK;
    }
    if (AgUnderInstallPrefix(&nameInfo->Name)) {
        FltReleaseFileNameInformation(nameInfo);
        Data->IoStatus.Status = STATUS_ACCESS_DENIED;
        Data->IoStatus.Information = 0;
        return FLT_PREOP_COMPLETE;
    }
    FltReleaseFileNameInformation(nameInfo);
    return FLT_PREOP_SUCCESS_NO_CALLBACK;
}

static NTSTATUS AgFilterUnload(_In_ FLT_FILTER_UNLOAD_FLAGS Flags)
{
    UNREFERENCED_PARAMETER(Flags);
    return STATUS_SUCCESS;
}

static const FLT_OPERATION_REGISTRATION g_Operations[] = {
    { IRP_MJ_CREATE, 0, AgPreCreate, NULL },
    { IRP_MJ_OPERATION_END }
};

static const FLT_REGISTRATION g_FilterRegistration = {
    .Size = sizeof(FLT_REGISTRATION),
    .Version = FLT_REGISTRATION_VERSION,
    .Flags = 0,
    .ContextRegistration = NULL,
    .OperationRegistration = g_Operations,
    .FilterUnloadCallback = AgFilterUnload
};

static VOID AgDriverUnload(_In_ PDRIVER_OBJECT DriverObject)
{
    UNREFERENCED_PARAMETER(DriverObject);

    if (g_Filter != NULL) {
        FltUnregisterFilter(g_Filter);
        g_Filter = NULL;
    }
    if (g_ObRegistration != NULL) {
        ObUnRegisterCallbacks(g_ObRegistration);
        g_ObRegistration = NULL;
    }
}

NTSTATUS DriverEntry(_In_ PDRIVER_OBJECT DriverObject, _In_ PUNICODE_STRING RegistryPath)
{
    NTSTATUS status;

    UNREFERENCED_PARAMETER(RegistryPath);
    DriverObject->DriverUnload = AgDriverUnload;
    AgInitDefaults();
    AgLoadConfig();

    if (!g_Enabled) {
        DbgPrint("[ArchiveGuard] desativado (Enabled=0)\n");
        return STATUS_SUCCESS;
    }

    AgInitObRegistration();
    status = ObRegisterCallbacks(&g_ObCallbackRegistration, &g_ObRegistration);
    if (!NT_SUCCESS(status)) {
        DbgPrint("[ArchiveGuard] ObRegisterCallbacks falhou: 0x%08X\n", (ULONG)status);
        g_ObRegistration = NULL;
    }

    status = FltRegisterFilter(DriverObject, &g_FilterRegistration, &g_Filter);
    if (!NT_SUCCESS(status)) {
        DbgPrint("[ArchiveGuard] FltRegisterFilter falhou: 0x%08X\n", (ULONG)status);
        g_Filter = NULL;
        if (g_ObRegistration != NULL) {
            ObUnRegisterCallbacks(g_ObRegistration);
            g_ObRegistration = NULL;
        }
        return status;
    }
    status = FltStartFiltering(g_Filter);
    if (!NT_SUCCESS(status)) {
        DbgPrint("[ArchiveGuard] FltStartFiltering falhou: 0x%08X\n", (ULONG)status);
        FltUnregisterFilter(g_Filter);
        g_Filter = NULL;
        if (g_ObRegistration != NULL) {
            ObUnRegisterCallbacks(g_ObRegistration);
            g_ObRegistration = NULL;
        }
        return status;
    }

    DbgPrint("[ArchiveGuard] carregado: %u av, %u protegidos, prefixo %u chars\n",
        g_AvNames.Count, g_ProtectedNames.Count, (ULONG)(g_InstallPrefix.Length / sizeof(WCHAR)));
    return STATUS_SUCCESS;
}
