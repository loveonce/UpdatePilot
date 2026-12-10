<?php
declare(strict_types=1);

/**
 * UpdatePilot Live Catalog Database — PHP Read + Write JSON API
 *
 * Endpoints:
 *   GET  /v1/catalog          -> Read full catalog (or ?since=<ISO8601>) [Read Permission]
 *   GET  /v1/catalog/health   -> Public service & count probe
 *   POST /v1/catalog/entries  -> Upsert drivers, software, windows without duplicates [Write Permission]
 *
 * Compatible with Apache/cPanel/LiteSpeed/Nginx + PHP 7.4+ / 8.x (no external dependencies).
 */

const CATALOG_SCHEMA_VERSION = 1;

$config = require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Api-Key, X-UpdatePilot-Read-Key, X-UpdatePilot-Write-Key, X-UpdatePilot-Permissions');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function sendJson(int $statusCode, array $payload): void
{
    http_response_code($statusCode);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function getRequestHeadersLower(): array
{
    $headers = [];
    if (function_exists('getallheaders')) {
        foreach ((array)getallheaders() as $k => $v) {
            $headers[strtolower((string)$k)] = trim((string)$v);
        }
    }
    foreach ($_SERVER as $k => $v) {
        if (strpos($k, 'HTTP_') === 0) {
            $name = strtolower(str_replace('_', '-', substr($k, 5)));
            if (!isset($headers[$name])) {
                $headers[$name] = trim((string)$v);
            }
        }
    }
    if (!isset($headers['authorization']) && !empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $headers['authorization'] = trim((string)$_SERVER['REDIRECT_HTTP_AUTHORIZATION']);
    }
    return $headers;
}

function authorize(string $requiredPermission, array $config): array
{
    $headers = getRequestHeadersLower();
    $authHeader = $headers['authorization'] ?? '';
    $bearer = (stripos($authHeader, 'bearer ') === 0) ? trim(substr($authHeader, 7)) : '';
    $apiKey = $headers['x-api-key'] ?? '';
    $readHdr = $headers['x-updatepilot-read-key'] ?? '';
    $writeHdr = $headers['x-updatepilot-write-key'] ?? '';

    $presented = array_values(array_filter([$bearer, $apiKey, $readHdr, $writeHdr], static fn($v) => $v !== ''));
    if (count($presented) === 0) {
        return ['ok' => false, 'status' => 401, 'error' => 'Missing API credentials for live catalog access.'];
    }

    $hasWriteKey = in_array($config['write_key'], $presented, true);
    $hasReadKey = $hasWriteKey || in_array($config['read_key'], $presented, true);

    if (!$hasReadKey && !$hasWriteKey) {
        return ['ok' => false, 'status' => 401, 'error' => 'Invalid live catalog API key.'];
    }

    $scope = strtolower($headers['x-updatepilot-permissions'] ?? 'read,write');
    $granted = [];
    if ($hasReadKey && strpos($scope, 'read') !== false) {
        $granted[] = 'read';
    }
    if ($hasWriteKey && strpos($scope, 'write') !== false) {
        $granted[] = 'write';
    }

    if (!in_array($requiredPermission, $granted, true)) {
        return [
            'ok' => false,
            'status' => 403,
            'error' => "Forbidden: '{$requiredPermission}' permission is required for this operation.",
            'permissionsGranted' => $granted,
        ];
    }

    return ['ok' => true, 'permissionsGranted' => $granted];
}

function parseVersionNumbers(?string $verStr): array
{
    if (!$verStr) return [];
    $trimmed = trim($verStr);
    if (preg_match('/^(\d{2})-(\d{2})-(\d{4})$/', $trimmed, $m)) {
        return [(int)($m[3] . $m[2] . $m[1])];
    }
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $trimmed, $m)) {
        return [(int)($m[1] . $m[2] . $m[3])];
    }
    $clean = preg_replace('/^[^\d]*/', '', $trimmed);
    $clean = preg_replace('/[^\d.]/', '', (string)$clean);
    if ($clean === '') return [];
    $parts = explode('.', $clean);
    $nums = [];
    foreach ($parts as $p) {
        if ($p !== '' && ctype_digit($p)) {
            $nums[] = (int)$p;
        }
    }
    return $nums;
}

