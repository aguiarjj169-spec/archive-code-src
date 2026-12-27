---
id: mutex-single-instance-bypass
name: Mutex/Single-Instance Bypass
description: Ative quando app bloqueia por mutex/single-instance ou usa mutex como trial marker.
---

# Mutex / Single-Instance Bypass

## APIs
`CreateMutexA/W`, `OpenMutexA/W`, `FindWindowA/W`, `CreateEvent`.

## Bypass
- Se `GetLastError()==ERROR_ALREADY_EXISTS` leva a exit: patch o jcc.
- Se mutex marca trial: trocar nome (string patch) ou hook CreateMutex.

Procmon/strings: procure nome do mutex.
