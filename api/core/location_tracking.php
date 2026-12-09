<?php
// location_tracking.php - Precision GPS tracking, per-user schedule overrides, on-demand pings, and travel stop analysis
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/jwt.php';

function ensureLocationTrackingTables(PDO $pdo): void {
    static $ready = false;
    if ($ready) {
        return;
    }
    $ready = true;
    try {
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `user_location_logs` (
                `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
                `tenant_id` INT NOT NULL,
                `user_id` INT NOT NULL,
                `latitude` DECIMAL(10, 7) NOT NULL,
                `longitude` DECIMAL(11, 7) NOT NULL,
                `accuracy` DECIMAL(8, 2) NULL,
                `altitude` DECIMAL(8, 2) NULL,
                `speed` DECIMAL(8, 2) NULL,
                `heading` DECIMAL(6, 2) NULL,
                `address` VARCHAR(255) NULL,
                `source` VARCHAR(32) NOT NULL DEFAULT 'foreground',
                `request_id` VARCHAR(64) NULL,
                `app_state` VARCHAR(32) NULL,
                `device_os` VARCHAR(32) NULL,
                `captured_at` DATETIME NOT NULL,
                `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX `idx_loc_tenant_user_time` (`tenant_id`, `user_id`, `captured_at`),
                INDEX `idx_loc_tenant_time` (`tenant_id`, `captured_at`),
                INDEX `idx_loc_user_id_desc` (`user_id`, `id`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        ");

        $colStmt = $pdo->query("SHOW COLUMNS FROM `user_location_logs` LIKE 'request_id'");
        if (!$colStmt || !$colStmt->fetch()) {
            $pdo->exec("ALTER TABLE `user_location_logs` ADD COLUMN `request_id` VARCHAR(64) NULL AFTER `source`");
        }

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `tenant_location_settings` (
                `tenant_id` INT PRIMARY KEY,
                `tracking_interval_seconds` INT NOT NULL DEFAULT 300,
                `min_distance_meters` INT NOT NULL DEFAULT 25,
                `require_background` TINYINT(1) NOT NULL DEFAULT 1,
                `updated_by` INT NULL,
                `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        ");

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS `user_location_settings` (
                `user_id` INT PRIMARY KEY,
                `tenant_id` INT NOT NULL,
                `tracking_interval_seconds` INT NULL,
                `min_distance_meters` INT NULL,
                `tracking_enabled` TINYINT(1) NOT NULL DEFAULT 1,
                `ping_request_id` VARCHAR(64) NULL,
                `ping_requested_by` INT NULL,
                `ping_requested_at` DATETIME NULL,
                `ping_fulfilled_at` DATETIME NULL,
                `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX `idx_uls_tenant` (`tenant_id`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        ");
    } catch (Throwable $e) {
        // Non-fatal if already up to date
    }
}

function getTenantLocationConfig(PDO $pdo, int $tenantId): array {
    ensureLocationTrackingTables($pdo);
    $tid = max(1, $tenantId);
    $stmt = $pdo->prepare("SELECT tenant_id, tracking_interval_seconds, min_distance_meters, require_background, updated_at FROM tenant_location_settings WHERE tenant_id = ? LIMIT 1");
    $stmt->execute([$tid]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        return [
            'tenant_id' => $tid,
            'tracking_interval_seconds' => 300,
            'min_distance_meters' => 25,
            'require_background' => 1,
            'updated_at' => null,
        ];
    }
    return [
        'tenant_id' => intval($row['tenant_id']),
        'tracking_interval_seconds' => max(15, intval($row['tracking_interval_seconds'])),
        'min_distance_meters' => max(0, intval($row['min_distance_meters'])),
        'require_background' => intval($row['require_background']) ? 1 : 0,
        'updated_at' => $row['updated_at'],
    ];
}

function getEffectiveUserLocationConfig(PDO $pdo, int $userId, int $tenantId): array {
    $tenantCfg = getTenantLocationConfig($pdo, $tenantId);
    $uStmt = $pdo->prepare("SELECT tracking_interval_seconds, min_distance_meters, tracking_enabled, ping_request_id, ping_requested_at, ping_fulfilled_at FROM user_location_settings WHERE user_id = ? LIMIT 1");
    $uStmt->execute([$userId]);
    $uRow = $uStmt->fetch(PDO::FETCH_ASSOC);

    $userOverride = ($uRow && $uRow['tracking_interval_seconds'] !== null) ? max(15, intval($uRow['tracking_interval_seconds'])) : null;
    $userMinDist = ($uRow && $uRow['min_distance_meters'] !== null) ? max(0, intval($uRow['min_distance_meters'])) : null;
    $trackingEnabled = $uRow ? (intval($uRow['tracking_enabled']) ? 1 : 0) : 1;

    $pendingPing = null;
    if ($uRow && !empty($uRow['ping_request_id']) && !empty($uRow['ping_requested_at']) && empty($uRow['ping_fulfilled_at'])) {
        $reqTs = strtotime($uRow['ping_requested_at']);
        if ($reqTs !== false && $reqTs >= (time() - 300)) {
            $pendingPing = [
                'request_id' => $uRow['ping_request_id'],
                'requested_at' => $uRow['ping_requested_at'],
            ];
        }
    }

    return [
        'tenant_id' => $tenantCfg['tenant_id'],
        'user_id' => $userId,
        'tracking_interval_seconds' => $userOverride ?? $tenantCfg['tracking_interval_seconds'],
        'tenant_default_interval_seconds' => $tenantCfg['tracking_interval_seconds'],
        'user_override_interval_seconds' => $userOverride,
        'min_distance_meters' => $userMinDist ?? $tenantCfg['min_distance_meters'],
        'user_override_min_distance_meters' => $userMinDist,
        'require_background' => $tenantCfg['require_background'],
        'tracking_enabled' => $trackingEnabled,
        'pending_ping_request' => $pendingPing,
        'updated_at' => $tenantCfg['updated_at'],
    ];
}

function haversineKm(float $lat1, float $lon1, float $lat2, float $lon2): float {
    $earthRadius = 6371.0;
    $dLat = deg2rad($lat2 - $lat1);
    $dLon = deg2rad($lon2 - $lon1);
    $a = sin($dLat / 2) * sin($dLat / 2)
        + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2) * sin($dLon / 2);
    $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
    return $earthRadius * $c;
}

function computeBearingDeg(float $lat1, float $lon1, float $lat2, float $lon2): float {
    $phi1 = deg2rad($lat1);
    $phi2 = deg2rad($lat2);
    $dLon = deg2rad($lon2 - $lon1);
    $y = sin($dLon) * cos($phi2);
    $x = cos($phi1) * sin($phi2) - sin($phi1) * cos($phi2) * cos($dLon);
    $deg = rad2deg(atan2($y, $x));
    return fmod($deg + 360.0, 360.0);
}

if (basename(__FILE__) === basename($_SERVER['SCRIPT_FILENAME'] ?? '') || defined('API_ROUTER_DISPATCH')) {
    header('Content-Type: application/json');

    $token = getBearerToken();
    if (!$token) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Unauthorized - No token provided']);
        exit();
    }

    $decoded = jwt_decode($token);
    if (!$decoded || empty($decoded['user_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'error' => 'Unauthorized - Invalid or expired token']);
        exit();
    }

    $callerId = intval($decoded['user_id']);
    $callerRole = (string) ($decoded['role'] ?? 'Employee');
    $callerTenantId = intval($decoded['tenant_id'] ?? 1);
    if ($callerTenantId <= 0) {
        $callerTenantId = 1;
    }
    $isManager = in_array($callerRole, ['Admin', 'Manager', 'Superadmin'], true);
    $isSuperadmin = $callerRole === 'Superadmin';

    ensureLocationTrackingTables($pdo);

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $action = strtolower(trim((string) ($_GET['action'] ?? '')));

    try {
        if ($method === 'GET' && ($action === 'config' || $action === 'settings')) {
            $targetUserId = ($isManager && !empty($_GET['user_id'])) ? intval($_GET['user_id']) : $callerId;
            $reqTenant = ($isSuperadmin && !empty($_GET['tenant_id'])) ? intval($_GET['tenant_id']) : $callerTenantId;
            if ($reqTenant <= 0) $reqTenant = $callerTenantId;

            echo json_encode([
                'success' => true,
                'config' => getEffectiveUserLocationConfig($pdo, $targetUserId, $reqTenant),
                'tenant_config' => getTenantLocationConfig($pdo, $reqTenant),
            ]);
            exit();
        }

        if (($method === 'POST' || $method === 'PUT') && ($action === 'config' || $action === 'settings')) {
            if (!$isManager) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Only Managers, Admins, or Superadmins can update tracking frequency.']);
                exit();
            }

            $body = json_decode(file_get_contents('php://input') ?: '{}', true) ?: [];
            $targetTenant = ($isSuperadmin && !empty($body['tenant_id'])) ? intval($body['tenant_id']) : $callerTenantId;
            if ($targetTenant <= 0) $targetTenant = 1;

            $interval = isset($body['tracking_interval_seconds']) ? intval($body['tracking_interval_seconds']) : 300;
            $interval = max(15, min(86400, $interval));

            $distance = isset($body['min_distance_meters']) ? intval($body['min_distance_meters']) : 25;
            $distance = max(0, min(5000, $distance));

            $requireBg = isset($body['require_background']) ? (intval($body['require_background']) ? 1 : 0) : 1;

            $stmt = $pdo->prepare("
                INSERT INTO tenant_location_settings (tenant_id, tracking_interval_seconds, min_distance_meters, require_background, updated_by)
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    tracking_interval_seconds = VALUES(tracking_interval_seconds),
                    min_distance_meters = VALUES(min_distance_meters),
                    require_background = VALUES(require_background),
                    updated_by = VALUES(updated_by)
            ");
            $stmt->execute([$targetTenant, $interval, $distance, $requireBg, $callerId]);

            echo json_encode([
                'success' => true,
                'message' => 'Tenant default tracking policy updated.',
                'config' => getEffectiveUserLocationConfig($pdo, $callerId, $targetTenant),
                'tenant_config' => getTenantLocationConfig($pdo, $targetTenant),
            ]);
            exit();
        }

        // Per-User schedule override (Admin / Manager / Superadmin decides interval per employee)
        if (($method === 'POST' || $method === 'PUT') && $action === 'user-config') {
            if (!$isManager) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Only Managers or Admins can update per-user tracking schedules.']);
                exit();
            }

            $body = json_decode(file_get_contents('php://input') ?: '{}', true) ?: [];
            $targetUserId = intval($body['user_id'] ?? 0);
            if ($targetUserId <= 0) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Valid user_id is required.']);
                exit();
            }

            $uStmt = $pdo->prepare("SELECT id, tenant_id FROM users WHERE id = ? LIMIT 1");
            $uStmt->execute([$targetUserId]);
            $uRow = $uStmt->fetch(PDO::FETCH_ASSOC);
            if (!$uRow) {
                http_response_code(404);
                echo json_encode(['success' => false, 'error' => 'User not found.']);
                exit();
            }
            $uTenantId = intval($uRow['tenant_id'] ?: $callerTenantId);
            if (!$isSuperadmin && intval($uRow['tenant_id']) !== $callerTenantId) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Cross-tenant schedule update denied.']);
                exit();
            }

            $rawInterval = $body['tracking_interval_seconds'] ?? null;
            $overrideInterval = ($rawInterval === null || $rawInterval === '' || intval($rawInterval) <= 0)
                ? null
                : max(15, min(86400, intval($rawInterval)));

            $rawDist = $body['min_distance_meters'] ?? null;
            $overrideDist = ($rawDist === null || $rawDist === '')
                ? null
                : max(0, min(5000, intval($rawDist)));

            $enabled = isset($body['tracking_enabled']) ? (intval($body['tracking_enabled']) ? 1 : 0) : 1;

            $stmt = $pdo->prepare("
                INSERT INTO user_location_settings (user_id, tenant_id, tracking_interval_seconds, min_distance_meters, tracking_enabled)
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    tenant_id = VALUES(tenant_id),
                    tracking_interval_seconds = VALUES(tracking_interval_seconds),
                    min_distance_meters = VALUES(min_distance_meters),
                    tracking_enabled = VALUES(tracking_enabled)
            ");
            $stmt->execute([$targetUserId, $uTenantId, $overrideInterval, $overrideDist, $enabled]);

            echo json_encode([
                'success' => true,
                'message' => 'User tracking schedule saved.',
                'config' => getEffectiveUserLocationConfig($pdo, $targetUserId, $uTenantId),
            ]);
            exit();
        }

        // On-Demand Live Location Ping Trigger (Admin clicks -> requests instant fix from target user's device)
        if ($method === 'POST' && $action === 'request-ping') {
            if (!$isManager) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Only Managers or Admins can request live user location.']);
                exit();
            }

            $body = json_decode(file_get_contents('php://input') ?: '{}', true) ?: [];
            $targetUserId = intval($body['user_id'] ?? 0);
            if ($targetUserId <= 0) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Valid user_id is required.']);
                exit();
            }

            $uStmt = $pdo->prepare("SELECT id, first_name, last_name, tenant_id FROM users WHERE id = ? LIMIT 1");
            $uStmt->execute([$targetUserId]);
            $uRow = $uStmt->fetch(PDO::FETCH_ASSOC);
            if (!$uRow) {
                http_response_code(404);
                echo json_encode(['success' => false, 'error' => 'User not found.']);
                exit();
            }
            $uTenantId = intval($uRow['tenant_id'] ?: $callerTenantId);
            if (!$isSuperadmin && intval($uRow['tenant_id']) !== $callerTenantId) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Cross-tenant live ping denied.']);
                exit();
            }

            $requestId = bin2hex(random_bytes(8));
            $nowStr = date('Y-m-d H:i:s');

            $stmt = $pdo->prepare("
                INSERT INTO user_location_settings (user_id, tenant_id, ping_request_id, ping_requested_by, ping_requested_at, ping_fulfilled_at)
                VALUES (?, ?, ?, ?, ?, NULL)
                ON DUPLICATE KEY UPDATE
                    ping_request_id = VALUES(ping_request_id),
                    ping_requested_by = VALUES(ping_requested_by),
                    ping_requested_at = VALUES(ping_requested_at),
                    ping_fulfilled_at = NULL
            ");
            $stmt->execute([$targetUserId, $uTenantId, $requestId, $callerId, $nowStr]);

            echo json_encode([
                'success' => true,
                'user_id' => $targetUserId,
                'user_name' => trim(($uRow['first_name'] ?? '') . ' ' . ($uRow['last_name'] ?? '')),
                'request_id' => $requestId,
                'requested_at' => $nowStr,
            ]);
            exit();
        }

        // Check fulfillment status of an On-Demand Live Location Ping
        if ($method === 'GET' && $action === 'ping-status') {
            if (!$isManager) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Access denied.']);
                exit();
            }

            $targetUserId = intval($_GET['user_id'] ?? 0);
            $requestId = trim((string) ($_GET['request_id'] ?? ''));
            if ($targetUserId <= 0) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'user_id required.']);
                exit();
            }

            $uStmt = $pdo->prepare("
                SELECT u.id, u.tenant_id, uls.ping_request_id, uls.ping_requested_at, uls.ping_fulfilled_at
                FROM users u
                LEFT JOIN user_location_settings uls ON uls.user_id = u.id
                WHERE u.id = ? LIMIT 1
            ");
            $uStmt->execute([$targetUserId]);
            $row = $uStmt->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                http_response_code(404);
                echo json_encode(['success' => false, 'error' => 'User not found.']);
                exit();
            }
            if (!$isSuperadmin && intval($row['tenant_id']) !== $callerTenantId) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Cross-tenant access denied.']);
                exit();
            }

            $fulfilled = false;
            $point = null;
            if (!empty($row['ping_fulfilled_at']) && ($requestId === '' || $row['ping_request_id'] === $requestId)) {
                $fulfilled = true;
                $pStmt = $pdo->prepare("
                    SELECT id, latitude, longitude, accuracy, altitude, speed, heading, address, source, request_id, captured_at
                    FROM user_location_logs
                    WHERE user_id = ? AND (request_id = ? OR captured_at >= ?)
                    ORDER BY id DESC LIMIT 1
                ");
                $pStmt->execute([$targetUserId, $requestId ?: '__none__', $row['ping_requested_at'] ?? date('Y-m-d H:i:s')]);
                $pt = $pStmt->fetch(PDO::FETCH_ASSOC);
                if ($pt) {
                    $spdMs = $pt['speed'] !== null ? floatval($pt['speed']) : null;
                    $point = [
                        'id' => intval($pt['id']),
                        'latitude' => floatval($pt['latitude']),
                        'longitude' => floatval($pt['longitude']),
                        'accuracy' => $pt['accuracy'] !== null ? floatval($pt['accuracy']) : null,
                        'speed' => $spdMs,
                        'speed_kmh' => $spdMs !== null ? round($spdMs * 3.6, 1) : null,
                        'address' => $pt['address'],
                        'source' => $pt['source'],
                        'captured_at' => $pt['captured_at'],
                    ];
                }
            }

            echo json_encode([
                'success' => true,
                'fulfilled' => $fulfilled,
                'request_id' => $row['ping_request_id'],
                'requested_at' => $row['ping_requested_at'],
                'fulfilled_at' => $row['ping_fulfilled_at'],
                'point' => $point,
            ]);
            exit();
        }

        // Ingest GPS fix(es) from Mobile device
        if ($method === 'POST') {
            $body = json_decode(file_get_contents('php://input') ?: '{}', true) ?: [];
            $rawPoints = isset($body['points']) && is_array($body['points']) ? $body['points'] : [$body];

            if (empty($rawPoints)) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'No location coordinates supplied.']);
                exit();
            }

            $ins = $pdo->prepare("
                INSERT INTO user_location_logs
                    (tenant_id, user_id, latitude, longitude, accuracy, altitude, speed, heading, address, source, request_id, app_state, device_os, captured_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");

            $inserted = 0;
            $reqIdsSeen = [];
            $pdo->beginTransaction();
            foreach (array_slice($rawPoints, 0, 200) as $pt) {
                if (!is_array($pt) || !isset($pt['latitude']) || !isset($pt['longitude'])) {
                    continue;
                }
                $lat = floatval($pt['latitude']);
                $lng = floatval($pt['longitude']);
                if (
                    !is_finite($lat) || !is_finite($lng)
                    || $lat < -90 || $lat > 90
                    || $lng < -180 || $lng > 180
                    || (abs($lat) < 0.0001 && abs($lng) < 0.0001) // reject 0,0 null-island fix
                ) {
                    continue;
                }

                $acc = isset($pt['accuracy']) && is_numeric($pt['accuracy']) ? round(floatval($pt['accuracy']), 2) : null;
                $alt = isset($pt['altitude']) && is_numeric($pt['altitude']) ? round(floatval($pt['altitude']), 2) : null;
                $spd = isset($pt['speed']) && is_numeric($pt['speed']) ? round(max(0, floatval($pt['speed'])), 2) : null;
                $hdg = isset($pt['heading']) && is_numeric($pt['heading']) ? round(floatval($pt['heading']), 2) : null;
                $addr = isset($pt['address']) ? substr(trim((string) $pt['address']), 0, 255) : null;
                $src = isset($pt['source']) ? substr(trim((string) $pt['source']), 0, 32) : 'foreground';
                $reqId = !empty($pt['request_id']) ? substr(trim((string) $pt['request_id']), 0, 64) : null;
                if ($reqId) {
                    $reqIdsSeen[] = $reqId;
                }
                $appState = isset($pt['app_state']) ? substr(trim((string) $pt['app_state']), 0, 32) : null;
                $devOs = isset($pt['device_os']) ? substr(trim((string) $pt['device_os']), 0, 32) : null;

                $capTime = date('Y-m-d H:i:s');
                if (!empty($pt['captured_at'])) {
                    $ts = strtotime((string) $pt['captured_at']);
                    if ($ts !== false && $ts > 1577836800) {
                        $capTime = date('Y-m-d H:i:s', $ts);
                    }
                }

                $ins->execute([
                    $callerTenantId,
                    $callerId,
                    round($lat, 7),
                    round($lng, 7),
                    $acc,
                    $alt,
                    $spd,
                    $hdg,
                    $addr ?: null,
                    $src ?: 'foreground',
                    $reqId,
                    $appState,
                    $devOs,
                    $capTime,
                ]);
                $inserted++;
            }

            if ($inserted > 0) {
                $nowFulfill = date('Y-m-d H:i:s');
                if (!empty($reqIdsSeen)) {
                    $upd = $pdo->prepare("UPDATE user_location_settings SET ping_fulfilled_at = ? WHERE user_id = ? AND ping_request_id = ?");
                    $upd->execute([$nowFulfill, $callerId, end($reqIdsSeen)]);
                } else {
                    // Any foreground/manual ping also fulfills an open request
                    $upd = $pdo->prepare("UPDATE user_location_settings SET ping_fulfilled_at = ? WHERE user_id = ? AND ping_fulfilled_at IS NULL AND ping_requested_at IS NOT NULL");
                    $upd->execute([$nowFulfill, $callerId]);
                }
            }

            $pdo->commit();

            if ($inserted === 0) {
                http_response_code(400);
                echo json_encode(['success' => false, 'error' => 'Invalid latitude or longitude coordinates.']);
                exit();
            }

            echo json_encode([
                'success' => true,
                'inserted' => $inserted,
                'config' => getEffectiveUserLocationConfig($pdo, $callerId, $callerTenantId),
            ]);
            exit();
        }

        // Precision Travel Trail + Stationary Stops + Speed Analytics
        if ($method === 'GET' && $action === 'trail') {
            $targetUserId = isset($_GET['user_id']) ? intval($_GET['user_id']) : $callerId;
            if (!$isManager && $targetUserId !== $callerId) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Access denied to another user location trail.']);
                exit();
            }

            $dateStr = isset($_GET['date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['date'])
                ? $_GET['date']
                : date('Y-m-d');
            $limit = isset($_GET['limit']) ? max(1, min(3000, intval($_GET['limit']))) : 1500;

            $uStmt = $pdo->prepare("SELECT id, first_name, last_name, email, role, contact, tenant_id FROM users WHERE id = ? LIMIT 1");
            $uStmt->execute([$targetUserId]);
            $targetUser = $uStmt->fetch(PDO::FETCH_ASSOC);
            if (!$targetUser) {
                http_response_code(404);
                echo json_encode(['success' => false, 'error' => 'User not found.']);
                exit();
            }
            if (!$isSuperadmin && intval($targetUser['tenant_id']) !== $callerTenantId) {
                http_response_code(403);
                echo json_encode(['success' => false, 'error' => 'Cross-tenant access denied.']);
                exit();
            }

            $qStmt = $pdo->prepare("
                SELECT id, latitude, longitude, accuracy, altitude, speed, heading, address, source, request_id, app_state, device_os, captured_at
                FROM user_location_logs
                WHERE user_id = ? AND captured_at >= ? AND captured_at <= ?
                ORDER BY captured_at ASC, id ASC
                LIMIT $limit
            ");
            $qStmt->execute([$targetUserId, $dateStr . ' 00:00:00', $dateStr . ' 23:59:59']);
            $rows = $qStmt->fetchAll(PDO::FETCH_ASSOC);

            $distanceKm = 0.0;
            $maxSpeedKmh = 0.0;
            $speedSamples = [];
            $prevClean = null;
            $points = [];

            // Stationary dwell stop detection state
            $stops = [];
            $cluster = null;

            foreach ($rows as $r) {
                $lat = floatval($r['latitude']);
                $lng = floatval($r['longitude']);
                $acc = $r['accuracy'] !== null ? floatval($r['accuracy']) : null;
                $ts = strtotime($r['captured_at']) ?: 0;
                $spdMs = $r['speed'] !== null ? floatval($r['speed']) : null;
                $spdKmh = $spdMs !== null ? round($spdMs * 3.6, 1) : null;

                $isOutlier = false;
                $bearing = null;
                if ($prevClean !== null) {
                    $segKm = haversineKm($prevClean['lat'], $prevClean['lng'], $lat, $lng);
                    $dtHrs = max(1, $ts - $prevClean['ts']) / 3600.0;
                    $impliedKmh = $segKm / $dtHrs;
                    // Reject impossible cell-tower jumps (>220 km/h with >120m inaccuracy) or physical teleports (>350 km/h)
                    if (($segKm > 0.5 && $impliedKmh > 220 && ($acc === null || $acc > 120)) || ($segKm > 1.0 && $impliedKmh > 350)) {
                        $isOutlier = true;
                    } else {
                        if ($segKm >= 0.015) { // ignore <15m GPS stationary wander
                            $distanceKm += $segKm;
                            $bearing = round(computeBearingDeg($prevClean['lat'], $prevClean['lng'], $lat, $lng), 1);
                            if ($spdKmh === null && $dtHrs > 0) {
                                $spdKmh = round(min(180, $segKm / $dtHrs), 1);
                            }
                        }
                    }
                }

                if ($spdKmh !== null && !$isOutlier) {
                    if ($spdKmh > $maxSpeedKmh && $spdKmh <= 200) {
                        $maxSpeedKmh = $spdKmh;
                    }
                    if ($spdKmh >= 1.5 && $spdKmh <= 200) {
                        $speedSamples[] = $spdKmh;
                    }
                }

                if (!$isOutlier) {
                    $prevClean = ['lat' => $lat, 'lng' => $lng, 'ts' => $ts];

                    // Cluster points within 60m radius to detect stationary stops (>= 120s dwell)
                    if ($cluster === null) {
                        $cluster = [
                            'lat' => $lat,
                            'lng' => $lng,
                            'address' => $r['address'],
                            'start_ts' => $ts,
                            'end_ts' => $ts,
                            'start_str' => $r['captured_at'],
                            'end_str' => $r['captured_at'],
                            'count' => 1,
                        ];
                    } else {
                        $distFromAnchorM = haversineKm($cluster['lat'], $cluster['lng'], $lat, $lng) * 1000.0;
                        if ($distFromAnchorM <= 60.0) {
                            $cluster['end_ts'] = $ts;
                            $cluster['end_str'] = $r['captured_at'];
                            $cluster['count']++;
                            if (empty($cluster['address']) && !empty($r['address'])) {
                                $cluster['address'] = $r['address'];
                            }
                        } else {
                            $dwellSecs = $cluster['end_ts'] - $cluster['start_ts'];
                            if ($dwellSecs >= 120) {
                                $stops[] = [
                                    'index' => count($stops) + 1,
                                    'latitude' => $cluster['lat'],
                                    'longitude' => $cluster['lng'],
                                    'address' => $cluster['address'],
                                    'arrived_at' => $cluster['start_str'],
                                    'departed_at' => $cluster['end_str'],
                                    'duration_minutes' => round($dwellSecs / 60.0, 1),
                                    'ping_count' => $cluster['count'],
                                ];
                            }
                            $cluster = [
                                'lat' => $lat,
                                'lng' => $lng,
                                'address' => $r['address'],
                                'start_ts' => $ts,
                                'end_ts' => $ts,
                                'start_str' => $r['captured_at'],
                                'end_str' => $r['captured_at'],
                                'count' => 1,
                            ];
                        }
                    }
                }

                $points[] = [
                    'id' => intval($r['id']),
                    'latitude' => $lat,
                    'longitude' => $lng,
                    'accuracy' => $acc,
                    'altitude' => $r['altitude'] !== null ? floatval($r['altitude']) : null,
                    'speed' => $spdMs,
                    'speed_kmh' => $spdKmh,
                    'heading' => $r['heading'] !== null ? floatval($r['heading']) : $bearing,
                    'bearing_deg' => $bearing,
                    'address' => $r['address'],
                    'source' => $r['source'],
                    'request_id' => $r['request_id'],
                    'is_outlier' => $isOutlier,
                    'is_low_accuracy' => $acc !== null && $acc > 100,
                    'device_os' => $r['device_os'],
                    'captured_at' => $r['captured_at'],
                ];
            }

            if ($cluster !== null) {
                $dwellSecs = $cluster['end_ts'] - $cluster['start_ts'];
                if ($dwellSecs >= 120) {
                    $stops[] = [
                        'index' => count($stops) + 1,
                        'latitude' => $cluster['lat'],
                        'longitude' => $cluster['lng'],
                        'address' => $cluster['address'],
                        'arrived_at' => $cluster['start_str'],
                        'departed_at' => $cluster['end_str'],
                        'duration_minutes' => round($dwellSecs / 60.0, 1),
                        'ping_count' => $cluster['count'],
                    ];
                }
            }

            $cleanPoints = array_values(array_filter($points, fn($p) => !$p['is_outlier']));
            $stopMinutes = array_reduce($stops, fn($s, $st) => $s + $st['duration_minutes'], 0.0);
            $totalSpanMinutes = (count($cleanPoints) >= 2)
                ? max(0, round(((strtotime($cleanPoints[count($cleanPoints) - 1]['captured_at']) ?: 0) - (strtotime($cleanPoints[0]['captured_at']) ?: 0)) / 60.0, 1))
                : 0.0;
            $travelMinutes = max(0, round($totalSpanMinutes - $stopMinutes, 1));
            $avgSpeedKmh = !empty($speedSamples) ? round(array_sum($speedSamples) / count($speedSamples), 1) : 0.0;

            $tId = intval($targetUser['tenant_id'] ?: $callerTenantId);
            echo json_encode([
                'success' => true,
                'user' => $targetUser,
                'date' => $dateStr,
                'points' => $cleanPoints,
                'stops' => $stops,
                'ping_count' => count($cleanPoints),
                'distance_km' => round($distanceKm, 2),
                'travel_minutes' => $travelMinutes,
                'stop_minutes' => round($stopMinutes, 1),
                'max_speed_kmh' => round($maxSpeedKmh, 1),
                'avg_speed_kmh' => $avgSpeedKmh,
                'first_ping' => $points[0]['captured_at'] ?? null,
                'last_ping' => count($points) > 0 ? $points[count($points) - 1]['captured_at'] : null,
                'config' => getEffectiveUserLocationConfig($pdo, $targetUserId, $tId),
            ]);
            exit();
        }

        // Default / action=latest: fetch latest coordinates, per-user schedule config, and today's stats
        if ($method === 'GET') {
            $dateStr = isset($_GET['date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['date'])
                ? $_GET['date']
                : date('Y-m-d');

            $tenantFilter = ($isSuperadmin && !isset($_GET['tenant_id']))
                ? 'all'
                : (($isSuperadmin && isset($_GET['tenant_id'])) ? $_GET['tenant_id'] : $callerTenantId);
            $params = [];
            $whereSql = "1=1";
            if (!$isManager) {
                $whereSql = "u.id = ?";
                $params[] = $callerId;
            } elseif (!($isSuperadmin && $tenantFilter === 'all')) {
                $tid = intval($tenantFilter) ?: $callerTenantId;
                $whereSql = "u.tenant_id = ?";
                $params[] = $tid;
            }

            $sql = "
                SELECT
                    u.id, u.first_name, u.last_name, u.email, u.role, u.contact, u.tenant_id,
                    t.name AS tenant_name,
                    l.id AS log_id, l.latitude, l.longitude, l.accuracy, l.speed, l.address, l.source, l.device_os, l.captured_at,
                    uls.tracking_interval_seconds AS user_interval_override,
                    uls.min_distance_meters AS user_dist_override,
                    uls.tracking_enabled AS user_tracking_enabled,
                    uls.ping_request_id, uls.ping_requested_at, uls.ping_fulfilled_at
                FROM users u
                LEFT JOIN tenants t ON u.tenant_id = t.id
                LEFT JOIN user_location_settings uls ON uls.user_id = u.id
                LEFT JOIN user_location_logs l ON l.id = (
                    SELECT MAX(id) FROM user_location_logs l2 WHERE l2.user_id = u.id
                )
                WHERE $whereSql
                ORDER BY (l.captured_at IS NULL) ASC, l.captured_at DESC, u.first_name ASC
            ";
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $users = $stmt->fetchAll(PDO::FETCH_ASSOC);

            $userIds = array_map(fn($r) => intval($r['id']), $users);
            $todayStats = [];
            if (!empty($userIds)) {
                $placeholders = implode(',', array_fill(0, count($userIds), '?'));
                $tStmt = $pdo->prepare("
                    SELECT user_id, latitude, longitude, accuracy, captured_at
                    FROM user_location_logs
                    WHERE user_id IN ($placeholders) AND captured_at >= ? AND captured_at <= ?
                    ORDER BY user_id ASC, captured_at ASC, id ASC
                ");
                $tStmt->execute([...$userIds, $dateStr . ' 00:00:00', $dateStr . ' 23:59:59']);
                $prevPts = [];
                while ($pt = $tStmt->fetch(PDO::FETCH_ASSOC)) {
                    $uid = intval($pt['user_id']);
                    $lat = floatval($pt['latitude']);
                    $lng = floatval($pt['longitude']);
                    $acc = $pt['accuracy'] !== null ? floatval($pt['accuracy']) : null;
                    $ts = strtotime($pt['captured_at']) ?: 0;
                    if (!isset($todayStats[$uid])) {
                        $todayStats[$uid] = ['pings' => 0, 'km' => 0.0];
                    }
                    $todayStats[$uid]['pings']++;
                    if (isset($prevPts[$uid])) {
                        $seg = haversineKm($prevPts[$uid][0], $prevPts[$uid][1], $lat, $lng);
                        $dtHrs = max(1, $ts - $prevPts[$uid][2]) / 3600.0;
                        $impKmh = $seg / $dtHrs;
                        if (!($seg > 0.5 && $impKmh > 220 && ($acc === null || $acc > 120))) {
                            if ($seg >= 0.015) {
                                $todayStats[$uid]['km'] += $seg;
                            }
                            $prevPts[$uid] = [$lat, $lng, $ts];
                        }
                    } else {
                        $prevPts[$uid] = [$lat, $lng, $ts];
                    }
                }
            }

            $nowTs = time();
            $tenantConfig = getTenantLocationConfig($pdo, is_numeric($tenantFilter) && intval($tenantFilter) > 0 ? intval($tenantFilter) : $callerTenantId);
            $tenantDefaultSecs = intval($tenantConfig['tracking_interval_seconds']);

            $out = [];
            foreach ($users as $u) {
                $uid = intval($u['id']);
                $userOverride = $u['user_interval_override'] !== null ? max(15, intval($u['user_interval_override'])) : null;
                $effectiveSecs = $userOverride ?? $tenantDefaultSecs;
                $onlineThreshold = max(180, $effectiveSecs * 2 + 60);

                $capTs = !empty($u['captured_at']) ? strtotime($u['captured_at']) : false;
                $secsAgo = $capTs ? max(0, $nowTs - $capTs) : null;
                $spdMs = $u['speed'] !== null ? floatval($u['speed']) : null;

                $pendingPingId = (!empty($u['ping_request_id']) && empty($u['ping_fulfilled_at']) && !empty($u['ping_requested_at']) && strtotime($u['ping_requested_at']) >= ($nowTs - 300))
                    ? $u['ping_request_id']
                    : null;

                $out[] = [
                    'id' => $uid,
                    'first_name' => $u['first_name'],
                    'last_name' => $u['last_name'],
                    'email' => $u['email'],
                    'role' => $u['role'],
                    'contact' => $u['contact'],
                    'tenant_id' => intval($u['tenant_id']),
                    'tenant_name' => $u['tenant_name'],
                    'latitude' => $u['latitude'] !== null ? floatval($u['latitude']) : null,
                    'longitude' => $u['longitude'] !== null ? floatval($u['longitude']) : null,
                    'accuracy' => $u['accuracy'] !== null ? floatval($u['accuracy']) : null,
                    'speed' => $spdMs,
                    'speed_kmh' => $spdMs !== null ? round($spdMs * 3.6, 1) : null,
                    'address' => $u['address'],
                    'source' => $u['source'],
                    'device_os' => $u['device_os'],
                    'captured_at' => $u['captured_at'],
                    'seconds_ago' => $secsAgo,
                    'is_live' => $secsAgo !== null && $secsAgo <= $onlineThreshold,
                    'pings_today' => $todayStats[$uid]['pings'] ?? 0,
                    'distance_today_km' => round($todayStats[$uid]['km'] ?? 0.0, 2),
                    'tracking_interval_seconds' => $effectiveSecs,
                    'user_override_interval_seconds' => $userOverride,
                    'min_distance_meters' => $u['user_dist_override'] !== null ? intval($u['user_dist_override']) : intval($tenantConfig['min_distance_meters']),
                    'tracking_enabled' => $u['user_tracking_enabled'] !== null ? (intval($u['user_tracking_enabled']) ? 1 : 0) : 1,
                    'pending_ping_request_id' => $pendingPingId,
                    'pending_ping_requested_at' => $pendingPingId ? $u['ping_requested_at'] : null,
                ];
            }

            echo json_encode([
                'success' => true,
                'date' => $dateStr,
                'users' => $out,
                'config' => $tenantConfig,
            ]);
            exit();
        }

        http_response_code(405);
        echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    } catch (PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Database error']);
    }
}