function isAvailableVersionNewer(?string $installedVer, ?string $availableVer): bool
{
    $inst = parseVersionNumbers($installedVer);
    $avail = parseVersionNumbers($availableVer);
    if (count($avail) === 0) return false;
    if (count($inst) === 0) return true;
    $max = max(count($inst), count($avail));
    for ($i = 0; $i < $max; $i++) {
        $a = $avail[$i] ?? 0;
        $b = $inst[$i] ?? 0;
        if ($a > $b) return true;
        if ($a < $b) return false;
    }
    return false;
}

function normalizeAlnum(?string $val): string
{
    $s = strtolower((string)$val);
    $s = str_replace('++', 'plusplus', $s);
    return (string)preg_replace('/[^a-z0-9]/', '', $s);
}

function extractArchTag(?string $val): ?string
{
    $s = strtolower((string)$val);
    if (preg_match('/\b(?:x64|amd64|64-bit|64bit)\b|\.(?:x64|64-bit)(?:$|[.\s_-])/i', $s)) return 'x64';
    if (preg_match('/\b(?:x86|32-bit|32bit)\b|\.(?:x86|32-bit)(?:$|[.\s_-])/i', $s)) return 'x86';
    if (preg_match('/\barm64\b|\.arm64(?:$|[.\s_-])/i', $s)) return 'arm64';
    return null;
}

function extractWindowsOsTag(?string $title): string
{
    $s = strtolower((string)$title);
    if (preg_match('/\bwindows\s+11\b/', $s)) return 'win11';
    if (preg_match('/\bwindows\s+10\b/', $s)) return 'win10';
    if (preg_match('/\bwindows\s+server\b/', $s)) return 'server';
    return 'generic';
}

function normalizeBaseTitle(?string $title): string
{
    $s = (string)$title;
    $s = str_replace('++', 'plusplus', $s);
    $s = (string)preg_replace('/(?:\.\.\.|…)+$/u', '', $s);
    $s = (string)preg_replace('/\((?:Version\s+)?[\d.]+\)/i', '', $s);
    $s = (string)preg_replace('/\bVersion\s+[\d.-]+/i', '', $s);
    $s = (string)preg_replace('/\((?:x64|x86|64-bit|32-bit|en-us|arm64)(?:\s+edition)?\)/i', '', $s);
    $s = (string)preg_replace('/\s*-\s*\d+(?:\.\d+)*(?:…|\.\.\.)?$/iu', '', $s);
    $s = (string)preg_replace('/\s+\d+\.\d+(?:\.\d+)*(?:-\d+)?(?:…|\.\.\.)?$/iu', '', $s);
    $s = (string)preg_replace('/\bKB\d+\b/i', '', $s);
    $s = (string)preg_replace('/\s+/', ' ', $s);
    return strtolower(trim($s));
}

function extractHardwareIdList($raw): array
{
    if (!$raw) return [];
    $parts = is_array($raw) ? $raw : (preg_split('/[\r\n,;]+/', (string)$raw) ?: []);
    $out = [];
    $seen = [];
    foreach ($parts as $part) {
        $clean = strtolower(trim((string)$part));
        if (strlen($clean) >= 4 && !isset($seen[$clean])) {
            $seen[$clean] = true;
            $out[] = $clean;
        }
    }
    return $out;
}

function extractKbId(?string $text): string
{
    if (preg_match('/\b(KB\d{5,9})\b/i', (string)$text, $m)) {
        return strtoupper($m[1]);
    }
    return '';
}

function extractVersionFromTitle(?string $title): string
{
    if (preg_match('/\b(?:Version\s+)?(\d+\.\d+\.\d+(?:\.\d+)?)\b/i', (string)$title, $m)) {
        return $m[1];
    }
    return '';
}

function isoNow(): string
{
    return gmdate('Y-m-d\TH:i:s') . '.000Z';
}

function findMatchingDriverIndex(array $list, array $candidate): ?int
{
    $candId = strtolower((string)($candidate['id'] ?? ''));
    $candKey = strtolower((string)($candidate['key'] ?? ''));
    $candBaseName = normalizeBaseTitle((string)($candidate['name'] ?? ''));
    $candHwids = extractHardwareIdList($candidate['hardwareIds'] ?? ($candidate['hardwareId'] ?? []));
    $candInf = strtolower((string)($candidate['infName'] ?? ''));

    foreach ($list as $idx => $existing) {
        if ($candId !== '' && !empty($existing['id']) && strtolower((string)$existing['id']) === $candId) return $idx;
        if ($candKey !== '' && !empty($existing['key']) && strtolower((string)$existing['key']) === $candKey) return $idx;

        if (count($candHwids) > 0 && !empty($existing['hardwareIds']) && is_array($existing['hardwareIds'])) {
            $overlap = count(array_intersect($candHwids, $existing['hardwareIds'])) > 0;
            $existBase = (string)($existing['baseName'] ?? '');
            if ($overlap && ($candBaseName === '' || $existBase === '' || $existBase === $candBaseName)) {
                return $idx;
            }
        }

        if ($candBaseName !== '' && ($existing['baseName'] ?? '') === $candBaseName) {
            if ($candInf !== '' && !empty($existing['infName']) && strtolower((string)$existing['infName']) === $candInf) {
                return $idx;
            }
            if (!empty($candidate['vendor']) && !empty($existing['vendor']) && strtolower((string)$candidate['vendor']) === strtolower((string)$existing['vendor'])) {
                return $idx;
            }
        }
    }
    return null;
}

function mergeDriverEntry(array $target, array $incoming, string $now): array
{
    $incomingHwids = extractHardwareIdList($incoming['hardwareIds'] ?? ($incoming['hardwareId'] ?? []));
    $existingHwids = is_array($target['hardwareIds'] ?? null) ? $target['hardwareIds'] : [];
    $target['hardwareIds'] = array_values(array_unique(array_merge($existingHwids, $incomingHwids)));

    $availInc = (string)($incoming['availableVersion'] ?? '');
    $availTgt = (string)($target['availableVersion'] ?? '');
    $revInc = (int)($incoming['revisionNumber'] ?? 0);
    $revTgt = (int)($target['revisionNumber'] ?? 0);

    $shouldUpgrade = ($availInc !== '' && isAvailableVersionNewer($availTgt, $availInc))
        || ($availTgt === '' && $availInc !== '')
        || ($revInc > $revTgt);

    if ($shouldUpgrade) {
        $target['availableVersion'] = $availInc !== '' ? $availInc : $availTgt;
        $target['name'] = $incoming['name'] ?: $target['name'];
        $target['key'] = $incoming['key'] ?: ($target['key'] ?? '');
        $target['id'] = $incoming['id'] ?: ($target['id'] ?? '');
        $target['revisionNumber'] = max($revTgt, $revInc);
    }

    foreach (['key', 'infName', 'downloadUrl', 'vendor', 'deviceDescription'] as $field) {
        if (empty($target[$field]) && !empty($incoming[$field])) {
            $target[$field] = $incoming[$field];
        }
    }
    if (!empty($incoming['lastKnownInstalledVersion'])) {
        $target['lastKnownInstalledVersion'] = $incoming['lastKnownInstalledVersion'];
    }
    $target['isSeed'] = !empty($target['isSeed']);
    $target['lastUpdatedAt'] = $now;
    $target['seenCount'] = (int)($target['seenCount'] ?? 1) + 1;
    return $target;
}

function buildDriverRecord(array $item, string $now): array
{
    $availVer = !empty($item['availableVersion']) ? (string)$item['availableVersion'] : extractVersionFromTitle((string)($item['name'] ?? ''));
    $hwids = extractHardwareIdList($item['hardwareIds'] ?? ($item['hardwareId'] ?? []));
    $idOrKey = (string)($item['id'] ?? ($item['key'] ?? ($item['name'] ?? '')));
    return [
        'uid' => !empty($item['uid']) ? (string)$item['uid'] : (count($hwids) > 0 ? "drv:{$hwids[0]}" : 'drv:' . strtolower($idOrKey)),
        'id' => $item['id'] ?? ($item['key'] ?? ''),
        'key' => $item['key'] ?? '',
        'revisionNumber' => (int)($item['revisionNumber'] ?? 0),
        'name' => (string)($item['name'] ?? ''),
        'baseName' => normalizeBaseTitle((string)($item['name'] ?? '')),
        'vendor' => (string)($item['vendor'] ?? ($item['source'] ?? 'Hardware Vendor')),
        'vendorId' => (string)($item['vendorId'] ?? 'OEM'),
        'deviceClass' => (string)($item['deviceClass'] ?? 'Device'),
        'hardwareIds' => $hwids,
        'infName' => (string)($item['infName'] ?? ''),
        'availableVersion' => $availVer,
        'lastKnownInstalledVersion' => (string)($item['installedVersion'] ?? ($item['lastKnownInstalledVersion'] ?? '')),
        'releaseDate' => (string)($item['releaseDate'] ?? substr($now, 0, 10)),
        'downloadUrl' => (string)($item['downloadUrl'] ?? ''),
        'mirrorUrl' => (string)($item['mirrorUrl'] ?? ''),
        'packageSizeMB' => $item['packageSizeMB'] ?? 0,
        'whqlCertified' => ($item['whqlCertified'] ?? true) !== false,
        'source' => (string)($item['source'] ?? 'Microsoft Windows Update'),
        'details' => (string)($item['details'] ?? ''),
        'deviceDescription' => (string)($item['deviceDescription'] ?? ''),
        'isOemDbDriver' => !empty($item['isOemDbDriver']),
        'isGameDriver' => !empty($item['isGameDriver']),
        'isGameReady' => !empty($item['isGameReady']),
        'isMissingDriver' => !empty($item['isMissingDriver']),
        'isSeed' => !empty($item['isSeed']),
        'firstSeenAt' => (string)($item['firstSeenAt'] ?? $now),
        'lastUpdatedAt' => $now,
        'seenCount' => (int)($item['seenCount'] ?? 1),
    ];
}

function deduplicateCatalog(array $db): array
{
    $now = isoNow();

    // Software
    $swMap = [];
    foreach (($db['software'] ?? []) as $sw) {
        if (!is_array($sw) || (empty($sw['id']) && empty($sw['name']))) continue;
        $key = !empty($sw['id']) ? 'id:' . strtolower((string)$sw['id']) : 'name:' . normalizeAlnum((string)$sw['name']);
        if (!isset($swMap[$key])) {
            $swMap[$key] = $sw;
        } else {
            if (isAvailableVersionNewer($swMap[$key]['availableVersion'] ?? '', $sw['availableVersion'] ?? '')) {
                $swMap[$key]['availableVersion'] = $sw['availableVersion'];
            }
            if (empty($swMap[$key]['publisher']) && !empty($sw['publisher'])) {
                $swMap[$key]['publisher'] = $sw['publisher'];
            }
            $swMap[$key]['isSeed'] = !empty($swMap[$key]['isSeed']) && !empty($sw['isSeed']);
            $swMap[$key]['seenCount'] = max((int)($swMap[$key]['seenCount'] ?? 1), (int)($sw['seenCount'] ?? 1));
        }
    }
    $db['software'] = array_values($swMap);

    // Drivers
    $drvList = [];
    foreach (($db['drivers'] ?? []) as $drv) {
        if (!is_array($drv) || (empty($drv['id']) && empty($drv['name']))) continue;
        $matchIdx = findMatchingDriverIndex($drvList, $drv);
        if ($matchIdx === null) {
            $drvList[] = $drv;
        } else {
            $drvList[$matchIdx] = mergeDriverEntry($drvList[$matchIdx], $drv, $now);
        }
    }
    $db['drivers'] = $drvList;

    // Windows Updates
    $winList = [];
    foreach (($db['windows'] ?? []) as $wu) {
        if (!is_array($wu) || (empty($wu['id']) && empty($wu['name']))) continue;
        $foundIdx = null;
        foreach ($winList as $idx => $e) {
            if ((!empty($e['id']) && !empty($wu['id']) && strtolower((string)$e['id']) === strtolower((string)$wu['id'])) ||
                (!empty($e['kbId']) && !empty($wu['kbId']) && $e['kbId'] === $wu['kbId'] && ($e['baseName'] ?? '') === ($wu['baseName'] ?? ''))) {
                $foundIdx = $idx;
                break;
            }
        }
        if ($foundIdx === null) {
            $winList[] = $wu;
        } else {
            $existing = $winList[$foundIdx];
            if (isAvailableVersionNewer($existing['availableVersion'] ?? '', $wu['availableVersion'] ?? '') ||
                (int)($wu['revisionNumber'] ?? 0) > (int)($existing['revisionNumber'] ?? 0)) {
                $existing['key'] = $wu['key'] ?? ($existing['key'] ?? '');
                $existing['id'] = $wu['id'] ?? ($existing['id'] ?? '');
                $existing['name'] = $wu['name'] ?? ($existing['name'] ?? '');
                $existing['availableVersion'] = $wu['availableVersion'] ?? ($existing['availableVersion'] ?? '');
                $existing['revisionNumber'] = max((int)($existing['revisionNumber'] ?? 0), (int)($wu['revisionNumber'] ?? 0));
            }
            $existing['seenCount'] = max((int)($existing['seenCount'] ?? 1), (int)($wu['seenCount'] ?? 1));
            $winList[$foundIdx] = $existing;
        }
    }
    $db['windows'] = $winList;

    return $db;
}

function upsertDrivers(array &$db, array $items): array
{
    $now = isoNow();
    $added = 0;
    $updated = 0;
    foreach ($items as $item) {
        if (!is_array($item) || (empty($item['id']) && empty($item['name']))) continue;
        $candidate = buildDriverRecord($item, $now);
        $idx = findMatchingDriverIndex($db['drivers'], $candidate);
        if ($idx !== null) {
            $db['drivers'][$idx] = mergeDriverEntry($db['drivers'][$idx], $candidate, $now);
            $updated++;
        } else {
            $db['drivers'][] = $candidate;
            $added++;
        }
    }
    return ['added' => $added, 'updated' => $updated];
}

function upsertSoftware(array &$db, array $items): array
{
    $now = isoNow();
    $added = 0;
    $updated = 0;
    foreach ($items as $item) {
        if (!is_array($item) || empty($item['id']) || empty($item['availableVersion'])) continue;
        $lowerId = strtolower((string)$item['id']);
        $itemName = (string)($item['name'] ?? $item['id']);
        $itemArch = extractArchTag($item['id']) ?? extractArchTag($itemName);
        $normName = normalizeAlnum($itemName);

        $matchIdx = null;
        foreach ($db['software'] as $idx => $s) {
            if (!empty($s['id']) && strtolower((string)$s['id']) === $lowerId) {
                $matchIdx = $idx;
                break;
            }
            if ($normName !== '' && strlen($normName) >= 4 && ($s['normalizedName'] ?? '') === $normName) {
                $existingArch = extractArchTag((string)($s['id'] ?? '')) ?? extractArchTag((string)($s['name'] ?? ''));
                if (!$itemArch || !$existingArch || $itemArch === $existingArch) {
                    $matchIdx = $idx;
                    break;
                }
            }
        }

        if ($matchIdx !== null) {
            $existing = $db['software'][$matchIdx];
            if (isAvailableVersionNewer($existing['availableVersion'] ?? '', (string)$item['availableVersion'])) {
                $existing['availableVersion'] = (string)$item['availableVersion'];
            }
            $exName = (string)($existing['name'] ?? '');
            $existingTrunc = (bool)preg_match('/(?:\.\.\.|…)$/u', $exName);
            $incomingTrunc = (bool)preg_match('/(?:\.\.\.|…)$/u', $itemName);
            if ($itemName !== '' && (($existingTrunc && !$incomingTrunc) || (!$incomingTrunc && strlen($itemName) > strlen($exName)))) {
                $existing['name'] = $itemName;
            }
            $matches = is_array($existing['matchNames'] ?? null) ? $existing['matchNames'] : [];
            $matches[] = strtolower($itemName);
            $base = normalizeBaseTitle($itemName);
            if ($base !== '') $matches[] = $base;
            $existing['matchNames'] = array_values(array_unique($matches));
            $existing['lastKnownInstalledVersion'] = $item['installedVersion'] ?? ($item['lastKnownInstalledVersion'] ?? ($existing['lastKnownInstalledVersion'] ?? ''));
            $existing['isSeed'] = !empty($existing['isSeed']) && !empty($item['isSeed']);
            $existing['lastUpdatedAt'] = $now;
            $existing['seenCount'] = (int)($existing['seenCount'] ?? 1) + 1;
            $db['software'][$matchIdx] = $existing;
            $updated++;
        } else {
            $publisher = (string)($item['publisher'] ?? (strpos((string)$item['id'], '.') !== false ? explode('.', (string)$item['id'])[0] : ''));
            $matchNames = !empty($item['matchNames']) && is_array($item['matchNames'])
                ? $item['matchNames']
                : [strtolower($itemName)];
            $db['software'][] = [
                'uid' => (string)($item['uid'] ?? "sw:{$lowerId}"),
                'id' => (string)$item['id'],
                'name' => $itemName,
                'normalizedName' => $normName,
                'matchNames' => $matchNames,
                'publisher' => $publisher,
                'availableVersion' => (string)$item['availableVersion'],
                'lastKnownInstalledVersion' => (string)($item['installedVersion'] ?? ($item['lastKnownInstalledVersion'] ?? '')),
                'details' => (string)($item['details'] ?? ''),
                'source' => (string)($item['source'] ?? 'UpdatePilot Live Database'),
                'upstreamSource' => (string)($item['upstreamSource'] ?? 'winget'),
                'isSeed' => !empty($item['isSeed']),
                'firstSeenAt' => (string)($item['firstSeenAt'] ?? $now),
                'lastUpdatedAt' => $now,
                'seenCount' => (int)($item['seenCount'] ?? 1),
            ];
            $added++;
        }
    }
    return ['added' => $added, 'updated' => $updated];
}

function upsertWindows(array &$db, array $items): array
{
    $now = isoNow();
    $added = 0;
    $updated = 0;
    foreach ($items as $item) {
        if (!is_array($item) || empty($item['id'])) continue;
        $name = (string)($item['name'] ?? '');
        $kbId = !empty($item['kbId']) ? (string)$item['kbId'] : (extractKbId($name) ?: extractKbId((string)($item['details'] ?? '')));
        $baseName = normalizeBaseTitle($name);
        $availVer = !empty($item['availableVersion']) ? (string)$item['availableVersion'] : extractVersionFromTitle($name);
        $osTag = !empty($item['osTag']) ? (string)$item['osTag'] : extractWindowsOsTag($name);
        $arch = !empty($item['arch']) ? (string)$item['arch'] : (extractArchTag($name) ?? '');

        $matchIdx = null;
        foreach ($db['windows'] as $idx => $w) {
            if (!empty($w['id']) && strtolower((string)$w['id']) === strtolower((string)$item['id'])) {
                $matchIdx = $idx;
                break;
            }
            if ($kbId !== '' && ($w['kbId'] ?? '') === $kbId && ($w['baseName'] ?? '') === $baseName && ($w['osTag'] ?? 'generic') === $osTag) {
                $matchIdx = $idx;
                break;
            }
        }

        if ($matchIdx !== null) {
            $existing = $db['windows'][$matchIdx];
            $existing['key'] = $item['key'] ?? ($existing['key'] ?? '');
            $existing['id'] = $item['id'];
            $existing['name'] = $name;
            $existing['osTag'] = $osTag;
            $existing['arch'] = $arch !== '' ? $arch : ($existing['arch'] ?? '');
            $existing['details'] = !empty($item['details']) ? (string)$item['details'] : ($existing['details'] ?? 'Windows system update');
            if ($availVer !== '' && isAvailableVersionNewer($existing['availableVersion'] ?? '', $availVer)) {
                $existing['availableVersion'] = $availVer;
            }
            $existing['revisionNumber'] = max((int)($existing['revisionNumber'] ?? 0), (int)($item['revisionNumber'] ?? 0));
            $existing['lastUpdatedAt'] = $now;
            $existing['seenCount'] = (int)($existing['seenCount'] ?? 1) + 1;
            $db['windows'][$matchIdx] = $existing;
            $updated++;
        } else {
            $db['windows'][] = [
                'uid' => (string)($item['uid'] ?? 'wu:' . strtolower((string)$item['id'])),
                'key' => (string)($item['key'] ?? ''),
                'id' => (string)$item['id'],
                'kbId' => $kbId,
                'baseName' => $baseName,
                'osTag' => $osTag,
                'arch' => $arch,
                'name' => $name,
                'category' => 'windows',
                'details' => (string)($item['details'] ?? 'Windows system update'),
                'availableVersion' => $availVer,
                'revisionNumber' => (int)($item['revisionNumber'] ?? 0),
                'source' => (string)($item['source'] ?? 'Microsoft Windows Update'),
                'upstreamSource' => (string)($item['upstreamSource'] ?? 'windows-update'),
                'isSeed' => !empty($item['isSeed']),
                'firstSeenAt' => (string)($item['firstSeenAt'] ?? $now),
                'lastUpdatedAt' => $now,
                'seenCount' => (int)($item['seenCount'] ?? 1),
            ];
            $added++;
        }
    }
    return ['added' => $added, 'updated' => $updated];
}

function emptyDb(): array
{
    return [
        'schemaVersion' => CATALOG_SCHEMA_VERSION,
        'updatedAt' => isoNow(),
        'drivers' => [],
        'software' => [],
        'windows' => [],
    ];
}

function readDb(string $filePath): array
{
    if (!is_file($filePath)) {
        return emptyDb();
    }
    $raw = @file_get_contents($filePath);
    if ($raw === false || trim($raw) === '') {
        return emptyDb();
    }
    $parsed = json_decode($raw, true);
    if (!is_array($parsed)) {
        return emptyDb();
    }
    $db = [
        'schemaVersion' => CATALOG_SCHEMA_VERSION,
        'updatedAt' => (string)($parsed['updatedAt'] ?? isoNow()),
        'drivers' => is_array($parsed['drivers'] ?? null) ? $parsed['drivers'] : [],
        'software' => is_array($parsed['software'] ?? null) ? $parsed['software'] : [],
        'windows' => is_array($parsed['windows'] ?? null) ? $parsed['windows'] : [],
    ];
    return deduplicateCatalog($db);
}

function writeDbAtomic(string $filePath, array $db): bool
{
    $dir = dirname($filePath);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    $db['updatedAt'] = isoNow();
    $json = json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($json === false) return false;
    $tmp = $filePath . '.tmp.' . getmypid() . '.' . mt_rand(1000, 9999);
    if (@file_put_contents($tmp, $json, LOCK_EX) === false) {
        return false;
    }
    return @rename($tmp, $filePath);
}

// Resolve route cleanly across mod_rewrite, PATH_INFO, or ?route= query fallback
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$pathInfo = $_SERVER['PATH_INFO'] ?? '';
$routeParam = $_GET['route'] ?? '';
$checkPath = strtolower($routeParam !== '' ? $routeParam : ($pathInfo !== '' ? $pathInfo : $uriPath));
$dbPath = $config['db_file'];

if ($method === 'GET' && preg_match('#(?:^|/)health$#', $checkPath)) {
    $db = readDb($dbPath);
    sendJson(200, [
        'ok' => true,
        'service' => 'UpdatePilot Live Catalog Database Server (PHP JSON API)',
        'schemaVersion' => $db['schemaVersion'],
        'updatedAt' => $db['updatedAt'],
        'totals' => [
            'drivers' => count($db['drivers']),
            'software' => count($db['software']),
            'windows' => count($db['windows']),
        ],
    ]);
}

if ($method === 'GET') {
    $auth = authorize('read', $config);
    if (!$auth['ok']) {
        sendJson($auth['status'], [
            'success' => false,
            'error' => $auth['error'],
            'permissionsGranted' => $auth['permissionsGranted'] ?? [],
        ]);
    }

    $db = readDb($dbPath);
    $sinceParam = $_GET['since'] ?? '';
    $sinceTs = $sinceParam !== '' ? strtotime((string)$sinceParam) : false;

    $filterSince = static function (array $list) use ($sinceTs): array {
        if ($sinceTs === false) return $list;
        return array_values(array_filter($list, static function ($item) use ($sinceTs) {
            if (empty($item['lastUpdatedAt'])) return true;
            $t = strtotime((string)$item['lastUpdatedAt']);
            return $t === false || $t >= $sinceTs;
        }));
    };

    sendJson(200, [
        'success' => true,
        'schemaVersion' => $db['schemaVersion'],
        'updatedAt' => $db['updatedAt'],
        'permissionsGranted' => $auth['permissionsGranted'],
        'stats' => [
            'totalDrivers' => count($db['drivers']),
            'totalSoftware' => count($db['software']),
            'totalWindows' => count($db['windows']),
        ],
        'drivers' => $filterSince($db['drivers']),
        'software' => $filterSince($db['software']),
        'windows' => $filterSince($db['windows']),
    ]);
}

if ($method === 'POST' && (preg_match('#(?:^|/)entries$#', $checkPath) || $checkPath === '/' || $checkPath === '')) {
    $auth = authorize('write', $config);
    if (!$auth['ok']) {
        sendJson($auth['status'], [
            'success' => false,
            'error' => $auth['error'],
            'permissionsGranted' => $auth['permissionsGranted'] ?? [],
        ]);
    }

    $rawBody = file_get_contents('php://input');
    if ($rawBody === false || strlen($rawBody) > $config['max_body_bytes']) {
        sendJson(400, ['success' => false, 'error' => 'Payload too large or unreadable.']);
    }

    $payload = $rawBody !== '' ? json_decode($rawBody, true) : [];
    if (!is_array($payload)) {
        sendJson(400, ['success' => false, 'error' => 'Invalid JSON payload.']);
    }

    $lockFile = $dbPath . '.lock';
    if (!is_dir(dirname($dbPath))) {
        @mkdir(dirname($dbPath), 0755, true);
    }
    $lockHandle = @fopen($lockFile, 'c+');
    if ($lockHandle !== false) {
        @flock($lockHandle, LOCK_EX);
    }

    try {
        $db = readDb($dbPath);
        $drvRes = upsertDrivers($db, is_array($payload['drivers'] ?? null) ? $payload['drivers'] : []);
        $swRes = upsertSoftware($db, is_array($payload['software'] ?? null) ? $payload['software'] : []);
        $winRes = upsertWindows($db, is_array($payload['windows'] ?? null) ? $payload['windows'] : []);
        $db = deduplicateCatalog($db);

        if (!writeDbAtomic($dbPath, $db)) {
            sendJson(500, ['success' => false, 'error' => 'Failed to persist catalog database file. Ensure data/ directory is writable.']);
        }

        sendJson(200, [
            'success' => true,
            'permissionsGranted' => $auth['permissionsGranted'],
            'updatedAt' => $db['updatedAt'],
            'added' => [
                'drivers' => $drvRes['added'],
                'software' => $swRes['added'],
                'windows' => $winRes['added'],
            ],
            'updated' => [
                'drivers' => $drvRes['updated'],
                'software' => $swRes['updated'],
                'windows' => $winRes['updated'],
            ],
            'totals' => [
                'drivers' => count($db['drivers']),
                'software' => count($db['software']),
                'windows' => count($db['windows']),
            ],
        ]);
    } finally {
        if ($lockHandle !== false) {
            @flock($lockHandle, LOCK_UN);
            @fclose($lockHandle);
        }
    }
}

sendJson(404, ['success' => false, 'error' => 'Endpoint not found.']);
